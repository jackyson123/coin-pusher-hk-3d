/**
 * Live verification + delivery screenshots against the deployed site.
 *
 *   BASE=https://coin-pusher-hk-3d.vercel.app node scripts/shoot-live.mjs
 *
 * Verifies HTTP 200, the Chinese top-left brand, a live rendering canvas (draw calls /
 * triangles), zero console/page errors and real gameplay (coin drop -> payout -> fever)
 * on desktop 1440x900 and mobile 390x844, then saves:
 *   /workspace/downloads/coin-pusher-hk-3d-desktop.png
 *   /workspace/downloads/coin-pusher-hk-3d-mobile.png
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE ?? "https://coin-pusher-hk-3d.vercel.app";
const OUT = process.env.OUT ?? "/workspace/downloads";
mkdirSync(OUT, { recursive: true });
mkdirSync("docs/screenshots", { recursive: true });

const VIEWS = [
  { name: "desktop", width: 1440, height: 900, mobile: false },
  { name: "mobile", width: 390, height: 844, mobile: true },
];

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-lcd-text", "--disable-dev-shm-usage"],
});

let failed = false;
for (const v of VIEWS) {
  const ctx = await browser.newContext({
    viewport: { width: v.width, height: v.height },
    deviceScaleFactor: 1,
    isMobile: v.mobile,
    hasTouch: v.mobile,
    locale: "zh-HK",
    timezoneId: "Asia/Hong_Kong",
  });
  const page = await ctx.newPage();
  const errors = [];
  const badRequests = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !/AudioContext|WebAudio|audio device/i.test(m.text())) errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("requestfailed", (r) => badRequests.push(r.url()));
  page.on("response", (r) => {
    if (r.status() >= 400) badRequests.push(`${r.status()} ${r.url()}`);
  });

  const res = await page.goto(`${BASE}/?quality=high&live=${Date.now()}`, { waitUntil: "domcontentloaded", timeout: 90_000 });
  const status = res ? res.status() : 0;
  await page.waitForFunction(() => Boolean(window.__coinPusher?.ready), null, { timeout: 120_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.__coinPusher.advance(1.2));
  await page.waitForTimeout(1600);

  const brand = (await page.getByTestId("brand-cn").textContent()) ?? "";
  const initial = await page.evaluate(() => window.__coinPusher.snapshot());
  const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));

  // real gameplay: spread drops -> payout
  const play = await page.evaluate(() => {
    const api = window.__coinPusher;
    const xs = [-2.2, 2.2, -1.3, 1.3, -0.4, 0.4, 0, -2.6, 2.6, -1.8, 1.8, -0.9, 0.9];
    for (const x of xs) {
      api.dropAt(x);
      api.advance(0.24);
    }
    api.advance(2.0);
    const s = api.snapshot();
    return { drops: s.drops, won: s.won, score: s.score, coins: s.coins, activeCoins: s.activeCoins, fever: s.feverMeter };
  });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/coin-pusher-hk-3d-${v.name}.png`, timeout: 60_000, animations: "disabled" });

  // fever mode on the live build
  const fever = await page.evaluate(() => {
    const api = window.__coinPusher;
    for (let i = 0; i < 14; i += 1) {
      const s = api.snapshot();
      if (s.feverActive) break;
      api.dropAt(Math.max(-3, Math.min(3, s.slotX + s.slotVx * 0.115)));
      api.advance(0.3);
    }
    api.advance(1.3);
    const s = api.snapshot();
    return { feverActive: s.feverActive, feverCount: s.feverCount, shower: s.feverShower, bumpersUp: s.pools.bumpersUp };
  });
  await page.waitForTimeout(1500);
  fever.banner = await page.evaluate(() => document.querySelector('[data-testid="fever-banner"]')?.classList.contains("show") ?? false);
  await page.screenshot({ path: `docs/screenshots/${v.name}-live-fever.png`, timeout: 60_000, animations: "disabled" });

  const ok =
    status === 200 &&
    brand === "旺角推銀機王 3D" &&
    initial.ready &&
    initial.activeCoins >= 55 &&
    initial.activePrizes >= 2 &&
    initial.diagnostics.calls > 40 &&
    initial.diagnostics.triangles > 20000 &&
    initial.diagnostics.post &&
    !initial.diagnostics.contextLost &&
    overflow.sw <= overflow.cw &&
    play.drops === 13 &&
    play.won > 0 &&
    fever.feverActive &&
    fever.bumpersUp &&
    fever.banner &&
    errors.length === 0 &&
    badRequests.length === 0;
  if (!ok) failed = true;
  console.log(
    `[${v.name}] ${ok ? "PASS" : "FAIL"} http=${status} brand="${brand}" coins0=${initial.coins} calls=${initial.diagnostics.calls} tris=${initial.diagnostics.triangles} play=${JSON.stringify(play)} fever=${JSON.stringify(fever)} errors=${errors.length} bad=${badRequests.length} this=${initial.diagnostics.width}x${initial.diagnostics.height}`,
  );
  if (errors.length) console.log("errors:", errors.slice(0, 4));
  if (badRequests.length) console.log("bad requests:", badRequests.slice(0, 4));
  await ctx.close();
}

await browser.close();
console.log(failed ? "LIVE VERIFICATION FAILED" : "LIVE VERIFICATION PASSED");
if (failed) process.exitCode = 1;
