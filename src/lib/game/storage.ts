import { emptyCollection, PRIZE_CATALOG, type PrizeId } from "./catalog";
import { SCORE, STORAGE_KEY } from "./constants";
import { ARCADE_RANKS, rankIndexFor } from "./ranks";

export interface SaveData {
  coins: number;
  score: number;
  bestScore: number;
  collected: Record<PrizeId, number>;
  feverCount: number;
  muted: boolean;
  totalDrops: number;
  totalWon: number;
  /** Arcade Rank index (derived from totalWon, persisted so the badge survives reloads). */
  rankIndex: number;
  /** Index of the current rotating Arcade Mission. */
  missionIndex: number;
  /** Lifetime completed missions. */
  missionsDone: number;
  /** Best Cascade chain reached. */
  bestCascade: number;
  /** Lifetime Lucky Wheel spins. */
  luckySpins: number;
  /** Lifetime $50 gold bullions pushed off. */
  bullionWon: number;
}

export function defaultSave(): SaveData {
  return {
    coins: SCORE.STARTING_COINS,
    score: 0,
    bestScore: 0,
    collected: emptyCollection(),
    feverCount: 0,
    muted: false,
    totalDrops: 0,
    totalWon: 0,
    rankIndex: 0,
    missionIndex: 0,
    missionsDone: 0,
    bestCascade: 0,
    luckySpins: 0,
    bullionWon: 0,
  };
}

/** Validate + merge anything found in storage into a complete save. */
export function sanitizeSave(raw: unknown): SaveData {
  const base = defaultSave();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Record<string, unknown>;
  const num = (v: unknown, fallback: number, max: number) =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(max, Math.floor(v)) : fallback;

  const collected = emptyCollection();
  if (r.collected && typeof r.collected === "object") {
    for (const p of PRIZE_CATALOG) {
      const v = (r.collected as Record<string, unknown>)[p.id];
      if (typeof v === "number" && Number.isFinite(v) && v >= 0) collected[p.id] = Math.min(99999, Math.floor(v));
    }
  }
  const score = num(r.score, base.score, 9_999_999_999);
  const totalWon = num(r.totalWon, 0, 99_999_999);
  const derivedRank = rankIndexFor(totalWon);
  const storedRank = num(r.rankIndex, 0, ARCADE_RANKS.length - 1);
  return {
    coins: num(r.coins, base.coins, 999_999),
    score,
    bestScore: Math.max(score, num(r.bestScore, base.bestScore, 9_999_999_999)),
    collected,
    feverCount: num(r.feverCount, 0, 999_999),
    muted: r.muted === true,
    totalDrops: num(r.totalDrops, 0, 99_999_999),
    totalWon,
    rankIndex: Math.max(derivedRank, storedRank),
    missionIndex: num(r.missionIndex, 0, 999_999),
    missionsDone: num(r.missionsDone, 0, 999_999),
    bestCascade: num(r.bestCascade, 0, 9_999),
    luckySpins: num(r.luckySpins, 0, 9_999_999),
    bullionWon: num(r.bullionWon, 0, 9_999_999),
  };
}

export function loadSave(): SaveData {
  if (typeof window === "undefined") return defaultSave();
  try {
    const text = window.localStorage.getItem(STORAGE_KEY);
    if (!text) return defaultSave();
    return sanitizeSave(JSON.parse(text));
  } catch {
    return defaultSave();
  }
}

export function writeSave(data: SaveData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // storage unavailable / quota: keep running in memory
  }
}

export function clearSave(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
