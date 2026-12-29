import { COIN_TYPES, JACKPOT, TABLE, type CoinTypeDef } from "./constants";
import type { Rng } from "./rng";

const PUSH_DELTA = TABLE.PUSHER_ZMAX - TABLE.PUSHER_ZMIN;
const PUSH_RETURN = TABLE.PUSHER_PERIOD - TABLE.PUSHER_FORWARD;

function pusherPhase(t: number): { s: number; v: number } {
  const period = TABLE.PUSHER_PERIOD;
  let u = t % period;
  if (u < 0) u += period;
  if (u < TABLE.PUSHER_FORWARD) {
    const th = (Math.PI * u) / TABLE.PUSHER_FORWARD;
    return { s: 0.5 - 0.5 * Math.cos(th), v: (PUSH_DELTA * Math.PI * 0.5 * Math.sin(th)) / TABLE.PUSHER_FORWARD };
  }
  const th = (Math.PI * (u - TABLE.PUSHER_FORWARD)) / PUSH_RETURN;
  return { s: 0.5 + 0.5 * Math.cos(th), v: (-PUSH_DELTA * Math.PI * 0.5 * Math.sin(th)) / PUSH_RETURN };
}

/** Moving pusher front face z at time t (seconds since start). */
export function pusherFrontZ(t: number): number {
  const { s } = pusherPhase(t);
  return TABLE.PUSHER_ZMIN + PUSH_DELTA * s;
}

/** Moving pusher front face velocity dz/dt at time t. */
export function pusherFrontV(t: number): number {
  return pusherPhase(t).v;
}

/** Fever slot centre x at time t. */
export function slotX(t: number): number {
  return TABLE.SLOT_AMP * Math.sin(TABLE.SLOT_OMEGA * t);
}

/** Fever slot velocity dx/dt at time t. */
export function slotVx(t: number): number {
  return TABLE.SLOT_AMP * TABLE.SLOT_OMEGA * Math.cos(TABLE.SLOT_OMEGA * t);
}

/** True when a coin crossing the slot plane at (x, z) passes through the fever ring. */
export function isSlotHit(coinX: number, coinZ: number, slotCentreX: number): boolean {
  return (
    Math.abs(coinX - slotCentreX) <= TABLE.SLOT_RADIUS &&
    Math.abs(coinZ - TABLE.SLOT_Z) <= TABLE.SLOT_DEPTH
  );
}

/** JACKPOT gate centre x at time t (golden ring that spins the Lucky Wheel). */
export function jackpotGateX(t: number): number {
  return JACKPOT.AMP * Math.sin(JACKPOT.OMEGA * t + JACKPOT.PHASE);
}

/** JACKPOT gate velocity dx/dt at time t. */
export function jackpotGateVx(t: number): number {
  return JACKPOT.AMP * JACKPOT.OMEGA * Math.cos(JACKPOT.OMEGA * t + JACKPOT.PHASE);
}

/** True when a coin crossing the JACKPOT plane at (x, z) passes through the gate. */
export function isJackpotGateHit(coinX: number, coinZ: number, gateCentreX: number): boolean {
  return (
    Math.abs(coinX - gateCentreX) <= JACKPOT.RADIUS &&
    Math.abs(coinZ - JACKPOT.Z) <= JACKPOT.DEPTH
  );
}

export function clampAim(x: number): number {
  if (!Number.isFinite(x)) return 0;
  return Math.max(TABLE.AIM_MIN, Math.min(TABLE.AIM_MAX, x));
}

/** Weighted pick of a coin denomination. */
export function pickCoinType(r: number): CoinTypeDef {
  const total = COIN_TYPES.reduce((s, c) => s + c.weight, 0);
  let roll = r * total;
  for (const c of COIN_TYPES) {
    roll -= c.weight;
    if (roll <= 0) return c;
  }
  return COIN_TYPES[0];
}

export interface ScatterCoin {
  x: number;
  y: number;
  z: number;
  yaw: number;
  typeIndex: number;
}

function typeIndexForValue(value: number): number {
  const idx = COIN_TYPES.findIndex((c) => c.value === value);
  return idx < 0 ? 0 : idx;
}

/**
 * Deterministic starting pile on the fixed lower bed (y = 0) and the moving
 * shelf (y = TABLE.SHELF_TOP_Y). Mostly single layer with a few stacked coins.
 */
export function buildInitialCoins(rng: Rng, bedCount = TABLE.INITIAL_BED_COINS, shelfCount = TABLE.INITIAL_SHELF_COINS) {
  const bed: ScatterCoin[] = [];
  const shelf: ScatterCoin[] = [];

  // Bed: packed rows in front of the pusher, leaving the push zone clear.
  const rowsZ = [0.8, 1.23, 1.66, 2.09];
  const cols = 14;
  const xMin = -3.06;
  const xMax = 3.06;
  const cells: Array<{ x: number; z: number }> = [];
  for (const rz of rowsZ) {
    for (let c = 0; c < cols; c += 1) {
      const x = xMin + ((c + 0.5) / cols) * (xMax - xMin) + (rng() - 0.5) * 0.03;
      const z = rz + (rng() - 0.5) * 0.01;
      cells.push({ x, z });
    }
  }
  for (let i = cells.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  for (let i = 0; i < bedCount; i += 1) {
    const cell = cells[i % cells.length];
    const layer = Math.floor(i / cells.length);
    const type = pickCoinType(rng());
    bed.push({
      x: cell.x + (layer > 0 ? (rng() - 0.5) * 0.16 : 0),
      y: 0.05 + layer * 0.092 + rng() * 0.004,
      z: cell.z + (layer > 0 ? (rng() - 0.5) * 0.16 : 0),
      yaw: rng() * Math.PI * 2,
      typeIndex: typeIndexForValue(type.value),
    });
  }

  // Optional extra loose coins (unused by default: all coins live on the bed).
  for (let i = 0; i < shelfCount; i += 1) {
    const type = pickCoinType(rng());
    shelf.push({
      x: (rng() * 2 - 1) * 2.8,
      y: 0.05,
      z: 1.0 + rng() * 1.4,
      yaw: rng() * Math.PI * 2,
      typeIndex: typeIndexForValue(type.value),
    });
  }

  return { bed, shelf };
}
