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
});
