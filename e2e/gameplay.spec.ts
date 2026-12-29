import { expect, test } from "@playwright/test";
import { SHAKE } from "../src/lib/game/constants";
import { advance, boot, collectErrors, state, tap } from "./helpers";

test.describe("coin drops, pushing and controls", () => {
  test("tapping the playfield drops a coin that falls through the machine", async ({ page, isMobile }) => {
    const errors = collectErrors(page);
    await boot(page);
    const before = await state(page);
    const vp = page.viewportSize()!;
    const x = vp.width * 0.5;
    const y = vp.height * 0.66;
    if (isMobile) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);

    await expect.poll(async () => (await state(page)).drops, { timeout: 15_000 }).toBe(before.drops + 1);
    const dropped = await state(page);
    expect(dropped.coins).toBe(before.coins - 1);
    expect(dropped.activeCoins).toBe(before.activeCoins + 1);
    expect(dropped.lastDrop).not.toBeNull();
    expect(dropped.lastDrop!.y).toBeGreaterThan(2.3);
    expect(Math.abs(dropped.aimX)).toBeLessThan(0.5);

    await advance(page, 0.45);
    const mid = await state(page);
    expect(mid.lastDrop!.y).toBeLessThan(2.0);
    expect(mid.lastDrop!.y).toBeGreaterThan(-0.2);

    await advance(page, 2.0);
    const rest = await state(page);
    expect(rest.lastDrop!.y).toBeLessThan(0.7);
    expect(rest.lastDrop!.y).toBeGreaterThan(-0.2);

    // HUD reflects the spent coin
    await page.waitForTimeout(300);
    await expect(page.getByTestId("coins")).toHaveText(String(rest.coins));
    expect(errors).toEqual([]);
  });

  test("dragging along the chute aims the drop without spending extra coins", async ({ page, isMobile }) => {
    const errors = collectErrors(page);
    await boot(page);
    const vp = page.viewportSize()!;
    const y = vp.height * 0.62;
    const before = await state(page);
    if (isMobile) {
      await page.touchscreen.tap(vp.width * 0.3, y);
      await advance(page, 0.25);
      await expect.poll(async () => (await state(page)).drops).toBe(before.drops + 1);
      const left = await state(page);
      expect(left.aimX).toBeLessThan(-0.5);
      await page.touchscreen.tap(vp.width * 0.72, y);
      await advance(page, 0.25);
      const right = await state(page);
      expect(right.drops).toBe(before.drops + 2);
      expect(right.aimX).toBeGreaterThan(0.5);
    } else {
      await page.mouse.move(vp.width * 0.25, y);
      await page.mouse.down();
      await page.mouse.move(vp.width * 0.5, y, { steps: 4 });
      await page.mouse.move(vp.width * 0.78, y, { steps: 4 });
      await page.mouse.up();
      await advance(page, 0.25);
      const s = await state(page);
      expect(s.drops).toBe(before.drops + 1);
      expect(s.aimX).toBeGreaterThan(0.8);
    }
    expect(errors).toEqual([]);
  });

  test("auto-drop keeps feeding coins and can be switched off", async ({ page, isMobile }) => {
    const errors = collectErrors(page);
    await boot(page);
    await tap(page, "auto-button", isMobile);
    await expect.poll(async () => (await state(page)).autoDrop).toBe(true);
    const start = await state(page);
    await advance(page, 2.6);
    const mid = await state(page);
    expect(mid.drops).toBeGreaterThanOrEqual(start.drops + 4);
    expect(mid.coins).toBeLessThan(start.coins);
    await expect(page.getByTestId("auto-button")).toContainText("ON");
    await tap(page, "auto-button", isMobile);
    expect((await state(page)).autoDrop).toBe(false);
    const stopped = (await state(page)).drops;
    await advance(page, 1.5);
    expect((await state(page)).drops).toBe(stopped);
    await expect(page.getByTestId("auto-button")).toContainText("OFF");
    expect(errors).toEqual([]);
  });

  test("dropping a spread of coins pushes the pile and pays coins out the front edge", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await advance(page, 0.6);
    const start = await state(page);
    const xs = [-2.4, 2.4, -1.6, 1.6, -0.8, 0.8, 0, -2.0, 2.0, -1.2, 1.2, -0.4, 0.4, 0, -2.4, 2.4];
    for (const x of xs) {
      const ok = await page.evaluate((ax) => window.__coinPusher!.dropAt(ax), x);
      expect(ok).toBe(true);
      await advance(page, 0.25);
    }
    await advance(page, 1.0);
    const mid = await state(page);
    expect(mid.drops).toBe(start.drops + xs.length);
    expect(mid.activeCoins).toBeGreaterThanOrEqual(start.activeCoins + xs.length - 2);

    let final = mid;
    for (let i = 0; i < 8 && final.won < start.won + 2; i += 1) {
      await advance(page, 1.5);
      final = await state(page);
    }
    expect(final.won).toBeGreaterThanOrEqual(start.won + 2);
    expect(final.score).toBeGreaterThan(0);
    // coins redeemed: spent 16, some came back from payouts + slot bonuses
    expect(final.coins).toBeGreaterThan(start.coins - xs.length + final.won - start.won);
    expect(final.slotHits).toBeGreaterThanOrEqual(0);

    await page.waitForTimeout(300);
    await expect(page.getByTestId("score")).toHaveText(final.score.toLocaleString("en-US"));
    await expect(page.getByTestId("coins")).toHaveText(String(final.coins));
    expect(errors).toEqual([]);
  });

  test("shake button nudges the pile, cools down, and three rapid shakes trigger TILT", async ({ page, isMobile }) => {
    const errors = collectErrors(page);
    await boot(page);
    await advance(page, 0.4);

    await tap(page, "shake-button", isMobile);
    await expect.poll(async () => (await state(page)).shakeCount).toBe(1);
    let s = await state(page);
    expect(s.shakeCooldown).toBeGreaterThan(SHAKE.COOLDOWN - 0.5);
    expect(s.tilt).toBeGreaterThan(0);
    expect(s.shakeLock).toBe(0);

    // cooldown blocks immediate reuse (button disabled + hook refuses)
    const blocked = await page.evaluate(() => window.__coinPusher!.shake());
    expect(blocked.allowed).toBe(false);
    await expect(page.getByTestId("shake-button")).toBeDisabled();

    await advance(page, SHAKE.COOLDOWN + 0.2);
    const r2 = await page.evaluate(() => window.__coinPusher!.shake());
    expect(r2.allowed).toBe(true);
    expect(r2.tilted).toBe(false);
    await advance(page, SHAKE.COOLDOWN + 0.2);
    const r3 = await page.evaluate(() => window.__coinPusher!.shake());
    expect(r3.allowed).toBe(true);
    expect(r3.tilted).toBe(true);
    s = await state(page);
    expect(s.tiltEvents).toBe(1);
    expect(s.shakeLock).toBeGreaterThan(SHAKE.TILT_LOCK - 0.5);
    expect(s.canDrop).toBe(false);
    const dropBlocked = await page.evaluate(() => window.__coinPusher!.dropAt(0));
    expect(dropBlocked).toBe(false);

    await advance(page, SHAKE.TILT_LOCK + 0.3);
    s = await state(page);
    expect(s.shakeLock).toBe(0);
    expect(s.canDrop).toBe(true);
    expect(s.tilt).toBe(0);
    expect(errors).toEqual([]);
  });

  test("refill button appears when coins run low and tops the wallet up", async ({ page, isMobile }) => {
    const errors = collectErrors(page);
    await page.addInitScript(() => {
      window.localStorage.setItem(
        "coin-pusher-hk-3d:v1",
        JSON.stringify({ coins: 4, score: 500, bestScore: 500, collected: {}, feverCount: 0, muted: false, totalDrops: 9, totalWon: 3 }),
      );
    });
    await boot(page);
    let s = await state(page);
    expect(s.coins).toBe(4);
    expect(s.score).toBe(500);
    await expect(page.getByTestId("refill-button")).toBeVisible();
    await tap(page, "refill-button", isMobile);
    await expect.poll(async () => (await state(page)).coins).toBe(34);
    s = await state(page);
    expect(s.coins).toBe(34);
    await expect(page.getByTestId("refill-button")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("mute toggle flips the saved preference", async ({ page, isMobile }) => {
    const errors = collectErrors(page);
    await boot(page);
    await expect(page.getByTestId("mute-button")).toHaveAttribute("aria-pressed", "false");
    await tap(page, "mute-button", isMobile);
    await expect.poll(async () => (await state(page)).muted).toBe(true);
    await expect(page.getByTestId("mute-button")).toHaveAttribute("aria-pressed", "true");
    await tap(page, "mute-button", isMobile);
    await expect.poll(async () => (await state(page)).muted).toBe(false);
    expect(errors).toEqual([]);
  });
});
