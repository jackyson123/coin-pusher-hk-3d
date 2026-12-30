import * as THREE from "three";
import { TABLE } from "@/lib/game/constants";
import { pusherFrontZ } from "@/lib/game/physicsMath";
import type { MaterialKit } from "./materials";
import {
  createArcadeScreenTexture,
  createArrowPanelTexture,
  createLabelTexture,
  createNeonSignTexture,
  createPosterTexture,
  createSidePanelTexture,
} from "./textures";
import type { ModelBank, ModelSpawnOptions } from "./models";
import type { ModelId } from "./modelCatalog";


function box(w: number, h: number, d: number, mat: THREE.Material | THREE.Material[]) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
}

export interface CabinetRefs {
  shelfMesh: THREE.Mesh;
  bumperL: THREE.Group;
  bumperR: THREE.Group;
  slotRing: THREE.Group;
  slotLabel: THREE.Sprite;
  slotDiscMat: THREE.MeshBasicMaterial;
  aimMarker: THREE.Group;
  neonPinkMats: THREE.MeshBasicMaterial[];
  neonCyanMats: THREE.MeshBasicMaterial[];
  discoLights: THREE.PointLight[];
  bokeh: THREE.Points;
  dispose(): void;
}

export function buildCabinet(scene: THREE.Scene, kit: MaterialKit, quality: "high" | "low", models?: ModelBank): CabinetRefs {
  const root = new THREE.Group();
  root.name = "cabinet";
  scene.add(root);

  const owned: Array<{ dispose(): void }> = [];
  const own = <T extends { dispose(): void }>(x: T): T => {
    owned.push(x);
    return x;
  };

  // v2.1.0 Sculta hard-surface upgrades: a slot group holds the procedural fallback mesh until
  // the matching .glb has loaded, then swaps in the GLB clone (the bank keeps the template).
  let cabinetDisposed = false;
  const addModelToSlot = (modelId: ModelId, holder: THREE.Group, opts: ModelSpawnOptions) => {
    if (!models) return;
    models.whenReady(modelId, () => {
      if (cabinetDisposed) return;
      const clone = models.spawn(modelId, opts);
      if (!clone) return;
      for (const ch of [...holder.children]) {
        holder.remove(ch);
        const pm = ch as THREE.Mesh;
        if (pm.isMesh && pm.geometry && !pm.userData.sharedModel) pm.geometry.dispose();
      }
      holder.add(clone);
    });
  };

  const neonPinkMats: THREE.MeshBasicMaterial[] = [];
  const neonCyanMats: THREE.MeshBasicMaterial[] = [];
  const pinkBase = new THREE.Color(2.4, 0.32, 2.1);
  const cyanBase = new THREE.Color(0.3, 2.1, 2.4);
  const makeNeon = (kind: "pink" | "cyan") => {
    const m = own(
      new THREE.MeshBasicMaterial({
        color: (kind === "pink" ? pinkBase : cyanBase).clone(),
        toneMapped: false,
      }),
    );
    (kind === "pink" ? neonPinkMats : neonCyanMats).push(m);
    return m;
  };

  /* ---------------------------------------------------------- */
  /* Fixed lower bed, lip rails, gutters, front drop             */
  /* ---------------------------------------------------------- */
  const bedMatArr = [kit.darkMetal, kit.darkMetal, kit.bed, kit.darkMetal, kit.darkMetal, kit.darkMetal];
  const bedMesh = box(TABLE.BED_EDGE_X * 2, 0.3, TABLE.BED_FRONT_Z - TABLE.BED_BACK_Z, bedMatArr);
  bedMesh.position.set(0, -0.15 - 0.02, (TABLE.BED_FRONT_Z + TABLE.BED_BACK_Z) / 2);
  bedMesh.receiveShadow = true;
  root.add(bedMesh);
  // bed top surface plate with slightly brighter material to read the play area
  const bedPlate = new THREE.Mesh(own(new THREE.PlaneGeometry(TABLE.PLAY_HALF_W * 2, 2.3)), own(new THREE.MeshStandardMaterial({
    map: kit.bed.map,
    color: 0xc9b6ff,
    metalness: 0.78,
    roughness: 0.32,
    envMapIntensity: 1.3,
  })));
  bedPlate.rotation.x = -Math.PI / 2;
  bedPlate.position.set(0, 0.002, 1.52);
  bedPlate.receiveShadow = true;
  root.add(bedPlate);

  // lip rails along the playfield edge (coins can spill over into the gutters)
  for (const s of [-1, 1]) {
    const lip = box(0.14, 0.1, TABLE.BED_FRONT_Z - TABLE.BED_BACK_Z, kit.chrome);
    lip.position.set(s * TABLE.BED_EDGE_X, 0.05, (TABLE.BED_FRONT_Z + TABLE.BED_BACK_Z) / 2);
    root.add(lip);
  }
  // bright cyan front edge trim
  const frontTrim = box(TABLE.BED_EDGE_X * 2 + 0.14, 0.06, 0.07, makeNeon("cyan"));
  frontTrim.position.set(0, 0.02, TABLE.BED_FRONT_Z + 0.04);
  root.add(frontTrim);

  // side gutters (lower floor) — coins that fall here are lost
  for (const s of [-1, 1]) {
    const gw = TABLE.GUTTER_OUT - TABLE.BED_EDGE_X;
    const gx = s * (TABLE.BED_EDGE_X + gw / 2);
    const gutter = box(gw, 0.2, TABLE.BED_FRONT_Z - TABLE.BED_BACK_Z, kit.darkMetal);
    gutter.position.set(gx, TABLE.GUTTER_Y - 0.1, (TABLE.BED_FRONT_Z + TABLE.BED_BACK_Z) / 2);
    root.add(gutter);
    const glow = box(gw * 0.55, 0.02, TABLE.BED_FRONT_Z - TABLE.BED_BACK_Z - 0.2, makeNeon("pink"));
    glow.position.set(gx + s * 0.02, TABLE.GUTTER_Y + 0.012, (TABLE.BED_FRONT_Z + TABLE.BED_BACK_Z) / 2);
    root.add(glow);
    // outer gutter wall base
    const base = box(0.3, 1.2, TABLE.BED_FRONT_Z - TABLE.BED_BACK_Z + 0.6, kit.cabinet);
    base.position.set(s * (TABLE.GUTTER_OUT + 0.16), -0.55, (TABLE.BED_FRONT_Z + TABLE.BED_BACK_Z) / 2);
    base.receiveShadow = true;
    root.add(base);
  }

  // front payout ledge + "PRIZE DROP" neon sign slanted toward the player
  const frontLedge = box(TABLE.GUTTER_OUT * 2 + 0.5, 1.0, 1.1, kit.darkMetal);
  frontLedge.position.set(0, -0.72, TABLE.BED_FRONT_Z + 0.42);
  frontLedge.receiveShadow = true;
  root.add(frontLedge);
  const frontPanel = box(TABLE.GUTTER_OUT * 2 + 0.5, 1.0, 0.3, kit.cabinet);
  frontPanel.position.set(0, -0.55, TABLE.BED_FRONT_Z + 1.1);
  root.add(frontPanel);
  const dropSignTex = own(createNeonSignTexture({
    text: "PRIZE DROP / 獎品出口",
    color: "#ff3df2",
    subColor: "#35f2ff",
    bg: "#0a0416",
    border: "#35f2ff",
    width: 1024,
    height: 200,
    fontSize: 92,
  }));
  const dropSignMat = own(new THREE.MeshBasicMaterial({ map: dropSignTex, toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.5) }));
  const dropSign = new THREE.Mesh(own(new THREE.PlaneGeometry(4.7, 0.92)), dropSignMat);
  dropSign.position.set(0, -0.12, TABLE.BED_FRONT_Z + 0.36);
  dropSign.rotation.x = -1.12;
  root.add(dropSign);

  /* ---------------------------------------------------------- */
  /* Back wall + arrow / instruction panel                       */
  /* ---------------------------------------------------------- */
  const backWall = box(TABLE.GUTTER_OUT * 2 + 0.4, 4.3, 0.2, kit.cabinet);
  backWall.position.set(0, 1.4, TABLE.BED_BACK_Z - 0.12);
  backWall.receiveShadow = true;
  root.add(backWall);

  const arrowTex = own(createArrowPanelTexture());
  const arrowMat = own(new THREE.MeshBasicMaterial({ map: arrowTex, toneMapped: false, color: new THREE.Color(1.35, 1.35, 1.35) }));
  const arrowPanel = new THREE.Mesh(own(new THREE.PlaneGeometry(TABLE.PLAY_HALF_W * 2 + 0.12, 1.96)), arrowMat);
  arrowPanel.position.set(0, TABLE.DECK_TOP_Y + 1.96 / 2 + 0.02, TABLE.BED_BACK_Z + 0.002);
  root.add(arrowPanel);

  // back wall neon border
  const backTop = box(TABLE.GUTTER_OUT * 2 + 0.2, 0.07, 0.07, makeNeon("pink"));
  backTop.position.set(0, 3.12, TABLE.BED_BACK_Z + 0.06);
  root.add(backTop);
  for (const s of [-1, 1]) {
    const v = box(0.07, 3.3, 0.07, makeNeon("cyan"));
    v.position.set(s * (TABLE.GUTTER_OUT + 0.02), 1.55, TABLE.BED_BACK_Z + 0.06);
    root.add(v);
  }

  /* ---------------------------------------------------------- */
  /* ---------------------------------------------------------- */
  /* Moving pusher piston (kinematic) + static upper deck          */
  /* ---------------------------------------------------------- */
  const pistonGroup = new THREE.Group();
  root.add(pistonGroup);
  const pistonMatArr = [kit.darkMetal, kit.darkMetal, kit.shelf, kit.darkMetal, kit.chrome, kit.darkMetal];
  // v2.1.0 Sculta pusher-bar.glb (same 6.64 × 0.30 × 0.45 footprint as the cannon-es shelf body)
  const pusherSlot = new THREE.Group();
  pusherSlot.name = "pusher-bar-slot";
  const pistonBox = box(TABLE.PLAY_HALF_W * 2 + 0.04, TABLE.PUSHER_HEIGHT, TABLE.PUSHER_DEPTH, pistonMatArr);
  pistonBox.position.set(0, TABLE.PUSHER_HEIGHT / 2, -TABLE.PUSHER_DEPTH / 2);
  pistonBox.receiveShadow = true;
  pusherSlot.add(pistonBox);
  const pistonFrontChrome = box(TABLE.PLAY_HALF_W * 2 + 0.06, 0.11, 0.05, kit.chrome);
  pistonFrontChrome.position.set(0, 0.075, 0.015);
  pusherSlot.add(pistonFrontChrome);
  pistonGroup.add(pusherSlot);
  addModelToSlot("pusher-bar", pusherSlot, { castShadow: true, receiveShadow: true });
  const pistonGlow = box(TABLE.PLAY_HALF_W * 2 + 0.04, 0.045, 0.045, makeNeon("cyan"));
  pistonGlow.position.set(0, TABLE.PUSHER_HEIGHT - 0.03, 0.02);
  pistonGroup.add(pistonGlow);
  const shelfMesh = pistonGroup as unknown as THREE.Mesh;
  pistonGroup.position.set(0, 0, pusherFrontZ(0));

  const deckDepth = TABLE.DECK_FRONT_Z - TABLE.BED_BACK_Z;
  const deckCz = (TABLE.DECK_FRONT_Z + TABLE.BED_BACK_Z) / 2;
  const deckMats = [kit.darkMetal, kit.darkMetal, kit.bed, kit.darkMetal, kit.darkMetal, kit.darkMetal];
  const deck = box(TABLE.PLAY_HALF_W * 2 + 0.06, TABLE.DECK_TOP_Y, deckDepth, deckMats);
  deck.position.set(0, TABLE.DECK_TOP_Y / 2, deckCz);
  deck.receiveShadow = true;
  root.add(deck);
  const deckLip = box(TABLE.PLAY_HALF_W * 2 + 0.1, 0.08, 0.1, kit.chrome);
  deckLip.position.set(0, TABLE.DECK_TOP_Y + 0.03, TABLE.DECK_FRONT_Z + 0.02);
  root.add(deckLip);
  const deckGlow = box(TABLE.PLAY_HALF_W * 2, 0.04, 0.04, makeNeon("pink"));
  deckGlow.position.set(0, TABLE.DECK_TOP_Y + 0.085, TABLE.DECK_FRONT_Z + 0.02);
  root.add(deckGlow);
  const deckLogoTex = own(createNeonSignTexture({
    text: "旺角推銀機王",
    sub: "COIN PUSHER HK 3D",
    color: "#ff3df2",
    subColor: "#35f2ff",
    border: "#ff3df2",
    bg: "#0a0416",
    width: 1024,
    height: 330,
    fontSize: 148,
  }));
  const deckLogoMat = own(new THREE.MeshBasicMaterial({ map: deckLogoTex, toneMapped: false, color: new THREE.Color(1.35, 1.35, 1.35) }));
  const deckLogo = new THREE.Mesh(own(new THREE.PlaneGeometry(3.9, 1.26)), deckLogoMat);
  deckLogo.rotation.x = -Math.PI / 2;
  deckLogo.position.set(0, TABLE.DECK_TOP_Y + 0.006, deckCz + 0.38);
  root.add(deckLogo);
  // neon "推 PUSH 推" sign on the deck's front face above the piston slot
  const pushTex = own(createNeonSignTexture({ text: "推 PUSH 推", color: "#35f2ff", bg: "#100820", border: "#ff3df2", width: 1024, height: 220, fontSize: 120 }));
  const pushMat = own(new THREE.MeshBasicMaterial({ map: pushTex, toneMapped: false, color: new THREE.Color(1.3, 1.3, 1.3) }));
  const pushSign = new THREE.Mesh(own(new THREE.PlaneGeometry(4.3, 0.46)), pushMat);
  pushSign.position.set(0, 0.68, TABLE.DECK_FRONT_Z + 0.004);
  root.add(pushSign);

  /* Peg board                                                   */
  /* ---------------------------------------------------------- */
  const pegCyl = own(new THREE.CylinderGeometry(0.042, 0.042, 0.56, 10));
  const pegTip = own(new THREE.SphereGeometry(0.075, 12, 10));
  for (const row of TABLE.PEGS) {
    const bar = box(TABLE.PLAY_HALF_W * 2 + 0.05, 0.09, 0.12, kit.chrome);
    bar.position.set(0, 2.34, row.z);
    root.add(bar);
    for (const x of row.xs) {
      const pin = new THREE.Mesh(pegCyl, kit.chrome);
      pin.position.set(x, row.y + 0.36, row.z);
      pin.castShadow = false;
      root.add(pin);
      const tip = new THREE.Mesh(pegTip, kit.chrome);
      tip.position.set(x, row.y, row.z);
      root.add(tip);
    }
  }

  /* ---------------------------------------------------------- */
  /* Top hopper / chute bar — v2.1.0 Sculta coin-chute.glb       */
  /* ---------------------------------------------------------- */
  const chuteSlot = new THREE.Group();
  chuteSlot.name = "coin-chute-slot";
  chuteSlot.position.set(0, 2.86, 0);
  const hopper = box(TABLE.GUTTER_OUT * 2 + 0.1, 0.14, 0.62, kit.darkMetal);
  hopper.position.set(0, 0, TABLE.CHUTE_Z - 0.12);
  chuteSlot.add(hopper);
  root.add(chuteSlot);
  addModelToSlot("coin-chute", chuteSlot, { castShadow: false, receiveShadow: true });
  // neon under-glow strips stay as hand-coded HDR neon so Fever recolours them (see updateVisuals)
  const hopperGlow = box(TABLE.PLAY_HALF_W * 2 + 0.2, 0.05, 0.07, makeNeon("pink"));
  hopperGlow.position.set(0, 2.766, TABLE.CHUTE_Z + 0.155);
  root.add(hopperGlow);
  for (const s of [-1, 1]) {
    const rail = box(0.1, 0.1, TABLE.CHUTE_Z - TABLE.BED_BACK_Z + 0.2, kit.chrome);
    rail.position.set(s * 3.86, 2.9, (TABLE.CHUTE_Z + TABLE.BED_BACK_Z) / 2);
    root.add(rail);
  }
  const slotRail = box(TABLE.PLAY_HALF_W * 2 + 0.2, 0.035, 0.16, makeNeon("cyan"));
  slotRail.position.set(0, 2.77, TABLE.CHUTE_Z - 0.02);
  root.add(slotRail);
  /* ---------------------------------------------------------- */
  /* Moving Fever sensor ring                                    */
  /* ---------------------------------------------------------- */
  const slotRing = new THREE.Group();
  const ringMesh = new THREE.Mesh(own(new THREE.TorusGeometry(0.42, 0.05, 14, 44)), own(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.9, 0.45, 2.2), toneMapped: false })));
  ringMesh.rotation.x = Math.PI / 2;
  slotRing.add(ringMesh);
  const ringMesh2 = new THREE.Mesh(own(new THREE.TorusGeometry(0.33, 0.018, 10, 36)), own(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.5, 2.8), toneMapped: false })));
  ringMesh2.rotation.x = Math.PI / 2;
  slotRing.add(ringMesh2);
  const slotDiscMat = own(new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.5, 0.25, 1.15),
    toneMapped: false,
    transparent: true,
    opacity: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  const disc = new THREE.Mesh(own(new THREE.CircleGeometry(0.4, 36)), slotDiscMat);
  disc.rotation.x = -Math.PI / 2;
  slotRing.add(disc);
  const orbGeo = own(new THREE.SphereGeometry(0.055, 12, 10));
  const orbMat = own(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 2.2, 0.5), toneMapped: false }));
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const orb = new THREE.Mesh(orbGeo, orbMat);
    orb.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
    slotRing.add(orb);
  }
  const feverLabelTex = own(createLabelTexture("FEVER", "#ff4df2", 82));
  const slotLabel = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: feverLabelTex, transparent: true, depthWrite: false, toneMapped: false })));
  slotLabel.position.set(0, 0.52, 0);
  slotLabel.scale.set(1.05, 0.33, 1);
  slotRing.add(slotLabel);
  slotRing.position.set(0, TABLE.SLOT_Y, TABLE.SLOT_Z);
  root.add(slotRing);

  /* ---------------------------------------------------------- */
  /* Aim marker (hologram beam + ring)                           */
  /* ---------------------------------------------------------- */
  const aimMarker = new THREE.Group();
  const beamMat = own(new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.4, 2.4, 2.6),
    toneMapped: false,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  const beam = new THREE.Mesh(own(new THREE.CylinderGeometry(0.03, 0.1, 0.62, 14, 1, true)), beamMat);
  beam.position.y = 2.24;
  aimMarker.add(beam);
  const aimRing = new THREE.Mesh(own(new THREE.TorusGeometry(0.2, 0.024, 10, 30)), own(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.6, 2.8), toneMapped: false })));
  aimRing.rotation.x = Math.PI / 2;
  aimRing.position.y = 2.5;
  aimMarker.add(aimRing);
  const aimCoin = new THREE.Mesh(own(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 20)), own(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.2, 2.4), transparent: true, opacity: 0.6, toneMapped: false })));
  aimCoin.position.y = 2.56;
  aimMarker.add(aimCoin);
  aimMarker.position.set(0, 0, TABLE.CHUTE_Z);
  root.add(aimMarker);

  /* ---------------------------------------------------------- */
  /* Side glass, chrome frame, neon strips, side neon signs       */
  /* ---------------------------------------------------------- */
  const glassH = 2.9;
  const sideLen = TABLE.BED_FRONT_Z - TABLE.BED_BACK_Z + 1.0;
  const sideCz = (TABLE.BED_FRONT_Z + TABLE.BED_BACK_Z) / 2 + 0.15;
  for (const s of [-1, 1]) {
    const glass = box(0.03, glassH, sideLen, kit.glass);
    glass.position.set(s * (TABLE.GUTTER_OUT + 0.04), 0.02 + glassH / 2, sideCz);
    root.add(glass);

    // chrome top beam & front/back pillar
    const beam = box(0.28, 0.2, sideLen + 0.2, kit.darkMetal);
    beam.position.set(s * (TABLE.GUTTER_OUT + 0.06), 0.02 + glassH + 0.08, sideCz);
    root.add(beam);
    const topNeon = box(0.07, 0.07, sideLen + 0.1, makeNeon(s < 0 ? "pink" : "cyan"));
    topNeon.position.set(s * (TABLE.GUTTER_OUT - 0.09), 0.02 + glassH - 0.01, sideCz);
    root.add(topNeon);
    const bottomNeon = box(0.06, 0.06, sideLen + 0.1, makeNeon(s < 0 ? "cyan" : "pink"));
    bottomNeon.position.set(s * (TABLE.GUTTER_OUT - 0.09), 0.04, sideCz);
    root.add(bottomNeon);

    // v2.1.0 Sculta cabinet-trim.glb upright (neon tube sits inside its front channel)
    const pillarSlot = new THREE.Group();
    pillarSlot.name = "cabinet-trim-slot";
    pillarSlot.position.set(s * (TABLE.GUTTER_OUT + 0.08), 1.35, TABLE.BED_FRONT_Z + 0.56);
    const pillarFront = box(0.34, 3.3, 0.34, kit.darkMetal);
    pillarSlot.add(pillarFront);
    root.add(pillarSlot);
    addModelToSlot("cabinet-trim", pillarSlot, { castShadow: true, receiveShadow: true });
    const pillarNeon = box(0.08, 3.0, 0.08, makeNeon(s < 0 ? "pink" : "cyan"));
    pillarNeon.position.set(s * (TABLE.GUTTER_OUT + 0.08), 1.45, TABLE.BED_FRONT_Z + 0.74);
    root.add(pillarNeon);

    // inner side neon sign (旺角 / 推銀) angled toward the player
    const sideTex = own(createSidePanelTexture(s < 0 ? "旺角" : "推銀", s < 0 ? "#ff4df2" : "#35f2ff"));
    const sideMat = own(new THREE.MeshBasicMaterial({ map: sideTex, toneMapped: false, color: new THREE.Color(1.55, 1.55, 1.55), transparent: true }));
    const sidePanel = new THREE.Mesh(own(new THREE.PlaneGeometry(0.95, 1.9)), sideMat);
    sidePanel.position.set(s * (TABLE.GUTTER_OUT - 0.02), 1.15, 1.35);
    sidePanel.rotation.y = s < 0 ? Math.PI / 2 - 0.36 : -Math.PI / 2 + 0.36;
    sidePanel.rotation.x = -0.08;
    root.add(sidePanel);
  }

  /* ---------------------------------------------------------- */
  /* Fever bumpers (kinematic, hidden below the bed until fever)  */
  /* ---------------------------------------------------------- */
  const makeBumperGroup = (s: number) => {
    const g = new THREE.Group();
    const wall = box(0.16, 0.84, TABLE.BUMPER_HALF_Z * 2, kit.bumper);
    wall.castShadow = false;
    wall.receiveShadow = true;
    g.add(wall);
    const strip = box(0.045, 0.075, TABLE.BUMPER_HALF_Z * 2 - 0.06, kit.bumperGlow);
    strip.position.set(-s * 0.075, 0.38, 0);
    g.add(strip);
    const strip2 = strip.clone();
    strip2.position.y = -0.38;
    g.add(strip2);
    g.position.set(s * TABLE.BUMPER_X, TABLE.BUMPER_DOWN_Y, TABLE.BUMPER_CENTER_Z);
    root.add(g);
    return g;
  };
  const bumperL = makeBumperGroup(-1);
  const bumperR = makeBumperGroup(1);

  /* ---------------------------------------------------------- */
  /* Background: Mong Kok neon arcade room                        */
  /* ---------------------------------------------------------- */
  const room = new THREE.Group();
  room.name = "arcade-room";
  scene.add(room);
  const roomDisposables: Array<{ dispose(): void }> = [];
  const rOwn = <T extends { dispose(): void }>(x: T): T => {
    roomDisposables.push(x);
    return x;
  };

  const roomBackMat = rOwn(new THREE.MeshBasicMaterial({ color: 0x0a0418 }));
  const roomBack = new THREE.Mesh(rOwn(new THREE.PlaneGeometry(30, 12)), roomBackMat);
  roomBack.position.set(0, 2.4, -9.2);
  room.add(roomBack);

  const roomFloorMat = rOwn(new THREE.MeshStandardMaterial({ color: 0x0b0518, roughness: 0.35, metalness: 0.6 }));
  const roomFloor = new THREE.Mesh(rOwn(new THREE.PlaneGeometry(30, 14)), roomFloorMat);
  roomFloor.rotation.x = -Math.PI / 2;
  roomFloor.position.set(0, -1.25, -4.5);
  roomFloor.receiveShadow = true;
  room.add(roomFloor);

  // neon signs on the back wall
  const signs: Array<{ text: string; sub?: string; color: string; subColor?: string; x: number; y: number; w: number; h: number; z: number }> = [
    { text: "旺角機舖", sub: "MONG KOK ARCADE", color: "#ff3df2", subColor: "#35f2ff", x: -8.1, y: 2.95, w: 2.9, h: 0.9, z: -6.0 },
    { text: "遊戲機中心", color: "#ffe66d", x: 8.1, y: 2.95, w: 2.9, h: 0.88, z: -6.0 },
    { text: "金魚雀館", sub: "24H", color: "#7bff6d", subColor: "#ffe66d", x: -10.6, y: 2.4, w: 2.2, h: 1.15, z: -7.6 },
    { text: "麻雀館", color: "#35f2ff", x: 10.6, y: 2.4, w: 2.2, h: 1.15, z: -7.6 },
    { text: "推銀王", color: "#ff7a3d", x: 0.0, y: 4.55, w: 3.0, h: 1.0, z: -9.0 },
  ];
  for (const s of signs) {
    const tex = rOwn(createNeonSignTexture({
      text: s.text,
      sub: s.sub,
      color: s.color,
      subColor: s.subColor,
      border: s.color,
      bg: "#06030d",
      width: 512,
      height: 200,
      fontSize: 96,
    }));
    const m = rOwn(new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(1.45, 1.45, 1.45) }));
    const mesh = new THREE.Mesh(rOwn(new THREE.PlaneGeometry(s.w, s.h)), m);
    mesh.position.set(s.x, s.y, s.z);
    room.add(mesh);
  }

  // posters between the signs
  const posterSpots: Array<[number, number, number]> = [
    [-6.6, 2.15, -0.03],
    [6.6, 2.15, 0.03],
    [-9.3, 2.6, 0.025],
    [9.3, 2.6, -0.025],
  ];
  for (let i = 0; i < posterSpots.length; i += 1) {
    const tex = rOwn(createPosterTexture(i));
    const m = rOwn(new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.95, 0.95, 0.95) }));
    const mesh = new THREE.Mesh(rOwn(new THREE.PlaneGeometry(1.0, 1.5)), m);
    mesh.position.set(posterSpots[i][0], posterSpots[i][1], -9.05);
    mesh.rotation.z = posterSpots[i][2];
    room.add(mesh);
  }

  // row of arcade cabinets with glowing screens
  const cabColors = [0xff3df2, 0x35f2ff, 0xffe66d, 0x7bff6d, 0xff7a3d, 0xb07cff];
  const cabMat = rOwn(new THREE.MeshStandardMaterial({ color: 0x120c24, roughness: 0.55, metalness: 0.4 }));
  const cabBodyGeo = rOwn(new THREE.BoxGeometry(1.25, 2.5, 0.95));
  const screenGeo = rOwn(new THREE.PlaneGeometry(0.92, 0.7));
  const marqueeGeo = rOwn(new THREE.PlaneGeometry(1.05, 0.32));
  const cabSpots: Array<[number, number, number]> = [
    [-6.2, -2.2, 0.5],
    [-7.6, -3.2, 0.45],
    [-9.2, -4.4, 0.4],
    [6.2, -2.2, -0.5],
    [7.6, -3.2, -0.45],
    [9.2, -4.4, -0.4],
  ];
  for (let i = 0; i < cabSpots.length; i += 1) {
    const [x, z, rotY] = cabSpots[i];
    const body = new THREE.Mesh(cabBodyGeo, cabMat);
    body.position.set(x, 0.0, z);
    body.rotation.y = rotY;
    room.add(body);
    const col = cabColors[i % cabColors.length];
    const scrTex = rOwn(createArcadeScreenTexture(i));
    const scrMat = rOwn(new THREE.MeshBasicMaterial({ map: scrTex, color: new THREE.Color(col).multiplyScalar(1.35).addScalar(0.55), toneMapped: false }));
    const scr = new THREE.Mesh(screenGeo, scrMat);
    scr.position.set(x + Math.sin(rotY) * 0.52, 0.32, z + Math.cos(rotY) * 0.52);
    scr.rotation.y = rotY;
    room.add(scr);
    const marMat = rOwn(new THREE.MeshBasicMaterial({ color: new THREE.Color(cabColors[(i + 3) % cabColors.length]).multiplyScalar(1.25), toneMapped: false }));
    const mar = new THREE.Mesh(marqueeGeo, marMat);
    mar.position.set(x + Math.sin(rotY) * 0.52, 0.96, z + Math.cos(rotY) * 0.52);
    mar.rotation.y = rotY;
    room.add(mar);
  }

  // ceiling neon bars
  const ceilMatPink = rOwn(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.3, 1.9), toneMapped: false }));
  const ceilMatCyan = rOwn(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.9, 2.2), toneMapped: false }));
  const ceilGeo = rOwn(new THREE.BoxGeometry(0.09, 0.07, 4.4));
  const ceilSpots: Array<[number, number, number]> = [
    [-7.4, 4.6, -3.5],
    [7.4, 4.6, 3.5],
    [-10.2, 4.4, 9.8],
    [10.2, 4.4, 9.8],
  ];
  ceilSpots.forEach(([x, y, z], i) => {
    const bar = new THREE.Mesh(ceilGeo, i % 2 ? ceilMatCyan : ceilMatPink);
    bar.position.set(x, y, z);
    bar.rotation.y = i % 2 ? 0.25 : -0.25;
    room.add(bar);
  });

  // floating bokeh particle field
  const bokehCount = quality === "high" ? 110 : 60;
  const positions = new Float32Array(bokehCount * 3);
  const colors = new Float32Array(bokehCount * 3);
  let bs = 1337;
  const brnd = () => {
    bs = (bs * 16807) % 2147483647;
    return bs / 2147483647;
  };
  const bokehPalette = [
    [1.9, 0.35, 1.7],
    [0.35, 1.7, 2.0],
    [2.0, 1.55, 0.4],
    [1.3, 0.7, 2.2],
  ];
  for (let i = 0; i < bokehCount; i += 1) {
    positions[i * 3] = (brnd() * 2 - 1) * 11;
    positions[i * 3 + 1] = 0.2 + brnd() * 6.5;
    positions[i * 3 + 2] = -9 + brnd() * 5.4;
    const c = bokehPalette[Math.floor(brnd() * bokehPalette.length)];
    colors[i * 3] = c[0];
    colors[i * 3 + 1] = c[1];
    colors[i * 3 + 2] = c[2];
  }
  const bokehGeo = rOwn(new THREE.BufferGeometry());
  bokehGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  bokehGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const bokehMat = rOwn(new THREE.PointsMaterial({
    map: kit.glowTexture,
    size: 0.36,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    toneMapped: false,
    opacity: 0.85,
  }));
  const bokeh = new THREE.Points(bokehGeo, bokehMat);
  bokeh.frustumCulled = false;
  room.add(bokeh);

  /* ---------------------------------------------------------- */
  /* Lighting                                                    */
  /* ---------------------------------------------------------- */
  scene.add(new THREE.AmbientLight(0x5a4896, 0.32));
  const hemi = new THREE.HemisphereLight(0xa892ff, 0x24103c, 0.42);
  scene.add(hemi);
  const fill = new THREE.DirectionalLight(0xfff2ff, 1.12);
  fill.position.set(1.5, 9, 6);
  scene.add(fill);

  const key = new THREE.SpotLight(0xfff2e0, 138, 26, 0.76, 0.7, 2);
  key.position.set(0, 7.6, 4.2);
  key.target.position.set(0, 0.4, 0.5);
  key.castShadow = quality === "high";
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 17;
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.02;
  scene.add(key);
  scene.add(key.target);

  const key2 = new THREE.SpotLight(0xbfe4ff, 52, 26, 0.84, 0.85, 2);
  key2.position.set(-1.5, 6.5, -2.2);
  key2.target.position.set(0, 0.6, -1.2);
  scene.add(key2);
  scene.add(key2.target);

  const pinkLight = new THREE.PointLight(0xff3df2, 10, 16, 1.7);
  pinkLight.position.set(-5.2, 2.5, 1.9);
  scene.add(pinkLight);
  const cyanLight = new THREE.PointLight(0x35f2ff, 10, 16, 1.7);
  cyanLight.position.set(5.2, 2.5, 1.9);
  scene.add(cyanLight);
  const goldLight = new THREE.PointLight(0xffc24d, 10, 12, 1.7);
  goldLight.position.set(0, 3.1, 3.2);
  scene.add(goldLight);
  const backLight = new THREE.PointLight(0x8a5cff, 16, 20, 1.6);
  backLight.position.set(0, 5.0, -6.5);
  scene.add(backLight);

  const discoLights = [pinkLight, cyanLight, backLight];

  const dispose = () => {
    cabinetDisposed = true;
    scene.remove(root);
    scene.remove(room);
    scene.remove(key, key.target, key2, key2.target, pinkLight, cyanLight, goldLight, backLight, hemi, fill);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      // GLB clones share geometry/materials with the ModelBank template — never dispose those here
      if (m.isMesh && m.geometry && !m.userData.sharedModel) m.geometry.dispose();
      const sp = o as THREE.Sprite;
      if (sp.isSprite && sp.material) sp.material.dispose();
    });
    for (const r of roomDisposables) r.dispose();
    for (const o of owned) o.dispose();
  };

  return {
    shelfMesh,
    bumperL,
    bumperR,
    slotRing,
    slotLabel,
    slotDiscMat,
    aimMarker,
    neonPinkMats,
    neonCyanMats,
    discoLights,
    bokeh,
    dispose,
  };
}

