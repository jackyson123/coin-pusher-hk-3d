import type { PrizeId } from "./catalog";

/** Events the engine pushes to the React HUD layer. */
export type GameEvent =
  | { type: "coinWon"; value: number; score: number; sx: number; sy: number; fever: boolean }
  | { type: "prizeWon"; prize: PrizeId; name: string; emoji: string; score: number; coins: number; sx: number; sy: number }
  | { type: "slotHit"; score: number; meter: number; fever: boolean; sx: number; sy: number }
  | { type: "gutter"; sx: number; sy: number }
  | { type: "feverStart" }
  | { type: "feverEnd" }
  | { type: "shake"; tilted: boolean }
  | { type: "tilt" }
  | { type: "restock"; prize: PrizeId; name: string; emoji: string }
  | { type: "prizeLost"; name: string; emoji: string }
  | { type: "full" }
  | { type: "refill"; amount: number };

/** Serializable snapshot exposed for the HUD and E2E hooks. */
export interface EngineSnapshot {
  ready: boolean;
  coins: number;
  score: number;
  bestScore: number;
  feverMeter: number;
  feverActive: boolean;
  feverTimeLeft: number;
  feverCount: number;
  feverReady: boolean;
  prizeKinds: number;
  prizesWon: number;
  collected: Record<PrizeId, number>;
  activeCoins: number;
  activePrizes: number;
  prizeField: PrizeId[];
  shelfZ: number;
  slotX: number;
  slotVx: number;
  time: number;
  aimX: number;
  autoDrop: boolean;
  muted: boolean;
  shakeCooldown: number;
  shakeLock: number;
  tilt: number;
  tiltEvents: number;
  shakeCount: number;
  drops: number;
  won: number;
  lost: number;
  slotHits: number;
  feverShower: number;
  lastDrop: { x: number; type: string; z: number; y: number } | null;
  bend: number;
  diagnostics: {
    calls: number;
    triangles: number;
    geometries: number;
    textures: number;
    programs: number;
    dpr: number;
    width: number;
    height: number;
    contextLost: boolean;
    restores: number;
    post: boolean;
    passes: number;
    bloom: number;
    stepMs: number;
    bodies: number;
  };
  pools: {
    coinsActive: number;
    coinsCap: number;
    prizesActive: number;
    prizesCap: number;
    sceneChildren: number;
    neonStrips: number;
    pegs: number;
    bumpersUp: boolean;
  };
  canvas: { w: number; h: number };
  canDrop: boolean;
}
