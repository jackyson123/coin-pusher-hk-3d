/**
 * v2.1.0 Sculta hard-surface model manifest.
 *
 * Every model is authored in `assets/sculta/<id>.sculta` (Sculta v0.6.0, Z-up) and exported to
 * `public/models/<id>.glb` (glTF Y-up). This module is intentionally free of three.js imports so
 * Vitest (node env) can verify the manifest and the shipped GLB files directly.
 */
export const MODEL_IDS = [
  "coin-chute",
  "pusher-bar",
  "gold-bullion",
  "cabinet-trim",
  "traffic-light",
  "minibus-sign",
  "lucky-cat-pedestal",
] as const;

export type ModelId = (typeof MODEL_IDS)[number];

export interface ModelManifestEntry {
  /** Public URL served by Next.js (`public/`). */
  file: string;
  /** Editable Sculta source next to the preview renders. */
  source: string;
  /** Human label (EN). */
  label: string;
  /** Human label (繁中 / 廣東話). */
  zh: string;
  /** Where the engine mounts it. */
  slot: string;
}

export const MODEL_MANIFEST: Record<ModelId, ModelManifestEntry> = {
  "coin-chute": {
    file: "/models/coin-chute.glb",
    source: "assets/sculta/coin-chute.sculta",
    label: "Coin chute & guide rail assembly",
    zh: "投幣槽／滑道組件",
    slot: "cabinet · top hopper (0, 2.86, 0)",
  },
  "pusher-bar": {
    file: "/models/pusher-bar.glb",
    source: "assets/sculta/pusher-bar.sculta",
    label: "Brushed-steel pusher bar / front guard",
    zh: "金屬推板／前護欄",
    slot: "cabinet · piston group (0, 0, pusherFrontZ)",
  },
  "gold-bullion": {
    file: "/models/gold-bullion.glb",
    source: "assets/sculta/gold-bullion.sculta",
    label: "$50 giant gold bullion",
    zh: "$50 巨型金磚",
    slot: "bonus · Lucky Wheel bullion body",
  },
  "cabinet-trim": {
    file: "/models/cabinet-trim.glb",
    source: "assets/sculta/cabinet-trim.sculta",
    label: "Arcade upright trim column",
    zh: "機殼邊柱／霓虹燈柱",
    slot: "cabinet · front pillars (±4.2, 1.35, 2.96)",
  },
  "traffic-light": {
    file: "/models/traffic-light.glb",
    source: "assets/sculta/traffic-light.sculta",
    label: "HK traffic light housing",
    zh: "港式紅綠燈殼",
    slot: "prize · light",
  },
  "minibus-sign": {
    file: "/models/minibus-sign.glb",
    source: "assets/sculta/minibus-sign.sculta",
    label: "Neon minibus sign bezel",
    zh: "霓虹小巴牌框",
    slot: "prize · sign",
  },
  "lucky-cat-pedestal": {
    file: "/models/lucky-cat-pedestal.glb",
    source: "assets/sculta/lucky-cat-pedestal.sculta",
    label: "Lucky cat lacquer pedestal",
    zh: "招財底座",
    slot: "prize · cat",
  },
};

/** Prize models: catalogue prize id → Sculta model id (prizes keep a procedural fallback too). */
export const PRIZE_MODEL_MAP = {
  light: "traffic-light",
  sign: "minibus-sign",
  cat: "lucky-cat-pedestal",
} as const satisfies Record<string, ModelId>;

export type ModelPrizeId = keyof typeof PRIZE_MODEL_MAP;

export function modelUrl(id: ModelId, basePath = "/models"): string {
  return `${basePath.replace(/\/$/, "")}/${id}.glb`;
}
