import { describe, expect, it } from "vitest";
import {
  MISSION_CATALOG,
  createMissionState,
  currentMission,
  nextMission,
  recordMissionEvent,
} from "@/lib/game/missions";

describe("Arcade Missions", () => {
  it("rotates through a catalog covering slots, cascade, prizes and fever", () => {
    expect(MISSION_CATALOG.length).toBeGreaterThanOrEqual(4);
    const kinds = new Set(MISSION_CATALOG.map((m) => m.kind));
    expect(kinds.has("slotHit")).toBe(true);
    expect(kinds.has("cascade")).toBe(true);
    expect(kinds.has("prizeWon")).toBe(true);
    expect(kinds.has("feverStart")).toBe(true);
    const ids = MISSION_CATALOG.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of MISSION_CATALOG) {
      expect(m.target).toBeGreaterThanOrEqual(1);
      expect([10, 15]).toContain(m.reward);
      expect(m.name.length).toBeGreaterThan(3);
      expect(m.emoji.length).toBeGreaterThan(0);
    }
    // the brief's four examples are all present
    const names = MISSION_CATALOG.map((m) => m.name).join("|");
    expect(names).toContain("推落 5 粒幣");
    expect(names).toContain("推跌一件精品");
    expect(names).toContain("Fever");
    expect(names).toContain("×3 Cascade");
  });

  it("starts with the slot mission and advances progress only on matching events", () => {
    let state = createMissionState();
    expect(currentMission(state).id).toBe("slot2");
    expect(state.progress).toBe(0);
    // unrelated events do not move the bar
    for (const evt of [{ kind: "prizeWon" as const }, { kind: "coinWon" as const }, { kind: "feverStart" as const }]) {
      const step = recordMissionEvent(state, evt);
      expect(step.changed).toBe(false);
      expect(step.state).toBe(state);
    }
    const first = recordMissionEvent(state, { kind: "slotHit" });
    expect(first.changed).toBe(true);
    expect(first.completed).toBe(false);
    expect(first.state.progress).toBe(1);
    state = first.state;
    const second = recordMissionEvent(state, { kind: "slotHit" });
    expect(second.completed).toBe(true);
    expect(second.completedDef?.id).toBe("slot2");
    expect(second.reward).toBe(10);
    expect(second.state.done).toBe(1);
    expect(currentMission(second.state).id).toBe("cascade3");
    expect(second.state.progress).toBe(0);
    expect(nextMission(second.state).id).toBe("prize1");
  });

  it("tracks cascade missions by the best chain reached, not per coin", () => {
    let state = createMissionState(1); // cascade3 (target 3)
    expect(currentMission(state).id).toBe("cascade3");
    let step = recordMissionEvent(state, { kind: "cascade", count: 2 });
    expect(step.changed).toBe(true);
    expect(step.completed).toBe(false);
    expect(step.state.progress).toBe(2);
    state = step.state;
    // a lower chain later in the same mission never lowers progress
    step = recordMissionEvent(state, { kind: "cascade", count: 2 });
    expect(step.changed).toBe(false);
    expect(step.state.progress).toBe(2);
    // reaching ×3 completes it
    step = recordMissionEvent(step.state, { kind: "cascade", count: 3 });
    expect(step.completed).toBe(true);
    expect(step.reward).toBe(10);
    expect(currentMission(step.state).id).toBe("prize1");
  });

  it("one prize or one fever completes the single-goal missions", () => {
    const prize = recordMissionEvent(createMissionState(2), { kind: "prizeWon" });
    expect(prize.completed).toBe(true);
    expect(prize.reward).toBe(10);
    expect(currentMission(prize.state).id).toBe("cascade5");

    const fever = recordMissionEvent(createMissionState(4), { kind: "feverStart" });
    expect(fever.completed).toBe(true);
    expect(fever.reward).toBe(15);
    expect(currentMission(fever.state).id).toBe("slot2"); // wraps around
    expect(fever.state.done).toBe(1);
  });

  it("the 5-coin cascade mission pays 15 and wraps back to the start", () => {
    let state = createMissionState(3); // cascade5
    expect(currentMission(state).id).toBe("cascade5");
    const step = recordMissionEvent(state, { kind: "cascade", count: 5 });
    expect(step.completed).toBe(true);
    expect(step.reward).toBe(15);
    expect(step.next.id).toBe("fever1");
    state = step.state;
    expect(state.index).toBe(4);
    expect(state.done).toBe(1);
  });

  it("normalises weird stored indices and keeps the done counter", () => {
    const s = createMissionState(99, 12);
    expect(s.index).toBe(99 % MISSION_CATALOG.length);
    expect(s.done).toBe(12);
    expect(createMissionState(-3, 1).index).toBeGreaterThanOrEqual(0);
  });
});
