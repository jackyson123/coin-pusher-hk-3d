/**
 * 即場任務 Arcade Missions — a rotating one-goal pill with a progress bar and an
 * automatic coin reward. Completing a mission immediately rotates to the next.
 */

export type MissionKind = "slotHit" | "cascade" | "prizeWon" | "coinWon" | "feverStart";

export interface MissionDef {
  id: string;
  emoji: string;
  name: string;
  nameEn: string;
  kind: MissionKind;
  target: number;
  reward: number;
}

export const MISSION_CATALOG: readonly MissionDef[] = [
  { id: "slot2", emoji: "🎯", name: "射入 2 次 Fever 光圈", nameEn: "Thread the Fever ring twice", kind: "slotHit", target: 2, reward: 10 },
  { id: "cascade3", emoji: "⚡", name: "達成 ×3 Cascade", nameEn: "Reach a ×3 Cascade", kind: "cascade", target: 3, reward: 10 },
  { id: "prize1", emoji: "🎁", name: "推跌一件精品", nameEn: "Push off one prize", kind: "prizeWon", target: 1, reward: 10 },
  { id: "cascade5", emoji: "🌊", name: "一次推落 5 粒幣", nameEn: "Chain 5 coins in one cascade", kind: "cascade", target: 5, reward: 15 },
  { id: "fever1", emoji: "🔥", name: "觸發 1 次 Fever", nameEn: "Trigger Fever once", kind: "feverStart", target: 1, reward: 15 },
] as const;

export interface MissionState {
  index: number;
  progress: number;
  /** How many missions have been completed (lifetime, persisted). */
  done: number;
}

export type MissionEvent =
  | { kind: "slotHit" }
  | { kind: "prizeWon" }
  | { kind: "coinWon" }
  | { kind: "feverStart" }
  | { kind: "cascade"; count: number };

export function createMissionState(index = 0, done = 0): MissionState {
  return { index: ((index % MISSION_CATALOG.length) + MISSION_CATALOG.length) % MISSION_CATALOG.length, progress: 0, done };
}

export function currentMission(state: MissionState): MissionDef {
  return MISSION_CATALOG[state.index % MISSION_CATALOG.length];
}

export function nextMission(state: MissionState): MissionDef {
  return MISSION_CATALOG[(state.index + 1) % MISSION_CATALOG.length];
}

export interface MissionStep {
  state: MissionState;
  /** Progress changed (or the mission rotated). */
  changed: boolean;
  completed: boolean;
  /** Mission that just completed (when completed). */
  completedDef: MissionDef | null;
  reward: number;
  /** Mission now showing after rotation. */
  next: MissionDef;
}

/** Feed a gameplay event into the current mission. */
export function recordMissionEvent(state: MissionState, evt: MissionEvent): MissionStep {
  const def = currentMission(state);
  if (def.kind !== evt.kind) {
    return { state, changed: false, completed: false, completedDef: null, reward: 0, next: def };
  }
  let progress: number;
  if (evt.kind === "cascade") {
    if (evt.count <= state.progress) {
      return { state, changed: false, completed: false, completedDef: null, reward: 0, next: def };
    }
    progress = Math.min(def.target, evt.count);
  } else {
    progress = Math.min(def.target, state.progress + 1);
  }
  if (progress >= def.target) {
    const nextState = createMissionState(state.index + 1, state.done + 1);
    return {
      state: nextState,
      changed: true,
      completed: true,
      completedDef: def,
      reward: def.reward,
      next: currentMission(nextState),
    };
  }
  return { state: { ...state, progress }, changed: true, completed: false, completedDef: null, reward: 0, next: def };
}
