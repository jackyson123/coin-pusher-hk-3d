# 旺角推銀機王 3D · Coin Pusher HK 3D

> 港式霓虹機舖嘅 3D 物理推銀機：瞄準移動中嘅 **FEVER 光圈**投幣，推郁成山港幣同 6 款香港獎品（菠蘿油、魚蛋串、紅白藍膠袋、凍奶茶、招財貓、霓虹小巴牌），儲滿 Fever 開 **20 金幣雨＋側牆升起＋雙倍分數**！
> A neon Mong Kok arcade coin pusher built with Next.js 15, Three.js, cannon-es physics and Web Audio — instant play, zero install.

[![Next.js 15](https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-149eca?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-0.187-000?logo=threedotjs)](https://threejs.org/)
[![cannon-es](https://img.shields.io/badge/cannon--es-0.20-orange)](https://github.com/pmndrs/cannon-es)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind-4-38bdf8?logo=tailwindcss)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

- **Live**：https://coin-pusher-hk-3d.vercel.app
- **GitHub**：https://github.com/jackyson123/coin-pusher-hk-3d
- **版本**：v1.0.0
- **語言**：繁體中文（廣東話）介面

![桌面遊玩畫面](docs/screenshots/desktop-play.png)

---

## 🇭🇰 中文介紹

### 一開即玩（Instant Play）
一入網站就直接係一部**食住霓虹燈嘅旺角機舖推銀機**——唔使標題畫面：枱面已經鋪好 4 排密麻麻嘅港幣硬幣同 3 件香港獎品（菠蘿油、招財貓、凍奶茶），推銀活塞（「推 PUSH 推」）不停前後推進。

### 玩法（一睇就明）
1. **撳畫面任何位置投幣**（或者左右拖動瞄準）：金幣由頂部投幣口跌落，經過 13 支 chrome 掛釘（plinko 式左右彈）跌落地台。
2. **移動中嘅 FEVER 光圈**喺投幣線上方左右滑行——金幣跌落時**穿過光圈**就：
   - FEVER 能量 **+25%**、+500 分、**+2 金幣**；
   - 儲滿 100% 即刻開 **🔥 FEVER MODE（9 秒）**：
     - **20 金幣雨**由天而降（免費）；
     - 兩側**防跌擋牆自動升起**（唔會再跌金幣落側邊水溝）；
     - **分數 ×2**、轉圈再入光圈 +1,000 分；
     - 霓虹燈轉色、慢閃 disco 燈、畫面 Fever 調色。
3. **「推 PUSH 推」活塞**每次向前推，會將你啱啱跌落嚟嘅金幣擠入前面啲硬幣堆——成排硬幣同獎品一齊向前推；
4. 硬幣／獎品一過**前面「PRIZE DROP / 獎品出口」邊緣**就會跌落嚟：
   - 硬幣：**$1 / $2 / $5 / $10** 按面值入袋（分數 = 面值 × 100，Fever 時 ×2）；
   - 獎品：自動收藏入**獎品館**，加高分＋送金幣，2 秒後新獎品由上面補上貨架（獎品跌咗落水溝都會補）。
5. **「震機」按鈕**：震一下成部機，將所有金幣／獎品向前震推（8 秒冷卻，有冷卻圈顯示）。每震一下**傾斜計** +40：傾斜滿 100 就 **TILT 鎖機 4 秒**（期間唔可以投幣／再震），所以唔好亂震！
6. **自動投幣**：一撳開關就每 0.5 秒幫你喺瞄準位投幣（OFF 隨你停）。
7. **冇金幣？** 金幣 ≤ 10 時左下角會彈出「🪙 補幣 +30」免費補幣，繼續玩。

### 6 款香港獎品（獎品館 Prize Gallery）
| 獎品 | English | 分數 | 金幣 | 形容 |
| --- | --- | --- | --- | --- |
| 🍞 菠蘿油 | Pineapple Bun | 800 | +8 | 外脆內軟，牛油流心 |
| 🍡 魚蛋串 | Fishball Skewer | 500 | +5 | 咖喱魚蛋，一串四粒 |
| 🛍️ 紅白藍膠袋 | Red-White-Blue Bag | 600 | +6 | 香港人的旅行袋 |
| 🧋 凍奶茶 | Iced Milk Tea | 700 | +7 | 茶餐廳凍奶茶，走甜 |
| 🐱 招財貓 | Lucky Cat | 1,500 | +12 | 舉起右手，招財進寶 |
| 🚐 霓虹小巴牌 | Minibus Sign | 1,200 | +10 | 旺角—荃灣 紅色小巴 |

每款獎品都係**程序化 Three.js 3D 模型**（唔使下載任何 model）：菠蘿油有脆皮格紋＋牛油片、魚蛋串四粒魚蛋＋咖喱醬、紅白藍袋織紋＋挽手、凍奶茶透明杯＋飲管＋招牌、招財貓眼耳鼻、鬍鬚紋、紅頸圈金鈴、舉手同金幣（小判）、霓虹小巴牌有「旺角 / 荃灣」布牌同霓虹邊。

### 香港硬幣（4 種面值）
| 面值 | 金屬 | 直徑 | 隨機出現率 |
| --- | --- | --- | --- |
| $1 | 銀色 | 0.190 | 40% |
| $2 | 銀色 | 0.205 | 30% |
| $5 | 金色 | 0.225 | 20% |
| $10 | 金銀雙色 | 0.240 | 10% |

每款硬幣有自己嘅 **canvas 程序化 PBR 貼圖**（浮雕面值、香港字樣、邊緣齒紋）、PBR 金屬材質（metalness 0.84、環境反射）同 **InstancedMesh 物件池**（容量 120 / 90 / 48 / 24）。

### 操控
| 動作 | 桌面 | 手機 |
| --- | --- | --- |
| 瞄準＋投幣 | 撳／拖畫面 | 撳／手指拖動 |
| 鍵盤瞄準 | ← → | — |
| 投幣 | 空白鍵 / ↓ | — |
| 自動投幣 | `F` 或左下角掣 | 左下角掣 |
| 震機 | `S` 或右下角掣 | 右下角掣 |
| 獎品館 | 🏆 掣 / `G` | 🏆 掣 |
| 靜音 | 🔊 掣 / `M` | 🔊 掣 |

### 儲存（localStorage）
金幣、分數、最高分、6 款獎品收藏數、Fever 次數、總投幣／推走金幣、靜音設定全部自動存喺 `localStorage`（key：`coin-pusher-hk-3d:v1`），關咗網頁再返嚟一樣喺度；獎品館入面有「重置存檔」（要撳兩次確認）。
初始金幣 200；最高分、累積 Fever 次數、累積推走金幣嘅統計可以喺獎品館睇到。

---

## 🎨 畫面與 Rendering
- **霓虹機舖場景**：粉紅／青藍霓虹燈管（HDR emissive ×2.4，只令燈管發光唔會全畫面一撻光）、鍍鉻機框、玻璃側板、拉絲金屬地台、後方「旺角機舖／遊戲機中心／金魚雀館／麻雀館」霓虹招牌、8 部有像素遊戲畫面嘅街機、天花霓虹燈條同 110 粒 bokeh 光點。
- **自訂霓虹環境貼圖**：用 `PMREMGenerator` 由一個粉／青／金／暖白發光面板場景生成環境貼圖，令金銀硬幣同鍍鉻有真霓虹反光。
- **Post-processing**：`EffectComposer` → `RenderPass` → `UnrealBloomPass`（細半徑、高 threshold，只係霓虹燈／光圈／獎品霓虹邊有光暈）→ `OutputPass`（ACES Filmic）→ 自訂 Color Grade pass（飽和、S-curve、暗角、Fever 分色／邊緣霓虹、閃白、微粒）。
- **3D 細節**：移動活塞（「推 PUSH 推」霓虹牌＋鍍鉻前緣＋青色燈條）、上層平台有「旺角推銀機王 COIN PUSHER HK 3D」霓虹招牌、後牆雙箭嘴指示牌（「對準 FEVER 光圈・投入金幣 / DROP · AIM · PUSH · WIN」）、13 支掛釘、側面板「旺角」「推銀」霓虹字、前面「PRIZE DROP / 獎品出口」霓虹招牌、兩條會升起嘅粉紅擋牆、懸浮 FEVER 雙圈光圈（雙 torus＋光暈＋「FEVER」字）＋瞄準光柱／光環。
- **視角**：透視相機跟 aspect 自動取景（1440×900 桌面 / 980×1400 平板 / 390×844 手機都睇得清），震機有 trauma 式相機震、Fever 有輕微 FOV punch。

## ⚙️ 物理（cannon-es 0.20）
- **固定步長 1/90s**，每幀最多 4 個 substep，SAP broadphase，12 次 solver iteration，tolerance 0.001。
- **活塞（pusher piston）係 kinematic body**：每個物理 substep 都由 `world.addEventListener("preStep", …)` 同步位置同速度（由 `pusherFrontZ(t)` 嘅慢推快回曲線計出），唔會穿隧或者同金幣唔同步。Fever 擋牆都係 kinematic body，一樣逐 substep 升起。
- **推進機制（壓擠式推銀）**：活塞行程 `z = -0.55 → 0.56`，但靜止時同第一排硬幣之間留咗 5–10cm 空隙（**唔投幣係唔會自己派彩**）。你投落嚟嘅金幣跌喺活塞前面（`z ≈ 0.1`），活塞推前時將金幣「擠」入 4 排密鋪硬幣堆（14 枚 × 4 排，56 枚，每排間距 0.43、橫向 0.437，砌到啱啱好唔重疊），硬幣鏈一齊向前行；每粒新金幣大約推前 0.2–0.3 單位，前排硬幣過咗地台前緣（`z = 2.4`）就跌落「獎品出口」。
- **cannon-es 摩擦力校準**：cannon-es 嘅摩擦方程喺呢個尺度下比 `μ·g` 強好多，所以所有 ContactMaterial 用咗細系數（0.0001–0.0022），效果等同正常 0.3–0.4 摩擦，咁硬幣堆先可以被推動又唔會滑到停唔到。
- **碰撞體**：硬幣 = 扁盒（half = 半徑 × 0.9，堆疊穩定又平）；獎品 = 各自尺寸嘅盒；地台／平台／掛釘／擋牆 = 靜態盒；硬幣池上限 282、獎品場上最多 3 件（上限 8 件 entity）。所有 `dispose()` 乾淨，`webglcontextlost` 時物理照跑、`webglcontextrestored` 時重建 GL 資源。

## 🔊 音效（全部 Web Audio 即時合成，冇音檔）
- 金幣碰撞：多泛音金屬「叮」（按碰撞速度調大細，cascade 有節流唔會爆音）
- 投幣、推走金幣（按面值音高）、入 Fever 光圈上升琶音、Fever fanfare、Fever 完結音、獎品 chime（每款唔同音階）、跌坑低音、震機低頻 rumble＋金屬散落、TILT 蜂鳴、補貨提示、UI 細聲
- 背景機舖低頻 hum（3 個 sawtooth 過 lowpass＋慢 LFO）
- 第一次撳／觸碰先 unlock AudioContext；🔊 掣一撳靜音（設定會記住）

---

## 🧱 技術架構
```
src/
  app/                 layout.tsx（Metadata / OG / viewport）、page.tsx、globals.css（霓虹 HUD 樣式）
  components/          GameShell.tsx（引擎生命週期、pointer／鍵盤、popups／toast、測試 hook）
                       Hud.tsx（rAF 直接更新 DOM 嘅 HUD：分數／金幣／Fever 條／震機冷卻圈／傾斜條）
                       GalleryModal.tsx（6 款獎品獎品館＋統計＋重置存檔）
  lib/game/            純邏輯（Vitest 直接測）：constants.ts、catalog.ts、scoring.ts、physicsMath.ts、rng.ts、storage.ts、types.ts
  lib/scene/           Three.js：engine.ts（世界／物理／主循環）、cabinet.ts（機櫃＋霓虹＋街機房）、prizes.ts（6 款獎品模型）、
                       materials.ts、textures.ts（全部 canvas 程序化貼圖）、post.ts（bloom＋grade）、audio.ts（Web Audio 合成）
e2e/                   Playwright：boot / gameplay / fever / gallery / layout（3 個 viewport project）
tests/                 Vitest：scoring / physicsMath / catalog+storage
scripts/               shoot.mjs（docs 截圖）、shoot-live.mjs（上線後 live 驗證＋交付截圖）
```

### 本機執行
```bash
npm install
npm run dev            # http://localhost:3000
npm run build && npm run start
npm run typecheck      # tsc --noEmit
npm run lint           # eslint
npm test               # vitest（33 tests）
npm run test:e2e       # playwright（15 tests × desktop / tablet / mobile）
node scripts/shoot.mjs # 截圖（docs/screenshots + downloads）
```
網址參數 `?quality=low` 會用輕量模式（DPR 1、無 shadow、較細 bloom 解像度），方便低階機同自動化測試；預設係 high。

## ✅ 測試
- **Vitest：33 passed（3 檔）** — `tests/scoring.test.ts`（計分、Fever 狀態機、震機／TILT 冷卻與衰減）、`tests/physicsMath.test.ts`（活塞曲線同速度導數、週期、Fever 光圈位置／命中判定、加權抽硬幣、初始硬幣堆確定性同唔重疊）、`tests/catalog.storage.test.ts`（6 款獎品目錄、存檔清洗）。
- **Playwright E2E：15 tests × 3 viewports（1440×900 / 980×1400 / 390×844）** — 驗證：中文標題「旺角推銀機王 3D」喺左上角、canvas 尺寸、HUD 數值同步、零 console/page error、冇橫向 overflow；撳畫面投幣（金幣真正跌落）、拖動瞄準、自動投幣、13 粒金幣推郁個堆有錢派、震機冷卻＋3 連震 TILT、補幣、靜音、移動 Fever 光圈 4 次入圈開 Fever（20 金幣雨＋擋牆＋×2＋banner）、獎品館／收藏數／重置存檔、localStorage 重載保留。
- **Playwright 會用 `window.__coinPusher.advance(seconds)` 確定性推進物理**（唔靠軟件 GPU 嘅 frame rate），所以測試喺 SwiftShader 上一樣穩定。
- **Production build**、`tsc --noEmit`、`eslint .` 全部通過。
- **Live 驗證**：`scripts/shoot-live.mjs` 對 https://coin-pusher-hk-3d.vercel.app 驗 HTTP 200、標題、canvas draw calls、投幣→派彩→Fever、零錯誤，並影低交付截圖。

## 📸 截圖
| 桌面（1440×900） | 手機（390×844） |
| --- | --- |
| ![desktop](docs/screenshots/desktop-play.png) | ![mobile](docs/screenshots/mobile-play.png) |
| ![action](docs/screenshots/desktop-action.png) | ![fever](docs/screenshots/mobile-fever.png) |
| ![fever](docs/screenshots/desktop-fever.png) | ![gallery](docs/screenshots/mobile-gallery.png) |
| ![gallery](docs/screenshots/desktop-gallery.png) | ![tablet](docs/screenshots/tablet-play.png) |

## 📄 授權
MIT © 2026 Jacky
