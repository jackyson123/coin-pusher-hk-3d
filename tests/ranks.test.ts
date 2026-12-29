import { describe, expect, it } from "vitest";
import { ARCADE_RANKS, rankFor, rankIndexFor, rankProgress } from "@/lib/game/ranks";

describe("Arcade Ranks (機舖稱號)", () => {
  it("defines the five ranks in order from 旺角新手 to 旺角機皇", () => {
    expect(ARCADE_RANKS).toHaveLength(5);
    expect(ARCADE_RANKS.map((r) => r.name)).toEqual(["旺角新手", "機舖熟客", "推銀神手", "霓虹達人", "旺角機皇"]);
    expect(ARCADE_RANKS[0].minCoins).toBe(0);
    for (let i = 1; i < ARCADE_RANKS.length; i += 1) {
      expect(ARCADE_RANKS[i].minCoins).toBeGreaterThan(ARCADE_RANKS[i - 1].minCoins);
    }
    for (const r of ARCADE_RANKS) {
      expect(r.emoji.length).toBeGreaterThan(0);
      expect(r.nameEn.length).toBeGreaterThan(3);
      expect(r.blurb.length).toBeGreaterThan(3);
    }
  });

  it("maps total coins pushed out to the right rank index", () => {
    expect(rankIndexFor(0)).toBe(0);
    expect(rankIndexFor(24)).toBe(0);
    expect(rankIndexFor(25)).toBe(1);
    expect(rankIndexFor(74)).toBe(1);
    expect(rankIndexFor(75)).toBe(2);
    expect(rankIndexFor(149)).toBe(2);
    expect(rankIndexFor(150)).toBe(3);
    expect(rankIndexFor(299)).toBe(3);
    expect(rankIndexFor(300)).toBe(4);
    expect(rankIndexFor(99999)).toBe(4);
    // garbage input falls back to the first rank
    expect(rankIndexFor(Number.NaN)).toBe(0);
    expect(rankIndexFor(-50)).toBe(0);
  });

  it("returns the rank object for a coin count", () => {
    expect(rankFor(0).name).toBe("旺角新手");
    expect(rankFor(30).name).toBe("機舖熟客");
    expect(rankFor(80).name).toBe("推銀神手");
    expect(rankFor(160).name).toBe("霓虹達人");
    expect(rankFor(500).name).toBe("旺角機皇");
  });

  it("reports progress towards the next rank", () => {
    const p0 = rankProgress(0);
    expect(p0.index).toBe(0);
    expect(p0.next?.name).toBe("機舖熟客");
    expect(p0.toNext).toBe(25);
    expect(p0.pct).toBe(0);

    const pMid = rankProgress(50); // 機舖熟客 25..74, halfway to 推銀神手 at 75
    expect(pMid.index).toBe(1);
    expect(pMid.next?.name).toBe("推銀神手");
    expect(pMid.toNext).toBe(25);
    expect(pMid.pct).toBeCloseTo(0.5);

    const pTop = rankProgress(300);
    expect(pTop.index).toBe(4);
    expect(pTop.next).toBeNull();
    expect(pTop.toNext).toBe(0);
    expect(pTop.pct).toBe(1);
  });

  it("reaches the next rank exactly at the threshold coin", () => {
    expect(rankProgress(24).index).toBe(0);
    expect(rankProgress(24).toNext).toBe(1);
    expect(rankProgress(25).index).toBe(1);
    expect(rankProgress(25).toNext).toBe(50);
  });
});
