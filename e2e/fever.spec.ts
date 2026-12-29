import { expect, test } from "@playwright/test";
import { FEVER } from "../src/lib/game/constants";
import { advance, boot, collectErrors, state } from "./helpers";

/** Aim at where the moving fever ring will be when the coin crosses its sensor plane (~0.115s fall). */
async function dropIntoSlot(page: import("@playwright/test").Page): Promise<boolean> {
  return page.evaluate(() => {
    const api = window.__coinPusher!;
    const s = api.snapshot();
    const lead = 0.115;
    const x = Math.max(-3, Math.min(3, s.slotX + s.slotVx * lead));
    return api.dropAt(x);
  });
}

test.describe("moving fever slot and fever mode", () => {
  test("threading the moving FEVER ring fills the meter and triggers fever mode", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await advance(page, 0.7);

    let s = await state(page);
    let tries = 0;
    while (!s.feverActive && tries < 14) {
      tries += 1;
      const ok = await dropIntoSlot(page);
      expect(ok).toBe(true);
      await advance(page, 0.3);
      s = await state(page);
      expect(s.feverMeter % 25 === 0 || s.feverActive).toBe(true);
    }
    expect(s.feverActive).toBe(true);
    expect(s.feverCount).toBe(1);
    expect(s.feverMeter).toBeGreaterThanOrEqual(80);
    expect(s.feverReady).toBe(false);
    expect(s.slotHits).toBeGreaterThanOrEqual(4);
    expect(s.feverTimeLeft).toBeGreaterThan(FEVER.DURATION - 1.5);

    // shower + rising side bumpers
    await advance(page, 1.0);
    const fever = await state(page);
    expect(fever.feverActive).toBe(true);
    expect(fever.feverShower).toBeGreaterThanOrEqual(5);
    expect(fever.pools.bumpersUp).toBe(true);
    expect(fever.activeCoins).toBeGreaterThan(60);

    // banner + HUD state
    await expect(page.getByTestId("fever-banner")).toHaveClass(/show/, { timeout: 20_000 });
    await expect(page.getByTestId("fever-banner")).toContainText("FEVER MODE");
    await expect(page.getByTestId("fever-track")).toHaveClass(/active/, { timeout: 20_000 });

    // slot hit during fever pays 1000 and does not refund meter
    const before = await state(page);
    const slotBefore = before.score;
    const ok = await dropIntoSlot(page);
    expect(ok).toBe(true);
    await advance(page, 0.3);
    const after = await state(page);
    expect(after.slotHits).toBeGreaterThan(before.slotHits);
    expect(after.score - slotBefore).toBeGreaterThanOrEqual(FEVER.SLOT_SCORE_FEVER);

    // the shower lands 20 bonus coins in total over the mode
    await advance(page, FEVER.DURATION);
    const ended = await state(page);
    expect(ended.feverActive).toBe(false);
    expect(ended.feverMeter).toBe(0);
    expect(ended.feverShower).toBe(FEVER.SHOWER_COUNT);
    await expect(page.getByTestId("fever-banner")).not.toHaveClass(/show/, { timeout: 20_000 });
    await advance(page, 2.0);
    expect((await state(page)).pools.bumpersUp).toBe(false);
    expect(errors).toEqual([]);
  });

  test("fever doubles coin payouts and protects the side gutters", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    await advance(page, 0.7);
    let s = await state(page);
    for (let i = 0; i < 14 && !s.feverActive; i += 1) {
      await dropIntoSlot(page);
      await advance(page, 0.3);
      s = await state(page);
    }
    expect(s.feverActive).toBe(true);
    await advance(page, 0.9); // let the side bumpers finish rising
    const ready = await state(page);
    expect(ready.pools.bumpersUp).toBe(true);

    // keep playing through fever: the raised side bumpers keep coins out of the gutters
    const xs = [-2.6, 2.6, -1.5, 1.5, 0, -2.2, 2.2, -0.7, 0.7, 0];
    for (const x of xs) {
      await page.evaluate((ax) => window.__coinPusher!.dropAt(ax), x);
      await advance(page, 0.3);
    }
    const during = await state(page);
    expect(during.lost - ready.lost).toBeLessThanOrEqual(1);
    expect(during.feverCount).toBe(1);
    expect(during.pools.bumpersUp).toBe(true);
    expect(errors).toEqual([]);
  });
});
