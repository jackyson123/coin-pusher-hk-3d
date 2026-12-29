import { describe, expect, it } from "vitest";
import { COIN_TYPES } from "@/lib/game/constants";
import {
  COIN_MODES,
  COIN_MODE_IDS,
  canUseMode,
  coinModeById,
  cooldownPct,
  createModeCooldowns,
  createModeDrops,
  scaledCoinCollider,
  spreadOffsets,
  tickModeCooldowns,
} from "@/lib/game/specialCoins";

describe("special coin modes", () => {
  it("offers normal, heavy, spread and mega with the approved tuning", () => {
    expect(COIN_MODES).toHaveLength(4);
    expect(COIN_MODE_IDS).toEqual(["normal", "heavy", "spread", "mega"]);
    const normal = coinModeById("normal");
    const heavy = coinModeById("heavy");
    const spread = coinModeById("spread");
    const mega = coinModeById("mega");

    expect(normal.name).toBe("普通港幣");
    expect(normal.cost).toBe(1);
    expect(normal.cooldown).toBe(0);
    expect(normal.count).toBe(1);

    expect(heavy.name).toBe("重磅大金幣");
    expect(heavy.cost).toBe(1);
    expect(heavy.cooldown).toBe(6);
    expect(heavy.massScale).toBe(3);
    expect(heavy.radiusScale).toBeGreaterThan(1);
    expect(heavy.count).toBe(1);
    expect(heavy.baseTypeIndex).toBeGreaterThanOrEqual(0);
    expect(heavy.baseTypeIndex).toBeLessThan(COIN_TYPES.length);

    expect(spread.name).toBe("三連發散射");
    expect(spread.cost).toBe(3);
    expect(spread.cooldown).toBe(5);
    expect(spread.count).toBe(3);

    expect(mega.name).toBe("超級巨幣");
    expect(mega.cost).toBe(1);
    expect(mega.cooldown).toBe(10);
    expect(mega.radiusScale).toBeGreaterThan(heavy.radiusScale);
    expect(mega.massScale).toBeGreaterThan(heavy.massScale);
    expect(mega.value).toBe(10);
  });

  it("looks up modes and throws on unknown ids", () => {
    expect(coinModeById("heavy").short).toBe("重磅");
    expect(() => coinModeById("nope" as never)).toThrow();
  });

  it("gates usage on cooldown and wallet (spread costs 3 coins)", () => {
    const spread = coinModeById("spread");
    expect(canUseMode(spread, 0, 3)).toBe(true);
    expect(canUseMode(spread, 0, 2)).toBe(false);
    expect(canUseMode(spread, 0.1, 50)).toBe(false);
    const heavy = coinModeById("heavy");
    expect(canUseMode(heavy, 0, 1)).toBe(true);
    expect(canUseMode(heavy, 3, 99)).toBe(false);
    expect(canUseMode(coinModeById("normal"), 0, 1)).toBe(true);
    expect(canUseMode(coinModeById("normal"), 0, 0)).toBe(false);
  });

  it("ticks cooldowns down to zero and keeps the same reference when idle", () => {
    const cd = createModeCooldowns();
    expect(cd).toEqual({ normal: 0, heavy: 0, spread: 0, mega: 0 });
    expect(tickModeCooldowns(cd, 0.5)).toBe(cd);

    const active = { normal: 0, heavy: 6, spread: 5, mega: 10 };
    const after = tickModeCooldowns(active, 1.5);
    expect(after.heavy).toBeCloseTo(4.5);
    expect(after.spread).toBeCloseTo(3.5);
    expect(after.mega).toBeCloseTo(8.5);
    expect(active.heavy).toBe(6); // pure

    const done = tickModeCooldowns({ normal: 0, heavy: 0.2, spread: 0, mega: 0 }, 5);
    expect(done.heavy).toBe(0);
  });

  it("reports cooldown progress 0..1 for the HUD ring", () => {
    const heavy = coinModeById("heavy");
    expect(cooldownPct(heavy, 6)).toBe(0);
    expect(cooldownPct(heavy, 3)).toBeCloseTo(0.5);
    expect(cooldownPct(heavy, 0)).toBe(1);
    expect(cooldownPct(coinModeById("normal"), 0)).toBe(1);
  });

  it("spreads three coins evenly for the triple drop and one for the rest", () => {
    const spread = coinModeById("spread");
    const offsets = spreadOffsets(spread);
    expect(offsets).toHaveLength(3);
    expect(offsets[0]).toBeCloseTo(-spread.spread);
    expect(offsets[1]).toBe(0);
    expect(offsets[2]).toBeCloseTo(spread.spread);
    expect(spreadOffsets(coinModeById("heavy"))).toEqual([0]);
    expect(spreadOffsets(coinModeById("normal"))).toEqual([0]);
    expect(spreadOffsets(coinModeById("mega"))).toEqual([0]);
  });

  it("gives special coins a larger collider and mass that still fit the cannon-es coin body", () => {
    const base = COIN_TYPES[2]; // $5 gold, the heavy coin mesh
    const normal = scaledCoinCollider(base.radius, 1);
    expect(normal.hx).toBeCloseTo(base.radius * 0.9);
    expect(normal.hy).toBeCloseTo(0.045);
    const heavy = scaledCoinCollider(base.radius, coinModeById("heavy").radiusScale);
    expect(heavy.hx).toBeCloseTo(base.radius * 0.9 * 1.4);
    expect(heavy.hx).toBeGreaterThan(normal.hx);
    expect(heavy.hy).toBeGreaterThan(normal.hy);
    const mega = scaledCoinCollider(COIN_TYPES[3].radius, coinModeById("mega").radiusScale);
    expect(mega.hx).toBeGreaterThan(heavy.hx);
    expect(mega.hx).toBeLessThan(0.5); // still narrower than a half-playfield lane
  });

  it("creates independent drop counters per mode", () => {
    const a = createModeDrops();
    const b = createModeDrops();
    a.heavy += 1;
    expect(b.heavy).toBe(0);
    expect(a).toEqual({ normal: 0, heavy: 1, spread: 0, mega: 0 });
  });
});
