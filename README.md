# 旺角推銀機王 3D · Coin Pusher HK 3D

> 港式霓虹機舖嘅 3D 物理推銀機：瞄準移動中嘅 **FEVER 光圈**投幣，推郁成山港幣同 **10 款香港精品**（菠蘿油、魚蛋串、紅白藍膠袋、凍奶茶、招財貓、霓虹小巴牌、酥皮蛋撻、叉燒煎蛋飯、港式紅綠燈、叮叮電車模型），儲滿 Fever 開 **20 金幣雨＋側牆升起＋雙倍分數**！
> **v2.0.0 大升級**：🎰 **轉轉幸運輪＋$50 巨型金磚**、🪙 **特殊功能幣切換**（重磅大金幣／三連發散射／超級巨幣）、⚡ **Cascade ×2–×5 連擊**、🎯 **即場任務**、👑 **機舖稱號**（旺角新手 → 旺角機皇）！
> **v2.1.0 畫質升級**：🔩 **Sculta v0.6.0 硬表面 `.glb` 模型**（投幣槽、金屬推板、$50 金磚、機殼霓虹燈柱、港式紅綠燈殼、霓虹小巴牌框、招財底座，共 7 件）經 `GLTFLoader` 接入，玩法／物理 100% 不變，載入失敗自動退回程序化模型。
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
- **版本**：v2.1.0
- **語言**：繁體中文（廣東話）介面

![桌面遊玩畫面](docs/screenshots/desktop-play.png)

---

## 🔩 v2.1.0 畫質升級 — Sculta 硬表面 `.glb` 模型

v2.1.0 係**純畫質與 `.glb` 資產升級**：所有 v2.0.0 玩法、`cannon-es` 碰撞體積、座標、`localStorage` key（`coin-pusher-hk-3d:v1`）、中文左上角標題列完全保留。7 件模型全部用 **Sculta v0.6.0** 參數化建模（`.sculta` 源碼喺 `assets/sculta/`，可再改再出），匯出 `/public/models/*.glb` 由 `GLTFLoader` 載入。

| 模型（`.glb`） | 取代／接入位置 | 大小 | Sculta 硬表面細節 |
| --- | --- | --- | --- |
| `coin-chute.glb` **投幣槽／滑道組件** | 機頂投幣槽（取代原本方塊 `hopper`，`(0, 2.86, 0)`） | 103 KB | 拉絲不鏽鋼頂板（機加工拉絲凹槽）＋中央投幣長槽＋兩條鍍鉻導軌、陽極石墨殼、倒角邊框、14 粒六角螺絲、兩側散熱百葉窿、鍍鉻出幣唇＋斜擋板、六角端蓋 |
| `pusher-bar.glb` **金屬推板／前護欄** | 推銀活塞前板（精準對齊 `cannon-es` 碰撞盒 `6.64×0.30×0.45`、原點喺活塞組） | 61 KB | 楔形倒角推面、拉絲不鏽鋼承幣頂板（散熱條紋凹槽）、黃銅雙色飾條＋11 粒六角鉚釘、鍍鉻滑動底欄、百葉散熱條、六角端蓋 |
| `gold-bullion.glb` **$50 巨型金磚** | 幸運輪 $50 金磚（對齊碰撞盒 half `[0.34, 0.13, 0.19]`） | 31 KB | 經典梯形倒角金條 `loft`（裙邊→肩→圓角頂）＋頂面銑凹框（放 `$50 GOLD` 鋼印）、裙邊銑槽、角位圓形印記＋成色鋼印，高光澤 PBR 金 |
| `cabinet-trim.glb` **機殼邊柱／霓虹燈柱** ×2 | 左右前立柱（`(±4.2, 1.35, 2.96)`） | 73 KB | 復古街機倒角鋁柱：石墨陽極主柱、前面中央霓虹燈槽（原有粉／青燈管直接嵌入）、兩條拉絲鋁導軌＋14 粒螺絲、黃銅頸圈、鍍鉻頂蓋、鋁底座＋黃銅腰線、側面通風百葉＋側螺絲 |
| `traffic-light.glb` **港式紅綠燈殼** | 獎品 `light`（取代原本方塊燈箱） | 80 KB | 黃色電木背板（香港黃框）＋黑色琺瑯前殼、3 個鏡片座（倒角圓環）＋3 個弧面遮光罩、頂部吊耳（穿孔）、鍍鋅燈柱套、6 粒角螺絲 |
| `minibus-sign.glb` **霓虹小巴牌框** | 獎品 `sign`（取代原本方塊牌） | 105 KB | 圓角陽極深藍邊框、前後銑霓虹燈槽（粉紅燈管嵌入）、0.49×0.288 凹窗（原 512×300 小巴牌貼圖不變形）、黃銅吊耳、底座＋黃銅腰線＋螺栓 |
| `lucky-cat-pedestal.glb` **招財底座** | 獎品 `cat`（招財貓腳下） | 24 KB | 八角紅漆底座＋倒角、黃銅腰帶、頂面黃銅嵌環＋投幣槽、4 隻金腳、前面金漆牌 |

**Sculta 驗收（每件 `.sculta` 都用同一指令跑過）**
```bash
sculta eval --strict --critique --profile visual --scene \
  --render assets/sculta/previews/<model>.png --view quad --size 1024 \
  --out public/models/<model>.glb assets/sculta/<model>.sculta
```
全部 parts 都係 **`WT=ok NM=0 B=0`**、`--critique --profile visual` **0 個 WARN**；7 個 `.glb` 合共 **493 KB**（24–105 KB 一件），唔會拖慢手機載入。四視圖預覽見下面「Sculta 模型四視圖」。

**Three.js 接入（`src/lib/scene/models.ts`）**
- `ModelBank`（`GLTFLoader`）一次過 preload 7 個 `/models/*.glb`，載入完成先 swap in：機櫃嘅投幣槽／推板／燈柱用 slot group 先顯示程序化 fallback，收到 template 即場換入；獎品（紅綠燈／小巴牌／招財底座）同飛行中嘅金磚會由 `rebuildPrizeKind()`／`rebuildBullionMeshes()` 重建 mesh。
- **失敗有後備**：任何 `.glb` 404／壞檔只會 `console.warn`，原本程序化模型照留、唔會黑屏（E2E 有專門 test 攔截全部 `.glb` 驗證）。
- **方向**：Sculta 係 Z-up，匯出 glTF 自動轉 Y-up（`[x, z, -y]`）；每件模型原點／座標寫明喺 `.sculta` 頂部註解（例如 `gold-bullion.glb` 高 0.266、放喺碰撞盒中心 y −0.133）。全部用截圖肉眼對過方向、貼合度。
- **金屬質感**：匯入後 `polishMaterial()` 按材質名調 `envMapIntensity`／`metalness`／`roughness`／`emissive`（金／黃銅微自發光＋較低 metalness 令金磚喺霓虹燈下夠閃、鍍鉻 / 不鏽鋼高反射），配現有 PMREM 霓虹環境貼圖。
- `window.__coinPusher.snapshot().diagnostics.models` 會報 `{ loaded, failed, pending, total }`；另加 QA hook `spawnPrize(kind, x, z, y?)`、`spawnBullion(x?, z?, y?)` 方便截圖／測試。

## 🇭🇰 中文介紹

### 一開即玩（Instant Play）
一入網站就直接係一部**食住霓虹燈嘅旺角機舖推銀機**——唔使標題畫面：枱面已經鋪好 4 排密麻麻嘅港幣硬幣、3 件香港精品（菠蘿油、招財貓、凍奶茶）同一個 **霓虹扭蛋波**，推銀活塞（「推 PUSH 推」）不停前後推進，頭頂仲有一個金色 **JACKPOT 感應閘**同粉紅 **FEVER 光圈**一齊左右滑行。

### 基本玩法（一睇就明）
1. **撳畫面任何位置投幣**（或者左右拖動瞄準）：金幣由頂部投幣口跌落，經過 13 支 chrome 掛釘（plinko 式左右彈）跌落地台。
2. **移動中嘅 FEVER 光圈**——金幣跌落時**穿過光圈**就：
   - FEVER 能量 **+25%**、+500 分、**+2 金幣**；
   - 儲滿 100% 即刻開 **🔥 FEVER MODE（9 秒）**：**20 金幣雨**、兩側**防跌擋牆升起**、**分數 ×2**、霓虹轉色。
3. **「推 PUSH 推」活塞**每次向前推，將你啱啱跌落嚟嘅金幣擠入前面硬幣堆，一齊推前；過咗**前面「PRIZE DROP / 獎品出口」邊緣**就派彩：
   - 硬幣：**$1 / $2 / $5 / $10** 按面值入袋（分數 = 面值 × 100，Fever 時 ×2）；
   - 精品：自動收藏入**獎品館**，加分＋送金幣，2 秒後新精品由上面補上貨架。
4. **「震機」按鈕**：震一下推前所有金幣／獎品（8 秒冷卻）；每震一下**傾斜計** +40，滿 100 就 **TILT 鎖機 4 秒**。
5. **自動投幣**：每 0.5 秒幫你喺瞄準位投幣。**冇金幣？** 金幣 ≤ 10 時左下角彈出「🪙 補幣 +30」。

---

### 🆕 v2.0.0 四大新玩法

#### 1. 🎰 轉轉幸運輪＋巨型金磚（Lucky Wheel & $50 Giant Gold Bullion）
- **觸發方法（兩個）**：
  - **霓虹扭蛋波**（粉紅×青藍發光球，場上 1 個）：推佢落「獎品出口」即轉幸運輪，2.6 秒後補一個新扭蛋；
  - **JACKPOT 感應閘**（金色移動光環，喺 FEVER 光圈下面左右滑行）：**冇入 FEVER 光圈**嘅玩家金幣跌落穿過金環即轉幸運輪（3 秒冷卻；Fever 期間唔會觸發；扭蛋／金幣雨／金幣雨 bonus 幣唔會觸發）。
- **幸運輪**：1.5 秒旋轉 neon 輪盤 overlay（唔阻你繼續玩），指針一定停喺實際抽中嗰格，跟住顯示結果橫幅。四個獎（權重）：
  | 獎 | 內容 |
  | --- | --- |
  | 🪙 **$50 巨型金磚**（18%） | 巨型 3D 金磚跌落地台（5.5 倍重金幣質感，`$50 GOLD` 鋼印），推住成排金幣湧出去；跌落出口即 **+50 金幣、+5,000 分**（Fever ×2），並計 5 粒幣嘅稱號進度 |
  | 🌧️ **金幣雨 +15**（32%） | 15 個免費金幣由天而降（唔扣你錢包） |
  | 🚀 **超級推力 8 秒**（26%） | 推銀活塞成個循環加速 **2 倍** 8 秒（左上角倒數 chip） |
  | 🔥 **Fever +50%**（24%） | Fever 能量即 +50%（儲滿即開 Fever）；Fever 進行中就改為加碼 **+3,000 分、+5 金幣**（唔會延長 Fever 計時） |

#### 2. 🪙 特殊功能幣切換（Special Coin Switcher）
底部中間（手機左上）一排 4 個掣，每個有冷卻環＋剩秒／價錢顯示，**鍵盤 1–4** 都可以切換：
| 模式 | 花費 | 冷卻 | 效果 |
| --- | --- | --- | --- |
| 🪙 **普通港幣** | 1 金幣 | — | 隨機面值 $1 / $2 / $5 / $10（預設） |
| 🟡 **重磅大金幣** | 1 金幣 | 6 秒 | $5 金色大金幣：**1.4 倍大、3 倍重**，撞散死角金幣堆 |
| ✨ **三連發散射** | 3 金幣 | 5 秒 | 一撳同時跌落 **3 粒**（左右散射 0.46 單位） |
| 💥 **超級巨幣** | 1 金幣 | 10 秒 | 巨型 $10 金銀雙色幣：**1.95 倍大、6 倍重**，跌落地台即爆**衝擊波**震飛周圍 1.9 單位金幣同精品 |

- 冷卻中或者金幣唔夠模式花費時，撳畫面會**自動跌返普通港幣**（唔會卡住）。
- 物理：特殊幣用返 cannon-es 硬幣 body，碰撞盒跟半徑放大（`scaledCoinCollider`）、質量 ×3／×6；渲染照用原本 4 個 `InstancedMesh` 池，只係 instance matrix 加 scale（零新增 shader／draw call 大升）。

#### 3. ⚡ Cascade 連擊 Combo＋即場任務（Cascade & Arcade Missions）
- **Cascade 連擊**：2.2 秒內連續有金幣跌落「獎品出口」就一層層升：**×1 → ×2 → ×3 → ×4 → ×5 CASCADE**（上限 ×5）。達到 ×5 後計時唔再刷新，成條鏈自然結束。
  - 連擊乘落該粒幣嘅分數（連 Fever ×2 一齊乘，例：$5 硬幣 Fever + ×3 = 3,000 分）；
  - 中場彈出 neon 連擊徽章（`×3 CASCADE · N 連擊！`＋倒數條），每升一級 Web Audio chime 音高跟住升。
- **即場任務**：左上角 panel 下面一條任務 pill（進度條＋`+10`／`+15` 金幣獎勵），做完即自動送金幣＋轉下一個任務（循環）：
  | 任務 | 目標 | 獎勵 |
  | --- | --- | --- |
  | 🎯 射入 2 次 Fever 光圈 | 2 次入圈 | +10 金幣 |
  | ⚡ 達成 ×3 Cascade | 連擊到 ×3 | +10 金幣 |
  | 🎁 推跌一件精品 | 1 件精品 | +10 金幣 |
  | 🌊 一次推落 5 粒幣 | 同一條連擊 5 粒 | +15 金幣 |
  | 🔥 觸發 1 次 Fever | 1 次 Fever | +15 金幣 |

#### 4. 👑 機舖稱號＋10 款港式 3D 精品（Arcade Ranks & 10 Collectibles）
- **稱號**跟「累積推走幾多粒幣」升級，全部存 `localStorage`；左上 panel 同獎品館都有顯示＋下一級進度條：
  | 稱號 | 條件（累積推走金幣） |
  | --- | --- |
  | 🌱 旺角新手 | 0 |
  | 🎮 機舖熟客 | 25 |
  | 🕹️ 推銀神手 | 75 |
  | 🌈 霓虹達人 | 150 |
  | 👑 旺角機皇 | 300 |
- **精品圖鑑由 6 款加到 10 款**，新增 4 款全部係**程序化 Three.js 3D 模型**（見下表）。

### 10 款香港精品（獎品館 Prize Gallery）
| 精品 | English | 分數 | 金幣 | 形容 |
| --- | --- | --- | --- | --- |
| 🍞 菠蘿油 | Pineapple Bun | 800 | +8 | 外脆內軟，牛油流心 |
| 🍡 魚蛋串 | Fishball Skewer | 500 | +5 | 咖喱魚蛋，一串四粒 |
| 🛍️ 紅白藍膠袋 | Red-White-Blue Bag | 600 | +6 | 香港人的旅行袋 |
| 🧋 凍奶茶 | Iced Milk Tea | 700 | +7 | 茶餐廳凍奶茶，走甜 |
| 🐱 招財貓 | Lucky Cat | 1,500 | +12 | 舉起右手，招財進寶 |
| 🚐 霓虹小巴牌 | Minibus Sign | 1,200 | +10 | 旺角—荃灣 紅色小巴 |
| 🥧 **酥皮蛋撻** | Egg Tart | 900 | +8 | 酥皮千層，蛋漿焦香 |
| 🍚 **叉燒煎蛋飯** | Char Siu Rice Bowl | 1,100 | +9 | 叉燒半肥瘦，煎蛋太陽花 |
| 🚦 **港式紅綠燈** | HK Traffic Light | 1,000 | +9 | 黃黑燈箱，紅黃綠三燈 |
| 🚋 **叮叮電車模型** | HK Double-Decker Tram | 1,800 | +14 | 綠色雙層電車，叮叮過海 |

每款精品都係**程序化 Three.js 3D 模型**（v2.1.0 起 紅綠燈殼／霓虹小巴牌框／招財底座 由 Sculta `.glb` 升級，載入失敗退回程序化版本）：菠蘿油有脆皮格紋＋牛油片、魚蛋串四粒魚蛋＋咖喱醬、紅白藍袋織紋＋挽手、凍奶茶透明杯＋飲管＋招牌、招財貓眼耳鼻、鬍鬚紋、紅頸圈金鈴、舉手同金幣、霓虹小巴牌有「旺角 / 荃灣」布牌同霓虹邊；v2 新增**酥皮蛋撻**（花邊酥皮＋焦糖蛋漿貼圖）、**叉燒煎蛋飯**（雞公碗＋蛋黃＋5 片叉燒＋蔥花）、**港式紅綠燈**（黃黑燈箱＋紅黃綠三塊發光鏡片＋燈罩）、**叮叮電車模型**（綠色雙層車身＋車窗／「叮叮 · 跑馬地」布牌貼圖＋弧形車頂＋4 個車輪＋集電弓）；v2.1.0 **港式紅綠燈殼**（黃色電木背板＋黑琺瑯殼＋3 鏡片座＋3 遮光罩＋吊耳）、**霓虹小巴牌框**（深藍倒角框＋霓虹燈槽＋黃銅吊耳）同 **招財底座**（八角紅漆＋黃銅腰帶／嵌環）改用 Sculta `.glb`。

### 香港硬幣（4 種面值）
| 面值 | 金屬 | 直徑 | 隨機出現率 |
| --- | --- | --- | --- |
| $1 | 銀色 | 0.190 | 40% |
| $2 | 銀色 | 0.205 | 30% |
| $5 | 金色 | 0.225 | 20% |
| $10 | 金銀雙色 | 0.240 | 10% |

每款硬幣有自己嘅 **canvas 程序化 PBR 貼圖**（浮雕面值、香港字樣、邊緣齒紋）、PBR 金屬材質同 **InstancedMesh 物件池**（容量 120 / 90 / 48 / 24）。

### 操控
| 動作 | 桌面 | 手機 |
| --- | --- | --- |
| 瞄準＋投幣 | 撳／拖畫面 | 撳／手指拖動 |
| 鍵盤瞄準 | ← → | — |
| 投幣 | 空白鍵 / ↓ | — |
| 切換功能幣 | `1` 普通 / `2` 重磅 / `3` 三連發 / `4` 巨幣，或底部切換掣 | 底部切換掣 |
| 自動投幣 | `F` 或左下角掣 | 左下角掣 |
| 震機 | `S` 或右下角掣 | 右下角掣 |
| 獎品館 | 🏆 掣 / `G` | 🏆 掣 |
| 靜音 | 🔊 掣 / `M` | 🔊 掣 |

### 儲存（localStorage）
金幣、分數、最高分、10 款精品收藏數、Fever 次數、總投幣／推走金幣、靜音、**機舖稱號（rankIndex）、任務進度（missionIndex／missionsDone）、最佳 Cascade（bestCascade）、幸運輪轉數（luckySpins）、金磚數（bullionWon）** 全部自動存喺 `localStorage`（key：`coin-pusher-hk-3d:v1`，v1 舊存檔自動升級），關咗網頁再返嚟一樣喺度；獎品館入面有「重置存檔」（要撳兩次確認）。
初始金幣 200；獎品館有 6 格統計：最高分、獎品數、FEVER 次數、推走金幣、機舖稱號、任務／幸運輪。

---

## 🎨 畫面與 Rendering
- **霓虹機舖場景**：粉紅／青藍霓虹燈管（HDR emissive ×2.4，只令燈管發光唔會全畫面一撻光）、鍍鉻機框、玻璃側板、拉絲金屬地台、後方「旺角機舖／遊戲機中心／金魚雀館／麻雀館」霓虹招牌、8 部有像素遊戲畫面嘅街機、天花霓虹燈條同 110 粒 bokeh 光點。
- **自訂霓虹環境貼圖**：用 `PMREMGenerator` 由一個粉／青／金／暖白發光面板場景生成環境貼圖，令金銀硬幣同鍍鉻有真霓虹反光。
- **Post-processing**：`EffectComposer` → `RenderPass` → `UnrealBloomPass`（細半徑、高 threshold）→ `OutputPass`（ACES Filmic）→ 自訂 Color Grade pass（飽和、S-curve、暗角、Fever 分色／邊緣霓虹、閃白、微粒）。
- **v2.1.0 Sculta `.glb`**：投幣槽、推板、金磚、機殼燈柱、紅綠燈殼、小巴牌框、招財底座（見上面「Sculta 硬表面 `.glb` 模型」表）；材質經 `polishMaterial()` 調校反光。
- **v2 新 3D 物件**：霓虹扭蛋波（上粉下青發光半球＋金腰帶＋發光核心）、$50 巨型金磚（金屬金磚＋`$50 GOLD` 鋼印貼圖）、金色 JACKPOT 感應閘（雙 torus＋光暈＋「JACKPOT」字＋4 粒金珠，冷卻／Fever 時變暗）、放大版重磅／巨型硬幣。
- **v2 HUD**：左上 panel 加稱號 chip＋進度條；下面任務 pill（進度條＋獎勵）；再下面超級推力倒數 chip；中場 Cascade 連擊徽章（×N CASCADE＋倒數條）；底部 4 格特殊功能幣切換（冷卻環 conic-gradient＋剩秒）；幸運輪 overlay（CSS conic-gradient 4 色輪盤＋指針＋轉動 transition 1.5s＋結果橫幅，`pointer-events:none` 唔阻操作，開緊嗰陣會收起中間 Cascade 徽章）。
- **手機優化**：直向機位遠啲，Fever 點光（disco point lights）同 bloom 按比例收細，避免金屬地台反光爆白；螢幕頂 FEVER 橫幅移到 panel 同任務 pill 下面唔會遮住。
- **視角**：透視相機跟 aspect 自動取景（1440×900 桌面 / 980×1400 平板 / 390×844 手機都睇得清），震機有 trauma 式相機震、Fever 有輕微 FOV punch。

## ⚙️ 物理（cannon-es 0.20）
- **固定步長 1/90s**，每幀最多 4 個 substep，SAP broadphase，12 次 solver iteration，tolerance 0.001。
- **活塞（pusher piston）係 kinematic body**：每個物理 substep 都由 `world.addEventListener("preStep", …)` 同步位置同速度；活塞用自己嘅 `pusherTime` 時鐘，**超級推力**期間時鐘 ×2（成個循環快一倍）。
- **推進機制（壓擠式推銀）**：活塞行程 `z = -0.55 → 0.56`，靜止時同第一排硬幣之間留 5–10cm 空隙（**唔投幣係唔會自己派彩**）。你投落嚟嘅金幣跌喺活塞前面，活塞推前時將金幣擠入 4 排密鋪硬幣堆（14 枚 × 4 排，56 枚），硬幣鏈一齊向前行；過咗地台前緣（`z = 2.4`）就跌落「獎品出口」。
- **cannon-es 摩擦力校準**：所有 ContactMaterial 用細系數（0.0001–0.0022），效果等同正常 0.3–0.4 摩擦。**巨型金磚用硬幣嘅接觸材質**（低摩擦、5.5 質量）所以佢會跟個堆滑落去、推住前面啲金幣一齊湧出出口。
- **碰撞體**：硬幣 = 扁盒（half = 半徑 × 0.9，堆疊穩定又平）；特殊幣按比例放大碰撞盒同質量（heavy ×1.4 / ×3、mega ×1.95 / ×6，mega 落床 `y < 0.55` 觸發半徑 1.9 衝擊波）；精品 = 各自尺寸嘅盒；扭蛋 = 0.19 half 盒（質量 1.25）；金磚 = `0.68 × 0.26 × 0.38` 盒（質量 5.5，最多 2 塊）；地台／平台／掛釘／擋牆 = 靜態盒；硬幣池上限 282、精品場上最多 3 件（上限 8 件 entity）。
- **JACKPOT 感應閘**：`jackpotGateX(t) = 2.2·sin(0.72t + 1.15)`；玩家金幣跌過 `y = 1.08` 平面時如果喺環內（半徑 0.42，z ±0.4）而且冇入過 FEVER 光圈、唔係 Fever 期間、閘冇冷卻 → 轉幸運輪，冷卻 3 秒。Fever 金幣雨／金幣雨 bonus 幣唔會觸發。
- **所有 GL 資源 `dispose()` 乾淨**，`webglcontextlost` 時物理照跑、`webglcontextrestored` 時重建 GL 資源（包括扭蛋／金磚／閘）。

## 🔊 音效（全部 Web Audio 即時合成，冇音檔）
- 基本：金幣碰撞叮、投幣、推走金幣（按面值音高）、入 Fever 光圈上升琶音、Fever fanfare／完結音、獎品 chime（10 款各有音階）、跌坑低音、震機 rumble、TILT 蜂鳴、補貨、UI 細聲、背景機舖低頻 hum。
- **v2 新增**：`cascade(level)`（逐級升 key 嘅連擊琶音）、`luckySpin()`（輪盤嗒嗒聲＋上升掃頻）、`bullion()`（金磚大 fanfare＋低頻落地）、`heavyDrop()`／`spreadDrop()`／`megaDrop()`（三款特殊幣唔同投幣聲）、`megaImpact()`（巨幣衝擊波低頻轟）、`missionComplete()`（任務完成 arpeggio）、`rankUp()`（升呢 fanfare）。

---

## 🧱 技術架構
```
src/
  app/                 layout.tsx（Metadata / OG / viewport）、page.tsx、globals.css（霓虹 HUD、v2 徽章、幸運輪樣式）
  components/          GameShell.tsx（引擎生命週期、pointer／鍵盤（←→ 瞄準、空白投幣、1–4 切功能幣、F 自動、S 震機、G 獎品館、M 靜音）、popups／toast、測試 hook）
                       Hud.tsx（rAF 直接更新 DOM：分數／金幣／Fever 條／震機冷卻圈／傾斜條／稱號／任務 pill／Cascade 徽章／超級推力 chip／功能幣切換）
                       LuckyWheel.tsx（轉轉幸運輪 overlay：1.5s 旋轉 → 結果橫幅）
                       GalleryModal.tsx（10 款精品獎品館＋6 格統計＋重置存檔）
  lib/game/            純邏輯（Vitest 直接測）：constants.ts、catalog.ts、scoring.ts、physicsMath.ts、rng.ts、storage.ts、types.ts、
                       lucky.ts（幸運輪獎項／權重／輪盤角度）、specialCoins.ts（功能幣定義／冷卻）、cascade.ts（連擊）、missions.ts（任務）、ranks.ts（稱號）
  lib/scene/           Three.js：engine.ts（世界／物理／主循環）、cabinet.ts（機櫃＋霓虹＋街機房）、prizes.ts（10 款精品模型）、bonus.ts（扭蛋／金磚／JACKPOT 閘）、
                       models.ts（v2.1.0 ModelBank：GLTFLoader 載入／clone／polishMaterial／whenReady）、modelCatalog.ts（7 個 Sculta .glb manifest，three-free 方便 Vitest 測）、
                       materials.ts、textures.ts（全部 canvas 程序化貼圖）、post.ts（bloom＋grade）、audio.ts（Web Audio 合成）
assets/sculta/         v2.1.0 Sculta 源碼（*.sculta）＋ quad 預覽（previews/*.png）
public/models/         v2.1.0 Sculta 匯出嘅 7 個 .glb（493 KB 合共）
e2e/                   Playwright：boot / gameplay / fever / gallery / layout / v2 / models（3 個 viewport project）
tests/                 Vitest：scoring / physicsMath / catalog+storage / lucky / specialCoins / cascade / missions / ranks / models
scripts/               shoot.mjs（docs 截圖）、shoot-live.mjs（上線後 live 驗證＋交付截圖）
```

### 本機執行
```bash
npm install
npm run dev            # http://localhost:3000
npm run build && npm run start
npm run typecheck      # tsc --noEmit
npm run lint           # eslint
npm test               # vitest（79 tests / 9 files）
npm run test:e2e       # playwright（25 tests × desktop / tablet / mobile；fallback test 只喺 desktop 跑 → 73 passed + 2 skipped）
node scripts/shoot.mjs # 截圖（docs/screenshots + downloads）
```

### 重新生成 Sculta `.glb`（可選）
```bash
# 需要 Sculta v0.6.0 CLI（sculta eval --strict --critique --profile visual --scene --render ... --out ...）
for m in coin-chute pusher-bar gold-bullion cabinet-trim traffic-light minibus-sign lucky-cat-pedestal; do
  sculta eval --strict --critique --profile visual --scene \
    --render assets/sculta/previews/$m.png --view quad --size 1024 \
    --out public/models/$m.glb assets/sculta/$m.sculta
done
```
網址參數 `?quality=low` 會用輕量模式（DPR 1、無 shadow、較細 bloom 解像度），方便低階機同自動化測試；預設係 high。`?lucky=bullion|rain|superPush|fever50` 可以固定幸運輪結果（截圖／QA 用）。

## ✅ 測試
- **Vitest：79 passed（9 檔）** — `tests/scoring.test.ts`（計分、Fever 狀態機、震機／TILT）、`tests/physicsMath.test.ts`（活塞曲線、Fever 光圈、JACKPOT 閘位置／命中、加權抽硬幣、初始硬幣堆）、`tests/catalog.storage.test.ts`（10 款精品目錄、存檔清洗＋新版欄位／稱號推導）、`tests/lucky.test.ts`（幸運輪四獎權重分佈、輪盤角度一定停中獎格、獎勵數字）、`tests/specialCoins.test.ts`（4 種功能幣、花費／冷卻、散射偏移、放大碰撞盒）、`tests/cascade.test.ts`（×1→×5、2.2 秒窗過期重設、上限 15、加乘計分）、`tests/missions.test.ts`（任務進度／完成／獎勵／輪替）、`tests/ranks.test.ts`（五級稱號門檻／進度）、**`tests/models.test.ts`（v2.1.0：7 個 Sculta `.glb` manifest、`.sculta` 源碼、glTF 2.0 標頭／POSITION+NORMAL／金屬 PBR 材質、單檔 < 140 KB）**。
- **Playwright E2E：25 tests × 3 viewports（1440×900 / 980×1400 / 390×844）＝ 73 passed + 2 skipped**（v2.1.0 fallback test 只喺 desktop 跑） — 原有驗證（中文標題喺左上角、canvas、HUD 同步、零 console/page error、冇 overflow、撳畫面投幣、拖動瞄準、自動投幣、推堆派彩、震機冷卻＋TILT、補幣、靜音、Fever、獎品館／重置／重載保存）＋ **v2 新驗證**：
  - 功能幣切換：重磅（$5、3 倍重、6 秒冷卻、冷卻中自動 fallback 普通幣）、三連發（扣 3 幣、跌 3 粒、5 秒冷卻）、巨幣（$10、10 秒冷卻、衝擊波 `megaImpacts ≥ 1`）、冷卻倒數完可再用；
  - Cascade：連續推落金幣 → `best ≥ 3`、`lastWin.mult ≥ 2`、`cascade-badge` 出 `show`＋`×N CASCADE`、2.2 秒後歸零；
  - 任務：入 2 次 Fever 光圈完成「射入 2 次 Fever 光圈」→ +10 金幣、`missionsDone 1`、轉去「達成 ×3 Cascade」、toast 顯示「任務完成」；
  - 幸運輪：推扭蛋落出口 → overlay 出 `lucky-overlay`／`lucky-wheel` → 1.5 秒後 `lucky-result` 顯示中獎名 → 2.6 秒補新扭蛋；四個獎逐一驗（Fever +50%、超級推力 8 秒＋chip 顯示、金幣雨 +15、金磚推落出口 +50 金幣 +5,000 分）；
  - 10 款精品＋稱號：獎品館 10 張卡（含酥皮蛋撻／叉燒煎蛋飯／港式紅綠燈／叮叮電車模型）、`已收藏 x / 10 款`、稱號由 `totalWon` 推導（80 → 推銀神手）、`localStorage` 存 `rankIndex`／新收藏、重載保留、贏幣過門檻即升「機舖熟客」＋toast；
  - v2 HUD layout：任務 pill／稱號 chip／功能幣切換／Cascade 徽章／幸運輪 overlay 全部唔出界、唔疊住自動／震機掣、功能幣掣 ≥ 38px。
  - **v2.1.0 Sculta 模型（`e2e/models.spec.ts`）**：7 個 `/models/*.glb` 全部 HTTP 200（binary glTF）、`diagnostics.models.loaded` 7/7、`failed`／`pending` 空、swap 後 draw calls／triangles 照常、0 console／page error；**fallback test** 攔截全部 `.glb` → `failed` 7/7、遊戲照 boot、照投幣推進、唔黑屏、0 pageerror。
- **Playwright 會用 `window.__coinPusher.advance(seconds)` 確定性推進物理**（唔靠軟件 GPU frame rate），所以測試喺 SwiftShader 上一樣穩定。
- **Production build**、`tsc --noEmit`、`eslint .` 全部通過。
- **Live 驗證**：`scripts/shoot-live.mjs` 對 https://coin-pusher-hk-3d.vercel.app 驗 HTTP 200、標題、canvas draw calls、v2 功能（功能幣／巨幣衝擊波／幸運輪金磚／Fever／10 款獎品館）、零錯誤，並影低交付截圖。

## 📸 截圖
| 桌面（1440×900） | 手機（390×844） |
| --- | --- |
| ![desktop](docs/screenshots/desktop-play.png) | ![mobile](docs/screenshots/mobile-play.png) |
| ![models](docs/screenshots/desktop-models.png) **v2.1.0 Sculta 模型**：金磚／紅綠燈殼／小巴牌框／招財底座 | ![models](docs/screenshots/mobile-models.png) |
| ![action](docs/screenshots/desktop-action.png) | ![action](docs/screenshots/mobile-action.png) |
| ![lucky](docs/screenshots/desktop-lucky.png) | ![lucky](docs/screenshots/mobile-lucky.png) |
| ![fever](docs/screenshots/desktop-fever.png) | ![fever](docs/screenshots/mobile-fever.png) |
| ![gallery](docs/screenshots/desktop-gallery.png) | ![gallery](docs/screenshots/mobile-gallery.png) |

### 🔩 Sculta 模型四視圖（v2.1.0）
![Sculta 7 件硬表面模型四視圖](docs/screenshots/sculta-assets.png)

## 📄 授權
MIT © 2026 Jacky
