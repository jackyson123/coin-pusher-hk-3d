import * as THREE from "three";
import * as CANNON from "cannon-es";
import { PRIZE_CATALOG, prizeById, type PrizeId } from "@/lib/game/catalog";
import { COIN_TYPES, coinColliderHalf, FEVER, JACKPOT, LUCKY, SCORE, SUPER_PUSH, TABLE } from "@/lib/game/constants";
import {
  cascadeMultiplier,
  cascadeScore,
  createCascadeState,
  registerCascadeWin,
  tickCascade,
  type CascadeState,
} from "@/lib/game/cascade";
import {
  coinModeById,
  createModeCooldowns,
  createModeDrops,
  canUseMode,
  scaledCoinCollider,
  spreadOffsets,
  tickModeCooldowns,
  type CoinMode,
} from "@/lib/game/specialCoins";
import {
  createMissionState,
  currentMission,
  recordMissionEvent,
  type MissionEvent,
  type MissionState,
} from "@/lib/game/missions";
import { ARCADE_RANKS, rankIndexFor, rankProgress } from "@/lib/game/ranks";
import { luckyOutcomeById, parseLuckyOverride, spinLuckyWheel, type LuckyOutcome } from "@/lib/game/lucky";
import {
  addFeverMeter,
  attemptShake,
  coinScore,
  createFeverState,
  createShakeState,
  prizeScore,
  slotReward,
  tickFever,
  tickShake,
  type FeverState,
  type ShakeState,
} from "@/lib/game/scoring";
import {
  buildInitialCoins,
  clampAim,
  isJackpotGateHit,
  isSlotHit,
  jackpotGateVx,
  jackpotGateX,
  pickCoinType,
  pusherFrontZ,
  slotVx,
  slotX,
} from "@/lib/game/physicsMath";
import { mulberry32, type Rng } from "@/lib/game/rng";
import { clearSave, defaultSave, loadSave, writeSave, type SaveData } from "@/lib/game/storage";
import type { EngineSnapshot, GameEvent } from "@/lib/game/types";
import { AudioEngine } from "./audio";
import { buildBonusKit, type BonusKit } from "./bonus";
import { buildCabinet, type CabinetRefs } from "./cabinet";
import { buildMaterialKit, type MaterialKit } from "./materials";
import { buildPost, type PostRig } from "./post";
import { buildPrizeKit, type PrizeKit } from "./prizes";
import { PRIZE_MODEL_MAP, type ModelId } from "./modelCatalog";
import { ModelBank } from "./models";

const FIXED_DT = 1 / 90;
const MAX_SUBSTEPS = 4;
const COIN_DROP_Z = TABLE.BED_FRONT_Z - 0.1;
const PRIZE_DROP_Z = TABLE.BED_FRONT_Z - 0.08;
const CAPSULE_DROP_Z = TABLE.BED_FRONT_Z - 0.06;
const BULLION_DROP_Z = TABLE.BED_FRONT_Z - 0.06;
const CAPSULE_HALF = 0.19;
const MEGA_IMPACT_Y = 0.55;
const MEGA_IMPACT_RADIUS = 1.9;

interface CoinEntity {
  id: number;
  typeIndex: number;
  slot: number;
  body: CANNON.Body;
  state: "live" | "scored" | "lost";
  slotChecked: boolean;
  /** True once the coin crossed the JACKPOT gate plane (one check per coin). */
  gateChecked: boolean;
  /** True when this coin threaded the FEVER ring (so it cannot also trip the gate). */
  slotHitFlag: boolean;
  source: "initial" | "player" | "fever" | "bonus";
  /** Special coin mode ("normal" for the weighted HK coins). */
  special: CoinMode;
  /** Visual / collider scale (1 for normal coins). */
  scale: number;
  /** Payout value when it falls off the front edge. */
  value: number;
  /** Mega impact coin shockwave already fired. */
  impacted: boolean;
  bornY: number;
  stateAt: number;
  bornAt: number;
  active: boolean;
}

interface PrizeEntity {
  id: number;
  kind: PrizeId;
  body: CANNON.Body;
  mesh: THREE.Group | null;
  state: "live" | "scored" | "lost";
  stateAt: number;
  active: boolean;
}

interface CapsuleEntity {
  id: number;
  body: CANNON.Body;
  mesh: THREE.Group | null;
  state: "live" | "scored" | "lost";
  stateAt: number;
  active: boolean;
}

interface BullionEntity {
  id: number;
  body: CANNON.Body;
  mesh: THREE.Group | null;
  state: "live" | "scored" | "lost";
  stateAt: number;
  active: boolean;
}

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  quality: "high" | "low";
  onEvent: (e: GameEvent) => void;
}

export class CoinPusherEngine {
  readonly audio = new AudioEngine();

  private canvas: HTMLCanvasElement;
  private quality: "high" | "low";
  private onEvent: (e: GameEvent) => void;

  // GL
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private post: PostRig | null = null;
  private kit: MaterialKit | null = null;
  private cabinet: CabinetRefs | null = null;
  private prizeKit: PrizeKit | null = null;
  private bonusKit: BonusKit | null = null;
  /** v2.1.0 Sculta hard-surface models (/models/*.glb) loaded in the background with fallbacks. */
  private models: ModelBank = new ModelBank();
  private envRT: THREE.WebGLRenderTarget | null = null;
  private coinMeshes: THREE.InstancedMesh[] = [];
  private baseCamPos = new THREE.Vector3(0, 6, 8.5);
  private baseTarget = new THREE.Vector3(0, 0.45, 0.15);
  private baseFov = 40;

  // Physics
  private world: CANNON.World | null = null;
  private cm!: {
    coin: CANNON.Material;
    prize: CANNON.Material;
    bed: CANNON.Material;
    shelf: CANNON.Material;
    wall: CANNON.Material;
    peg: CANNON.Material;
  };
  private shelfBody: CANNON.Body | null = null;
  private bumperBodies: [CANNON.Body, CANNON.Body] | null = null;
  private simTime = 0;

  // Entities
  private freeSlots: number[][] = [];
  private activeCoins: CoinEntity[] = [];
  private activePrizes: PrizeEntity[] = [];
  private capsules: CapsuleEntity[] = [];
  private bullions: BullionEntity[] = [];
  private nextEntityId = 1;
  private lastCoin: CoinEntity | null = null;
  private lastDropInfo: EngineSnapshot["lastDrop"] = null;
  private lastWin: EngineSnapshot["lastWin"] = null;

  // Game state
  private save: SaveData;
  private fever: FeverState;
  private shake: ShakeState;
  private cascade: CascadeState;
  private mission: MissionState;
  private coinMode: CoinMode = "normal";
  private modeCooldowns: Record<CoinMode, number> = createModeCooldowns();
  private modeDrops: Record<CoinMode, number> = createModeDrops();
  private lastLucky: LuckyOutcome | null = null;
  private luckyOverride: LuckyOutcome | null = null;
  private bullionWon = 0;
  private superPushLeft = 0;
  private megaImpacts = 0;
  private jackpotCooldown = 0;
  private capsuleRestock = 0;
  private pusherTime = 0;
  private aimX = 0;
  private autoDrop = false;
  private dropCooldown = 0;
  private autoAccum = 0;
  private feverShowerLeft = 0;
  private feverShowerTimer = 0;
  private restockTimer = 0;
  private drops = 0;
  private won = 0;
  private lost = 0;
  private slotHits = 0;
  private feverShowerSpawned = 0;
  private rngRuntime: Rng;

  // Loop / visuals
  private rafId = 0;
  private running = false;
  private disposed = false;
  private contextLost = false;
  private restores = 0;
  private lastTs = 0;
  private time = 0;
  private trauma = 0;
  private flash = 0;
  private feverVisual = 0;
  private dirtySave = false;
  private lastSaveAt = 0;
  private cssW = 1;
  private cssH = 1;
  private stepMs = 0;
  private dbgBloom = 1;
  private dbgExposure = 1;

  private lastStats = { calls: 0, triangles: 0, geometries: 0, textures: 0, programs: 0 };
  private tmpMat = new THREE.Matrix4();
  private tmpQuat = new THREE.Quaternion();
  private tmpPos = new THREE.Vector3();
  private tmpOne = new THREE.Vector3(1, 1, 1);
  private tmpZero = new THREE.Vector3(0, 0, 0);
  private raycaster = new THREE.Raycaster();
  private aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.1);

  constructor(opts: EngineOptions) {
    this.canvas = opts.canvas;
    this.quality = opts.quality;
    this.onEvent = opts.onEvent;
    this.save = loadSave();
    this.fever = createFeverState(this.save.feverCount);
    this.shake = createShakeState();
    this.cascade = createCascadeState(this.save.bestCascade);
    this.mission = createMissionState(this.save.missionIndex, this.save.missionsDone);
    this.save.rankIndex = Math.max(this.save.rankIndex, rankIndexFor(this.save.totalWon));
    // Persist the migrated/sanitised save (v2.0.0 fields + derived rank) right away.
    writeSave(this.save);
    if (typeof window !== "undefined") {
      this.luckyOverride = parseLuckyOverride(new URLSearchParams(window.location.search).get("lucky"));
    }
    this.rngRuntime = mulberry32(((Date.now() & 0xffffffff) ^ 0x9e3779b9) >>> 0);
    this.audio.setMuted(this.save.muted);

    this.buildWorld();
    this.initGL();
    this.seed();
    this.bindGlobalEvents();
    this.running = true;
    this.rafId = requestAnimationFrame(this.tick);
  }

  /* ================================================================ */
  /* Physics world                                                     */
  /* ================================================================ */

  private buildWorld() {
    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -20, 0) });
    world.broadphase = new CANNON.SAPBroadphase(world);
    world.allowSleep = false;
    const solver = world.solver as CANNON.GSSolver;
    solver.iterations = 12;
    solver.tolerance = 0.001;
    // NOTE: cannon-es friction needs tiny coefficients — its friction equation
    // behaves ~80x stronger than mu*g per step, so 0.001 ≈ a normal 0.35 surface.
    world.defaultContactMaterial.friction = 0.001;
    world.defaultContactMaterial.restitution = 0.12;
    world.defaultContactMaterial.contactEquationStiffness = 1e8;
    world.defaultContactMaterial.contactEquationRelaxation = 3;
    this.world = world;

    const cm = {
      coin: new CANNON.Material("coin"),
      prize: new CANNON.Material("prize"),
      bed: new CANNON.Material("bed"),
      shelf: new CANNON.Material("shelf"),
      wall: new CANNON.Material("wall"),
      peg: new CANNON.Material("peg"),
    };
    this.cm = cm;

    const contact = (a: CANNON.Material, b: CANNON.Material, friction: number, restitution: number) => {
      world.addContactMaterial(new CANNON.ContactMaterial(a, b, { friction, restitution }));
    };
    contact(cm.coin, cm.coin, 0.0002, 0.2);
    contact(cm.coin, cm.bed, 0.0006, 0.18);
    contact(cm.coin, cm.shelf, 0.0005, 0.08);
    contact(cm.coin, cm.wall, 0.0002, 0.3);
    contact(cm.coin, cm.peg, 0.0001, 0.4);
    contact(cm.coin, cm.prize, 0.0008, 0.12);
    contact(cm.prize, cm.bed, 0.0022, 0.03);
    contact(cm.prize, cm.shelf, 0.001, 0.03);
    contact(cm.prize, cm.wall, 0.0003, 0.2);
    contact(cm.prize, cm.prize, 0.0015, 0.08);
    contact(cm.prize, cm.peg, 0.0002, 0.3);

    const staticBox = (hx: number, hy: number, hz: number, x: number, y: number, z: number, material: CANNON.Material) => {
      const body = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, material, shape: new CANNON.Box(new CANNON.Vec3(hx, hy, hz)) });
      body.position.set(x, y, z);
      world.addBody(body);
      return body;
    };

    // Fixed lower bed (top surface at y = 0)
    const bedHalfZ = (TABLE.BED_FRONT_Z - TABLE.BED_BACK_Z) / 2;
    const bedCz = (TABLE.BED_FRONT_Z + TABLE.BED_BACK_Z) / 2;
    staticBox(TABLE.BED_EDGE_X, 0.25, bedHalfZ, 0, -0.25, bedCz, cm.bed);
    // Side gutters (floor at GUTTER_Y, coins landing here are lost)
    for (const s of [-1, 1]) {
      staticBox(0.35, 0.2, bedHalfZ, s * (TABLE.BED_EDGE_X + 0.35), TABLE.GUTTER_Y - 0.2, bedCz, cm.bed);
      // outer glass wall
      staticBox(0.08, 1.6, bedHalfZ + 0.25, s * 4.2, 1.2, bedCz, cm.wall);
      // low lip rail at the playfield edge
      staticBox(0.06, 0.05, bedHalfZ, s * TABLE.BED_EDGE_X, 0.05, bedCz, cm.wall);
    }
    // Back wall
    staticBox(4.15, 1.8, 0.1, 0, 1.55, TABLE.BED_BACK_Z - 0.1, cm.wall);
    // Peg pins
    for (const row of TABLE.PEGS) {
      for (const x of row.xs) {
        staticBox(0.065, 0.34, 0.065, x, row.y + 0.3, row.z, cm.peg);
      }
    }

    // Static upper deck behind the pusher
    const deckHalfZ = (TABLE.DECK_FRONT_Z - TABLE.BED_BACK_Z) / 2;
    staticBox(TABLE.PLAY_HALF_W + 0.04, TABLE.DECK_TOP_Y / 2, deckHalfZ, 0, TABLE.DECK_TOP_Y / 2, (TABLE.DECK_FRONT_Z + TABLE.BED_BACK_Z) / 2, cm.wall);

    // Kinematic moving pusher piston (front face z = pusherFrontZ(t))
    const shelf = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.KINEMATIC,
      material: cm.shelf,
      shape: new CANNON.Box(new CANNON.Vec3(TABLE.PLAY_HALF_W + 0.02, TABLE.PUSHER_HEIGHT / 2, TABLE.PUSHER_DEPTH / 2)),
    });
    shelf.position.set(0, TABLE.PUSHER_HEIGHT / 2, pusherFrontZ(0) - TABLE.PUSHER_DEPTH / 2);
    world.addBody(shelf);
    this.shelfBody = shelf;

    // Kinematic fever bumpers
    const mkBumper = (s: number) => {
      const b = new CANNON.Body({
        mass: 0,
        type: CANNON.Body.KINEMATIC,
        material: cm.wall,
        shape: new CANNON.Box(new CANNON.Vec3(0.08, TABLE.BUMPER_HALF_Y, TABLE.BUMPER_HALF_Z)),
      });
      b.position.set(s * TABLE.BUMPER_X, TABLE.BUMPER_DOWN_Y, TABLE.BUMPER_CENTER_Z);
      world.addBody(b);
      return b;
    };
    this.bumperBodies = [mkBumper(-1), mkBumper(1)];

    world.addEventListener("preStep", this.onPreStep);

    this.freeSlots = COIN_TYPES.map((c) => {
      const arr: number[] = [];
      for (let i = c.capacity - 1; i >= 0; i -= 1) arr.push(i);
      return arr;
    });
  }

  private onPreStep = () => {
    const shelf = this.shelfBody;
    const world = this.world;
    if (!shelf || !world) return;
    this.simTime += FIXED_DT;
    // 超級推力 Super Push: the whole pusher cycle runs at double speed.
    const pushSpeed = this.superPushLeft > 0 ? SUPER_PUSH.SPEED : 1;
    this.pusherTime += FIXED_DT * pushSpeed;
    const t = this.pusherTime;
    const c0 = pusherFrontZ(t) - TABLE.PUSHER_DEPTH / 2;
    const c1 = pusherFrontZ(t + FIXED_DT * pushSpeed) - TABLE.PUSHER_DEPTH / 2;
    shelf.position.z = c0;
    shelf.velocity.z = (c1 - c0) / FIXED_DT;

    const bumpers = this.bumperBodies;
    if (bumpers) {
      const target = this.fever.active ? TABLE.BUMPER_UP_Y : TABLE.BUMPER_DOWN_Y;
      const maxStep = 1.9 * FIXED_DT;
      for (const b of bumpers) {
        const oldY = b.position.y;
        const dy = Math.max(-maxStep, Math.min(maxStep, target - oldY));
        b.position.y = oldY + dy;
        b.velocity.y = dy / FIXED_DT;
      }
    }
  };

  /* ================================================================ */
  /* GL scene                                                          */
  /* ================================================================ */

  private initGL() {
    const canvas = this.canvas;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: this.quality === "high",
      alpha: false,
      stencil: false,
      powerPreference: "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = this.quality === "high";
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.info.autoReset = false;
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07030f);
    scene.fog = new THREE.FogExp2(0x0b0418, 0.024);
    this.scene = scene;

    const camera = new THREE.PerspectiveCamera(40, 1, 0.3, 90);
    this.camera = camera;

    const dbg = new URLSearchParams(window.location.search);
    this.dbgBloom = dbg.get("bloom") !== null ? Number(dbg.get("bloom")) : 1;
    this.dbgExposure = dbg.get("exp") !== null ? Number(dbg.get("exp")) : 1;
    const kit = buildMaterialKit();
    this.kit = kit;

    // Neon-tinted PMREM environment for metallic reflections on coins & chrome
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x05030c);
    const envGeo = new THREE.PlaneGeometry(1, 1);
    const envMats: THREE.Material[] = [];
    const addEnvPanel = (r: number, g: number, b: number, x: number, y: number, z: number, w: number, h: number, rx: number, ry: number) => {
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide });
      envMats.push(m);
      const mesh = new THREE.Mesh(envGeo, m);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rx, ry, 0);
      mesh.scale.set(w, h, 1);
      envScene.add(mesh);
    };
    addEnvPanel(1.1, 1.0, 0.9, 0, 6, 0, 9, 9, Math.PI / 2, 0); // warm overhead
    addEnvPanel(0.95, 0.16, 0.85, -7, 2, 0, 8, 6, 0, Math.PI / 2); // magenta left
    addEnvPanel(0.16, 0.85, 0.95, 7, 2, 0, 8, 6, 0, -Math.PI / 2); // cyan right
    addEnvPanel(0.8, 0.6, 0.2, 0, 1, 8, 6, 4, 0, Math.PI); // gold front
    addEnvPanel(0.14, 0.08, 0.32, 0, 0, -8, 10, 4, 0, 0); // dim purple back
    const envRT = pmrem.fromScene(envScene, 0.035);
    this.envRT = envRT;
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.75;
    envGeo.dispose();
    for (const m of envMats) m.dispose();
    pmrem.dispose();

    this.cabinet = buildCabinet(scene, kit, this.quality, this.models);
    this.prizeKit = buildPrizeKit(this.models);
    this.bonusKit = buildBonusKit(this.models);
    scene.add(this.bonusKit.gate);
    // Swap in Sculta GLB models whenever they finish loading (procedural meshes stay until then).
    this.models.preload();
    for (const [kind, id] of Object.entries(PRIZE_MODEL_MAP) as Array<[PrizeId, ModelId]>) {
      this.models.whenReady(id, () => this.rebuildPrizeKind(kind));
    }
    this.models.whenReady("gold-bullion", () => this.rebuildBullionMeshes());
    this.post = buildPost(renderer, scene, camera, { quality: this.quality, width: 2, height: 2 });

    // coin instanced meshes
    this.coinMeshes = COIN_TYPES.map((def, i) => {
      const mesh = new THREE.InstancedMesh(kit.coin[i].geometry, kit.coin[i].material, def.capacity);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const m = new THREE.Matrix4();
      m.compose(new THREE.Vector3(0, -100, 0), new THREE.Quaternion(), this.tmpZero);
      for (let s = 0; s < def.capacity; s += 1) mesh.setMatrixAt(s, m);
      mesh.instanceMatrix.needsUpdate = true;
      scene.add(mesh);
      return mesh;
    });

    // re-create prize meshes for any active prizes after a context restore
    for (const p of this.activePrizes) {
      if (p.active && !p.mesh) {
        p.mesh = this.prizeKit.build(p.kind);
        scene.add(p.mesh);
      }
    }
    for (const c of this.capsules) {
      if (c.active && !c.mesh) {
        c.mesh = this.bonusKit.buildCapsule();
        scene.add(c.mesh);
      }
    }
    for (const b of this.bullions) {
      if (b.active && !b.mesh) {
        b.mesh = this.bonusKit.buildBullion();
        scene.add(b.mesh);
      }
    }

    this.resize();
    for (const c of this.activeCoins) this.writeCoinMatrix(c);
    for (const p of this.activePrizes) this.syncPrizeMesh(p);
    for (const c of this.capsules) this.syncBonusMesh(c);
    for (const b of this.bullions) this.syncBonusMesh(b);
  }

  private teardownGL() {
    const scene = this.scene;
    if (scene) {
      for (const p of this.activePrizes) {
        if (p.mesh) {
          scene.remove(p.mesh);
          p.mesh = null;
        }
      }
      for (const c of this.capsules) {
        if (c.mesh) {
          scene.remove(c.mesh);
          c.mesh = null;
        }
      }
      for (const b of this.bullions) {
        if (b.mesh) {
          scene.remove(b.mesh);
          b.mesh = null;
        }
      }
      if (this.bonusKit) scene.remove(this.bonusKit.gate);
      for (const m of this.coinMeshes) {
        scene.remove(m);
        m.dispose();
      }
    }
    this.coinMeshes = [];
    this.cabinet?.dispose();
    this.post?.dispose();
    this.prizeKit?.dispose();
    this.bonusKit?.dispose();
    this.kit?.dispose();
    this.envRT?.dispose();
    this.renderer?.dispose();
    this.cabinet = null;
    this.post = null;
    this.prizeKit = null;
    this.bonusKit = null;
    this.kit = null;
    this.envRT = null;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
  }

  private resize = () => {
    if (!this.renderer || !this.camera || !this.post) return;
    const w = Math.max(2, this.canvas.clientWidth || window.innerWidth || 2);
    const h = Math.max(2, this.canvas.clientHeight || window.innerHeight || 2);
    this.cssW = w;
    this.cssH = h;
    const dpr = Math.min(window.devicePixelRatio || 1, this.quality === "low" ? 1 : 1.75);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.post.setSize(w * dpr, h * dpr);
    this.frameCamera(w / h);
  };

  private frameCamera(aspect: number) {
    const camera = this.camera;
    if (!camera) return;
    let fov = 42;
    let dist = 10.6;
    const baseTan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const halfW = dist * baseTan * aspect;
    const needHalfW = aspect < 0.6 ? 3.4 : aspect < 1.25 ? 4.5 : 4.95;
    if (halfW < needHalfW) {
      fov = aspect < 0.6 ? 46 : aspect < 1.25 ? 44 : 42;
      const tv = Math.tan(THREE.MathUtils.degToRad(fov / 2));
      dist = needHalfW / (tv * aspect);
    }
    this.baseFov = fov;
    const portrait = aspect < 0.6;
    this.baseTarget.set(0, 0.3, portrait ? 0.35 : 0.02);
    const dir = new THREE.Vector3(0, portrait ? 0.62 : 0.56, portrait ? 0.785 : 0.83).normalize();
    this.baseCamPos.copy(this.baseTarget).addScaledVector(dir, dist);
    camera.fov = fov;
    camera.aspect = aspect;
    camera.position.copy(this.baseCamPos);
    camera.lookAt(this.baseTarget);
    camera.updateProjectionMatrix();
  }

  /* ================================================================ */
  /* Entities                                                          */
  /* ================================================================ */

  private seed() {
    const rng = mulberry32(20261229);
    const { bed, shelf } = buildInitialCoins(rng);
    for (const c of bed) this.spawnCoin(c.typeIndex, c.x, c.y, c.z, c.yaw, "initial", 0, 0, 0);
    for (const c of shelf) this.spawnCoin(c.typeIndex, c.x, c.y, c.z, c.yaw, "initial", 0, 0, 0);

    const initialPrizes: Array<{ kind: PrizeId; x: number; z: number }> = [
      { kind: "bun", x: -1.32, z: 1.45 },
      { kind: "cat", x: 0.85, z: 1.3 },
      { kind: "milktea", x: 2.0, z: 1.75 },
    ];
    for (const p of initialPrizes) this.spawnPrize(p.kind, p.x, p.z, undefined, 0.12, 0);
    // v2.0.0: one neon gachapon capsule on the bed — push it off to spin the Lucky Wheel
    this.spawnCapsule(-2.3, 1.85);
  }

  private onCoinCollide = (e: { contact?: { getImpactVelocityAlongNormal(): number } }) => {
    const impact = Math.abs(e.contact?.getImpactVelocityAlongNormal() ?? 0);
    if (impact > 1.15) {
      this.audio.coinClink(Math.min(1, impact / 5.5));
    }
  };

  private onPrizeCollide = (e: { contact?: { getImpactVelocityAlongNormal(): number } }) => {
    const impact = Math.abs(e.contact?.getImpactVelocityAlongNormal() ?? 0);
    if (impact > 1.4) {
      this.audio.coinClink(Math.min(0.7, impact / 9));
    }
  };

  private spawnCoin(
    typeIndex: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    source: CoinEntity["source"],
    vx: number,
    vy: number,
    vz: number,
    special: CoinMode = "normal",
    specialValue?: number,
  ): CoinEntity | null {
    const world = this.world;
    if (!world) return null;
    const def = COIN_TYPES[typeIndex];
    const free = this.freeSlots[typeIndex];
    if (!free || free.length === 0) return null;
    const slot = free.pop()!;
    const modeDef = special === "normal" ? null : coinModeById(special);
    const scale = modeDef ? modeDef.radiusScale : 1;
    const massScale = modeDef ? modeDef.massScale : 1;
    let hx: number;
    let hy: number;
    let hz: number;
    if (modeDef) {
      const col = scaledCoinCollider(def.radius, scale);
      hx = col.hx;
      hy = col.hy;
      hz = col.hx;
    } else {
      [hx, hy, hz] = coinColliderHalf(def);
    }
    const value = specialValue ?? (modeDef && modeDef.value > 0 ? modeDef.value : def.value);
    const body = new CANNON.Body({
      mass: def.mass * massScale,
      material: this.cm.coin,
      shape: new CANNON.Box(new CANNON.Vec3(hx, hy, hz)),
      position: new CANNON.Vec3(x, y, z),
      linearDamping: 0.015,
      angularDamping: 0.38,
      allowSleep: false,
    });
    body.quaternion.setFromEuler(0, yaw, 0);
    body.velocity.set(vx, vy, vz);
    body.addEventListener("collide", this.onCoinCollide);
    world.addBody(body);

    const entity: CoinEntity = {
      id: this.nextEntityId++,
      typeIndex,
      slot,
      body,
      state: "live",
      slotChecked: false,
      gateChecked: false,
      slotHitFlag: false,
      source,
      special,
      scale,
      value,
      impacted: false,
      bornY: y,
      stateAt: this.simTime,
      bornAt: this.simTime,
      active: true,
    };
    this.activeCoins.push(entity);
    this.writeCoinMatrix(entity);
    return entity;
  }

  private writeCoinMatrix(e: CoinEntity) {
    const mesh = this.coinMeshes[e.typeIndex];
    if (!mesh) return;
    const p = e.body.position;
    const q = e.body.quaternion;
    this.tmpPos.set(p.x, p.y, p.z);
    this.tmpQuat.set(q.x, q.y, q.z, q.w);
    this.tmpOne.set(e.scale, e.scale, e.scale);
    this.tmpMat.compose(this.tmpPos, this.tmpQuat, this.tmpOne);
    mesh.setMatrixAt(e.slot, this.tmpMat);
    mesh.instanceMatrix.needsUpdate = true;
  }

  private hideCoinSlot(e: CoinEntity) {
    const mesh = this.coinMeshes[e.typeIndex];
    if (!mesh) return;
    this.tmpMat.compose(this.tmpPos.set(0, -50, 0), this.tmpQuat.identity(), this.tmpZero);
    mesh.setMatrixAt(e.slot, this.tmpMat);
    mesh.instanceMatrix.needsUpdate = true;
  }

  private deactivateCoin(e: CoinEntity, index: number) {
    e.active = false;
    this.world?.removeBody(e.body);
    this.hideCoinSlot(e);
    this.freeSlots[e.typeIndex].push(e.slot);
    this.activeCoins.splice(index, 1);
    if (this.lastCoin === e) this.lastCoin = null;
  }

  private spawnPrize(kind: PrizeId, x: number, z: number, yOverride?: number, lift = 0, vy = 0): PrizeEntity | null {
    const world = this.world;
    if (!world) return null;
    if (this.activePrizes.length >= TABLE.MAX_PRIZES) return null;
    const def = prizeById(kind);
    const y = yOverride ?? def.half[1] + lift;
    const body = new CANNON.Body({
      mass: def.mass,
      material: this.cm.prize,
      shape: new CANNON.Box(new CANNON.Vec3(def.half[0], def.half[1], def.half[2])),
      position: new CANNON.Vec3(x, y, z),
      linearDamping: 0.08,
      angularDamping: 0.55,
      allowSleep: false,
    });
    body.quaternion.setFromEuler(0, (this.rngRuntime() - 0.5) * 0.9, 0);
    body.velocity.set(0, vy, 0);
    body.addEventListener("collide", this.onPrizeCollide);
    world.addBody(body);

    const mesh = this.prizeKit && this.scene ? this.prizeKit.build(kind) : null;
    if (mesh && this.scene) this.scene.add(mesh);
    const entity: PrizeEntity = {
      id: this.nextEntityId++,
      kind,
      body,
      mesh,
      state: "live",
      stateAt: this.simTime,
      active: true,
    };
    this.activePrizes.push(entity);
    this.syncPrizeMesh(entity);
    return entity;
  }

  private syncPrizeMesh(p: PrizeEntity) {
    if (!p.mesh) return;
    const pos = p.body.position;
    const q = p.body.quaternion;
    p.mesh.position.set(pos.x, pos.y, pos.z);
    p.mesh.quaternion.set(q.x, q.y, q.z, q.w);
  }

  /** v2.1.0: rebuild live prize meshes of `kind` once its Sculta .glb template has loaded. */
  private rebuildPrizeKind(kind: PrizeId) {
    const scene = this.scene;
    const prizeKit = this.prizeKit;
    if (!scene || !prizeKit) return;
    for (const p of this.activePrizes) {
      if (p.kind !== kind || !p.mesh) continue;
      scene.remove(p.mesh);
      p.mesh = prizeKit.build(kind);
      scene.add(p.mesh);
      this.syncPrizeMesh(p);
    }
  }

  /** v2.1.0: swap any in-flight $50 bullion onto the Sculta gold-bullion.glb mesh. */
  private rebuildBullionMeshes() {
    const scene = this.scene;
    const bonusKit = this.bonusKit;
    if (!scene || !bonusKit) return;
    for (const b of this.bullions) {
      if (!b.mesh) continue;
      scene.remove(b.mesh);
      b.mesh = bonusKit.buildBullion();
      scene.add(b.mesh);
      this.syncBonusMesh(b);
    }
  }

  private deactivatePrize(p: PrizeEntity, index: number) {
    p.active = false;
    this.world?.removeBody(p.body);
    if (p.mesh && this.scene) this.scene.remove(p.mesh);
    p.mesh = null;
    this.activePrizes.splice(index, 1);
  }

  /* ---------------- v2.0.0 bonus entities: capsule + bullion ---------------- */

  private countLiveCapsules(): number {
    let n = 0;
    for (const c of this.capsules) if (c.state === "live") n += 1;
    return n;
  }

  private spawnCapsule(x: number, z: number, y = 0.21, vy = 0): CapsuleEntity | null {
    const world = this.world;
    if (!world) return null;
    if (this.countLiveCapsules() >= JACKPOT.MAX_CAPSULES) return null;
    const body = new CANNON.Body({
      mass: 1.25,
      material: this.cm.prize,
      shape: new CANNON.Box(new CANNON.Vec3(CAPSULE_HALF, CAPSULE_HALF, CAPSULE_HALF)),
      position: new CANNON.Vec3(x, y, z),
      linearDamping: 0.06,
      angularDamping: 0.5,
      allowSleep: false,
    });
    body.quaternion.setFromEuler(0, this.rngRuntime() * Math.PI * 2, 0);
    body.velocity.set(0, vy, 0);
    body.addEventListener("collide", this.onPrizeCollide);
    world.addBody(body);
    const mesh = this.bonusKit && this.scene ? this.bonusKit.buildCapsule() : null;
    if (mesh && this.scene) this.scene.add(mesh);
    const entity: CapsuleEntity = { id: this.nextEntityId++, body, mesh, state: "live", stateAt: this.simTime, active: true };
    this.capsules.push(entity);
    this.syncBonusMesh(entity);
    return entity;
  }

  private deactivateCapsule(c: CapsuleEntity, index: number) {
    c.active = false;
    this.world?.removeBody(c.body);
    if (c.mesh && this.scene) this.scene.remove(c.mesh);
    c.mesh = null;
    this.capsules.splice(index, 1);
  }

  private spawnBullion(px?: number, py = 2.6, pz = 1.95): BullionEntity | null {
    const world = this.world;
    if (!world) return null;
    let live = 0;
    for (const b of this.bullions) if (b.state === "live") live += 1;
    if (live >= LUCKY.BULLION_MAX) return null;
    const half = LUCKY.BULLION_HALF;
    const x = px ?? (this.rngRuntime() * 2 - 1) * 1.5;
    // The bullion uses the COIN contact material (low bed/coin friction) so it
    // slides with the pile like a giant heavy coin and shoves the wave forward.
    const body = new CANNON.Body({
      mass: LUCKY.BULLION_MASS,
      material: this.cm.coin,
      shape: new CANNON.Box(new CANNON.Vec3(half[0], half[1], half[2])),
      position: new CANNON.Vec3(x, py, pz),
      linearDamping: 0.015,
      angularDamping: 0.5,
      allowSleep: false,
    });
    body.velocity.set(0, -2.2, 0);
    body.addEventListener("collide", this.onPrizeCollide);
    world.addBody(body);
    const mesh = this.bonusKit && this.scene ? this.bonusKit.buildBullion() : null;
    if (mesh && this.scene) this.scene.add(mesh);
    const entity: BullionEntity = { id: this.nextEntityId++, body, mesh, state: "live", stateAt: this.simTime, active: true };
    this.bullions.push(entity);
    this.syncBonusMesh(entity);
    return entity;
  }

  private deactivateBullion(b: BullionEntity, index: number) {
    b.active = false;
    this.world?.removeBody(b.body);
    if (b.mesh && this.scene) this.scene.remove(b.mesh);
    b.mesh = null;
    this.bullions.splice(index, 1);
  }

  private syncBonusMesh(e: CapsuleEntity | BullionEntity) {
    if (!e.mesh) return;
    const pos = e.body.position;
    const q = e.body.quaternion;
    e.mesh.position.set(pos.x, pos.y, pos.z);
    e.mesh.quaternion.set(q.x, q.y, q.z, q.w);
  }

  /* ================================================================ */
  /* Gameplay actions                                                  */
  /* ================================================================ */

  private addScore(n: number) {
    this.save.score += n;
    if (this.save.score > this.save.bestScore) this.save.bestScore = this.save.score;
    this.dirtySave = true;
  }

  private project(x: number, y: number, z: number): { sx: number; sy: number } {
    const camera = this.camera;
    if (!camera) return { sx: this.cssW / 2, sy: this.cssH / 2 };
    const v = new THREE.Vector3(x, y, z).project(camera);
    return { sx: (v.x * 0.5 + 0.5) * this.cssW, sy: (-v.y * 0.5 + 0.5) * this.cssH };
  }

  private emit(evt: GameEvent) {
    this.onEvent(evt);
  }

  private flushSave() {
    writeSave(this.save);
    this.dirtySave = false;
    this.lastSaveAt = this.time;
  }

  private pickDropType(): number {
    const first = COIN_TYPES.indexOf(pickCoinType(this.rngRuntime()));
    if (this.freeSlots[first].length > 0) return first;
    for (let i = 0; i < COIN_TYPES.length; i += 1) {
      if (this.freeSlots[i].length > 0) return i;
    }
    return -1;
  }

  canDrop(): boolean {
    return this.running && this.dropCooldown <= 0 && this.shake.lock <= 0;
  }

  /** Current coin positions (diagnostics / tests). */
  debugCoins(): Array<{ x: number; y: number; z: number }> {
    return this.activeCoins.filter((c) => c.state === "live").map((c) => ({ x: Math.round(c.body.position.x * 100) / 100, y: Math.round(c.body.position.y * 100) / 100, z: Math.round(c.body.position.z * 100) / 100 }));
  }

  /** Bonus entity positions (capsules + bullion) for diagnostics / tests. */
  debugBonus(): Array<{ kind: "capsule" | "bullion"; x: number; y: number; z: number; state: string }> {
    const out: Array<{ kind: "capsule" | "bullion"; x: number; y: number; z: number; state: string }> = [];
    for (const c of this.capsules) out.push({ kind: "capsule", x: Math.round(c.body.position.x * 100) / 100, y: Math.round(c.body.position.y * 100) / 100, z: Math.round(c.body.position.z * 100) / 100, state: c.state });
    for (const b of this.bullions) out.push({ kind: "bullion", x: Math.round(b.body.position.x * 100) / 100, y: Math.round(b.body.position.y * 100) / 100, z: Math.round(b.body.position.z * 100) / 100, state: b.state });
    return out;
  }

  /** Deterministically advance the simulation without waiting on real-time frames (tests / automation). */
  advance(seconds: number): void {
    if (!this.running) return;
    const total = Math.max(0, Math.min(seconds, 60));
    const steps = Math.max(1, Math.min(600, Math.ceil(total / 0.03)));
    const dt = total / steps;
    for (let i = 0; i < steps; i += 1) this.update(dt);
  }

  /** Drop a coin at world x (clamped to the chute range). Uses the selected special coin mode when ready. */
  dropAt(x: number): boolean {
    const ax = clampAim(x);
    this.aimX = ax;
    if (!this.canDrop()) return false;

    // Special mode on cooldown / not enough coins for its cost falls back to a normal coin.
    let mode: CoinMode = this.coinMode;
    if (mode !== "normal") {
      const wanted = coinModeById(mode);
      if (!canUseMode(wanted, this.modeCooldowns[mode], this.save.coins)) mode = "normal";
    }
    const modeDef = coinModeById(mode);
    if (this.save.coins < modeDef.cost) {
      this.emit({ type: "notice", text: "唔夠金幣！撳「補幣 +30」或者用普通港幣" });
      return false;
    }

    const spawned: CoinEntity[] = [];
    if (mode === "spread") {
      for (const off of spreadOffsets(modeDef)) {
        const typeIndex = this.pickDropType();
        if (typeIndex < 0) break;
        const tx = clampAim(ax + off);
        const c = this.spawnCoin(
          typeIndex,
          tx,
          TABLE.CHUTE_Y,
          TABLE.CHUTE_Z,
          this.rngRuntime() * Math.PI * 2,
          "player",
          Math.sign(off) * 0.8,
          -1.0,
          0,
          "normal",
        );
        if (c) {
          c.body.angularVelocity.set((this.rngRuntime() - 0.5) * 1.5, this.rngRuntime() * 2, (this.rngRuntime() - 0.5) * 1.5);
          spawned.push(c);
        }
      }
      if (spawned.length === 0) {
        this.emit({ type: "full" });
        return false;
      }
    } else {
      const typeIndex = mode === "normal" ? this.pickDropType() : modeDef.baseTypeIndex;
      if (typeIndex < 0 || this.freeSlots[typeIndex].length === 0) {
        this.emit({ type: "full" });
        return false;
      }
      const jitter = mode === "normal" ? (this.rngRuntime() * 2 - 1) * TABLE.SPAWN_DRIFT : 0;
      const value = mode === "normal" ? undefined : modeDef.value;
      const coin = this.spawnCoin(
        typeIndex,
        ax + jitter,
        TABLE.CHUTE_Y,
        TABLE.CHUTE_Z,
        this.rngRuntime() * Math.PI * 2,
        "player",
        0,
        -1.0,
        0,
        mode,
        value,
      );
      if (!coin) {
        this.emit({ type: "full" });
        return false;
      }
      coin.body.angularVelocity.set((this.rngRuntime() - 0.5) * 1.5, this.rngRuntime() * 2, (this.rngRuntime() - 0.5) * 1.5);
      spawned.push(coin);
    }

    const n = spawned.length;
    this.dropCooldown = TABLE.DROP_INTERVAL;
    this.save.coins -= modeDef.cost;
    this.save.totalDrops += n;
    this.drops += n;
    this.modeDrops[mode] += 1;
    if (modeDef.cooldown > 0) this.modeCooldowns[mode] = modeDef.cooldown;
    const last = spawned[spawned.length - 1];
    this.lastCoin = last;
    this.lastDropInfo = {
      x: last.body.position.x,
      type: COIN_TYPES[last.typeIndex].id,
      z: last.body.position.z,
      y: last.body.position.y,
      mode,
    };
    this.dirtySave = true;
    if (mode === "heavy") this.audio.heavyDrop();
    else if (mode === "mega") this.audio.megaDrop();
    else if (mode === "spread") this.audio.spreadDrop();
    else this.audio.drop();
    return true;
  }

  /** Select the special coin mode used by the next drop (1-4 on the keyboard). */
  setCoinMode(mode: CoinMode): CoinMode {
    if (mode !== "normal" && mode !== "heavy" && mode !== "spread" && mode !== "mega") return this.coinMode;
    this.coinMode = mode;
    this.audio.ui();
    this.emit({ type: "coinMode", mode });
    return this.coinMode;
  }

  /**
   * 轉轉幸運輪: spin the Lucky Wheel and apply the outcome.
   * `forced` is used by tests / `?lucky=` QA override; normal play rolls the weighted wheel.
   */
  triggerLuckySpin(source: "capsule" | "gate" | "manual" = "manual", forced?: LuckyOutcome | null): LuckyOutcome | null {
    if (!this.running) return null;
    const outcome = forced ?? this.luckyOverride ?? spinLuckyWheel(this.rngRuntime());
    const def = luckyOutcomeById(outcome);
    this.lastLucky = outcome;
    this.save.luckySpins += 1;
    this.dirtySave = true;
    let detail = def.detail;
    let coins = 0;
    let score = 0;
    switch (outcome) {
      case "bullion":
        this.spawnBullion();
        break;
      case "rain": {
        const n = this.spawnLuckyRain();
        detail = `${n} 個免費金幣由天而降！`;
        break;
      }
      case "superPush":
        this.superPushLeft = SUPER_PUSH.DURATION;
        this.emit({ type: "superPush", seconds: SUPER_PUSH.DURATION });
        break;
      case "fever50": {
        if (this.fever.active) {
          // Never extend a running Fever (keeps the 9s timer deterministic) — pay a bonus instead.
          score = LUCKY.FEVER_ACTIVE_SCORE;
          coins = LUCKY.FEVER_ACTIVE_COINS;
          this.addScore(score);
          this.save.coins += coins;
          detail = `Fever 進行中：加碼 +${score} 分 +${coins} 金幣！`;
        } else {
          const step = addFeverMeter(this.fever, LUCKY.FEVER_METER);
          this.fever = step.state;
          if (step.started) this.startFever();
          else detail = `Fever 能量 +${LUCKY.FEVER_METER}%！`;
        }
        break;
      }
    }
    this.flash = Math.max(this.flash, 0.5);
    this.trauma = Math.max(this.trauma, 0.25);
    this.audio.luckySpin();
    const s = this.project(0, 1.7, 0.1);
    this.emit({ type: "luckySpin", outcome, source, sx: s.sx, sy: s.sy });
    this.emit({ type: "luckyAward", outcome, detail, coins, score });
    return outcome;
  }

  private spawnLuckyRain(): number {
    let n = 0;
    for (let i = 0; i < LUCKY.RAIN_COUNT; i += 1) {
      const typeIndex = this.pickDropType();
      if (typeIndex < 0) break;
      const x = (this.rngRuntime() * 2 - 1) * 2.6;
      const z = 0.35 + this.rngRuntime() * 0.85;
      const c = this.spawnCoin(
        typeIndex,
        x,
        2.75 + this.rngRuntime() * 0.4,
        z,
        this.rngRuntime() * Math.PI * 2,
        "bonus",
        (this.rngRuntime() - 0.5) * 0.5,
        -2.4,
        0,
      );
      if (c) {
        n += 1;
        c.body.angularVelocity.set((this.rngRuntime() - 0.5) * 2, this.rngRuntime() * 2, (this.rngRuntime() - 0.5) * 2);
      }
    }
    return n;
  }

  setAim(x: number) {
    this.aimX = clampAim(x);
  }

  /** Convert a pointer position (client px) to an aim x on the playfield. */
  aimFromClient(clientX: number, clientY: number): number {
    const camera = this.camera;
    if (!camera) return this.aimX;
    const rect = this.canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
    this.raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
    const hit = this.raycaster.ray.intersectPlane(this.aimPlane, this.tmpPos);
    const x = hit ? hit.x : nx * 3.1;
    this.aimX = clampAim(x);
    return this.aimX;
  }

  shakeCabinet(): { allowed: boolean; tilted: boolean } {
    if (!this.running) return { allowed: false, tilted: false };
    const res = attemptShake(this.shake);
    if (!res.allowed) return { allowed: false, tilted: false };
    this.shake = res.state;
    const rng = this.rngRuntime;
    const apply = (body: CANNON.Body) => {
      const m = body.mass;
      const dvx = (rng() - 0.5) * 0.34;
      const dvy = 0.12 + rng() * 0.24;
      const dvz = 0.3 + rng() * 0.5;
      body.applyImpulse(new CANNON.Vec3(dvx * m, dvy * m, dvz * m), new CANNON.Vec3((rng() - 0.5) * 0.16, 0.03, (rng() - 0.5) * 0.16));
    };
    for (const c of this.activeCoins) if (c.state === "live") apply(c.body);
    for (const p of this.activePrizes) if (p.state === "live") apply(p.body);
    this.trauma = Math.max(this.trauma, 0.6);
    this.flash = Math.max(this.flash, 0.12);
    this.audio.shake();
    this.emit({ type: "shake", tilted: res.tilted });
    if (res.tilted) {
      this.audio.tilt();
      this.flash = Math.max(this.flash, 0.45);
      this.emit({ type: "tilt" });
    }
    return { allowed: true, tilted: res.tilted };
  }

  toggleAutoDrop(): boolean {
    this.autoDrop = !this.autoDrop;
    this.autoAccum = TABLE.AUTO_DROP_INTERVAL - 0.05;
    this.audio.ui();
    return this.autoDrop;
  }

  refill(): number {
    if (this.save.coins > SCORE.REFILL_THRESHOLD) return 0;
    this.save.coins += SCORE.REFILL_AMOUNT;
    this.dirtySave = true;
    this.audio.ui();
    this.emit({ type: "refill", amount: SCORE.REFILL_AMOUNT });
    return SCORE.REFILL_AMOUNT;
  }

  setMuted(muted: boolean) {
    this.save.muted = muted;
    this.audio.setMuted(muted);
    this.dirtySave = true;
  }

  unlockAudio() {
    this.audio.unlock();
    this.audio.setMuted(this.save.muted);
  }

  resetSave() {
    const muted = this.save.muted;
    clearSave();
    this.save = defaultSave();
    this.save.muted = muted;
    this.dirtySave = false;
    writeSave(this.save);
    // reset v2.0.0 runtime state too
    this.cascade = createCascadeState();
    this.mission = createMissionState(0, 0);
    this.coinMode = "normal";
    this.modeCooldowns = createModeCooldowns();
    this.modeDrops = createModeDrops();
    this.lastLucky = null;
    this.bullionWon = 0;
    this.superPushLeft = 0;
    this.megaImpacts = 0;
    this.jackpotCooldown = 0;
    this.capsuleRestock = 0;
    this.lastWin = null;
    while (this.capsules.length > 0) this.deactivateCapsule(this.capsules[this.capsules.length - 1], this.capsules.length - 1);
    while (this.bullions.length > 0) this.deactivateBullion(this.bullions[this.bullions.length - 1], this.bullions.length - 1);
    this.spawnCapsule(-2.3, 1.85);
  }

  /* ================================================================ */
  /* Triggers                                                          */
  /* ================================================================ */

  private onSlotHit(coin: CoinEntity) {
    const feverNow = this.fever.active;
    const r = slotReward(feverNow);
    this.addScore(r.score);
    this.save.coins += r.bonusCoins;
    this.slotHits += 1;
    this.dirtySave = true;
    this.audio.slotHit();
    this.flash = Math.max(this.flash, 0.3);
    this.trauma = Math.max(this.trauma, 0.12);
    const p = coin.body.position;
    const s = this.project(p.x, p.y, p.z);
    this.emit({ type: "slotHit", score: r.score, meter: this.fever.meter, fever: feverNow, sx: s.sx, sy: s.sy });
    if (!feverNow) {
      const step = addFeverMeter(this.fever, r.meterGain);
      this.fever = step.state;
      this.recordMission({ kind: "slotHit" });
      if (step.started) this.startFever();
    }
  }

  private startFever() {
    this.feverShowerLeft = FEVER.SHOWER_COUNT;
    this.feverShowerTimer = 0.12;
    this.feverShowerSpawned = 0;
    this.save.feverCount = this.fever.count;
    this.dirtySave = true;
    this.flash = Math.max(this.flash, 0.85);
    this.trauma = Math.max(this.trauma, 0.4);
    this.audio.feverStart();
    this.emit({ type: "feverStart" });
    this.recordMission({ kind: "feverStart" });
  }

  private onFeverEnd() {
    this.audio.feverEnd();
    this.emit({ type: "feverEnd" });
  }

  private onCoinWon(coin: CoinEntity) {
    coin.state = "scored";
    coin.stateAt = this.simTime;
    // gentle tip over the front edge so the payout reads as a real tumble
    const b = coin.body;
    b.applyImpulse(new CANNON.Vec3(0, -0.2 * b.mass, 0.55 * b.mass), new CANNON.Vec3(0, 0.02, 0.12));
    const value = coin.value;
    const feverNow = this.fever.active;
    const base = coinScore(value, feverNow);
    // Cascade 連擊: consecutive tray drops inside the 2.2s window escalate ×2..×5.
    const casc = registerCascadeWin(this.cascade);
    this.cascade = casc.state;
    if (casc.state.best > this.save.bestCascade) {
      this.save.bestCascade = casc.state.best;
      this.dirtySave = true;
    }
    const gained = cascadeScore(base, casc.mult);
    this.addScore(gained);
    this.save.coins += value;
    this.save.totalWon += 1;
    this.won += 1;
    this.dirtySave = true;
    this.lastWin = { value, score: gained, mult: casc.mult, cascade: casc.count };
    this.audio.coinWin(value);
    this.trauma = Math.max(this.trauma, 0.07 + value * 0.012);
    this.flash = Math.max(this.flash, 0.1);
    const p = coin.body.position;
    const s = this.project(p.x, p.y + 0.1, p.z);
    this.emit({ type: "coinWon", value, score: gained, sx: s.sx, sy: s.sy, fever: feverNow, mult: casc.mult, cascade: casc.count });
    if (casc.count >= 2) {
      this.audio.cascade(casc.count);
      this.trauma = Math.max(this.trauma, 0.16);
      this.flash = Math.max(this.flash, 0.18);
      this.emit({ type: "cascade", count: casc.count, mult: casc.mult, sx: s.sx, sy: s.sy });
      this.recordMission({ kind: "cascade", count: casc.count });
    }
    this.updateRank();
  }

  private onCoinLost(coin: CoinEntity) {
    coin.state = "lost";
    coin.stateAt = this.simTime;
    this.lost += 1;
    this.audio.gutter();
    this.trauma = Math.max(this.trauma, 0.1);
    const p = coin.body.position;
    const s = this.project(clampAim(p.x), 0, 2.6);
    this.emit({ type: "gutter", sx: s.sx, sy: s.sy });
  }

  private onPrizeWon(p: PrizeEntity) {
    p.state = "scored";
    p.stateAt = this.simTime;
    p.body.applyImpulse(new CANNON.Vec3(0, -0.2 * p.body.mass, 0.7 * p.body.mass), new CANNON.Vec3(0, 0.05, 0.1));
    const def = prizeById(p.kind);
    const feverNow = this.fever.active;
    const gained = prizeScore(def, feverNow);
    this.addScore(gained);
    this.save.coins += def.bonusCoins;
    this.save.collected[def.id] = (this.save.collected[def.id] ?? 0) + 1;
    this.dirtySave = true;
    const idx = PRIZE_CATALOG.findIndex((c) => c.id === def.id);
    this.audio.prize(idx);
    this.flash = Math.max(this.flash, 0.55);
    this.trauma = Math.max(this.trauma, 0.32);
    const pos = p.body.position;
    const s = this.project(pos.x, pos.y + 0.25, pos.z);
    this.emit({ type: "prizeWon", prize: def.id, name: def.name, emoji: def.emoji, score: gained, coins: def.bonusCoins, sx: s.sx, sy: s.sy });
    this.recordMission({ kind: "prizeWon" });
    if (this.countFieldPrizes() < TABLE.FIELD_PRIZES && this.restockTimer <= 0) this.restockTimer = SCORE.RESPAWN_DELAY;
  }

  private onPrizeLost(p: PrizeEntity) {
    p.state = "lost";
    p.stateAt = this.simTime;
    const def = prizeById(p.kind);
    this.audio.gutter();
    this.trauma = Math.max(this.trauma, 0.18);
    this.emit({ type: "prizeLost", name: def.name, emoji: def.emoji });
    if (this.countFieldPrizes() < TABLE.FIELD_PRIZES && this.restockTimer <= 0) this.restockTimer = SCORE.RESPAWN_DELAY;
  }

  private countFieldPrizes(): number {
    let n = 0;
    for (const p of this.activePrizes) if (p.state === "live") n += 1;
    return n;
  }

  /* ---------------- v2.0.0 triggers ---------------- */

  private recordMission(evt: MissionEvent) {
    const step = recordMissionEvent(this.mission, evt);
    if (!step.completed) {
      if (step.changed) {
        this.mission = step.state;
        const def = currentMission(this.mission);
        this.emit({ type: "missionProgress", id: def.id, name: def.name, progress: this.mission.progress, target: def.target });
      }
      return;
    }
    const done = step.completedDef!;
    this.mission = step.state;
    this.save.missionIndex = step.state.index;
    this.save.missionsDone = step.state.done;
    this.save.coins += step.reward;
    this.dirtySave = true;
    this.flash = Math.max(this.flash, 0.25);
    this.audio.missionComplete();
    this.emit({
      type: "missionComplete",
      id: done.id,
      name: done.name,
      reward: step.reward,
      nextName: step.next.name,
      nextEmoji: step.next.emoji,
      nextTarget: step.next.target,
    });
  }

  private updateRank() {
    const idx = rankIndexFor(this.save.totalWon);
    if (idx > this.save.rankIndex) {
      this.save.rankIndex = Math.min(ARCADE_RANKS.length - 1, idx);
      const r = ARCADE_RANKS[this.save.rankIndex];
      this.dirtySave = true;
      this.flash = Math.max(this.flash, 0.4);
      this.audio.rankUp();
      this.emit({ type: "rankUp", index: this.save.rankIndex, name: r.name, emoji: r.emoji });
    }
  }

  private onCapsuleWon(c: CapsuleEntity) {
    c.state = "scored";
    c.stateAt = this.simTime;
    const b = c.body;
    b.applyImpulse(new CANNON.Vec3(0, -0.15 * b.mass, 0.6 * b.mass), new CANNON.Vec3(0, 0.03, 0.1));
    this.triggerLuckySpin("capsule");
    if (this.countLiveCapsules() < JACKPOT.MAX_CAPSULES && this.capsuleRestock <= 0) this.capsuleRestock = JACKPOT.CAPSULE_RESTOCK;
  }

  private onCapsuleLost(c: CapsuleEntity) {
    c.state = "lost";
    c.stateAt = this.simTime;
    this.audio.gutter();
    this.emit({ type: "notice", text: "🎰 扭蛋跌落坑…好快會再補一個" });
    if (this.countLiveCapsules() < JACKPOT.MAX_CAPSULES && this.capsuleRestock <= 0) this.capsuleRestock = JACKPOT.CAPSULE_RESTOCK;
  }

  private restockCapsule() {
    // Drop it further back from the front edge so a fresh capsule cannot slide off by itself.
    const x = (this.rngRuntime() * 2 - 1) * 1.7;
    const spawned = this.spawnCapsule(x, 1.12, 1.45, -1.2);
    if (spawned) {
      this.audio.restock();
      this.emit({ type: "notice", text: "🎰 新扭蛋上架！推佢落「獎品出口」轉幸運輪" });
    } else {
      this.capsuleRestock = 0.8;
    }
  }

  private onBullionWon(b: BullionEntity) {
    b.state = "scored";
    b.stateAt = this.simTime;
    const body = b.body;
    body.applyImpulse(new CANNON.Vec3(0, -0.15 * body.mass, 0.6 * body.mass), new CANNON.Vec3(0, 0.04, 0.1));
    const value = LUCKY.BULLION_VALUE;
    const feverNow = this.fever.active;
    const gained = coinScore(value, feverNow);
    this.addScore(gained);
    this.save.coins += value;
    this.save.totalWon += LUCKY.BULLION_RANK_COINS;
    this.save.bullionWon += 1;
    this.bullionWon += 1;
    this.won += 1;
    this.dirtySave = true;
    this.audio.bullion();
    this.flash = Math.max(this.flash, 0.7);
    this.trauma = Math.max(this.trauma, 0.45);
    const p = body.position;
    const s = this.project(p.x, p.y + 0.2, p.z);
    this.emit({ type: "bullionWon", value, score: gained, sx: s.sx, sy: s.sy });
    this.updateRank();
  }

  private onBullionLost(b: BullionEntity) {
    b.state = "lost";
    b.stateAt = this.simTime;
    this.audio.gutter();
    this.emit({ type: "bullionLost" });
  }

  private onMegaImpact(coin: CoinEntity) {
    this.megaImpacts += 1;
    const px = coin.body.position.x;
    const pz = coin.body.position.z;
    const r2 = MEGA_IMPACT_RADIUS * MEGA_IMPACT_RADIUS;
    for (const c of this.activeCoins) {
      if (c === coin || c.state !== "live") continue;
      const dx = c.body.position.x - px;
      const dz = c.body.position.z - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 > r2) continue;
      const d = Math.sqrt(d2);
      const k = 1 - d / MEGA_IMPACT_RADIUS;
      const inv = d > 1e-3 ? 1 / d : 0;
      const m = c.body.mass;
      c.body.applyImpulse(new CANNON.Vec3(dx * inv * 2.4 * k * m, 0.55 * k * m, dz * inv * 2.4 * k * m + 0.7 * k * m), new CANNON.Vec3(0, 0.04, 0));
    }
    for (const p of this.activePrizes) {
      if (p.state !== "live") continue;
      const dx = p.body.position.x - px;
      const dz = p.body.position.z - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 > r2) continue;
      const d = Math.sqrt(d2);
      const k = 1 - d / MEGA_IMPACT_RADIUS;
      const inv = d > 1e-3 ? 1 / d : 0;
      const m = p.body.mass;
      p.body.applyImpulse(new CANNON.Vec3(dx * inv * 1.4 * k * m, 0.3 * k * m, dz * inv * 1.4 * k * m + 0.4 * k * m), new CANNON.Vec3(0, 0.04, 0));
    }
    this.trauma = Math.max(this.trauma, 0.6);
    this.flash = Math.max(this.flash, 0.35);
    this.audio.megaImpact();
    this.emit({ type: "megaImpact" });
  }

  private restockPrize() {
    const kinds = PRIZE_CATALOG;
    const def = kinds[Math.floor(this.rngRuntime() * kinds.length) % kinds.length];
    const x = (this.rngRuntime() * 2 - 1) * 1.7;
    const y = def.half[1] + 0.95;
    const spawned = this.spawnPrize(def.id, x, 1.5, y, 0, -1.6);
    if (spawned) {
      this.audio.restock();
      this.emit({ type: "restock", prize: def.id, name: def.name, emoji: def.emoji });
    } else {
      this.restockTimer = 1.0;
    }
  }

  private spawnFeverCoin() {
    const typeIndex = this.pickDropType();
    if (typeIndex < 0) return;
    const x = (this.rngRuntime() * 2 - 1) * 2.6;
    const z = 0.2 + this.rngRuntime() * 0.75;
    const c = this.spawnCoin(typeIndex, x, 2.72, z, this.rngRuntime() * Math.PI * 2, "fever", (this.rngRuntime() - 0.5) * 0.4, -2.2, 0);
    if (c) {
      this.feverShowerSpawned += 1;
      c.body.angularVelocity.set((this.rngRuntime() - 0.5) * 2, this.rngRuntime() * 2, (this.rngRuntime() - 0.5) * 2);
    }
  }

  /* ================================================================ */
  /* Frame update                                                      */
  /* ================================================================ */

  private tick = (ts: number) => {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(this.tick);
    const dtRaw = this.lastTs ? (ts - this.lastTs) / 1000 : 1 / 60;
    this.lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, dtRaw));
    try {
      this.update(dt);
      this.render();
    } catch (err) {
      console.error("[coin-pusher] frame error", err);
    }
  };

  private update(dt: number) {
    this.time += dt;
    this.dropCooldown = Math.max(0, this.dropCooldown - dt);
    this.modeCooldowns = tickModeCooldowns(this.modeCooldowns, dt);
    this.superPushLeft = Math.max(0, this.superPushLeft - dt);
    this.jackpotCooldown = Math.max(0, this.jackpotCooldown - dt);
    if (this.cascade.timer > 0 || this.cascade.count > 0) this.cascade = tickCascade(this.cascade, dt);

    // fever timer
    if (this.fever.active) {
      const step = tickFever(this.fever, dt);
      this.fever = step.state;
      if (step.ended) this.onFeverEnd();
    }
    // fever coin shower
    if (this.fever.active && this.feverShowerLeft > 0) {
      this.feverShowerTimer -= dt;
      let guard = 0;
      while (this.feverShowerLeft > 0 && this.feverShowerTimer <= 0 && guard < 4) {
        guard += 1;
        this.feverShowerLeft -= 1;
        this.spawnFeverCoin();
        this.feverShowerTimer += FEVER.SHOWER_TIME / FEVER.SHOWER_COUNT;
      }
    }
    // shake timers
    const s2 = tickShake(this.shake, dt);
    if (s2 !== this.shake) this.shake = s2;

    // auto drop
    if (this.autoDrop) {
      this.autoAccum += dt;
      if (this.autoAccum >= TABLE.AUTO_DROP_INTERVAL) {
        this.autoAccum = 0;
        if (this.save.coins > 0) this.dropAt(this.aimX);
      }
    }

    // prize restock
    if (this.restockTimer > 0) {
      this.restockTimer -= dt;
      if (this.restockTimer <= 0) {
        this.restockTimer = 0;
        if (this.countFieldPrizes() < TABLE.FIELD_PRIZES) this.restockPrize();
      }
    }

    // capsule restock (推落扭蛋轉幸運輪)
    if (this.capsuleRestock > 0) {
      this.capsuleRestock -= dt;
      if (this.capsuleRestock <= 0) {
        this.capsuleRestock = 0;
        if (this.countLiveCapsules() < JACKPOT.MAX_CAPSULES) this.restockCapsule();
      }
    }

    // physics
    const world = this.world;
    if (world) {
      const t0 = performance.now();
      world.step(FIXED_DT, dt, MAX_SUBSTEPS);
      const ms = performance.now() - t0;
      this.stepMs = this.stepMs ? this.stepMs * 0.92 + ms * 0.08 : ms;
    }
    this.checkEntities();
    this.updateVisuals(dt);

    if (this.dirtySave && this.time - this.lastSaveAt > 1.0) this.flushSave();
  }

  private checkEntities() {
    // coins
    for (let i = this.activeCoins.length - 1; i >= 0; i -= 1) {
      const e = this.activeCoins[i];
      const b = e.body;
      const x = b.position.x;
      const y = b.position.y;
      const z = b.position.z;
      if (e.state === "live") {
        if (!e.slotChecked && e.bornY > TABLE.SLOT_Y && y < TABLE.SLOT_Y) {
          e.slotChecked = true;
          if (isSlotHit(x, z, slotX(this.simTime))) {
            e.slotHitFlag = true;
            this.onSlotHit(e);
          }
        }
        // JACKPOT 感應閘: a player coin that missed the FEVER ring drops through the
        // golden gate and spins the Lucky Wheel (never during Fever, brief cooldown).
        if (!e.gateChecked && e.bornY > JACKPOT.Y && y < JACKPOT.Y) {
          e.gateChecked = true;
          if (
            e.source === "player" &&
            !e.slotHitFlag &&
            !this.fever.active &&
            this.jackpotCooldown <= 0 &&
            isJackpotGateHit(x, z, jackpotGateX(this.simTime))
          ) {
            this.jackpotCooldown = JACKPOT.COOLDOWN;
            this.triggerLuckySpin("gate");
          }
        }
        // 超級巨幣 shockwave when it reaches the coin bed
        if (e.special === "mega" && !e.impacted && y < MEGA_IMPACT_Y) {
          e.impacted = true;
          this.onMegaImpact(e);
        }
        if (z > COIN_DROP_Z && y < 0.6) {
          this.onCoinWon(e);
        } else if ((Math.abs(x) > 3.46 && y < -0.25) || y < -0.8 || Math.abs(x) > 4.6 || z > 6) {
          if (Math.abs(x) > 3.46 && y < -0.25) this.onCoinLost(e);
          else {
            e.state = "lost";
            e.stateAt = this.simTime;
          }
        }
      } else if (this.simTime - e.stateAt > 0.85 || y < -1.6) {
        this.deactivateCoin(e, i);
      }
    }
    // prizes
    for (let i = this.activePrizes.length - 1; i >= 0; i -= 1) {
      const p = this.activePrizes[i];
      const b = p.body;
      const x = b.position.x;
      const y = b.position.y;
      const z = b.position.z;
      if (p.state === "live") {
        if (z > PRIZE_DROP_Z && y < 0.9) this.onPrizeWon(p);
        else if (y < -0.45 || Math.abs(x) > 4.5 || z > 6) this.onPrizeLost(p);
      } else if (this.simTime - p.stateAt > 1.1 || y < -1.8) {
        this.deactivatePrize(p, i);
      }
    }
    // gachapon capsules (v2.0.0)
    for (let i = this.capsules.length - 1; i >= 0; i -= 1) {
      const c = this.capsules[i];
      const b = c.body;
      const x = b.position.x;
      const y = b.position.y;
      const z = b.position.z;
      if (c.state === "live") {
        if (z > CAPSULE_DROP_Z && y < 0.9) this.onCapsuleWon(c);
        else if (y < -0.45 || Math.abs(x) > 4.5 || z > 6) this.onCapsuleLost(c);
      } else if (this.simTime - c.stateAt > 1.0 || y < -1.8) {
        this.deactivateCapsule(c, i);
      }
    }
    // giant gold bullion bricks (v2.0.0)
    for (let i = this.bullions.length - 1; i >= 0; i -= 1) {
      const b = this.bullions[i];
      const body = b.body;
      const x = body.position.x;
      const y = body.position.y;
      const z = body.position.z;
      if (b.state === "live") {
        if (z > BULLION_DROP_Z && y < 0.9) this.onBullionWon(b);
        else if (y < -0.45 || Math.abs(x) > 4.5 || z > 6) this.onBullionLost(b);
      } else if (this.simTime - b.stateAt > 1.15 || y < -1.8) {
        this.deactivateBullion(b, i);
      }
    }
  }

  private updateVisuals(dt: number) {
    const cab = this.cabinet;
    const scene = this.scene;
    if (!cab || !scene) return;

    // shelf + bumpers
    if (this.shelfBody) {
      cab.shelfMesh.position.set(0, 0, this.shelfBody.position.z + TABLE.PUSHER_DEPTH / 2);
    }
    const bumpers = this.bumperBodies;
    if (bumpers) {
      cab.bumperL.position.y = bumpers[0].position.y;
      cab.bumperR.position.y = bumpers[1].position.y;
    }

    // fever slot ring
    const sx = slotX(this.simTime);
    cab.slotRing.position.x = sx;
    const pulse = 1 + 0.07 * Math.sin(this.time * 5.5);
    cab.slotRing.scale.setScalar(pulse);
    cab.slotRing.rotation.y = this.time * 0.9;
    cab.slotDiscMat.opacity = 0.24 + 0.12 * (0.5 + 0.5 * Math.sin(this.time * 4.2)) + this.feverVisual * 0.12;

    // JACKPOT gate (v2.0.0): golden ring that spins the Lucky Wheel
    const bonus = this.bonusKit;
    if (bonus) {
      const gx = jackpotGateX(this.simTime);
      bonus.gate.position.x = gx;
      const gp = 1 + 0.06 * Math.sin(this.time * 6.4);
      bonus.gate.scale.setScalar(gp);
      bonus.gate.rotation.y = this.time * 1.15;
      const gateLive = this.jackpotCooldown <= 0 && !this.fever.active ? 1 : 0.35;
      const glowPulse = 0.75 + 0.25 * Math.sin(this.time * 7.5);
      bonus.gateRingMat.color.setRGB(2.9 * gateLive * glowPulse, 2.1 * gateLive * glowPulse, 0.35 * gateLive * glowPulse);
      bonus.gateDiscMat.opacity = (0.16 + 0.1 * (0.5 + 0.5 * Math.sin(this.time * 5.3))) * gateLive;
    }

    // aim marker
    const m = cab.aimMarker;
    m.position.x += (this.aimX - m.position.x) * Math.min(1, dt * 18);
    m.position.y = Math.sin(this.time * 4) * 0.018;

    // coins
    for (const c of this.activeCoins) this.writeCoinMatrix(c);
    // prizes
    for (const p of this.activePrizes) this.syncPrizeMesh(p);
    // bonus entities (capsules + bullion)
    for (const c of this.capsules) this.syncBonusMesh(c);
    for (const b of this.bullions) this.syncBonusMesh(b);

    // fever visual easing
    const target = this.fever.active ? 1 : 0;
    this.feverVisual += (target - this.feverVisual) * Math.min(1, dt * 4.5);
    if (Math.abs(target - this.feverVisual) < 0.002) this.feverVisual = target;
    this.flash = Math.max(0, this.flash - dt * 2.4);

    // neon recolour
    const fv = this.feverVisual;
    const bez = 0.5 + 0.5 * Math.sin(this.time * 8.5);
    const shift = 0.5 + 0.5 * Math.sin(this.time * 6.2);
    const boost = 1 + fv * 0.16 * bez;
    for (const mat of cab.neonPinkMats) {
      mat.color.setRGB(
        (2.4 + (0.3 - 2.4) * fv * shift) * boost,
        (0.32 + (2.1 - 0.32) * fv * shift) * boost,
        (2.1 + (2.4 - 2.1) * fv * shift) * boost,
      );
    }
    for (const mat of cab.neonCyanMats) {
      const k = fv * (1 - shift * 0.6);
      mat.color.setRGB(
        (0.3 + (2.4 - 0.3) * k) * boost,
        (2.1 + (0.32 - 2.1) * k) * boost,
        (2.4 + (2.1 - 2.4) * k) * boost,
      );
    }
    const [pinkLight, cyanLight, backLight] = cab.discoLights;
    // Portrait phones pull the camera much further back, so the fever point lights
    // smear a big specular hotspot across the metallic bed — tame them there.
    const portrait = this.cssW / Math.max(1, this.cssH) < 0.6;
    const disco = portrait ? 0.42 : 1;
    pinkLight.intensity = 10 * disco * (1 + fv * 0.7 * bez);
    cyanLight.intensity = 10 * disco * (1 + fv * 0.7 * (1 - bez));
    backLight.intensity = 16 * (1 + fv * 0.5) * (portrait ? 0.6 : 1);
    cab.bokeh.position.y = Math.sin(this.time * 0.35) * 0.16;
    cab.bokeh.rotation.y = this.time * 0.008;

    // post
    if (this.post) {
      this.post.setGrade(fv, this.flash, this.time * 1000);
      // Fever bloom is softened slightly on portrait so highlights stay crisp.
      const bloomScale = portrait ? 0.72 : 1;
      this.post.setBloom((0.12 + fv * 0.06 * bloomScale + this.flash * 0.12) * this.dbgBloom, 1.05 - fv * 0.07);
    }

    // camera shake / fever fov
    const camera = this.camera;
    if (camera) {
      this.trauma = Math.max(0, this.trauma - dt * 1.35);
      const tr = this.trauma * this.trauma;
      const t = this.time;
      camera.position.set(
        this.baseCamPos.x + Math.sin(t * 61.3) * tr * 0.55,
        this.baseCamPos.y + Math.sin(t * 53.7 + 1.3) * tr * 0.42,
        this.baseCamPos.z + Math.sin(t * 47.1 + 2.1) * tr * 0.3,
      );
      const fov = this.baseFov + fv * 0.9 + tr * 2.5;
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      camera.lookAt(this.baseTarget);
    }
    if (this.renderer) {
      this.renderer.toneMappingExposure = (1.04 + this.flash * 0.12 + fv * 0.02) * this.dbgExposure;
    }

    if (this.lastCoin) {
      const p = this.lastCoin.body.position;
      this.lastDropInfo = { x: p.x, type: COIN_TYPES[this.lastCoin.typeIndex].id, z: p.z, y: p.y, mode: this.lastCoin.special };
    }
  }

  private render() {
    const renderer = this.renderer;
    const post = this.post;
    if (!renderer || !post || this.contextLost) return;
    renderer.info.reset();
    post.composer.render();
    const info = renderer.info;
    this.lastStats.calls = info.render.calls;
    this.lastStats.triangles = info.render.triangles;
    this.lastStats.textures = info.memory.textures;
    this.lastStats.geometries = info.memory.geometries;
    this.lastStats.programs = info.programs?.length ?? 0;
  }

  /* ================================================================ */
  /* Context loss / resize / lifecycle                                 */
  /* ================================================================ */

  private onContextLost = (ev: Event) => {
    ev.preventDefault();
    // physics keeps simulating while the GL context is gone; only rendering pauses
    this.contextLost = true;
  };

  private onContextRestored = () => {
    if (this.disposed) return;
    try {
      this.teardownGL();
      this.initGL();
      this.contextLost = false;
      this.restores += 1;
      this.lastTs = 0;
    } catch (err) {
      console.error("[coin-pusher] context restore failed", err);
    }
  };

  private onVisibility = () => {
    if (document.visibilityState === "hidden" && this.dirtySave) this.flushSave();
  };

  private onPageHide = () => {
    if (this.dirtySave) this.flushSave();
  };

  private bindGlobalEvents() {
    window.addEventListener("resize", this.resize);
    document.addEventListener("visibilitychange", this.onVisibility);
    window.addEventListener("pagehide", this.onPageHide);
    this.canvas.addEventListener("webglcontextlost", this.onContextLost as EventListener, false);
    this.canvas.addEventListener("webglcontextrestored", this.onContextRestored, false);
  }

  private unbindGlobalEvents() {
    window.removeEventListener("resize", this.resize);
    document.removeEventListener("visibilitychange", this.onVisibility);
    window.removeEventListener("pagehide", this.onPageHide);
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost as EventListener, false);
    this.canvas.removeEventListener("webglcontextrestored", this.onContextRestored, false);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.running = false;
    cancelAnimationFrame(this.rafId);
    this.unbindGlobalEvents();
    if (this.world) {
      this.world.removeEventListener("preStep", this.onPreStep);
      for (const c of this.activeCoins) this.world.removeBody(c.body);
      for (const p of this.activePrizes) this.world.removeBody(p.body);
      for (const c of this.capsules) this.world.removeBody(c.body);
      for (const b of this.bullions) this.world.removeBody(b.body);
    }
    this.activeCoins = [];
    this.activePrizes = [];
    this.capsules = [];
    this.bullions = [];
    if (this.dirtySave) this.flushSave();
    this.teardownGL();
    this.audio.dispose();
    this.models.dispose();
    this.world = null;
  }

  /* ================================================================ */
  /* Snapshot                                                          */
  /* ================================================================ */

  /** Test/QA helper: place a gachapon capsule (replaces any live capsule). */
  debugSpawnCapsule(x: number, z: number, y = 0.5): boolean {
    while (this.capsules.length > 0) this.deactivateCapsule(this.capsules[this.capsules.length - 1], this.capsules.length - 1);
    return Boolean(this.spawnCapsule(x, z, y, 0));
  }

  /** Test/QA helper: drop a specific prize kind on the bed (for screenshots / model checks). */
  debugSpawnPrize(kind: PrizeId, x = 0, z = 1.1, y?: number): boolean {
    if (this.activePrizes.length >= TABLE.MAX_PRIZES) return false;
    return Boolean(this.spawnPrize(kind, x, z, y, 0, 0));
  }

  /** Test/QA helper: drop the $50 Sculta gold bullion at (x, z) without the Lucky Wheel overlay. */
  debugSpawnBullion(x = 0, z = 1.95, y = 0.4): boolean {
    return Boolean(this.spawnBullion(x, y, z));
  }

  getSnapshot(): EngineSnapshot {
    const f = this.fever;
    const s = this.shake;
    let prizesWon = 0;
    for (const k of Object.values(this.save.collected)) prizesWon += k;
    const field = this.activePrizes.filter((p) => p.state === "live").map((p) => p.kind);
    const md = currentMission(this.mission);
    const rp = rankProgress(this.save.totalWon);
    let liveCapsules = 0;
    for (const c of this.capsules) if (c.state === "live") liveCapsules += 1;
    let liveBullions = 0;
    for (const b of this.bullions) if (b.state === "live") liveBullions += 1;
    return {
      ready: Boolean(this.renderer) && !this.disposed,
      coins: this.save.coins,
      score: this.save.score,
      bestScore: this.save.bestScore,
      feverMeter: Math.round(f.meter),
      feverActive: f.active,
      feverTimeLeft: f.timeLeft,
      feverCount: this.save.feverCount,
      feverReady: !f.active && f.meter >= 99,
      prizeKinds: PRIZE_CATALOG.length,
      prizesWon,
      collected: { ...this.save.collected },
      activeCoins: this.activeCoins.length,
      activePrizes: this.activePrizes.length,
      prizeField: field,
      shelfZ: this.shelfBody ? pusherFrontZ(this.pusherTime) : 0,
      slotX: slotX(this.simTime),
      slotVx: slotVx(this.simTime),
      time: this.simTime,
      aimX: this.aimX,
      autoDrop: this.autoDrop,
      muted: this.save.muted,
      shakeCooldown: s.cooldown,
      shakeLock: s.lock,
      tilt: s.tilt,
      tiltEvents: s.tiltEvents,
      shakeCount: s.shakeCount,
      drops: this.drops,
      won: this.won,
      lost: this.lost,
      slotHits: this.slotHits,
      feverShower: this.feverShowerSpawned,
      lastDrop: this.lastDropInfo,
      lastWin: this.lastWin,
      bend: fvSafe(this.feverVisual),
      coinMode: this.coinMode,
      modeCooldowns: { ...this.modeCooldowns },
      modeDrops: { ...this.modeDrops },
      cascade: {
        count: this.cascade.count,
        mult: cascadeMultiplier(this.cascade.count),
        timer: Math.round(this.cascade.timer * 1000) / 1000,
        best: Math.max(this.cascade.best, this.save.bestCascade),
      },
      mission: {
        index: this.mission.index,
        id: md.id,
        name: md.name,
        emoji: md.emoji,
        target: md.target,
        progress: this.mission.progress,
        reward: md.reward,
        done: this.save.missionsDone,
      },
      lucky: {
        spins: this.save.luckySpins,
        lastOutcome: this.lastLucky,
        gateX: jackpotGateX(this.simTime),
        gateVx: jackpotGateVx(this.simTime),
        gateReady: this.jackpotCooldown <= 0 && !this.fever.active,
        capsules: liveCapsules,
        bullions: liveBullions,
      },
      superPushLeft: Math.round(this.superPushLeft * 1000) / 1000,
      megaImpacts: this.megaImpacts,
      bullionWon: this.bullionWon,
      missionsDone: this.save.missionsDone,
      rank: {
        index: rp.index,
        name: rp.rank.name,
        nameEn: rp.rank.nameEn,
        emoji: rp.rank.emoji,
        next: rp.next ? rp.next.name : null,
        toNext: rp.toNext,
        pct: Math.round(rp.pct * 1000) / 1000,
      },
      diagnostics: {
        calls: this.lastStats.calls,
        triangles: this.lastStats.triangles,
        geometries: this.lastStats.geometries,
        textures: this.lastStats.textures,
        programs: this.lastStats.programs,
        dpr: this.renderer ? this.renderer.getPixelRatio() : 1,
        width: this.cssW,
        height: this.cssH,
        contextLost: this.contextLost,
        restores: this.restores,
        post: Boolean(this.post),
        passes: this.post ? this.post.composer.passes.length : 0,
        bloom: this.post ? this.post.bloom.strength : 0,
        stepMs: Math.round(this.stepMs * 100) / 100,
        bodies: this.world ? this.world.bodies.length : 0,
        flash: Math.round(this.flash * 1000) / 1000,
        exposure: this.renderer ? Math.round(this.renderer.toneMappingExposure * 1000) / 1000 : 1,
        models: this.models.stats(),
      },
      pools: {
        coinsActive: this.activeCoins.length,
        coinsCap: TABLE.MAX_COINS,
        prizesActive: this.activePrizes.length,
        prizesCap: TABLE.MAX_PRIZES,
        capsulesActive: liveCapsules,
        bullionsActive: liveBullions,
        sceneChildren: this.scene ? this.scene.children.length : 0,
        neonStrips: this.cabinet ? this.cabinet.neonPinkMats.length + this.cabinet.neonCyanMats.length : 0,
        pegs: TABLE.PEGS.reduce((n, r) => n + r.xs.length, 0),
        bumpersUp: Boolean(this.bumperBodies && this.bumperBodies[0].position.y > 0),
      },
      canvas: { w: this.canvas.width, h: this.canvas.height },
      canDrop: this.canDrop(),
    };
  }
}

function fvSafe(v: number): number {
  return Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000;
}
