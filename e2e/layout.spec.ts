import { expect, test } from "@playwright/test";
import { boot, collectErrors, overflow } from "./helpers";

test.describe("responsive HUD layout", () => {
  test("HUD controls sit in their corners, stay tappable and never overflow", async ({ page }) => {
    const errors = collectErrors(page);
    await boot(page);
    const vp = page.viewportSize()!;

    const panel = await page.getByTestId("hud-panel").boundingBox();
    const gallery = await page.getByTestId("gallery-button").boundingBox();
    const mute = await page.getByTestId("mute-button").boundingBox();
    const shake = await page.getByTestId("shake-button").boundingBox();
    const auto = await page.getByTestId("auto-button").boundingBox();
    for (const box of [panel, gallery, mute, shake, auto]) expect(box).not.toBeNull();

    // top-left panel
    expect(panel!.x).toBeGreaterThanOrEqual(0);
    expect(panel!.y).toBeLessThan(vp.height * 0.05);
    expect(panel!.x + panel!.width).toBeLessThan(vp.width * 0.85);
    expect(panel!.width).toBeGreaterThan(230);

    // top-right buttons
    expect(gallery!.x).toBeGreaterThan(vp.width * 0.75);
    expect(gallery!.y).toBeLessThan(vp.height * 0.06);
    expect(gallery!.x + gallery!.width).toBeLessThanOrEqual(vp.width);
    expect(mute!.x).toBeGreaterThan(gallery!.x);

    // bottom-right shake control
    expect(shake!.x).toBeGreaterThan(vp.width * 0.72);
    expect(shake!.y).toBeGreaterThan(vp.height * 0.8);
    expect(shake!.x + shake!.width).toBeLessThanOrEqual(vp.width);
    expect(shake!.y + shake!.height).toBeLessThanOrEqual(vp.height);

    // bottom-left auto drop
    expect(auto!.x).toBeLessThan(vp.width * 0.15);
    expect(auto!.y).toBeGreaterThan(vp.height * 0.85);

    // tap targets big enough for fingers
    for (const id of ["gallery-button", "mute-button", "shake-button", "auto-button"]) {
      const b = await page.getByTestId(id).boundingBox();
      expect(b!.width).toBeGreaterThanOrEqual(38);
      expect(b!.height).toBeGreaterThanOrEqual(38);
    }

    // HUD never causes scrollbars
    const ov = await overflow(page);
    expect(ov.scrollWidth).toBeLessThanOrEqual(ov.clientWidth);
    expect(ov.scrollHeight).toBeLessThanOrEqual(ov.clientHeight + 1);

    // everything fits inside the viewport horizontally
    const vp2 = await page.getByTestId("fever-banner").boundingBox();
    expect(vp2!.x).toBeGreaterThanOrEqual(-1);
    expect(vp2!.x + vp2!.width).toBeLessThanOrEqual(vp.width + 1);
    expect(errors).toEqual([]);
  });

  test("v2.0.0 HUD: mission pill, rank badge and special coin switcher fit without overlapping", async ({ page, isMobile }) => {
    const errors = collectErrors(page);
    await boot(page);
    const vp = page.viewportSize()!;

    const panel = await page.getByTestId("hud-panel").boundingBox();
    const mission = await page.getByTestId("mission-pill").boundingBox();
    const rank = await page.getByTestId("rank-badge").boundingBox();
    const switcher = await page.getByTestId("coin-switcher").boundingBox();
    const auto = await page.getByTestId("auto-button").boundingBox();
    const shake = await page.getByTestId("shake-button").boundingBox();
    const gallery = await page.getByTestId("gallery-button").boundingBox();
    for (const box of [panel, mission, rank, switcher, auto, shake, gallery]) expect(box).not.toBeNull();

    // mission pill sits right below the top-left panel and stays on screen
    expect(mission!.x).toBeGreaterThanOrEqual(0);
    expect(mission!.y).toBeGreaterThanOrEqual(panel!.y + panel!.height - 1);
    expect(mission!.x + mission!.width).toBeLessThanOrEqual(vp.width * 0.85);
    expect(mission!.height).toBeGreaterThanOrEqual(28);

    // rank badge lives inside the top-left panel
    expect(rank!.x).toBeGreaterThanOrEqual(panel!.x);
    expect(rank!.y + rank!.height).toBeLessThanOrEqual(panel!.y + panel!.height + 1);

    // coin switcher is on screen and does not cover the auto or shake buttons
    expect(switcher!.x).toBeGreaterThanOrEqual(0);
    expect(switcher!.y).toBeGreaterThanOrEqual(0);
    expect(switcher!.x + switcher!.width).toBeLessThanOrEqual(vp.width + 1);
    expect(switcher!.y + switcher!.height).toBeLessThanOrEqual(vp.height + 1);
    const overlap = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
      a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    expect(overlap(switcher!, auto!)).toBe(false);
    expect(overlap(switcher!, shake!)).toBe(false);
    expect(overlap(mission!, gallery!)).toBe(false);

    // every special coin button is a comfortable finger target and shows its label
    for (const id of ["normal", "heavy", "spread", "mega"]) {
      const b = await page.getByTestId(`coin-mode-${id}`).boundingBox();
      expect(b!.width).toBeGreaterThanOrEqual(38);
      expect(b!.height).toBeGreaterThanOrEqual(38);
      await expect(page.getByTestId(`coin-mode-${id}`)).toBeVisible();
    }

    // cascade badge and lucky overlay are hidden until triggered
    await expect(page.getByTestId("cascade-badge")).not.toHaveClass(/show/);
    await expect(page.getByTestId("lucky-overlay")).toHaveCount(0);

    // the lucky wheel overlay stays inside the viewport when triggered
    await page.evaluate(() => window.__coinPusher!.triggerLucky("rain"));
    const overlay = await page.getByTestId("lucky-overlay").boundingBox();
    expect(overlay).not.toBeNull();
    expect(overlay!.x).toBeGreaterThanOrEqual(-1);
    expect(overlay!.x + overlay!.width).toBeLessThanOrEqual(vp.width + 1);
    expect(overlay!.y).toBeGreaterThanOrEqual(0);
    expect(overlay!.y + overlay!.height).toBeLessThanOrEqual(vp.height + 1);
    await expect(page.getByTestId("lucky-overlay")).toBeVisible();

    const ov = await overflow(page);
    expect(ov.scrollWidth).toBeLessThanOrEqual(ov.clientWidth);
    expect(ov.scrollHeight).toBeLessThanOrEqual(ov.clientHeight + 1);
    expect(errors).toEqual([]);
    void isMobile;
  });
});
