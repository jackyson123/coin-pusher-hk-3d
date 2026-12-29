import { describe, expect, it } from "vitest";
import { LUCKY, JACKPOT, SUPER_PUSH } from "@/lib/game/constants";
import {
  LUCKY_OUTCOMES,
  LUCKY_SLICE_COUNT,
  isLuckyOutcome,
  isOutcomeAtPointer,
  luckyOutcomeById,
  parseLuckyOverride,
  sliceCentreAngle,
  spinLuckyWheel,
  wheelGradient,
  wheelTargetRotation,
  type LuckyOutcome,
} from "@/lib/game/lucky";

describe("Lucky Wheel outcomes", () => {
  it("has the four approved outcomes with weights summing to 1", () => {
    expect(LUCKY_OUTCOMES).toHaveLength(4);
    expect(LUCKY_OUTCOMES.map((o) => o.id)).toEqual(["bullion", "rain", "superPush", "fever50"]);
    const total = LUCKY_OUTCOMES.reduce((s, o) => s + o.weight, 0);
    expect(total).toBeCloseTo(1, 9);
    for (const o of LUCKY_OUTCOMES) {
      expect(o.weight).toBeGreaterThan(0);
      expect(o.label.length).toBeGreaterThan(2);
      expect(o.headline.length).toBeGreaterThan(2);
      expect(o.emoji.length).toBeGreaterThan(0);
      expect(o.detail.length).toBeGreaterThan(4);
      expect(o.color).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("maps a uniform roll r to a weighted outcome deterministically", () => {
    // cumulative: bullion 0.18, rain 0.50, superPush 0.76, fever50 1.00
    expect(spinLuckyWheel(0)).toBe("bullion");
    expect(spinLuckyWheel(0.179)).toBe("bullion");
    expect(spinLuckyWheel(0.18)).toBe("rain");
    expect(spinLuckyWheel(0.499)).toBe("rain");
    expect(spinLuckyWheel(0.5)).toBe("superPush");
    expect(spinLuckyWheel(0.759)).toBe("superPush");
    expect(spinLuckyWheel(0.76)).toBe("fever50");
    expect(spinLuckyWheel(0.9999)).toBe("fever50");
    // garbage input never throws and still returns a valid outcome
    expect(isLuckyOutcome(spinLuckyWheel(Number.NaN))).toBe(true);
    expect(isLuckyOutcome(spinLuckyWheel(-5))).toBe(true);
    expect(isLuckyOutcome(spinLuckyWheel(7))).toBe(true);
  });

  it("gives every outcome a roughly matching share over many rolls", () => {
    const counts: Record<LuckyOutcome, number> = { bullion: 0, rain: 0, superPush: 0, fever50: 0 };
    const N = 20000;
    for (let i = 0; i < N; i += 1) counts[spinLuckyWheel((i + 0.5) / N)] += 1;
    for (const o of LUCKY_OUTCOMES) {
      expect(counts[o.id] / N).toBeCloseTo(o.weight, 2);
    }
  });

  it("keeps the reward numbers aligned with the brief", () => {
    expect(LUCKY.BULLION_VALUE).toBe(50);
    expect(LUCKY.RAIN_COUNT).toBe(15);
    expect(SUPER_PUSH.DURATION).toBe(8);
    expect(LUCKY.FEVER_METER).toBe(50);
  });
});

describe("Lucky Wheel geometry", () => {
  it("slices every outcome into its own quadrant", () => {
    expect(LUCKY_SLICE_COUNT).toBe(4);
    expect(LUCKY_OUTCOMES.map((o) => o.slice)).toEqual([0, 1, 2, 3]);
    expect(sliceCentreAngle(0)).toBe(45);
    expect(sliceCentreAngle(1)).toBe(135);
    expect(sliceCentreAngle(2)).toBe(225);
    expect(sliceCentreAngle(3)).toBe(315);
  });

  it("builds a conic-gradient with all four colours", () => {
    const g = wheelGradient();
    expect(g.startsWith("conic-gradient(")).toBe(true);
    for (const o of LUCKY_OUTCOMES) expect(g).toContain(o.color);
  });

  it("spins forward at least two full turns and lands the awarded outcome under the pointer", () => {
    for (const o of LUCKY_OUTCOMES) {
      const target = wheelTargetRotation(o.id, 0);
      expect(target).toBeGreaterThanOrEqual(720);
      expect(isOutcomeAtPointer(o.id, target)).toBe(true);
      // spinning again from that position goes around again
      const next = wheelTargetRotation(o.id === "bullion" ? "rain" : "bullion", target);
      expect(next).toBeGreaterThan(target + 700);
      const landed = o.id === "bullion" ? "rain" : "bullion";
      expect(isOutcomeAtPointer(landed, next)).toBe(true);
    }
  });

  it("does not report the wrong outcome under the pointer", () => {
    const rot = wheelTargetRotation("fever50", 0);
    expect(isOutcomeAtPointer("fever50", rot)).toBe(true);
    expect(isOutcomeAtPointer("bullion", rot)).toBe(false);
    expect(isOutcomeAtPointer("rain", rot)).toBe(false);
    expect(isOutcomeAtPointer("superPush", rot)).toBe(false);
  });

  it("throws on unknown outcome ids and parses the QA URL override", () => {
    expect(() => luckyOutcomeById("nope" as never)).toThrow();
    expect(parseLuckyOverride("bullion")).toBe("bullion");
    expect(parseLuckyOverride("nope")).toBeNull();
    expect(parseLuckyOverride(null)).toBeNull();
  });
});

describe("JACKPOT gate constants", () => {
  it("sits below the Fever ring with a live cooldown and a single capsule on the field", () => {
    expect(JACKPOT.Y).toBeLessThan(2.1); // below TABLE.SLOT_Y
    expect(JACKPOT.COOLDOWN).toBeGreaterThan(0);
    expect(JACKPOT.MAX_CAPSULES).toBe(1);
    expect(JACKPOT.RADIUS).toBeGreaterThan(0.3);
  });
});
