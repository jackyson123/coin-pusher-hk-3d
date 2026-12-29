export type PrizeId = "bun" | "fishball" | "bag" | "milktea" | "cat" | "sign";

export interface PrizeDef {
  id: PrizeId;
  name: string;
  nameEn: string;
  emoji: string;
  score: number;
  bonusCoins: number;
  mass: number;
  /** Box collider half extents [x, y, z]. */
  half: [number, number, number];
  accent: string;
  blurb: string;
}

export const PRIZE_CATALOG: readonly PrizeDef[] = [
  {
    id: "bun",
    name: "菠蘿油",
    nameEn: "Pineapple Bun",
    emoji: "🍞",
    score: 800,
    bonusCoins: 8,
    mass: 1.5,
    half: [0.29, 0.17, 0.29],
    accent: "#ffb347",
    blurb: "外脆內軟，牛油流心",
  },
  {
    id: "fishball",
    name: "魚蛋串",
    nameEn: "Fishball Skewer",
    emoji: "🍡",
    score: 500,
    bonusCoins: 5,
    mass: 1.0,
    half: [0.36, 0.13, 0.14],
    accent: "#ffd166",
    blurb: "咖喱魚蛋，一串四粒",
  },
  {
    id: "bag",
    name: "紅白藍膠袋",
    nameEn: "Red-White-Blue Bag",
    emoji: "🛍️",
    score: 600,
    bonusCoins: 6,
    mass: 1.2,
    half: [0.3, 0.23, 0.2],
    accent: "#4da6ff",
    blurb: "香港人的旅行袋",
  },
  {
    id: "milktea",
    name: "凍奶茶",
    nameEn: "Iced Milk Tea",
    emoji: "🧋",
    score: 700,
    bonusCoins: 7,
    mass: 1.4,
    half: [0.17, 0.28, 0.17],
    accent: "#d9a066",
    blurb: "茶餐廳凍奶茶，走甜",
  },
  {
    id: "cat",
    name: "招財貓",
    nameEn: "Lucky Cat",
    emoji: "🐱",
    score: 1500,
    bonusCoins: 12,
    mass: 2.0,
    half: [0.22, 0.3, 0.18],
    accent: "#fff4e6",
    blurb: "舉起右手，招財進寶",
  },
  {
    id: "sign",
    name: "霓虹小巴牌",
    nameEn: "Minibus Sign",
    emoji: "🚐",
    score: 1200,
    bonusCoins: 10,
    mass: 1.2,
    half: [0.32, 0.19, 0.07],
    accent: "#ff4d6d",
    blurb: "旺角—荃灣 紅色小巴",
  },
] as const;

export function prizeById(id: PrizeId): PrizeDef {
  const found = PRIZE_CATALOG.find((p) => p.id === id);
  if (!found) throw new Error(`Unknown prize ${id}`);
  return found;
}

export function emptyCollection(): Record<PrizeId, number> {
  return { bun: 0, fishball: 0, bag: 0, milktea: 0, cat: 0, sign: 0 };
}
