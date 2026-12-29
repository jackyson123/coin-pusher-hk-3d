/**
 * 特殊功能幣切換（Special Coin Switcher）— pure tuning + cooldown helpers.
 *
 * Normal drops use the weighted $1/$2/$5/$10 HK coin mix. The three special
 * modes reuse the same cannon-es coin bodies and InstancedMesh pools, just with
 * a scaled collider/mass and (for spread) three coins per activation.
 */

export type CoinMode = "normal" | "heavy" | "spread" | "mega";

export const COIN_MODE_IDS: readonly CoinMode[] = ["normal", "heavy", "spread", "mega"] as const;

export interface CoinModeDef {
  id: CoinMode;
  name: string;
  /** Compact label for the bottom switcher. */
  short: string;
  nameEn: string;
  emoji: string;
  /** Coins spent per activation. */
  cost: number;
  /** Cooldown between activations (seconds); 0 = none. */
  cooldown: number;
  /** Visual + collider radius multiplier. */
  radiusScale: number;
  /** Mass multiplier applied to the base coin weight. */
  massScale: number;
  /** Payout value when a special coin falls off the front edge (0 = use base coin value). */
  value: number;
  /** How many physical coins one activation drops. */
  count: number;
  /** Horizontal spread between coins (world units) for multi-drop modes. */
  spread: number;
  /** Which COIN_TYPES instanced mesh renders the special coin. */
  baseTypeIndex: number;
  accent: string;
  desc: string;
}

export const COIN_MODES: readonly CoinModeDef[] = [
  {
    id: "normal",
    name: "普通港幣",
    short: "普通",
    nameEn: "HK Coin",
    emoji: "🪙",
    cost: 1,
    cooldown: 0,
    radiusScale: 1,
    massScale: 1,
    value: 0,
    count: 1,
    spread: 0,
    baseTypeIndex: -1,
    accent: "#ffe66d",
    desc: "隨機面值 $1 / $2 / $5 / $10，每次 1 個金幣",
  },
  {
    id: "heavy",
    name: "重磅大金幣",
    short: "重磅",
    nameEn: "Heavy Gold Coin",
    emoji: "🟡",
    cost: 1,
    cooldown: 6,
    radiusScale: 1.4,
    massScale: 3,
    value: 5,
    count: 1,
    spread: 0,
    baseTypeIndex: 2,
    accent: "#ffb020",
    desc: "$5 大金幣，3 倍重量撞散死角金幣堆",
  },
  {
    id: "spread",
    name: "三連發散射",
    short: "三連發",
    nameEn: "Triple Spread",
    emoji: "✨",
    cost: 3,
    cooldown: 5,
    radiusScale: 1,
    massScale: 1,
    value: 0,
    count: 3,
    spread: 0.46,
    baseTypeIndex: -1,
    accent: "#35f2ff",
    desc: "一撳同時跌 3 粒金幣（扣 3 金幣）",
  },
  {
    id: "mega",
    name: "超級巨幣",
    short: "巨幣",
    nameEn: "Mega Impact Coin",
    emoji: "💥",
    cost: 1,
    cooldown: 10,
    radiusScale: 1.95,
    massScale: 6,
    value: 10,
    count: 1,
    spread: 0,
    baseTypeIndex: 3,
    accent: "#ff3df2",
    desc: "巨型 $10 衝擊幣，落地震飛周圍金幣",
  },
] as const;

export function coinModeById(id: CoinMode): CoinModeDef {
  const found = COIN_MODES.find((m) => m.id === id);
  if (!found) throw new Error(`Unknown coin mode ${id}`);
  return found;
}

export function createModeCooldowns(): Record<CoinMode, number> {
  return { normal: 0, heavy: 0, spread: 0, mega: 0 };
}

export function createModeDrops(): Record<CoinMode, number> {
  return { normal: 0, heavy: 0, spread: 0, mega: 0 };
}

/** Decrement every cooldown; returns the same object when nothing is ticking. */
export function tickModeCooldowns(cd: Record<CoinMode, number>, dt: number): Record<CoinMode, number> {
  let changed = false;
  for (const id of COIN_MODE_IDS) {
    if (cd[id] > 0) {
      changed = true;
      break;
    }
  }
  if (!changed) return cd;
  const next = { ...cd };
  for (const id of COIN_MODE_IDS) next[id] = Math.max(0, next[id] - dt);
  return next;
}

/** Whether a mode can be activated with the given cooldown remaining and wallet. */
export function canUseMode(def: CoinModeDef, cooldownLeft: number, coins: number): boolean {
  return cooldownLeft <= 0 && coins >= def.cost;
}

/** Fraction 0..1 of the cooldown that has elapsed (1 = ready). */
export function cooldownPct(def: CoinModeDef, cooldownLeft: number): number {
  if (def.cooldown <= 0) return 1;
  return Math.max(0, Math.min(1, 1 - cooldownLeft / def.cooldown));
}

/** Horizontal offsets (world x) of the coins dropped by one activation. */
export function spreadOffsets(def: CoinModeDef): number[] {
  if (def.count <= 1 || def.spread <= 0) return [0];
  const out: number[] = [];
  const mid = (def.count - 1) / 2;
  for (let i = 0; i < def.count; i += 1) out.push((i - mid) * def.spread);
  return out;
}

/** Collider half extents for a special coin built on top of a base coin type. */
export function scaledCoinCollider(baseRadius: number, radiusScale: number): { hx: number; hy: number } {
  const s = Math.max(1, radiusScale);
  return { hx: baseRadius * 0.9 * s, hy: 0.045 * (1 + (s - 1) * 0.4) };
}
