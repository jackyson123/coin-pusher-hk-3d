import { describe, expect, it } from "vitest";
import { COIN_TYPES, JACKPOT, TABLE, coinColliderHalf } from "@/lib/game/constants";
import {
  buildInitialCoins,
  clampAim,
  isJackpotGateHit,
  isSlotHit,
  jackpotGateVx,
  jackpotGateX,
  pickCoinType,
  pusherFrontV,
  pusherFrontZ,
  slotVx,
  slotX,
} from "@/lib/game/physicsMath";
import { mulberry32 } from "@/lib/game/rng";

describe("moving pusher profile", () => {
  it("stays within its travel range across many cycles", () => {
    for (let t = 0; t < 30; t += 0.013) {
      const z = pusherFrontZ(t);
      expect(z).toBeGreaterThanOrEqual(TABLE.PUSHER_ZMIN - 1e-9);
      expect(z).toBeLessThanOrEqual(TABLE.PUSHER_ZMAX + 1e-9);
    }
  });

  it("advances slowly and returns quickly (asymmetric ratchet)", () => {
    let maxForwardSpeed = 0;
    let maxReturnSpeed = 0;
    for (let t = 0.01; t < TABLE.PUSHER_PERIOD; t += 0.01) {
      const v = pusherFrontV(t);
      if (v >= 0) maxForwardSpeed = Math.max(maxForwardSpeed, v);
      else maxReturnSpeed = Math.max(maxReturnSpeed, -v);
    }
    expect(maxForwardSpeed).toBeGreaterThan(0.05);
    expect(maxReturnSpeed).toBeGreaterThan(maxForwardSpeed * 1.5);
  });

  it("velocity matches the numeric derivative of position", () => {
    const h = 1e-5;
    for (const t of [0.1, 0.9, 2.0, 2.25, 2.45, 2.69, 5.5]) {
      const numeric = (pusherFrontZ(t + h) - pusherFrontZ(t - h)) / (2 * h);
      expect(pusherFrontV(t)).toBeCloseTo(numeric, 3);
    }
  });

  it("is periodic", () => {
    expect(pusherFrontZ(1.23)).toBeCloseTo(pusherFrontZ(1.23 + TABLE.PUSHER_PERIOD), 9);
    expect(pusherFrontZ(1.23)).toBeCloseTo(pusherFrontZ(1.23 - TABLE.PUSHER_PERIOD), 9);
  });

  it("has a quiet gap between the pusher head and the coin row so idle play pays nothing", () => {
    // row 1 sits at z = 0.84 in buildInitialCoins; its rear edge is 0.84 - half
    const rowRear = 0.8 - 0.24 * 0.9;
    expect(TABLE.PUSHER_ZMAX).toBeLessThan(rowRear);
  });
});

describe("moving fever slot", () => {
  it("oscillates within amplitude and derivative matches", () => {
    for (let t = 0; t < 20; t += 0.05) {
      expect(Math.abs(slotX(t))).toBeLessThanOrEqual(TABLE.SLOT_AMP + 1e-9);
    }
    const h = 1e-5;
    const t = 1.7;
    expect(slotVx(t)).toBeCloseTo((slotX(t + h) - slotX(t - h)) / (2 * h), 3);
  });

  it("detects hits inside the ring radius and rejects misses", () => {
    const centre = 1.2;
    expect(isSlotHit(1.2, TABLE.SLOT_Z, centre)).toBe(true);
    expect(isSlotHit(1.2 + TABLE.SLOT_RADIUS - 0.01, TABLE.SLOT_Z, centre)).toBe(true);
    expect(isSlotHit(1.2 + TABLE.SLOT_RADIUS + 0.01, TABLE.SLOT_Z, centre)).toBe(false);
    expect(isSlotHit(1.2, TABLE.SLOT_Z + TABLE.SLOT_DEPTH + 0.05, centre)).toBe(false);
  });
});

describe("JACKPOT gate (v2.0.0)", () => {
  it("oscillates across the playfield within its amplitude and velocity matches the derivative", () => {
    for (let t = 0; t < 20; t += 0.05) {
      expect(Math.abs(jackpotGateX(t))).toBeLessThanOrEqual(JACKPOT.AMP + 1e-9);
    }
    const h = 1e-5;
    for (const t of [0.3, 1.7, 4.2]) {
      expect(jackpotGateVx(t)).toBeCloseTo((jackpotGateX(t + h) - jackpotGateX(t - h)) / (2 * h), 3);
    }
  });

  it("detects coins passing inside the gate ring and rejects misses", () => {
    const centre = -0.8;
    expect(isJackpotGateHit(centre, JACKPOT.Z, centre)).toBe(true);
    expect(isJackpotGateHit(centre + JACKPOT.RADIUS - 0.01, JACKPOT.Z, centre)).toBe(true);
    expect(isJackpotGateHit(centre + JACKPOT.RADIUS + 0.01, JACKPOT.Z, centre)).toBe(false);
    expect(isJackpotGateHit(centre, JACKPOT.Z + JACKPOT.DEPTH + 0.05, centre)).toBe(false);
  });

  it("sits below the FEVER ring plane so a coin can cross the slot first", () => {
    expect(JACKPOT.Y).toBeLessThan(TABLE.SLOT_Y);
    expect(JACKPOT.Y).toBeGreaterThan(0.5);
    expect(JACKPOT.PHASE).toBeGreaterThan(0);
  });
});

describe("helpers", () => {
  it("clamps aim into the chute range", () => {
    expect(clampAim(-99)).toBe(TABLE.AIM_MIN);
    expect(clampAim(99)).toBe(TABLE.AIM_MAX);
    expect(clampAim(0.42)).toBeCloseTo(0.42);
    expect(clampAim(Number.NaN)).toBe(0);
  });

  it("picks coin denominations by weight and never returns undefined", () => {
    const counts = new Map<string, number>();
    const rng = mulberry32(7);
    for (let i = 0; i < 4000; i += 1) {
      const t = pickCoinType(rng());
      counts.set(t.id, (counts.get(t.id) ?? 0) + 1);
    }
    expect(counts.get("c1")! / 4000).toBeGreaterThan(0.32);
    expect(counts.get("c10")! / 4000).toBeLessThan(0.16);
    expect([...counts.keys()].sort()).toEqual(["c1", "c10", "c2", "c5"]);
  });

  it("derives a square collider from the coin radius", () => {
    for (const c of COIN_TYPES) {
      const [hx, hy, hz] = coinColliderHalf(c);
      expect(hx).toBeCloseTo(c.radius * 0.9);
      expect(hz).toBe(hx);
      expect(hy).toBeGreaterThan(0);
    }
  });
});

describe("initial pile", () => {
  it("is deterministic for a given seed", () => {
    const a = buildInitialCoins(mulberry32(20261229));
    const b = buildInitialCoins(mulberry32(20261229));
    expect(a).toEqual(b);
    const c = buildInitialCoins(mulberry32(42));
    expect(c).not.toEqual(a);
  });

  it("builds a packed bed in front of the pusher and nothing touching the push zone", () => {
    const { bed, shelf } = buildInitialCoins(mulberry32(20261229));
    expect(bed.length).toBe(TABLE.INITIAL_BED_COINS);
    expect(shelf.length).toBe(TABLE.INITIAL_SHELF_COINS);
    for (const c of bed) {
      expect(c.x).toBeGreaterThan(-TABLE.BED_EDGE_X + 0.1);
      expect(c.x).toBeLessThan(TABLE.BED_EDGE_X - 0.1);
      expect(c.z).toBeGreaterThan(TABLE.PUSHER_ZMAX + 0.15);
      expect(c.z).toBeLessThan(TABLE.BED_FRONT_Z - 0.2);
      expect(c.y).toBeGreaterThan(0.02);
      expect(c.y).toBeLessThan(0.2);
      expect(c.typeIndex).toBeGreaterThanOrEqual(0);
      expect(c.typeIndex).toBeLessThan(COIN_TYPES.length);
    }
  });

  it("keeps coins of the first layer from overlapping badly", () => {
    const { bed } = buildInitialCoins(mulberry32(5));
    const first = bed.filter((c) => c.y < 0.1);
    let overlaps = 0;
    for (let i = 0; i < first.length; i += 1) {
      for (let j = i + 1; j < first.length; j += 1) {
        const dx = first[i].x - first[j].x;
        const dz = first[i].z - first[j].z;
        if (dx * dx + dz * dz < 0.3 * 0.3) overlaps += 1;
      }
    }
    // only a handful of slight corner overlaps are allowed
    expect(overlaps).toBeLessThan(first.length * 0.3);
  });

  it("rows sit in front of the pusher travel and leave room for cascading", () => {
    const { bed } = buildInitialCoins(mulberry32(9));
    const maxZ = Math.max(...bed.map((c) => c.z));
    expect(maxZ).toBeLessThan(TABLE.BED_FRONT_Z - 0.28);
    const minZ = Math.min(...bed.map((c) => c.z));
    expect(minZ).toBeGreaterThan(TABLE.PUSHER_ZMAX + 0.15);
  });
});
