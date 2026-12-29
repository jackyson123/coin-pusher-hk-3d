import { describe, expect, it } from "vitest";
import { PRIZE_CATALOG, emptyCollection, prizeById } from "@/lib/game/catalog";
import { SCORE, STORAGE_KEY } from "@/lib/game/constants";
import { defaultSave, sanitizeSave } from "@/lib/game/storage";

describe("prize catalog (v2.0.0: 10 HK collectibles)", () => {
  it("has exactly the ten Hong Kong charms with unique ids", () => {
    expect(PRIZE_CATALOG).toHaveLength(10);
    const ids = PRIZE_CATALOG.map((p) => p.id);
    expect(new Set(ids).size).toBe(10);
    expect(ids).toEqual(["bun", "fishball", "bag", "milktea", "cat", "sign", "tart", "rice", "light", "tram"]);
    expect(PRIZE_CATALOG.map((p) => p.name)).toEqual([
      "菠蘿油",
      "魚蛋串",
      "紅白藍膠袋",
      "凍奶茶",
      "招財貓",
      "霓虹小巴牌",
      "酥皮蛋撻",
      "叉燒煎蛋飯",
      "港式紅綠燈",
      "叮叮電車模型",
    ]);
  });

  it("adds the four v2.0.0 charms with the expected English names", () => {
    expect(prizeById("tart").nameEn).toBe("Egg Tart");
    expect(prizeById("rice").nameEn).toBe("Char Siu Rice Bowl");
    expect(prizeById("light").nameEn).toBe("HK Traffic Light");
    expect(prizeById("tram").nameEn).toBe("HK Double-Decker Tram");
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
    expect(prizeById("tram").score).toBeGreaterThan(prizeById("bun").score);
    expect(() => prizeById("nope" as never)).toThrow();
  });

  it("creates a zeroed collection for every prize", () => {
    const c = emptyCollection();
    for (const p of PRIZE_CATALOG) expect(c[p.id]).toBe(0);
    expect(Object.keys(c)).toHaveLength(10);
  });
});

describe("save data sanitising", () => {
  it("returns defaults for garbage input", () => {
    expect(sanitizeSave(null)).toEqual(defaultSave());
    expect(sanitizeSave("nope")).toEqual(defaultSave());
    expect(sanitizeSave(42)).toEqual(defaultSave());
    expect(defaultSave().coins).toBe(SCORE.STARTING_COINS);
    expect(STORAGE_KEY).toMatch(/coin-pusher-hk-3d/);
    // v2.0.0 fields start at zero
    expect(defaultSave().rankIndex).toBe(0);
    expect(defaultSave().missionIndex).toBe(0);
    expect(defaultSave().missionsDone).toBe(0);
    expect(defaultSave().bestCascade).toBe(0);
    expect(defaultSave().luckySpins).toBe(0);
    expect(defaultSave().bullionWon).toBe(0);
  });

  it("keeps valid fields, clamps crazy values and fills missing ones", () => {
    const save = sanitizeSave({
      coins: 321.7,
      score: 12_345,
      bestScore: 5,
      collected: { cat: 3, bun: -4, nope: 9, sign: 2.9, tart: 2, tram: 1 },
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
    expect(save.collected.tart).toBe(2);
    expect(save.collected.tram).toBe(1);
    expect(save.collected.light).toBe(0);
    expect(save.collected.rice).toBe(0);
    expect(save.feverCount).toBe(4);
    expect(save.muted).toBe(true);
    expect(save.totalDrops).toBe(77);
    expect(save.totalWon).toBe(0);
  });

  it("restores v2.0.0 progression fields and derives the arcade rank from coins pushed out", () => {
    const save = sanitizeSave({
      totalWon: 80,
      rankIndex: 0,
      missionIndex: 2,
      missionsDone: 7,
      bestCascade: 5,
      luckySpins: 9,
      bullionWon: 2,
    });
    expect(save.totalWon).toBe(80);
    // totalWon 80 => 推銀神手 (index 2) even though the stored index was stale
    expect(save.rankIndex).toBe(2);
    expect(save.missionIndex).toBe(2);
    expect(save.missionsDone).toBe(7);
    expect(save.bestCascade).toBe(5);
    expect(save.luckySpins).toBe(9);
    expect(save.bullionWon).toBe(2);
    // stale-but-higher stored rank is kept (never downgrade)
    expect(sanitizeSave({ totalWon: 0, rankIndex: 4 }).rankIndex).toBe(4);
    // out-of-range rank is clamped
    expect(sanitizeSave({ totalWon: 0, rankIndex: 99 }).rankIndex).toBe(4);
  });

  it("rejects negative or non-finite numbers", () => {
    const save = sanitizeSave({ coins: -50, score: Number.POSITIVE_INFINITY, feverCount: "many", muted: "yes", luckySpins: -3, bestCascade: Number.NaN });
    expect(save.coins).toBe(SCORE.STARTING_COINS);
    expect(save.score).toBe(0);
    expect(save.feverCount).toBe(0);
    expect(save.muted).toBe(false);
    expect(save.luckySpins).toBe(0);
    expect(save.bestCascade).toBe(0);
  });
});
