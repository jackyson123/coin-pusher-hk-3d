import { expect, test } from "@playwright/test";
import { BRAND, advance, boot, collectErrors, overflow, state } from "./helpers";

test.describe("boot, brand and machine", () => {
  test("opens straight into the neon coin pusher with the Chinese brand top-left", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    const vp = page.viewportSize()!;

    await expect(page.getByTestId("brand-cn")).toHaveText(BRAND);
    await expect(page).toHaveTitle(/旺角推銀機王 3D/);
    const brandBox = await page.getByTestId("brand-cn").boundingBox();
    expect(brandBox).not.toBeNull();
    expect(brandBox!.x).toBeLessThan(vp.width * 0.3);
    expect(brandBox!.y).toBeLessThan(vp.height * 0.08);
    expect(brandBox!.x + brandBox!.width).toBeLessThan(vp.width * 0.85);

    // full-viewport canvas matching its backing store
    const dims = await page.evaluate(() => {
      const c = document.querySelector("canvas") as HTMLCanvasElement;
      return { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight };
    });
    expect(dims.cw).toBe(vp.width);
    expect(dims.ch).toBe(vp.height);
    expect(dims.w).toBe(dims.cw);
    expect(dims.h).toBe(dims.ch);

    const ov = await overflow(page);
    expect(ov.scrollWidth).toBeLessThanOrEqual(ov.clientWidth);
    expect(ov.bodyScrollWidth).toBeLessThanOrEqual(ov.clientWidth);

    const s = await state(page);
    expect(s.ready).toBe(true);
    expect(s.canDrop).toBe(true);
    expect(s.coins).toBe(200);
    expect(s.score).toBe(0);
    expect(s.activeCoins).toBeGreaterThanOrEqual(55);
    expect(s.activeCoins).toBeLessThanOrEqual(64);
    expect(s.activePrizes).toBe(3);
    expect(s.prizeField.length).toBe(3);
    expect(s.feverMeter).toBe(0);
    expect(s.feverActive).toBe(false);
    expect(s.autoDrop).toBe(false);
    expect(s.diagnostics.post).toBe(true);
    expect(s.diagnostics.passes).toBe(4);
    expect(s.diagnostics.contextLost).toBe(false);
    expect(s.diagnostics.calls).toBeGreaterThan(40);
    expect(s.diagnostics.triangles).toBeGreaterThan(20000);
    expect(s.diagnostics.programs).toBeGreaterThan(5);
    expect(s.diagnostics.geometries).toBeGreaterThan(30);
    expect(s.pools.pegs).toBe(13);
    expect(s.pools.neonStrips).toBeGreaterThanOrEqual(12);
    expect(s.pools.bumpersUp).toBe(false);
    expect(s.pools.prizesCap).toBe(8);
    expect(s.pools.coinsCap).toBe(280);
    expect(s.shakeCooldown).toBe(0);
    expect(s.tilt).toBe(0);
    expect(s.shakeCount).toBe(0);

    // HUD reflects the live state
    await expect(page.getByTestId("coins")).toHaveText("200");
    await expect(page.getByTestId("score")).toHaveText("0");
    await expect(page.getByTestId("fever-pct")).toHaveText("0%");
    await expect(page.getByTestId("fever-banner")).not.toHaveClass(/show/);
    await advance(page, 0.4);
    await page.waitForTimeout(250);
    await expect(page.getByTestId("coins")).toHaveText(String((await state(page)).coins));

    expect(errors).toEqual([]);
  });

  test("simulation keeps running and the pusher cycles through its stroke", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    const samples: number[] = [];
    for (let i = 0; i < 28; i += 1) {
      await advance(page, 0.1);
      samples.push((await state(page)).shelfZ);
    }
    expect(Math.min(...samples)).toBeLessThan(-0.4);
    expect(Math.max(...samples)).toBeGreaterThan(0.5);
    const s = await state(page);
    expect(s.time).toBeGreaterThan(2.5);
    expect(s.diagnostics.stepMs).toBeGreaterThan(0);
    expect(s.diagnostics.stepMs).toBeLessThan(40);
    expect(errors).toEqual([]);
  });
});
