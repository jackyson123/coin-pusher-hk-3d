/**
 * Live verification + delivery screenshots for 旺角推銀機王 3D v2.1.0 (Sculta .glb hard-surface upgrade).
 *
 *   BASE=https://coin-pusher-hk-3d.vercel.app node scripts/shoot-live.mjs
 *
 * Verifies HTTP 200, the Chinese top-left brand, a live rendering canvas, zero console/page
 * errors, all 7 Sculta /models/*.glb served HTTP 200 and loaded (diagnostics.models), the v2.0.0
 * features (special coins + mega impact, Lucky Wheel overlay, $50 bullion, Cascade combo, Arcade
 * Mission, 10-item gallery + arcade rank) and real gameplay (drop -> payout -> fever) on desktop
 * 1440x900 and mobile 390x844, then saves:
 *   /workspace/downloads/coin-pusher-hk-3d-v21-desktop.png
 *   /workspace/downloads/coin-pusher-hk-3d-v21-mobile.png
 *   docs/screenshots/{desktop,mobile}-live-{action,models,lucky,fever,gallery}.png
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

async function shot(page, path, tries = 4) {
  for (let i = 0; i < tries; i += 1) {
    try {
      await page.screenshot({ path, timeout: 60_000, animations: "disabled" });
      console.log("saved", path);
      return true;
    } catch (err) {
      console.log("retry screenshot", path, String(err).slice(0, 90));
      await page.waitForTimeout(600);
    }
  }
  console.log("FAILED screenshot", path);
  return false;
}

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
  await page
    .waitForFunction(() => window.__coinPusher.snapshot().diagnostics.models.loaded.length >= 7, null, { timeout: 45_000 })
    .catch(() => console.log(`[${v.name}] WARN: Sculta models not all loaded in time`));
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => window.__coinPusher.advance(1.0));
  await page.waitForTimeout(1500);

  const brand = (await page.getByTestId("brand-cn").textContent()) ?? "";
  const initial = await page.evaluate(() => window.__coinPusher.snapshot());
  const modelsInfo = initial.diagnostics.models;
  const overflow = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));

  // 1) gameplay: spread drops -> payout, then special coins (heavy / spread / mega)
  const play = await page.evaluate(() => {
    const api = window.__coinPusher;
    const before = api.snapshot();
    const dropAway = (x) => {
      const s = api.snapshot();
      let ax = x;
      const slotAhead = s.slotX + s.slotVx * 0.17;
      if (Math.abs(ax - slotAhead) < 1.05) ax = ax >= 0 ? ax - 1.9 : ax + 1.9;
      const gateAhead = s.lucky.gateX + s.lucky.gateVx * 0.17;
      if (Math.abs(ax - gateAhead) < 0.75) ax = ax >= 0 ? ax - 1.4 : ax + 1.4;
      return api.dropAt(Math.max(-2.9, Math.min(2.9, ax)));
    };
    const xs = [-2.2, 2.2, -1.3, 1.3, -0.4, 0.4, 0, -2.6, 2.6, -1.8, 1.8, -0.9, 0.9];
    let dropped = 0;
    for (const x of xs) {
      if (dropAway(x)) dropped += 1;
      api.advance(0.24);
    }
    const afterNormal = api.snapshot();
    api.setCoinMode("heavy");
    dropAway(1.2);
    api.advance(0.3);
    api.setCoinMode("spread");
    dropAway(-1.1);
    api.advance(0.35);
    api.setCoinMode("mega");
    dropAway(0.1);
    api.advance(1.1);
    api.setCoinMode("normal");
    api.advance(1.5);
    const s = api.snapshot();
    return {
      dropped,
      dropsGained: s.drops - before.drops,
      won: s.won,
      score: s.score,
      coins: s.coins,
      modeDrops: s.modeDrops,
      megaImpacts: s.megaImpacts,
      cooldowns: s.modeCooldowns,
      cascadeBest: s.cascade.best,
      normalDrops: afterNormal.drops - before.drops,
    };
  });
  await page.waitForTimeout(1300);
  // the live v2 delivery screenshot (action frame: special coins + HUD v2)
  let shotsOk = true;
  shotsOk = (await shot(page, `docs/screenshots/${v.name}-live-action.png`)) && shotsOk;

  // 1b) v2.1.0 Sculta .glb showcase on the live site: 紅綠燈殼 + 小巴牌框 + $50 金磚
  const showcase = await page.evaluate(() => {
    const api = window.__coinPusher;
    api.spawnPrize("light", -1.75, 1.35, 0.36);
    api.spawnPrize("sign", 0.25, 1.5, 0.27);
    api.advance(0.45);
    api.spawnBullion(1.15, 1.7, 0.45);
    api.advance(0.55);
    const s = api.snapshot();
    return { prizes: s.prizeField, bullions: s.lucky.bullions, models: s.diagnostics.models };
  });
  await page.waitForTimeout(900);
  shotsOk = (await shot(page, `${OUT}/coin-pusher-hk-3d-v21-${v.name}.png`)) && shotsOk;
  shotsOk = (await shot(page, `docs/screenshots/${v.name}-live-models.png`)) && shotsOk;

  // 2) Lucky Wheel overlay: force the $50 gold bullion for a photogenic frame, wait for the result
  const lucky = await page.evaluate(() => {
    const api = window.__coinPusher;
    const before = api.snapshot();
    api.triggerLucky("bullion");
    api.advance(0.7);
    const s = api.snapshot();
    return { spinsGained: s.lucky.spins - before.lucky.spins, last: s.lucky.lastOutcome, bullions: s.lucky.bullions, bullionWon: s.bullionWon };
  });
  const overlayOutcome = await page
    .getByTestId("lucky-overlay")
    .getAttribute("data-outcome", { timeout: 15_000 })
    .catch(() => null);
  const luckyResultText = await page
    .waitForSelector('[data-testid="lucky-result"]', { timeout: 20_000 })
    .then((el) => el.textContent())
    .catch(() => null);
  await page.waitForTimeout(250);
  shotsOk = (await shot(page, `docs/screenshots/${v.name}-live-lucky.png`)) && shotsOk;
  lucky.overlayOutcome = overlayOutcome;
  lucky.resultText = luckyResultText;
  await page.waitForTimeout(2500);

  // 3) Fever mode: thread the moving ring until it fills
  const fever = await page.evaluate(() => {
    const api = window.__coinPusher;
    for (let i = 0; i < 16; i += 1) {
      const s = api.snapshot();
      if (s.feverActive) break;
      api.dropAt(Math.max(-3, Math.min(3, s.slotX + s.slotVx * 0.115)));
      api.advance(0.3);
    }
    api.advance(1.3);
    const s = api.snapshot();
    return {
      feverActive: s.feverActive,
      feverCount: s.feverCount,
      shower: s.feverShower,
      bumpersUp: s.pools.bumpersUp,
      cascadeBest: s.cascade.best,
      missionsDone: s.missionsDone,
      rank: s.rank.name,
    };
  });
  await page.waitForTimeout(1500);
  fever.banner = await page.evaluate(() => document.querySelector('[data-testid="fever-banner"]')?.classList.contains("show") ?? false);
  shotsOk = (await shot(page, `docs/screenshots/${v.name}-live-fever.png`)) && shotsOk;

  // 4) 10-item Prize Gallery + arcade rank
  await page.evaluate(() => window.__coinPusher.advance(10));
  await page.waitForTimeout(400);
  await page.getByTestId("gallery-button").click();
  await page.waitForTimeout(600);
  const gallery = await page.evaluate(() => {
    const ids = ["bun", "fishball", "bag", "milktea", "cat", "sign", "tart", "rice", "light", "tram"];
    return {
      cards: ids.filter((id) => document.querySelector(`[data-testid="prize-card-${id}"]`)).length,
      text: document.querySelector('[data-testid="gallery-modal"]')?.textContent?.includes("10 款") ?? false,
      rank: document.querySelector('[data-testid="gallery-rank"]')?.textContent ?? "",
    };
  });
  shotsOk = (await shot(page, `docs/screenshots/${v.name}-live-gallery.png`)) && shotsOk;
  await page.getByTestId("gallery-close").click();

  const finalSnap = await page.evaluate(() => window.__coinPusher.snapshot());

  // persisted v2 save fields
  const stored = await page.evaluate(() => {
    try {
      const s = JSON.parse(window.localStorage.getItem("coin-pusher-hk-3d:v1") ?? "{}");
      return ["coins", "score", "bestScore", "collected", "totalWon", "rankIndex", "missionIndex", "missionsDone", "bestCascade", "luckySpins", "bullionWon"].filter((k) => k in s).length;
    } catch {
      return 0;
    }
  });

  const ok =
    status === 200 &&
    brand === "旺角推銀機王 3D" &&
    initial.ready &&
    initial.activeCoins >= 55 &&
    initial.activePrizes >= 2 &&
    initial.prizeKinds === 10 &&
    initial.lucky.capsules === 1 &&
    initial.mission.id === "slot2" &&
    initial.rank.name === "旺角新手" &&
    initial.coinMode === "normal" &&
    initial.diagnostics.calls > 40 &&
    initial.diagnostics.triangles > 20000 &&
    initial.diagnostics.post &&
    !initial.diagnostics.contextLost &&
    modelsInfo.total === 7 &&
    modelsInfo.loaded.length === 7 &&
    modelsInfo.failed.length === 0 &&
    showcase.models.loaded.length === 7 &&
    showcase.prizes.includes("light") &&
    showcase.prizes.includes("sign") &&
    showcase.bullions >= 1 &&
    overflow.sw <= overflow.cw &&
    play.dropped === 13 &&
    play.modeDrops.heavy === 1 &&
    play.modeDrops.spread === 1 &&
    play.modeDrops.mega === 1 &&
    play.megaImpacts >= 1 &&
    play.won > 0 &&
    lucky.last === "bullion" &&
    lucky.spinsGained === 1 &&
    (lucky.bullions >= 1 || lucky.bullionWon >= 1) &&
    lucky.overlayOutcome === "bullion" &&
    typeof lucky.resultText === "string" &&
    lucky.resultText.includes("巨型金磚") &&
    fever.feverActive &&
    fever.bumpersUp &&
    fever.banner &&
    gallery.cards === 10 &&
    gallery.text &&
    stored === 11 &&
    shotsOk &&
    errors.length === 0 &&
    badRequests.length === 0;
  if (!ok) failed = true;
  console.log(
    `[${v.name}] ${ok ? "PASS" : "FAIL"} http=${status} brand="${brand}" calls=${initial.diagnostics.calls} tris=${initial.diagnostics.triangles} models=${modelsInfo.loaded.length}/${modelsInfo.total} play=${JSON.stringify(play)} showcase=${JSON.stringify(showcase).slice(0, 200)} lucky=${JSON.stringify(lucky)} fever=${JSON.stringify(fever)} gallery=${JSON.stringify(gallery)} rank=${finalSnap.rank.name} cascadeBest=${finalSnap.cascade.best} errors=${errors.length} bad=${badRequests.length} vp=${initial.diagnostics.width}x${initial.diagnostics.height}`,
  );
  if (errors.length) console.log("errors:", errors.slice(0, 4));
  if (badRequests.length) console.log("bad requests:", badRequests.slice(0, 4));
  await ctx.close();
}

await browser.close();
console.log(failed ? "LIVE VERIFICATION FAILED" : "LIVE VERIFICATION PASSED");
if (failed) process.exitCode = 1;
