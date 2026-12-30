import { expect, test } from "@playwright/test";
import { MODEL_IDS, modelUrl } from "../src/lib/scene/modelCatalog";
import { advance, boot, collectErrors, state } from "./helpers";

const MODEL_PATHS = MODEL_IDS.map((id) => modelUrl(id));

test.describe("v2.1.0 — Sculta .glb hard-surface models", () => {
  test("loads all 7 .glb models (HTTP 200) and swaps them into the scene without errors", async ({ page }) => {
    const errors = collectErrors(page);
    const responses: Record<string, { status: number; type: string }> = {};
    page.on("response", (r) => {
      const pathname = new URL(r.url()).pathname;
      if (pathname.startsWith("/models/")) {
        responses[pathname] = { status: r.status(), type: r.headers()["content-type"] ?? "" };
      }
    });
    await boot(page);
    await expect.poll(async () => (await state(page)).diagnostics.models.loaded.length, { timeout: 30_000 }).toBe(MODEL_IDS.length);

    const s = await state(page);
    expect(s.diagnostics.models.failed).toEqual([]);
    expect(s.diagnostics.models.pending).toEqual([]);
    expect(s.diagnostics.models.total).toBe(MODEL_IDS.length);
    expect([...s.diagnostics.models.loaded].sort()).toEqual([...MODEL_IDS].sort());

    // every GLB was fetched, served 200 and came back as a binary glTF
    for (const pathname of MODEL_PATHS) {
      expect(responses[pathname]?.status, `${pathname} status`).toBe(200);
      expect(responses[pathname]?.type, `${pathname} content-type`).toMatch(/gltf|octet-stream/);
    }

    // the scene is still fully rendered after the GLB swap (no lost draw calls)
    expect(s.ready).toBe(true);
    expect(s.activeCoins).toBeGreaterThanOrEqual(55);
    expect(s.activePrizes).toBe(3);
    expect(s.diagnostics.calls).toBeGreaterThan(40);
    expect(s.diagnostics.triangles).toBeGreaterThan(20000);
    expect(s.diagnostics.contextLost).toBe(false);
    expect(errors).toEqual([]);
  });

  test("falls back to the procedural meshes when every .glb fails — no black screen, game still plays", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "fallback path is viewport independent — run once on desktop");
    const pageErrors: string[] = [];
    const otherErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() !== "error") return;
      const text = m.text();
      // the browser logs the aborted requests itself; the engine only console.warn()s them
      if (/AudioContext|WebAudio|audio device|Failed to load resource|net::ERR|404/i.test(text)) return;
      otherErrors.push(text);
    });
    await page.route("**/models/*.glb", (route) => route.abort());
    await page.goto("/?quality=low", { waitUntil: "domcontentloaded", timeout: 90_000 });
    await page.waitForFunction(() => Boolean(window.__coinPusher?.ready), null, { timeout: 120_000 });
    await expect.poll(async () => (await state(page)).diagnostics.models.failed.length, { timeout: 30_000 }).toBe(MODEL_IDS.length);

    const s = await state(page);
    expect(s.ready).toBe(true);
    expect(s.activeCoins).toBeGreaterThanOrEqual(55);
    expect(s.activePrizes).toBe(3);
    expect(s.canDrop).toBe(true);
    expect(s.diagnostics.calls).toBeGreaterThan(40);

    // procedural fallback still plays: drop a coin, run the pusher, keep rendering
    await page.evaluate(() => window.__coinPusher!.dropAt(0));
    await advance(page, 1.2);
    const after = await state(page);
    expect(after.drops).toBeGreaterThanOrEqual(1);
    expect(after.diagnostics.contextLost).toBe(false);
    expect(pageErrors).toEqual([]);
    expect(otherErrors).toEqual([]);
  });
});
