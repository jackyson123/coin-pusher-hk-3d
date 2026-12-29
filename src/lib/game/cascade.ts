/**
 * Cascade 連擊 Combo — rapid consecutive coins falling into the Prize Drop tray
 * inside a 2.2s window build ×2 / ×3 / ×4 / ×5 multipliers.
 */

export const CASCADE_WINDOW = 2.2;
export const CASCADE_MAX_MULT = 5;

export interface CascadeState {
  /** Coins paid out in the current chain (0 = idle). */
  count: number;
  /** Seconds left before the chain resets. */
  timer: number;
  /** Best chain reached this session. */
  best: number;
}

export function createCascadeState(best = 0): CascadeState {
  return { count: 0, timer: 0, best };
}

/** ×1 for a lone coin, then ×2 ×3 ×4 ×5 capped at ×5. */
export function cascadeMultiplier(count: number): number {
  if (!Number.isFinite(count) || count < 2) return 1;
  return Math.min(CASCADE_MAX_MULT, Math.floor(count));
}

export interface CascadeWin {
  state: CascadeState;
  count: number;
  mult: number;
  /** True when the multiplier went up compared with the previous coin. */
  escalated: boolean;
}

/** Register one coin payout. Coins arriving before the window expires extend the chain. */
export function registerCascadeWin(state: CascadeState, window: number = CASCADE_WINDOW): CascadeWin {
  const prevMult = cascadeMultiplier(state.count);
  const count = state.timer > 0 ? Math.min(15, state.count + 1) : 1;
  const mult = cascadeMultiplier(count);
  // Once the chain is maxed at ×5 the window stops being refreshed so a long
  // spill eventually ends instead of staying at ×5 forever.
  const timer = mult >= CASCADE_MAX_MULT && state.timer > 0 ? state.timer : window;
  return {
    state: { count, timer, best: Math.max(state.best, count) },
    count,
    mult,
    escalated: mult > prevMult,
  };
}

/** Count down the combo window; the chain resets when it hits zero. */
export function tickCascade(state: CascadeState, dt: number): CascadeState {
  if (state.timer <= 0) return state.count === 0 ? state : { ...state, count: 0 };
  const timer = state.timer - dt;
  if (timer <= 0) return { count: 0, timer: 0, best: state.best };
  return { ...state, timer };
}

/** Score for a coin payout given the cascade multiplier (multiplies on top of fever). */
export function cascadeScore(baseScore: number, mult: number): number {
  return baseScore * Math.max(1, Math.min(CASCADE_MAX_MULT, Math.floor(mult) || 1));
}

/** Neon badge label, e.g. "×3 CASCADE". */
export function cascadeLabel(count: number): string | null {
  const mult = cascadeMultiplier(count);
  return mult >= 2 ? `×${mult} CASCADE` : null;
}
