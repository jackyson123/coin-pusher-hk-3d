/**
 * 轉轉幸運輪（Lucky Wheel）— pure logic shared by the engine, HUD overlay, unit tests and E2E.
 *
 * Four equally-sized neon slices; the weighted spin decides the prize and the
 * wheel rotation is derived from the winning slice so the pointer always lands
 * on the slice that was actually awarded.
 */

export type LuckyOutcome = "bullion" | "rain" | "superPush" | "fever50";

export interface LuckyOutcomeDef {
  id: LuckyOutcome;
  /** Short label used on the wheel slice. */
  label: string;
  /** Banner headline shown in the result pop. */
  headline: string;
  emoji: string;
  color: string;
  /** Probability weight (all weights sum to 1). */
  weight: number;
  /** Slice index on the wheel (clockwise from the pointer at the top). */
  slice: number;
  detail: string;
}

export const LUCKY_OUTCOMES: readonly LuckyOutcomeDef[] = [
  {
    id: "bullion",
    label: "金磚 $50",
    headline: "$50 巨型金磚",
    emoji: "🪙",
    color: "#ffd23f",
    weight: 0.18,
    slice: 0,
    detail: "重磅金磚跌落場，推郁成排金幣！",
  },
  {
    id: "rain",
    label: "金幣雨 +15",
    headline: "金幣雨 +15",
    emoji: "🌧️",
    color: "#35f2ff",
    weight: 0.32,
    slice: 1,
    detail: "15 個免費金幣由天而降！",
  },
  {
    id: "superPush",
    label: "超級推力 8 秒",
    headline: "超級推力 8 秒",
    emoji: "🚀",
    color: "#ff3df2",
    weight: 0.26,
    slice: 2,
    detail: "推銀活塞加速 2 倍 8 秒！",
  },
  {
    id: "fever50",
    label: "Fever +50%",
    headline: "Fever 能量 +50%",
    emoji: "🔥",
    color: "#b6ff5c",
    weight: 0.24,
    slice: 3,
    detail: "Fever 能量即加 50%！",
  },
] as const;

export const LUCKY_SLICE_COUNT = LUCKY_OUTCOMES.length;

export function luckyOutcomeById(id: LuckyOutcome): LuckyOutcomeDef {
  const found = LUCKY_OUTCOMES.find((o) => o.id === id);
  if (!found) throw new Error(`Unknown lucky outcome ${id}`);
  return found;
}

export function isLuckyOutcome(v: unknown): v is LuckyOutcome {
  return typeof v === "string" && LUCKY_OUTCOMES.some((o) => o.id === v);
}

/** Weighted pick from a uniform random number r in [0, 1). */
export function spinLuckyWheel(r: number): LuckyOutcome {
  const total = LUCKY_OUTCOMES.reduce((s, o) => s + o.weight, 0);
  const clamped = Number.isFinite(r) ? Math.min(0.999999, Math.max(0, r)) : 0;
  let roll = clamped * total;
  for (const o of LUCKY_OUTCOMES) {
    roll -= o.weight;
    if (roll < 0) return o.id;
  }
  return LUCKY_OUTCOMES[LUCKY_OUTCOMES.length - 1].id;
}

/** Centre angle (degrees, clockwise from the pointer) of a slice. */
export function sliceCentreAngle(slice: number): number {
  const seg = 360 / LUCKY_SLICE_COUNT;
  const s = ((slice % LUCKY_SLICE_COUNT) + LUCKY_SLICE_COUNT) % LUCKY_SLICE_COUNT;
  return s * seg + seg / 2;
}

/** CSS conic-gradient stops for the wheel (slice 0 starts at the top). */
export function wheelGradient(): string {
  const seg = 360 / LUCKY_SLICE_COUNT;
  const stops = LUCKY_OUTCOMES.map((o, i) => `${o.color} ${i * seg}deg ${(i + 1) * seg}deg`);
  return `conic-gradient(from 0deg, ${stops.join(", ")})`;
}

/** True when a wheel rotated clockwise by `rotationDeg` shows `outcome` under the top pointer. */
export function isOutcomeAtPointer(outcome: LuckyOutcome, rotationDeg: number): boolean {
  const seg = 360 / LUCKY_SLICE_COUNT;
  const centre = sliceCentreAngle(luckyOutcomeById(outcome).slice);
  // The slice centre moves to (centre + rotation) mod 360; the pointer sits at 0.
  const shown = ((-rotationDeg % 360) + 360) % 360;
  const diff = Math.abs(((shown - centre + 540) % 360) - 180);
  return diff <= seg / 2;
}

/**
 * Rotation (degrees) the wheel should settle at to land `outcome` under the
 * pointer, always spinning at least two full turns forward from the current angle.
 */
export function wheelTargetRotation(outcome: LuckyOutcome, currentRotationDeg: number): number {
  const centre = sliceCentreAngle(luckyOutcomeById(outcome).slice);
  const targetMod = (360 - centre + 360) % 360;
  const curMod = ((currentRotationDeg % 360) + 360) % 360;
  const extra = (targetMod - curMod + 360) % 360;
  return currentRotationDeg + 720 + extra;
}

/** Parse a `?lucky=` URL override for automated screenshots / QA. */
export function parseLuckyOverride(value: string | null | undefined): LuckyOutcome | null {
  if (!value) return null;
  return isLuckyOutcome(value) ? value : null;
}
