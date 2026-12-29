import { expect, test } from "@playwright/test";
import { LUCKY_OUTCOMES } from "../src/lib/game/lucky";
import { advance, boot, collectErrors, seedSave, state, tap } from "./helpers";

/** Aim at where the moving fever ring will be when the coin crosses its sensor plane. */
async function dropIntoSlot(page: import("@playwright/test").Page): Promise<boolean> {
  return page.evaluate(() => {
    const api = window.__coinPusher!;
    const s = api.snapshot();
    const x = Math.max(-3, Math.min(3, s.slotX + s.slotVx * 0.115));
    return api.dropAt(x);
  });
}

test.describe("v2.0.0 — special coin switcher", () => {
  test("switches between heavy / spread / mega coins with cooldowns and cost", async ({ page, isMobile }) => {
    const errors = collectErrors(page);
    await boot(page);
    await advance(page, 0.5);

    // switcher shows the four modes, normal selected by default
    for (const id of ["normal", "heavy", "spread", "mega"]) {
      await expect(page.getByTestId(`coin-mode-${id}`)).toBeVisible();
    }
    await expect(page.getByTestId("coin-mode-normal")).toHaveAttribute("aria-pressed", "true");

    // ── 重磅大金幣: 3x mass, 1 coin, 6s cooldown ──
    await tap(page, "coin-mode-heavy", isMobile);
    await expect.poll(async () => (await state(page)).coinMode).toBe("heavy");
    await expect(page.getByTestId("coin-mode-heavy")).toHaveAttribute("aria-pressed", "true");
    const before = await state(page);
    const okHeavy = await page.evaluate(() => window.__coinPusher!.dropAt(0.4));
    expect(okHeavy).toBe(true);
    await expect.poll(async () => (await state(page)).modeDrops.heavy).toBe(1);
    let s = await state(page);
    expect(s.coins).toBe(before.coins - 1);
    expect(s.lastDrop!.mode).toBe("heavy");
    expect(s.lastDrop!.type).toBe("c5");
    expect(s.modeCooldowns.heavy).toBeGreaterThan(5.5);
    expect(s.modeCooldowns.heavy).toBeLessThanOrEqual(6);
    await expect(page.getByTestId("coin-mode-heavy")).toContainText("s");
    await expect(page.getByTestId("coin-mode-heavy")).toHaveClass(/is-cooling/);

    // during cooldown the drop falls back to a normal HK coin (still one coin spent)
    await advance(page, 0.25);
    const okFallback = await page.evaluate(() => window.__coinPusher!.dropAt(0.4));
    expect(okFallback).toBe(true);
    s = await state(page);
    expect(s.modeDrops.heavy).toBe(1);
    expect(s.lastDrop!.mode).toBe("normal");

    // ── 三連發散射: 3 coins for 3 coins, 5s cooldown ──
    await advance(page, 0.25);
    await tap(page, "coin-mode-spread", isMobile);
    await expect.poll(async () => (await state(page)).coinMode).toBe("spread");
    const preSpread = await state(page);
    const okSpread = await page.evaluate(() => window.__coinPusher!.dropAt(0));
    expect(okSpread).toBe(true);
    s = await state(page);
    expect(s.modeDrops.spread).toBe(1);
    expect(s.coins).toBe(preSpread.coins - 3);
    expect(s.drops).toBe(preSpread.drops + 3);
    expect(s.activeCoins).toBe(preSpread.activeCoins + 3);
    expect(s.modeCooldowns.spread).toBeGreaterThan(4.5);

    // ── 超級巨幣: 1 coin, 10s cooldown, impact shockwave on landing ──
    await advance(page, 0.25);
    await tap(page, "coin-mode-mega", isMobile);
    await expect.poll(async () => (await state(page)).coinMode).toBe("mega");
    const preMega = await state(page);
    const okMega = await page.evaluate(() => window.__coinPusher!.dropAt(-0.4));
    expect(okMega).toBe(true);
    s = await state(page);
    expect(s.modeDrops.mega).toBe(1);
    expect(s.coins).toBe(preMega.coins - 1);
    expect(s.lastDrop!.mode).toBe("mega");
    expect(s.lastDrop!.type).toBe("c10");
    expect(s.modeCooldowns.mega).toBeGreaterThan(9.4);
    // the mega coin falls ~2.2 units to the bed then fires its shockwave
    await advance(page, 0.8);
    s = await state(page);
    expect(s.megaImpacts).toBeGreaterThanOrEqual(1);

    // ── cooldowns tick back to zero, mega becomes usable again ──
    await advance(page, 10.5);
    s = await state(page);
    expect(s.modeCooldowns.mega).toBe(0);
    expect(s.modeCooldowns.heavy).toBe(0);
    expect(s.modeCooldowns.spread).toBe(0);
    const again = await page.evaluate(() => window.__coinPusher!.dropAt(0));
    expect(again).toBe(true);
    s = await state(page);
    expect(s.modeDrops.mega).toBe(2);
    expect(s.lastDrop!.mode).toBe("mega");

    // back to normal
    await advance(page, 0.3);
    await tap(page, "coin-mode-normal", isMobile);
    await expect.poll(async () => (await state(page)).coinMode).toBe("normal");
    expect(errors).toEqual([]);
  });
});

test.describe("v2.0.0 — Cascade combo", () => {
  test("consecutive tray drops build a ×2..×5 CASCADE multiplier and badge", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await advance(page, 0.5);
    const xs = [-2.4, 2.4, -1.6, 1.6, -0.8, 0.8, 0, -2.0, 2.0, -1.2, 1.2, -0.4, 0.4, 0, -2.4, 2.4];
    for (const x of xs) {
      await page.evaluate((ax) => window.__coinPusher!.dropAt(ax), x);
      await advance(page, 0.25);
    }

    let best = 0;
    let bestWinMult = 0;
    let sawBadge = false;
    let sawMult = 1;
    for (let i = 0; i < 44; i += 1) {
      await advance(page, 0.25);
      const s = await state(page);
      best = Math.max(best, s.cascade.best);
      if (s.lastWin) bestWinMult = Math.max(bestWinMult, s.lastWin.mult);
      if (s.cascade.mult >= 2) {
        sawMult = Math.max(sawMult, s.cascade.mult);
        // give the HUD's rAF loop a beat to paint the live badge, then read it
        for (let k = 0; k < 12 && !sawBadge; k += 1) {
          await page.waitForTimeout(100);
          const dom = await page.evaluate(() => ({
            cls: document.querySelector('[data-testid="cascade-badge"]')?.className ?? "",
            txt: document.querySelector('[data-testid="cascade-mult"]')?.textContent ?? "",
          }));
          if (dom.cls.includes("show") && dom.txt.includes("CASCADE")) sawBadge = true;
        }
      }
      if (best >= 5 && sawBadge) break;
    }
    expect(best).toBeGreaterThanOrEqual(3);
    expect(bestWinMult).toBeGreaterThanOrEqual(2);
    expect(sawMult).toBeGreaterThanOrEqual(2);
    expect(sawBadge).toBe(true);
    // cascades cap at ×5; the snapshot multiplier stays in 1..5
    let s = await state(page);
    expect(s.cascade.mult).toBeGreaterThanOrEqual(1);
    expect(s.cascade.mult).toBeLessThanOrEqual(5);
    expect(s.cascade.best).toBeLessThanOrEqual(15);

    // the chain resets after the ~2.2s window expires (keep advancing while leftovers spill)
    let idle = false;
    for (let i = 0; i < 30 && !idle; i += 1) {
      await advance(page, 0.5);
      s = await state(page);
      idle = s.cascade.count === 0;
    }
    expect(idle).toBe(true);
    expect(s.cascade.count).toBe(0);
    expect(s.cascade.mult).toBe(1);
    expect(s.cascade.best).toBeGreaterThanOrEqual(best);
    expect(errors).toEqual([]);
  });
});

/** Drop into the moving ring until one slot hit registers, then stop. */
async function hitSlotOnce(page: import("@playwright/test").Page) {
  for (let i = 0; i < 12; i += 1) {
    const before = await state(page);
    if (before.feverActive) break; // slot hits during fever do not fill the mission
    expect(await dropIntoSlot(page)).toBe(true);
    await advance(page, 0.3);
    const after = await state(page);
    if (after.slotHits > before.slotHits) return after;
    await advance(page, 0.2);
  }
  throw new Error("slot hit never registered");
}

test.describe("v2.0.0 — Arcade Missions", () => {
  test("threading the Fever ring twice completes the first mission and rotates to the next", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await advance(page, 0.7);

    let s = await state(page);
    expect(s.mission.id).toBe("slot2");
    expect(s.mission.progress).toBe(0);
    expect(s.mission.target).toBe(2);
    expect(s.mission.reward).toBe(10);
    await expect(page.getByTestId("mission-pill")).toBeVisible();
    await expect(page.getByTestId("mission-name")).toContainText("射入 2 次 Fever 光圈");

    // keep dropping into the moving ring until the first slot hit registers
    s = await hitSlotOnce(page);
    expect(s.slotHits).toBeGreaterThanOrEqual(1);
    // A JACKPOT coin-rain can thread extra coins through the ring, so the mission may
    // already be complete; otherwise the first hit leaves it at 1/2.
    if (s.mission.id === "slot2") {
      expect(s.mission.progress).toBe(1);
      await expect.poll(async () => page.getByTestId("mission-progress").textContent(), { timeout: 20_000 }).toBe("1/2");
      // second slot hit → mission complete, +10 coins, rotates to cascade3
      const before = s;
      s = await hitSlotOnce(page);
      expect(s.slotHits).toBeGreaterThan(before.slotHits);
      expect(s.coins).toBeGreaterThanOrEqual(before.coins - 1 + 2 + 10);
    }
    expect(s.missionsDone).toBeGreaterThanOrEqual(1);
    expect(s.mission.id).toBe("cascade3");
    expect(s.mission.progress).toBe(0);
    expect(s.mission.target).toBe(3);
    await expect(page.getByTestId("toast")).toContainText("任務完成");
    await expect.poll(async () => page.getByTestId("mission-name").textContent(), { timeout: 20_000 }).toBe("達成 ×3 Cascade");
    await expect.poll(async () => page.getByTestId("mission-progress").textContent(), { timeout: 20_000 }).toBe("0/3");
    expect(errors).toEqual([]);
  });
});

test.describe("v2.0.0 — Lucky Wheel & $50 Giant Gold Bullion", () => {
  test("pushing the gachapon capsule off the edge spins the Lucky Wheel overlay", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await advance(page, 0.4);
    const s0 = await state(page);
    expect(s0.lucky.spins).toBe(0);
    expect(s0.lucky.capsules).toBe(1);

    // push the capsule off the Prize Drop edge (front edge is z = 2.4)
    await page.evaluate(() => window.__coinPusher!.spawnCapsule(0, 2.5, 0.4));
    await advance(page, 0.3);
    // overlay appears with the awarded outcome and a real wheel (check before slow state round-trips)
    const overlay = page.getByTestId("lucky-overlay");
    await expect(overlay).toBeVisible({ timeout: 15_000 });
    const allowed = LUCKY_OUTCOMES.map((o) => o.id);
    const firstOutcome = await overlay.getAttribute("data-outcome");
    expect(allowed).toContain(firstOutcome);
    await expect(page.getByTestId("lucky-wheel")).toBeVisible();
    // after the 1.5s spin the result banner names the prize the wheel landed on
    await expect(page.getByTestId("lucky-result")).toBeVisible({ timeout: 15_000 });
    const shown = (await overlay.getAttribute("data-outcome")) ?? firstOutcome!;
    const def = LUCKY_OUTCOMES.find((o) => o.id === shown)!;
    await expect(page.getByTestId("lucky-result")).toContainText(def.headline);
    let s = await state(page);
    expect(s.lucky.spins).toBeGreaterThanOrEqual(1);
    expect(allowed).toContain(s.lucky.lastOutcome);

    // a replacement capsule is restocked on the field
    await advance(page, 4.0);
    await expect.poll(async () => (await state(page)).lucky.capsules, { timeout: 15_000 }).toBe(1);
    s = await state(page);
    expect(s.lucky.spins).toBeGreaterThanOrEqual(1);
    expect(errors).toEqual([]);
  });

  test("all four outcomes award what they say: bullion, coin rain, super push, fever +50%", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await advance(page, 0.4);

    // Fever +50%: meter jumps from 0 to 50
    let s = await state(page);
    expect(s.feverMeter).toBe(0);
    await page.evaluate(() => window.__coinPusher!.triggerLucky("fever50"));
    s = await state(page);
    expect(s.feverMeter).toBe(50);
    expect(s.lucky.lastOutcome).toBe("fever50");
    await expect(page.getByTestId("lucky-overlay")).toHaveAttribute("data-outcome", "fever50");

    // Super Push 8s
    await page.evaluate(() => window.__coinPusher!.triggerLucky("superPush"));
    s = await state(page);
    expect(s.superPushLeft).toBeGreaterThan(7.5);
    expect(s.superPushLeft).toBeLessThanOrEqual(8);
    await expect(page.getByTestId("super-push")).toHaveClass(/show/, { timeout: 25_000 });
    // super push makes the pusher cycle faster: sample shelfZ over 0.4s and confirm it still moves
    const z1 = (await state(page)).shelfZ;
    await advance(page, 0.35);
    const z2 = (await state(page)).shelfZ;
    expect(Math.abs(z2 - z1)).toBeGreaterThan(0.05);
    await advance(page, 8.2);
    expect((await state(page)).superPushLeft).toBe(0);

    // Coin Rain +15: fifteen free coins drop from above
    const preRain = await state(page);
    await page.evaluate(() => window.__coinPusher!.triggerLucky("rain"));
    s = await state(page);
    expect(s.activeCoins).toBeGreaterThanOrEqual(preRain.activeCoins + 14);
    expect(s.coins).toBe(preRain.coins); // free: nothing is spent
    expect(s.lucky.lastOutcome).toBe("rain");
    await advance(page, 1.5);

    // $50 Giant Gold Bullion: a heavy gold bar lands on the shelf and pushes a wave
    await page.evaluate(() => window.__coinPusher!.triggerLucky("bullion"));
    s = await state(page);
    expect(s.lucky.bullions).toBeGreaterThanOrEqual(1);
    expect(s.lucky.lastOutcome).toBe("bullion");

    // keep feeding coins until the bullion goes over the edge and pays $50
    let bullionPaid = false;
    for (let attempt = 0; attempt < 4 && !bullionPaid; attempt += 1) {
      if (attempt > 0) {
        const cur = await state(page);
        if (cur.lucky.bullions < 1) await page.evaluate(() => window.__coinPusher!.triggerLucky("bullion"));
      }
      for (let i = 0; i < 22; i += 1) {
        const x = ((i % 5) - 2) * 1.0;
        const before = await state(page);
        const dropped = await page.evaluate((ax) => window.__coinPusher!.dropAt(ax), x);
        if (!dropped) break;
        const afterDrop = await state(page);
        await advance(page, 0.3);
        const after = await state(page);
        if (after.bullionWon > before.bullionWon) {
          bullionPaid = true;
          // +$50 coins on top of any coins paid in the same step (measured after the drop cost)
          expect(after.coins - afterDrop.coins).toBeGreaterThanOrEqual(50);
          expect(after.score - afterDrop.score).toBeGreaterThanOrEqual(5000);
          break;
        }
        if (after.lucky.bullions === 0 && before.lucky.bullions === 0) break; // it fell in the gutter
      }
      if (!bullionPaid) await advance(page, 2.5);
      const cur = await state(page);
      if (cur.bullionWon > 0) bullionPaid = true;
    }
    expect(bullionPaid).toBe(true);
    s = await state(page);
    expect(s.bullionWon).toBeGreaterThanOrEqual(1);
    expect(errors).toEqual([]);
  });
});

test.describe("v2.0.0 — 10 HK collectibles & Arcade Ranks", () => {
  test("gallery lists ten charms, saved rank shows in gallery + HUD and is persisted", async ({ page, isMobile }) => {
    const errors = collectErrors(page);
    await seedSave(page, {
      coins: 180,
      score: 12000,
      bestScore: 15000,
      collected: { bun: 1, tart: 2, rice: 1, tram: 1, light: 0 },
      feverCount: 2,
      muted: false,
      totalDrops: 120,
      totalWon: 80,
      missionsDone: 3,
      luckySpins: 4,
    });
    await boot(page);

    // totalWon 80 → 推銀神手 (rank index 2)
    const s = await state(page);
    expect(s.rank.index).toBe(2);
    expect(s.rank.name).toBe("推銀神手");
    expect(s.rank.next).toBe("霓虹達人");
    expect(s.rank.toNext).toBe(70);
    await expect(page.getByTestId("rank-badge")).toContainText("推銀神手");
    await expect(page.getByTestId("rank-badge")).toContainText("🕹️");

    await tap(page, "gallery-button", isMobile);
    await expect(page.getByTestId("gallery-modal")).toBeVisible();
    const expected: Array<[string, string, string]> = [
      ["bun", "菠蘿油", "已收藏 ×1"],
      ["fishball", "魚蛋串", "未收藏"],
      ["bag", "紅白藍膠袋", "未收藏"],
      ["milktea", "凍奶茶", "未收藏"],
      ["cat", "招財貓", "未收藏"],
      ["sign", "霓虹小巴牌", "未收藏"],
      ["tart", "酥皮蛋撻", "已收藏 ×2"],
      ["rice", "叉燒煎蛋飯", "已收藏 ×1"],
      ["light", "港式紅綠燈", "未收藏"],
      ["tram", "叮叮電車模型", "已收藏 ×1"],
    ];
    for (const [id, name, badge] of expected) {
      const card = page.getByTestId(`prize-card-${id}`);
      await expect(card).toBeVisible();
      await expect(card).toContainText(name);
      await expect(card).toContainText(badge);
    }
    await expect(page.getByTestId("gallery-modal")).toContainText("已收藏 4 / 10 款");
    await expect(page.getByTestId("gallery-rank")).toContainText("推銀神手");
    await expect(page.getByTestId("gallery-modal")).toContainText("3 個 · 4 轉");

    await tap(page, "gallery-close", isMobile);

    // rank is persisted alongside the 10-item collection in localStorage
    await advance(page, 1.3);
    await page.waitForTimeout(200);
    const stored = await page.evaluate(() => JSON.parse(window.localStorage.getItem("coin-pusher-hk-3d:v1") ?? "{}"));
    expect(stored.rankIndex).toBe(2);
    expect(stored.collected.tram).toBe(1);
    expect(stored.collected.tart).toBe(2);
    expect(stored.collected.light).toBe(0);
    expect(stored.missionsDone).toBe(3);
    expect(stored.luckySpins).toBe(4);

    // reload keeps the rank badge
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => Boolean(window.__coinPusher?.ready), null, { timeout: 90_000 });
    await expect.poll(async () => (await state(page)).ready).toBe(true);
    await expect(page.getByTestId("rank-badge")).toContainText("推銀神手");
    expect(errors).toEqual([]);
  });

  test("winning coins raises the arcade rank at the threshold", async ({ page }) => {
    const errors = collectErrors(page);
    await seedSave(page, { coins: 200, score: 0, bestScore: 0, collected: {}, feverCount: 0, muted: false, totalDrops: 0, totalWon: 24 });
    await boot(page);
    let s = await state(page);
    expect(s.rank.index).toBe(0);
    expect(s.rank.name).toBe("旺角新手");
    expect(s.rank.toNext).toBe(1);
    await expect(page.getByTestId("rank-badge")).toContainText("旺角新手");

    for (let i = 0; i < 22; i += 1) {
      const x = ((i % 5) - 2) * 1.2;
      await page.evaluate((ax) => window.__coinPusher!.dropAt(ax), x);
      await advance(page, 0.3);
      s = await state(page);
      if (s.rank.index >= 1) break;
      await advance(page, 0.4);
      s = await state(page);
      if (s.rank.index >= 1) break;
    }
    expect(s.rank.index).toBe(1);
    expect(s.rank.name).toBe("機舖熟客");
    expect(s.rank.next).toBe("推銀神手");
    await expect.poll(async () => page.getByTestId("rank-badge").textContent(), { timeout: 20_000 }).toContain("機舖熟客");
    await expect(page.getByTestId("toast")).toContainText("機舖熟客");
    expect(errors).toEqual([]);
  });
});
