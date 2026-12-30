import type { PrizeId } from "./catalog";
import type { CoinMode } from "./specialCoins";
import type { LuckyOutcome } from "./lucky";

/** Events the engine pushes to the React HUD layer. */
export type GameEvent =
  | { type: "coinWon"; value: number; score: number; sx: number; sy: number; fever: boolean; mult: number; cascade: number }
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
  | { type: "refill"; amount: number }
  | { type: "notice"; text: string }
  | { type: "luckySpin"; outcome: LuckyOutcome; source: "capsule" | "gate" | "manual"; sx: number; sy: number }
  | { type: "luckyAward"; outcome: LuckyOutcome; detail: string; coins: number; score: number }
  | { type: "bullionWon"; value: number; score: number; sx: number; sy: number }
  | { type: "bullionLost" }
  | { type: "cascade"; count: number; mult: number; sx: number; sy: number }
  | { type: "missionProgress"; id: string; name: string; progress: number; target: number }
  | { type: "missionComplete"; id: string; name: string; reward: number; nextName: string; nextEmoji: string; nextTarget: number }
  | { type: "rankUp"; index: number; name: string; emoji: string }
  | { type: "superPush"; seconds: number }
  | { type: "megaImpact" }
  | { type: "coinMode"; mode: CoinMode };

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
  lastDrop: { x: number; type: string; z: number; y: number; mode: CoinMode } | null;
  lastWin: { value: number; score: number; mult: number; cascade: number } | null;
  bend: number;
  /** v2.0.0 gameplay state */
  coinMode: CoinMode;
  modeCooldowns: Record<CoinMode, number>;
  modeDrops: Record<CoinMode, number>;
  cascade: { count: number; mult: number; timer: number; best: number };
  mission: { index: number; id: string; name: string; emoji: string; target: number; progress: number; reward: number; done: number };
  lucky: { spins: number; lastOutcome: LuckyOutcome | null; gateX: number; gateVx: number; gateReady: boolean; capsules: number; bullions: number };
  superPushLeft: number;
  megaImpacts: number;
  bullionWon: number;
  missionsDone: number;
  rank: { index: number; name: string; nameEn: string; emoji: string; next: string | null; toNext: number; pct: number };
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
    flash: number;
    exposure: number;
    /** v2.1.0 Sculta .glb assets: loaded / failed / pending ids (procedural fallbacks stay if any fail). */
    models: { loaded: string[]; failed: string[]; pending: string[]; total: number };
  };
  pools: {
    coinsActive: number;
    coinsCap: number;
    prizesActive: number;
    prizesCap: number;
    capsulesActive: number;
    bullionsActive: number;
    sceneChildren: number;
    neonStrips: number;
    pegs: number;
    bumpersUp: boolean;
  };
  canvas: { w: number; h: number };
  canDrop: boolean;
}
