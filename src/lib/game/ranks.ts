/**
 * 機舖稱號 Arcade Ranks — progress from 旺角新手 to 旺角機皇 based on the number
 * of HK coins pushed out of the machine (save.totalWon).
 */

export interface ArcadeRank {
  id: string;
  name: string;
  nameEn: string;
  emoji: string;
  /** Coins (totalWon) needed to reach this rank. */
  minCoins: number;
  blurb: string;
}

export const ARCADE_RANKS: readonly ArcadeRank[] = [
  { id: "rookie", name: "旺角新手", nameEn: "MK Rookie", emoji: "🌱", minCoins: 0, blurb: "啱啱埋位，試下推銀手感" },
  { id: "regular", name: "機舖熟客", nameEn: "Arcade Regular", emoji: "🎮", minCoins: 25, blurb: "開始識得搵位入幣" },
  { id: "pro", name: "推銀神手", nameEn: "Pusher Pro", emoji: "🕹️", minCoins: 75, blurb: "推到成排金幣一齊跌" },
  { id: "neon", name: "霓虹達人", nameEn: "Neon Master", emoji: "🌈", minCoins: 150, blurb: "Fever、Cascade 樣樣掂" },
  { id: "king", name: "旺角機皇", nameEn: "MK Arcade King", emoji: "👑", minCoins: 300, blurb: "成間機舖都係你嘅主場" },
] as const;

export function rankIndexFor(totalWon: number): number {
  const n = Number.isFinite(totalWon) ? Math.max(0, Math.floor(totalWon)) : 0;
  let idx = 0;
  for (let i = 0; i < ARCADE_RANKS.length; i += 1) {
    if (n >= ARCADE_RANKS[i].minCoins) idx = i;
  }
  return idx;
}

export function rankFor(totalWon: number): ArcadeRank {
  return ARCADE_RANKS[rankIndexFor(totalWon)];
}

export interface RankProgress {
  index: number;
  rank: ArcadeRank;
  next: ArcadeRank | null;
  /** Coins still needed for the next rank (0 at the top rank). */
  toNext: number;
  /** 0..1 progress from the current rank's threshold to the next. */
  pct: number;
}

export function rankProgress(totalWon: number): RankProgress {
  const n = Number.isFinite(totalWon) ? Math.max(0, Math.floor(totalWon)) : 0;
  const index = rankIndexFor(n);
  const rank = ARCADE_RANKS[index];
  const next = index + 1 < ARCADE_RANKS.length ? ARCADE_RANKS[index + 1] : null;
  if (!next) return { index, rank, next: null, toNext: 0, pct: 1 };
  const span = next.minCoins - rank.minCoins;
  const pct = span <= 0 ? 1 : Math.max(0, Math.min(1, (n - rank.minCoins) / span));
  return { index, rank, next, toNext: Math.max(0, next.minCoins - n), pct };
}
