import type { PrizeDef } from "./catalog";
import { FEVER, SCORE, SHAKE } from "./constants";

/** Score for a coin that falls off the front edge. */
export function coinScore(value: number, feverActive: boolean): number {
  return value * SCORE.COIN_MULTIPLIER * (feverActive ? FEVER.MULTIPLIER : 1);
}

/** Score for a prize charm pushed off the front edge. */
export function prizeScore(prize: Pick<PrizeDef, "score">, feverActive: boolean): number {
  return prize.score * (feverActive ? FEVER.MULTIPLIER : 1);
}

export interface SlotReward {
  score: number;
  bonusCoins: number;
  meterGain: number;
}

/** Reward for threading a coin through the moving Fever slot. */
export function slotReward(feverActive: boolean): SlotReward {
  return {
    score: feverActive ? FEVER.SLOT_SCORE_FEVER : FEVER.SLOT_SCORE,
    bonusCoins: FEVER.SLOT_BONUS_COINS,
    meterGain: feverActive ? 0 : FEVER.PER_SLOT,
  };
}

export interface FeverState {
  meter: number; // 0..100
  active: boolean;
  timeLeft: number; // seconds while active
  count: number; // completed fever modes
}

export function createFeverState(count = 0): FeverState {
  return { meter: 0, active: false, timeLeft: 0, count };
}

export interface FeverStep {
  state: FeverState;
  started: boolean;
  ended: boolean;
}

/**
 * Add meter from a slot hit. Returns the next fever state and whether fever
 * just started. While fever is active, hits do not add meter.
 */
export function addFeverMeter(fever: FeverState, gain: number): FeverStep {
  if (fever.active) return { state: fever, started: false, ended: false };
  const meter = Math.max(0, Math.min(100, fever.meter + gain));
  if (meter >= 100) {
    return {
      state: { meter: 100, active: true, timeLeft: FEVER.DURATION, count: fever.count + 1 },
      started: true,
      ended: false,
    };
  }
  return { state: { ...fever, meter }, started: false, ended: false };
}

/** Advance the fever timer. */
export function tickFever(fever: FeverState, dt: number): FeverStep {
  if (!fever.active) return { state: fever, started: false, ended: false };
  const timeLeft = fever.timeLeft - dt;
  if (timeLeft <= 0) {
    return {
      state: { meter: 0, active: false, timeLeft: 0, count: fever.count },
      started: false,
      ended: true,
    };
  }
  return { state: { ...fever, timeLeft, meter: (timeLeft / FEVER.DURATION) * 100 }, started: false, ended: false };
}

export interface ShakeState {
  cooldown: number;
  tilt: number;
  lock: number;
  shakeCount: number;
  tiltEvents: number;
}

export function createShakeState(): ShakeState {
  return { cooldown: 0, tilt: 0, lock: 0, shakeCount: 0, tiltEvents: 0 };
}

export interface ShakeResult {
  state: ShakeState;
  allowed: boolean;
  tilted: boolean;
}

/** Attempt a cabinet shake: blocked by cooldown or tilt lockout. */
export function attemptShake(shake: ShakeState): ShakeResult {
  if (shake.cooldown > 0 || shake.lock > 0) {
    return { state: shake, allowed: false, tilted: false };
  }
  let tilt = shake.tilt + SHAKE.TILT_PER_SHAKE;
  let lock = 0;
  let tilted = false;
  let tiltEvents = shake.tiltEvents;
  if (tilt >= SHAKE.TILT_MAX) {
    tilt = 0;
    lock = SHAKE.TILT_LOCK;
    tilted = true;
    tiltEvents += 1;
  }
  return {
    state: {
      cooldown: SHAKE.COOLDOWN,
      tilt,
      lock,
      shakeCount: shake.shakeCount + 1,
      tiltEvents,
    },
    allowed: true,
    tilted,
  };
}

/** Decay cooldown, tilt warning and tilt lockout. */
export function tickShake(shake: ShakeState, dt: number): ShakeState {
  if (shake.cooldown <= 0 && shake.tilt <= 0 && shake.lock <= 0) return shake;
  const cooldown = Math.max(0, shake.cooldown - dt);
  const lock = Math.max(0, shake.lock - dt);
  const tilt = lock > 0 ? 0 : Math.max(0, shake.tilt - SHAKE.TILT_DECAY * dt);
  return { ...shake, cooldown, lock, tilt };
}

/** How many shakes remain before a tilt lockout at the current tilt level. */
export function shakesUntilTilt(tilt: number): number {
  return Math.max(0, Math.ceil((SHAKE.TILT_MAX - tilt) / SHAKE.TILT_PER_SHAKE));
}
