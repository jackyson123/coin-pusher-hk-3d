/**
 * Core dimensions, tuning and economy constants for 旺角推銀機王 3D.
 * World axes: +x right, +y up, +z toward the player (front / prize drop edge).
 */

export const TABLE = {
  /** Half width of the coin playfield (inner rails sit here). */
  PLAY_HALF_W: 3.3,
  /** Bed slab half width (lip at this x). */
  BED_EDGE_X: 3.42,
  /** Outer half width of the side gutters. */
  GUTTER_OUT: 4.12,
  /** Front edge of the fixed lower bed (prize drop). */
  BED_FRONT_Z: 2.4,
  /** Back wall front face. */
  BED_BACK_Z: -2.95,
  /** Moving pusher piston (the whole front face pushes the pile). */
  PUSHER_ZMIN: -0.55,
  PUSHER_ZMAX: 0.56,
  PUSHER_PERIOD: 2.6,
  PUSHER_FORWARD: 2.1,
  PUSHER_DEPTH: 0.45,
  PUSHER_HEIGHT: 0.3,
  /** Static deck behind the pusher (top surface height / front face z). */
  DECK_TOP_Y: 1.0,
  DECK_FRONT_Z: -0.58,

  /** Coin spawn point under the hopper. */
  CHUTE_Y: 2.56,
  CHUTE_Z: 0.1,
  AIM_MIN: -3.0,
  AIM_MAX: 3.0,

  /** Moving Fever sensor slot (a glowing ring under the hopper). */
  SLOT_Y: 2.1,
  SLOT_Z: 0.1,
  SLOT_AMP: 2.35,
  SLOT_OMEGA: 0.95,
  SLOT_RADIUS: 0.52,
  SLOT_DEPTH: 0.45,

  /** Peg board. */
  PEGS: [
    { z: 0.1, y: 1.72, xs: [-2.75, -1.65, -0.55, 0.55, 1.65, 2.75] },
    { z: 0.1, y: 1.44, xs: [-3.3, -2.2, -1.1, 0, 1.1, 2.2, 3.3] },
  ] as ReadonlyArray<{ z: number; y: number; xs: number[] }>,
  PEG_RADIUS: 0.085,

  /** Side gutter floor height (coins that fall here are lost). */
  GUTTER_Y: -0.55,

  /** Fever-mode rising side bumpers. */
  BUMPER_X: 3.31,
  BUMPER_HALF_Z: 1.55,
  BUMPER_CENTER_Z: 1.45,
  BUMPER_HALF_Y: 0.42,
  BUMPER_DOWN_Y: -0.55,
  BUMPER_UP_Y: 0.3,

  /** Coin pool */
  MAX_COINS: 280,
  /** Initial seeded coins on the bed and on the shelf. */
  INITIAL_BED_COINS: 56,
  INITIAL_SHELF_COINS: 0,
  /** Prize entities allowed at once (field + falling). */
  MAX_PRIZES: 8,
  /** Prizes kept on the field; a new charm is restocked when below this. */
  FIELD_PRIZES: 3,

  /** Drop cadence. */
  DROP_INTERVAL: 0.16,
  AUTO_DROP_INTERVAL: 0.5,
  SPAWN_DRIFT: 0.035,
} as const;

export const FEVER = {
  PER_SLOT: 25,
  DURATION: 9.0,
  SHOWER_COUNT: 20,
  SHOWER_TIME: 2.0,
  MULTIPLIER: 2,
  SLOT_SCORE: 500,
  SLOT_SCORE_FEVER: 1000,
  SLOT_BONUS_COINS: 2,
} as const;

/** 幸運輪 JACKPOT 感應閘 (v2.0.0): a golden moving gap above the bed. Coins that
 * miss the FEVER ring and fall through the gate spin the Lucky Wheel. */
export const JACKPOT = {
  Y: 1.08,
  Z: 0.1,
  AMP: 2.2,
  OMEGA: 0.72,
  PHASE: 1.15,
  RADIUS: 0.42,
  DEPTH: 0.4,
  COOLDOWN: 3.0,
  /** Seconds before a pushed-off capsule is restocked. */
  CAPSULE_RESTOCK: 2.6,
  /** Max capsules on the field at once. */
  MAX_CAPSULES: 1,
} as const;

/** 轉轉幸運輪 outcomes (v2.0.0). */
export const LUCKY = {
  RAIN_COUNT: 15,
  BULLION_VALUE: 50,
  BULLION_MASS: 5.5,
  BULLION_MAX: 2,
  BULLION_HALF: [0.34, 0.13, 0.19] as [number, number, number],
  FEVER_METER: 50,
  /** When Fever is already running the fever slice pays a bonus instead of extending it. */
  FEVER_ACTIVE_SCORE: 3000,
  FEVER_ACTIVE_COINS: 5,
  /** Bullion counts as this many coins towards the arcade rank. */
  BULLION_RANK_COINS: 5,
} as const;

/** 超級推力 Super Push (lucky wheel): pusher runs at double speed for 8 seconds. */
export const SUPER_PUSH = {
  DURATION: 8.0,
  SPEED: 2.0,
} as const;

export const SHAKE = {
  COOLDOWN: 8.0,
  TILT_PER_SHAKE: 40,
  TILT_DECAY: 1.0,
  TILT_MAX: 100,
  TILT_LOCK: 4.0,
} as const;

export const SCORE = {
  COIN_MULTIPLIER: 100,
  STARTING_COINS: 200,
  REFILL_AMOUNT: 30,
  REFILL_THRESHOLD: 10,
  RESPAWN_DELAY: 2.2,
} as const;

export interface CoinTypeDef {
  id: "c1" | "c2" | "c5" | "c10";
  value: number;
  radius: number;
  /** Visual thickness (collider is slightly thicker for stability). */
  thickness: number;
  mass: number;
  /** Probability weight of a dispensed coin. */
  weight: number;
  metal: "silver" | "gold" | "bimetal";
  /** Instanced pool capacity. */
  capacity: number;
}

export const COIN_TYPES: readonly CoinTypeDef[] = [
  { id: "c1", value: 1, radius: 0.19, thickness: 0.06, mass: 0.9, weight: 0.4, metal: "silver", capacity: 120 },
  { id: "c2", value: 2, radius: 0.205, thickness: 0.064, mass: 1.0, weight: 0.3, metal: "silver", capacity: 90 },
  { id: "c5", value: 5, radius: 0.225, thickness: 0.068, mass: 1.1, weight: 0.2, metal: "gold", capacity: 48 },
  { id: "c10", value: 10, radius: 0.24, thickness: 0.072, mass: 1.25, weight: 0.1, metal: "bimetal", capacity: 24 },
] as const;

/** Collider half-extents for a coin (box approx: fast and stack-stable). */
export function coinColliderHalf(type: CoinTypeDef): [number, number, number] {
  const half = type.radius * 0.9;
  return [half, 0.045, half];
}

export const STORAGE_KEY = "coin-pusher-hk-3d:v1";

/** Game version shown in docs / README. */
export const GAME_VERSION = "2.1.0";
