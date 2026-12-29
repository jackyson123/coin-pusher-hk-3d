import { describe, expect, it } from "vitest";
import { FEVER, SHAKE } from "@/lib/game/constants";
import {
  addFeverMeter,
  attemptShake,
  coinScore,
  createFeverState,
  createShakeState,
  prizeScore,
  shakesUntilTilt,
  slotReward,
  tickFever,
  tickShake,
} from "@/lib/game/scoring";

describe("coin & prize scoring", () => {
  it("pays coin value x 100 in normal play and doubles during fever", () => {
    expect(coinScore(1, false)).toBe(100);
    expect(coinScore(5, false)).toBe(500);
    expect(coinScore(10, false)).toBe(1000);
    expect(coinScore(1, true)).toBe(200);
    expect(coinScore(10, true)).toBe(2000);
  });

  it("doubles prize scores during fever", () => {
    expect(prizeScore({ score: 800 }, false)).toBe(800);
    expect(prizeScore({ score: 800 }, true)).toBe(1600);
    expect(prizeScore({ score: 1500 }, true)).toBe(3000);
  });

  it("grants slot rewards: 500 + 25% meter normally, 1000 and no meter during fever", () => {
    expect(slotReward(false)).toEqual({ score: 500, bonusCoins: 2, meterGain: 25 });
    expect(slotReward(true)).toEqual({ score: 1000, bonusCoins: 2, meterGain: 0 });
  });
});

describe("fever state machine", () => {
  it("fills in 25% steps and triggers at 100%", () => {
    let fever = createFeverState();
    for (let i = 0; i < 3; i += 1) {
      const step = addFeverMeter(fever, FEVER.PER_SLOT);
      expect(step.started).toBe(false);
      fever = step.state;
      expect(fever.meter).toBe(25 * (i + 1));
      expect(fever.active).toBe(false);
    }
    const last = addFeverMeter(fever, FEVER.PER_SLOT);
    expect(last.started).toBe(true);
    expect(last.state.active).toBe(true);
    expect(last.state.meter).toBe(100);
    expect(last.state.timeLeft).toBe(FEVER.DURATION);
    expect(last.state.count).toBe(1);
  });

  it("never exceeds 100%", () => {
    const fever = createFeverState();
    const step = addFeverMeter({ ...fever, meter: 90 }, 25);
    expect(step.state.meter).toBe(100);
    expect(step.started).toBe(true);
  });

  it("does not add meter while fever is active", () => {
    const active = { meter: 100, active: true, timeLeft: 5, count: 1 };
    const step = addFeverMeter(active, 25);
    expect(step.started).toBe(false);
    expect(step.state.meter).toBe(100);
    expect(step.state).toBe(active);
  });

  it("counts down, drains the bar and ends back at zero", () => {
    let fever = { meter: 100, active: true, timeLeft: 1.0, count: 1 };
    let step = tickFever(fever, 0.5);
    expect(step.ended).toBe(false);
    fever = step.state;
    expect(fever.active).toBe(true);
    expect(fever.timeLeft).toBeCloseTo(0.5);
    expect(fever.meter).toBeCloseTo((0.5 / FEVER.DURATION) * 100);
    step = tickFever(fever, 0.6);
    expect(step.ended).toBe(true);
    expect(step.state.active).toBe(false);
    expect(step.state.meter).toBe(0);
    expect(step.state.count).toBe(1);
  });

  it("is a no-op when fever is not active", () => {
    const fever = createFeverState(2);
    const step = tickFever(fever, 1);
    expect(step.ended).toBe(false);
    expect(step.state).toBe(fever);
  });
});

describe("shake / tilt", () => {
  it("allows a shake, then blocks it during cooldown", () => {
    const first = attemptShake(createShakeState());
    expect(first.allowed).toBe(true);
    expect(first.tilted).toBe(false);
    expect(first.state.cooldown).toBe(SHAKE.COOLDOWN);
    expect(first.state.tilt).toBe(SHAKE.TILT_PER_SHAKE);
    const blocked = attemptShake(first.state);
    expect(blocked.allowed).toBe(false);
    expect(blocked.state.shakeCount).toBe(1);
  });

  it("locks the cabinet for TILT on the third shake within the cooldown window", () => {
    let shake = createShakeState();
    const r1 = attemptShake(shake);
    shake = tickShake(r1.state, SHAKE.COOLDOWN);
    expect(shake.cooldown).toBe(0);
    expect(shake.tilt).toBeGreaterThan(30);
    const r2 = attemptShake(shake);
    shake = tickShake(r2.state, SHAKE.COOLDOWN);
    const r3 = attemptShake(shake);
    expect(r3.allowed).toBe(true);
    expect(r3.tilted).toBe(true);
    expect(r3.state.lock).toBe(SHAKE.TILT_LOCK);
    expect(r3.state.tilt).toBe(0);
    expect(r3.state.tiltEvents).toBe(1);
    // locked: blocked even with no cooldown
    const blocked = attemptShake({ ...r3.state, cooldown: 0 });
    expect(blocked.allowed).toBe(false);
  });

  it("decays tilt and lock over time", () => {
    const shake = { cooldown: 1, tilt: 40, lock: 2, shakeCount: 1, tiltEvents: 0 };
    const after = tickShake(shake, 0.5);
    expect(after.lock).toBeCloseTo(1.5);
    expect(after.tilt).toBe(0); // tilt is cleared while locked
    expect(after.cooldown).toBeCloseTo(0.5);
    const open = tickShake({ cooldown: 0, tilt: 40, lock: 0, shakeCount: 1, tiltEvents: 0 }, 1);
    expect(open.tilt).toBeCloseTo(40 - SHAKE.TILT_DECAY);
  });

  it("reports how many shakes remain before tilt", () => {
    expect(shakesUntilTilt(0)).toBe(3);
    expect(shakesUntilTilt(40)).toBe(2);
    expect(shakesUntilTilt(80)).toBe(1);
    expect(shakesUntilTilt(100)).toBe(0);
  });
});
