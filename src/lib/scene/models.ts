import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MODEL_IDS, modelUrl, type ModelId } from "./modelCatalog";

/**
 * v2.1.0 Sculta hard-surface asset bank.
 *
 * Loads the `.glb` meshes authored with Sculta from `/models/*.glb` in the background.
 * Callers keep drawing their procedural fallback meshes until a template is ready; `whenReady`
 * fires once the real asset arrives so the cabinet / prizes / bullion can swap in place.
 * A missing or broken `.glb` only logs a warning and keeps the fallback (never a black screen).
 */
export interface ModelStats {
  loaded: ModelId[];
  failed: ModelId[];
  pending: ModelId[];
  total: number;
}

export interface ModelSpawnOptions {
  castShadow?: boolean;
  receiveShadow?: boolean;
}

type ReadyCallback = (template: THREE.Group) => void;

const GOLD_RE = /gold|brass|bullion/;
const CHROME_RE = /chrome/;
const ZINC_RE = /zinc|rivet|bolt|screw/;
const STEEL_RE = /steel|aluminium/;

/** Tune imported glTF PBR factors for the neon arcade lighting (PMREM environment reflections). */
function polishMaterial(material: THREE.Material): void {
  const m = material as THREE.MeshStandardMaterial;
  if (!m.isMeshStandardMaterial) return;
  const name = (m.name || "").toLowerCase();
  if (GOLD_RE.test(name)) {
    const brass = /brass/.test(name);
    m.envMapIntensity = brass ? 1.9 : 2.1;
    // slightly blurred reflections pick up more of the neon room than a mirror finish;
    // metalness < 1 leaves a diffuse term so the gold reads bright under the spot lights
    m.roughness = Math.max(Math.min(m.roughness, 0.3), 0.22);
    m.metalness = brass ? 0.72 : 0.86;
    if (!brass) {
      // self-coloured glow so the bullion reads hot gold under bloom without washing out
      m.emissive.setHex(0x7a4a00);
      m.emissiveIntensity = 0.55;
    } else {
      m.emissive.setHex(0x9a6412);
      m.emissiveIntensity = 0.8;
    }
  } else if (CHROME_RE.test(name)) {
    m.envMapIntensity = 1.9;
    m.roughness = Math.min(m.roughness, 0.16);
    m.metalness = Math.min(m.metalness, 0.9);
    m.emissive.setHex(0x0c0e12);
    m.emissiveIntensity = 0.35;
  } else if (ZINC_RE.test(name)) {
    m.envMapIntensity = 1.6;
    m.metalness = 0.8;
    m.roughness = Math.max(0.26, Math.min(m.roughness, 0.4));
    m.emissive.setHex(0x3a3c40);
    m.emissiveIntensity = 0.5;
  } else if (STEEL_RE.test(name)) {
    m.envMapIntensity = 1.7;
    m.metalness = 0.85;
    m.roughness = Math.max(0.24, Math.min(m.roughness, 0.4));
  } else if (/lacquer/.test(name)) {
    m.envMapIntensity = 1.35;
  } else {
    m.envMapIntensity = 1.05;
  }
  m.needsUpdate = true;
}

function disposeTemplate(root: THREE.Object3D): void {
  const materials = new Set<THREE.Material>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      const mat = mesh.material;
      if (Array.isArray(mat)) mat.forEach((x) => materials.add(x));
      else if (mat) materials.add(mat);
    }
  });
  for (const m of materials) m.dispose();
}

export class ModelBank {
  private readonly loader: GLTFLoader;
  private readonly basePath: string;
  private readonly templates = new Map<ModelId, THREE.Group>();
  private readonly failed = new Set<ModelId>();
  private readonly pending = new Set<ModelId>();
  private readonly readyCallbacks = new Map<ModelId, Set<ReadyCallback>>();
  private disposed = false;

  constructor(basePath = "/models") {
    this.basePath = basePath;
    this.loader = new GLTFLoader();
  }

  /** Kick off every model fetch (fire-and-forget; failures fall back silently). */
  preload(ids: readonly ModelId[] = MODEL_IDS): void {
    for (const id of ids) this.request(id);
  }

  private request(id: ModelId): void {
    if (this.disposed || this.templates.has(id) || this.pending.has(id) || this.failed.has(id)) return;
    this.pending.add(id);
    this.loader.load(
      modelUrl(id, this.basePath),
      (gltf) => {
        this.pending.delete(id);
        const tpl = gltf.scene;
        if (this.disposed) {
          disposeTemplate(tpl);
          return;
        }
        tpl.name = `${id}:template`;
        tpl.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          const mat = mesh.material;
          if (Array.isArray(mat)) mat.forEach(polishMaterial);
          else if (mat) polishMaterial(mat);
        });
        this.templates.set(id, tpl);
        const cbs = this.readyCallbacks.get(id);
        this.readyCallbacks.delete(id);
        cbs?.forEach((cb) => {
          try {
            cb(tpl);
          } catch (err) {
            console.warn(`[coin-pusher] model ${id} upgrade hook failed`, err);
          }
        });
      },
      undefined,
      (err: unknown) => {
        this.pending.delete(id);
        this.failed.add(id);
        // warn (not error) — the procedural fallback stays on screen
        console.warn(`[coin-pusher] ${id}.glb unavailable — using procedural fallback`, err);
      },
    );
  }

  has(id: ModelId): boolean {
    return this.templates.has(id);
  }

  get(id: ModelId): THREE.Group | null {
    return this.templates.get(id) ?? null;
  }

  /** Run `cb` as soon as the template exists (immediately when already loaded). Returns an unsubscribe. */
  whenReady(id: ModelId, cb: ReadyCallback): () => void {
    const tpl = this.templates.get(id);
    if (tpl) {
      cb(tpl);
      return () => {};
    }
    let set = this.readyCallbacks.get(id);
    if (!set) {
      set = new Set();
      this.readyCallbacks.set(id, set);
    }
    set.add(cb);
    this.request(id);
    return () => {
      this.readyCallbacks.get(id)?.delete(cb);
    };
  }

  /** Clone the template (shares geometry/material with the bank) or null when not loaded yet. */
  spawn(id: ModelId, opts: ModelSpawnOptions = {}): THREE.Group | null {
    const tpl = this.templates.get(id);
    if (!tpl) {
      this.request(id);
      return null;
    }
    const clone = tpl.clone(true);
    clone.name = `${id}:glb`;
    clone.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      // mark so owners never dispose the bank-owned geometry/materials
      mesh.userData.sharedModel = true;
      if (opts.castShadow !== undefined) mesh.castShadow = opts.castShadow;
      if (opts.receiveShadow !== undefined) mesh.receiveShadow = opts.receiveShadow;
    });
    return clone;
  }

  stats(): ModelStats {
    return {
      loaded: [...this.templates.keys()],
      failed: [...this.failed],
      pending: [...this.pending],
      total: MODEL_IDS.length,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const tpl of this.templates.values()) disposeTemplate(tpl);
    this.templates.clear();
    this.readyCallbacks.clear();
    this.pending.clear();
  }
}
