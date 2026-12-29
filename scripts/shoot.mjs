/**
 * README / delivery screenshots for 旺角推銀機王 3D.
 *
 *   node scripts/shoot.mjs                               (boots `next start` on port 3432, then shoots)
 *   BASE=https://coin-pusher-hk-3d.vercel.app node scripts/shoot.mjs   (shoot the live site)
 *   ONLY=desktop,mobile
 */
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";

const PORT = process.env.PORT ?? "3432";
const BASE = process.env.BASE ?? `http://127.0.0.1:${PORT}`;
const OUT = process.env.OUT ?? "docs/screenshots";
const LIVE = Boolean(process.env.BASE);
mkdirSync(OUT, { recursive: true });
mkdirSync("/workspace/downloads", { recursive: true });

const ALL = [
  { name: "desktop", width: 1440, height: 900, mobile: false },
  { name: "tablet", width: 980, height: 1400, mobile: false },
  { name: "mobile", width: 390, height: 844, mobile: true },
];
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
const TARGETS = ALL.filter((t) => !ONLY || ONLY.includes(t.name));

let server = null;
if (!LIVE) {
  server = spawn("npx", ["next", "start", "-H", "127.0.0.1", "-p", PORT], { stdio: "ignore", detached: false });
  const t0 = Date.now();
  for (;;) {
    try {
      const r = await fetch(BASE);
      if (r.status === 200) break;
    } catch {
      // not up yet
    }
    if (Date.now() - t0 > 90_000) throw new Error("server did not start");
    await new Promise((r) => setTimeout(r, 400));
  }
}

const browser = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-lcd-text", "--disable-dev-shm-usage"],
});

async function shot(page, path, tries = 4) {
  for (let i = 0; i < tries; i += 1) {
    try {
      await page.screenshot({ path, timeout: 60_000, animations: "disabled" });
      console.log("saved", path);
      return true;
    } catch (err) {
      console.log("retry screenshot", path, String(err).slice(0, 90));
      await page.waitForTimeout(500);
    }
  }
  console.log("FAILED screenshot", path);
  return false;
}

const results = {};
for (const t of TARGETS) {
  const context = await browser.newContext({
    viewport: { width: t.width, height: t.height },
    locale: "zh-HK",
    timezoneId: "Asia/Hong_Kong",
    deviceScaleFactor: 1,
    isMobile: t.mobile,
    hasTouch: t.mobile,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !/AudioContext|WebAudio|audio device/i.test(m.text())) errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));

  const res = await page.goto(`${BASE}/?quality=high`, { waitUntil: "domcontentloaded", timeout: 90_000 });
  const status = res ? res.status() : 0;
  await page.waitForFunction(() => Boolean(window.__coinPusher?.ready), null, { timeout: 120_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.__coinPusher.advance(1.2));
  await page.waitForTimeout(1400);

  // 1) fresh machine, all six HK coins in the pile
  const playPath = `${OUT}/${t.name}-play.png`;
  await shot(page, playPath);

  // 2) action: drop a spread of coins and let the pile push
  await page.evaluate(() => {
    const api = window.__coinPusher;
    const xs = [-2.2, 2.2, -1.3, 1.3, -0.4, 0.4, 0, -2.6, 2.6, -1.8, 1.8, -0.9, 0.9];
    for (const x of xs) {
      api.dropAt(x);
      api.advance(0.24);
    }
    api.advance(1.6);
  });
  await page.waitForTimeout(1300);
  const actionPath = `${OUT}/${t.name}-action.png`;
  await shot(page, actionPath);

  // 3) fever mode: thread the moving ring until it fills
  await page.evaluate(() => {
    const api = window.__coinPusher;
    for (let i = 0; i < 14; i += 1) {
      const s = api.snapshot();
      if (s.feverActive) break;
      const x = Math.max(-3, Math.min(3, s.slotX + s.slotVx * 0.115));
      api.dropAt(x);
      api.advance(0.3);
    }
    api.advance(1.35);
  });
  await page.waitForTimeout(1300);
  const feverPath = `${OUT}/${t.name}-fever.png`;
  await shot(page, feverPath);

  const finalSnap = await page.evaluate(() => {
    const s = window.__coinPusher.snapshot();
    return {
      coins: s.coins,
      score: s.score,
      won: s.won,
      feverActive: s.feverActive,
      feverCount: s.feverCount,
      activeCoins: s.activeCoins,
      prizes: s.prizesWon,
      calls: s.diagnostics.calls,
      triangles: s.diagnostics.triangles,
      banner: document.querySelector('[data-testid="fever-banner"]')?.className ?? "",
    };
  });

  // 4) prize gallery modal (with a seeded collection so the cards show counts)
  await page.evaluate(() => window.__coinPusher.resetSave());
  await page.getByTestId("gallery-button").click();
  await page.waitForTimeout(700);
  const galleryPath = `${OUT}/${t.name}-gallery.png`;
  await shot(page, galleryPath);

  results[t.name] = { status, errors, finalSnap };
  console.log(`[${t.name}] status=${status} errors=${errors.length}`, JSON.stringify(finalSnap).slice(0, 260));
  await context.close();
}

await browser.close();
if (server) server.kill();

// delivery copies for the user
if (!LIVE) {
  try {
    copyFileSync(`${OUT}/desktop-play.png`, "/workspace/downloads/coin-pusher-hk-3d-desktop.png");
    copyFileSync(`${OUT}/mobile-play.png`, "/workspace/downloads/coin-pusher-hk-3d-mobile.png");
    copyFileSync(`${OUT}/tablet-play.png`, "/workspace/downloads/coin-pusher-hk-3d-tablet.png");
    copyFileSync(`${OUT}/desktop-fever.png`, "/workspace/downloads/coin-pusher-hk-3d-fever.png");
    console.log("copied delivery screenshots to /workspace/downloads/coin-pusher-hk-3d-*.png");
  } catch (err) {
    console.log("copy failed", String(err));
  }
}

const summary = Object.entries(results).map(([k, v]) => `${k}: HTTP ${v.status}, ${v.errors.length} errors`);
console.log("SUMMARY", summary.join(" | "));
if (Object.values(results).some((r) => r.errors.length > 0 || r.status !== 200)) process.exitCode = 1;
