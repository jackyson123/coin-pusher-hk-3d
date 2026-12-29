import { expect, test } from "@playwright/test";
import { advance, boot, collectErrors, seedSave, state, tap } from "./helpers";

test.describe("prize gallery, save data and persistence", () => {
  test("gallery modal lists all ten HK charms with collected counts from the save", async ({ page, isMobile }) => {
    const errors = collectErrors(page);
    await seedSave(page, {
      coins: 150,
      score: 4300,
      bestScore: 9900,
      collected: { bun: 2, cat: 1, sign: 0 },
      feverCount: 3,
      muted: false,
      totalDrops: 40,
      totalWon: 22,
    });
    await boot(page);
    const s = await state(page);
    expect(s.coins).toBe(150);
    expect(s.score).toBe(4300);
    expect(s.collected.bun).toBe(2);
    expect(s.collected.cat).toBe(1);
    expect(s.feverCount).toBe(3);
    await expect(page.getByTestId("prize-badge")).toHaveText("3");

    await tap(page, "gallery-button", isMobile);
    await expect(page.getByTestId("gallery-modal")).toBeVisible();
    for (const id of ["bun", "fishball", "bag", "milktea", "cat", "sign", "tart", "rice", "light", "tram"]) {
      await expect(page.getByTestId(`prize-card-${id}`)).toBeVisible();
    }
    await expect(page.getByTestId("gallery-modal")).toContainText("已收藏 2 / 10 款");
    await expect(page.getByTestId("prize-card-bun")).toContainText("菠蘿油");
    await expect(page.getByTestId("prize-card-bun")).toContainText("已收藏 ×2");
    await expect(page.getByTestId("prize-card-cat")).toContainText("已收藏 ×1");
    await expect(page.getByTestId("prize-card-bag")).toContainText("未收藏");
    await expect(page.getByTestId("prize-card-bag")).toHaveClass(/locked/);
    await expect(page.getByTestId("prize-card-sign")).toContainText("霓虹小巴牌");
    await expect(page.getByTestId("prize-card-tart")).toContainText("酥皮蛋撻");
    await expect(page.getByTestId("prize-card-tram")).toContainText("叮叮電車模型");

    await tap(page, "gallery-close", isMobile);
    await expect(page.getByTestId("gallery-modal")).toHaveCount(0);

    await tap(page, "gallery-button", isMobile);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("gallery-modal")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("reset save asks for confirmation and restores a fresh wallet", async ({ page, isMobile }) => {
    const errors = collectErrors(page);
    await seedSave(page, { coins: 12, score: 8000, bestScore: 12000, collected: { cat: 4 }, feverCount: 2, muted: false, totalDrops: 80, totalWon: 60 });
    await boot(page);
    expect((await state(page)).coins).toBe(12);

    await tap(page, "gallery-button", isMobile);
    await expect(page.getByTestId("reset-confirm")).toHaveCount(0);
    await tap(page, "reset-button", isMobile);
    await expect(page.getByTestId("reset-confirm")).toBeVisible();
    await tap(page, "reset-confirm", isMobile);

    await expect.poll(async () => (await state(page)).coins).toBe(200);
    const s = await state(page);
    expect(s.score).toBe(0);
    expect(s.bestScore).toBe(0);
    expect(s.feverCount).toBe(0);
    expect(s.prizesWon).toBe(0);
    expect(s.collected.cat).toBe(0);
    await expect(page.getByTestId("prize-card-cat")).toContainText("未收藏");
    const stored = await page.evaluate(() => JSON.parse(window.localStorage.getItem("coin-pusher-hk-3d:v1") ?? "{}"));
    expect(stored.coins).toBe(200);
    expect(stored.score).toBe(0);
    expect(errors).toEqual([]);
  });

  test("coins, score and mute survive a reload via localStorage", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await advance(page, 0.5);
    for (let i = 0; i < 4; i += 1) {
      await page.evaluate(() => window.__coinPusher!.dropAt(0.4));
      await advance(page, 0.2);
    }
    await page.evaluate(() => window.__coinPusher!.shake());
    await page.evaluate(() => {
      const api = window.__coinPusher!;
      api.snapshot();
    });
    await page.getByTestId("mute-button").click();
    await advance(page, 1.6); // triggers a save flush
    await page.waitForTimeout(200);
    const before = await state(page);
    expect(before.muted).toBe(true);
    expect(before.drops).toBe(4);

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => Boolean(window.__coinPusher?.ready), null, { timeout: 90_000 });
    await expect.poll(async () => (await state(page)).ready).toBe(true);
    const after = await state(page);
    expect(after.coins).toBe(before.coins);
    expect(after.score).toBe(before.score);
    expect(after.muted).toBe(true);
    expect(after.feverCount).toBe(before.feverCount);
    await expect(page.getByTestId("mute-button")).toHaveAttribute("aria-pressed", "true");
    expect(errors).toEqual([]);
  });
});
