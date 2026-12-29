import { expect, type Page } from "@playwright/test";
import type { EngineSnapshot } from "../src/lib/game/types";

export const BRAND = "旺角推銀機王 3D";

export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !/AudioContext|WebAudio|audio device/i.test(m.text())) errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  return errors;
}

export async function boot(page: Page, quality: "low" | "high" = "low"): Promise<void> {
  await page.goto(quality === "high" ? "/" : "/?quality=low", { waitUntil: "domcontentloaded", timeout: 90_000 });
  await page.waitForFunction(() => Boolean(window.__coinPusher?.ready), null, { timeout: 120_000 });
  await expect.poll(async () => (await state(page)).ready, { timeout: 60_000 }).toBe(true);
  await page.waitForTimeout(250);
}

export async function state(page: Page): Promise<EngineSnapshot> {
  return page.evaluate(() => window.__coinPusher!.snapshot());
}

/** Deterministically advance the simulation (no reliance on software-GL frame rate). */
export async function advance(page: Page, seconds: number): Promise<void> {
  await page.evaluate((s) => window.__coinPusher!.advance(s), seconds);
}

/** Poll until the HUD text matches the live engine snapshot (the HUD updates on rAF). */
export async function expectHudMatchesState(page: Page): Promise<void> {
  await expect
    .poll(
      async () => {
        const s = await state(page);
        const coins = await page.getByTestId("coins").textContent();
        const score = await page.getByTestId("score").textContent();
        return coins === String(s.coins) && score === s.score.toLocaleString("en-US");
      },
      { timeout: 30_000, intervals: [150, 300, 500, 800] },
    )
    .toBe(true);
}

export async function overflow(page: Page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    scrollHeight: document.documentElement.scrollHeight,
    clientHeight: document.documentElement.clientHeight,
    bodyScrollWidth: document.body.scrollWidth,
  }));
}

export async function tap(page: Page, testId: string, mobile: boolean): Promise<void> {
  const loc = page.getByTestId(testId);
  await expect(loc).toBeVisible();
  if (mobile) await loc.tap();
  else await loc.click();
}

export async function seedSave(page: Page, save: Record<string, unknown>): Promise<void> {
  await page.addInitScript((data) => {
    window.localStorage.setItem("coin-pusher-hk-3d:v1", JSON.stringify(data));
  }, save);
}
