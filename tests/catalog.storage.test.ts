import { describe, expect, it } from "vitest";
import { PRIZE_CATALOG, emptyCollection, prizeById } from "@/lib/game/catalog";
import { SCORE, STORAGE_KEY } from "@/lib/game/constants";
import { defaultSave, sanitizeSave } from "@/lib/game/storage";

describe("prize catalog", () => {
  it("has exactly the six Hong Kong charms with unique ids", () => {
    expect(PRIZE_CATALOG).toHaveLength(6);
    const ids = PRIZE_CATALOG.map((p) => p.id);
    expect(new Set(ids).size).toBe(6);
    expect(ids).toEqual(["bun", "fishball", "bag", "milktea", "cat", "sign"]);
    expect(PRIZE_CATALOG.map((p) => p.name)).toEqual(["菠蘿油", "魚蛋串", "紅白藍膠袋", "凍奶茶", "招財貓", "霓虹小巴牌"]);
  });

  it("gives every charm a score, coin bonus, mass, collider and emoji", () => {
    for (const p of PRIZE_CATALOG) {
      expect(p.score).toBeGreaterThanOrEqual(500);
      expect(p.bonusCoins).toBeGreaterThan(0);
      expect(p.mass).toBeGreaterThan(0);
      expect(p.half.every((h) => h > 0)).toBe(true);
      expect(p.emoji.length).toBeGreaterThan(0);
      expect(p.nameEn.length).toBeGreaterThan(2);
      expect(p.blurb.length).toBeGreaterThan(2);
    }
  });

  it("looks up by id and throws on unknown ids", () => {
    expect(prizeById("cat").name).toBe("招財貓");
    expect(prizeById("sign").score).toBe(1200);
    expect(() => prizeById("nope" as never)).toThrow();
  });

  it("creates a zeroed collection for every prize", () => {
    const c = emptyCollection();
    for (const p of PRIZE_CATALOG) expect(c[p.id]).toBe(0);
  });
});

describe("save data sanitising", () => {
  it("returns defaults for garbage input", () => {
    expect(sanitizeSave(null)).toEqual(defaultSave());
    expect(sanitizeSave("nope")).toEqual(defaultSave());
    expect(sanitizeSave(42)).toEqual(defaultSave());
    expect(defaultSave().coins).toBe(SCORE.STARTING_COINS);
    expect(STORAGE_KEY).toMatch(/coin-pusher-hk-3d/);
  });

  it("keeps valid fields, clamps crazy values and fills missing ones", () => {
    const save = sanitizeSave({
      coins: 321.7,
      score: 12_345,
      bestScore: 5,
      collected: { cat: 3, bun: -4, nope: 9, sign: 2.9 },
      feverCount: 4,
      muted: true,
      totalDrops: 77,
    });
    expect(save.coins).toBe(321);
    expect(save.score).toBe(12_345);
    // bestScore never below the current score
    expect(save.bestScore).toBe(12_345);
    expect(save.collected.cat).toBe(3);
    expect(save.collected.bun).toBe(0);
    expect(save.collected.sign).toBe(2);
    expect(save.collected.fishball).toBe(0);
    expect(save.feverCount).toBe(4);
    expect(save.muted).toBe(true);
    expect(save.totalDrops).toBe(77);
    expect(save.totalWon).toBe(0);
  });

  it("rejects negative or non-finite numbers", () => {
    const save = sanitizeSave({ coins: -50, score: Number.POSITIVE_INFINITY, feverCount: "many", muted: "yes" });
    expect(save.coins).toBe(SCORE.STARTING_COINS);
    expect(save.score).toBe(0);
    expect(save.feverCount).toBe(0);
    expect(save.muted).toBe(false);
  });
});
