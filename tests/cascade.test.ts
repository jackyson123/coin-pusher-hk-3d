import { describe, expect, it } from "vitest";
import {
  CASCADE_MAX_MULT,
  CASCADE_WINDOW,
  cascadeLabel,
  cascadeMultiplier,
  cascadeScore,
  createCascadeState,
  registerCascadeWin,
  tickCascade,
} from "@/lib/game/cascade";

describe("Cascade combo multiplier", () => {
  it("uses a ~2.2s window and caps at ×5", () => {
    expect(CASCADE_WINDOW).toBeCloseTo(2.2);
    expect(CASCADE_MAX_MULT).toBe(5);
  });

  it("maps a chain length to ×1 then ×2..×5", () => {
    expect(cascadeMultiplier(0)).toBe(1);
    expect(cascadeMultiplier(1)).toBe(1);
    expect(cascadeMultiplier(2)).toBe(2);
    expect(cascadeMultiplier(3)).toBe(3);
    expect(cascadeMultiplier(4)).toBe(4);
    expect(cascadeMultiplier(5)).toBe(5);
    expect(cascadeMultiplier(6)).toBe(5);
    expect(cascadeMultiplier(99)).toBe(5);
    expect(cascadeMultiplier(Number.NaN)).toBe(1);
  });

  it("builds ×2 / ×3 / ×4 / ×5 for consecutive tray drops inside the window", () => {
    let state = createCascadeState();
    const mults: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      const win = registerCascadeWin(state);
      state = win.state;
      mults.push(win.mult);
    }
    expect(mults).toEqual([1, 2, 3, 4, 5, 5]);
    expect(state.count).toBe(6);
    expect(state.best).toBe(6);
    expect(state.timer).toBeCloseTo(CASCADE_WINDOW);
  });

  it("flags escalation only when the multiplier goes up", () => {
    let state = createCascadeState();
    const w1 = registerCascadeWin(state);
    expect(w1.escalated).toBe(false);
    state = w1.state;
    const w2 = registerCascadeWin(state);
    expect(w2.escalated).toBe(true);
    state = w2.state;
    const w3 = registerCascadeWin(state);
    expect(w3.escalated).toBe(true);
    state = w3.state;
    for (let i = 0; i < 5; i += 1) state = registerCascadeWin(state).state; // saturates at ×5
    const capped = registerCascadeWin(state);
    expect(capped.mult).toBe(5);
    expect(capped.escalated).toBe(false);
  });

  it("resets the chain when the window expires", () => {
    let state = registerCascadeWin(createCascadeState()).state;
    state = registerCascadeWin(state).state;
    state = registerCascadeWin(state).state;
    expect(state.count).toBe(3);
    // 1.0s later the chain is still alive, 1.5s more kills it
    state = tickCascade(state, 1.0);
    expect(state.count).toBe(3);
    expect(state.timer).toBeCloseTo(CASCADE_WINDOW - 1.0);
    state = tickCascade(state, 1.5);
    expect(state.count).toBe(0);
    expect(state.timer).toBe(0);
    expect(state.best).toBe(3); // best survives the reset
    // next coin starts a fresh chain at ×1
    const fresh = registerCascadeWin(state);
    expect(fresh.count).toBe(1);
    expect(fresh.mult).toBe(1);
    expect(fresh.state.best).toBe(3);
  });

  it("returns the same object when idle and leaves best intact", () => {
    const idle = createCascadeState(4);
    expect(tickCascade(idle, 0.5)).toBe(idle);
    const ended = tickCascade({ count: 3, timer: 0.1, best: 4 }, 1);
    expect(ended).toEqual({ count: 0, timer: 0, best: 4 });
  });

  it("multiplies the base coin score (e.g. fever ×2 then cascade ×3)", () => {
    expect(cascadeScore(100, 1)).toBe(100);
    expect(cascadeScore(100, 3)).toBe(300);
    expect(cascadeScore(100 * 2, 3)).toBe(600);
    expect(cascadeScore(1000, 9)).toBe(5000); // capped at ×5
    expect(cascadeScore(100, 0)).toBe(100);
  });

  it("produces a neon badge label from ×2 upwards only", () => {
    expect(cascadeLabel(0)).toBeNull();
    expect(cascadeLabel(1)).toBeNull();
    expect(cascadeLabel(2)).toBe("×2 CASCADE");
    expect(cascadeLabel(3)).toBe("×3 CASCADE");
    expect(cascadeLabel(7)).toBe("×5 CASCADE");
  });
});
