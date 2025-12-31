export type Exercise = 
  | "auto" 
  | "curl" 
  | "bench" 
  | "squat" 
  | "row" 
  | "shoulder";

export const EXERCISE_LABELS: Record<Exercise, string> = {
  auto: "Auto",
  curl: "Bicep Curl",
  bench: "Bench Press",
  squat: "Squat",
  row: "Bent-over Row",
  shoulder: "Shoulder Press",
};

export const EXERCISES: Exercise[] = ["auto", "curl", "bench", "squat", "row", "shoulder"];

type GyroAxis = "x" | "y" | "z";

const EXERCISE_AXIS: Record<Exercise, GyroAxis | null> = {
  auto: null,
  curl: "z",
  bench: "x",
  squat: "y",
  row: "z",
  shoulder: "x",
};

interface RepCounterState {
  smoothed: Record<GyroAxis, number>;
  lastSign: Record<GyroAxis, number>;
  pendingHalfRep: Record<GyroAxis, boolean>;
  lastChangeTime: number | null;
  repCount: number;
  setActive: boolean;
  lastActivityTime: number | null;
}

const MIN_REP_INTERVAL = 600;
const MOTION_THRESHOLD = 100;
const SMOOTHING_ALPHA = 0.2;

export function createRepCounter(
  exercise: Exercise,
  onRep: (count: number) => void,
  onSetStart: () => void,
  onSetEnd: (count: number) => void,
  onGyroData?: (data: { x: number; y: number; z: number }) => void
) {
  const state: RepCounterState = {
    smoothed: { x: 0, y: 0, z: 0 },
    lastSign: { x: 0, y: 0, z: 0 },
    pendingHalfRep: { x: false, y: false, z: false },
    lastChangeTime: null,
    repCount: 0,
    setActive: false,
    lastActivityTime: null,
  };

  let currentExercise = exercise;

  function processAxis(axis: GyroAxis) {
    if (!state.setActive) return;

    const value = state.smoothed[axis];
    if (Math.abs(value) <= MOTION_THRESHOLD) return;

    const currentSign = value >= 0 ? 1 : -1;
    const prevSign = state.lastSign[axis];

    if (prevSign !== 0 && currentSign !== prevSign) {
      const now = Date.now();
      const timeSinceLast = state.lastChangeTime 
        ? now - state.lastChangeTime 
        : Infinity;

      if (timeSinceLast >= MIN_REP_INTERVAL) {
        state.lastChangeTime = now;
        state.lastActivityTime = now;

        if (state.pendingHalfRep[axis]) {
          state.repCount += 1;
          state.pendingHalfRep[axis] = false;
          onRep(state.repCount);
        } else {
          state.pendingHalfRep[axis] = true;
        }
      }
    }

    state.lastSign[axis] = currentSign;
  }

  function startSet() {
    if (state.setActive) return;
    state.setActive = true;
    state.repCount = 0;
    state.pendingHalfRep = { x: false, y: false, z: false };
    state.lastSign = { x: 0, y: 0, z: 0 };
    state.lastChangeTime = null;
    state.lastActivityTime = Date.now();
    onSetStart();
  }

  function forceEndSet() {
    if (!state.setActive) return;
    state.setActive = false;
    state.pendingHalfRep = { x: false, y: false, z: false };
    onSetEnd(state.repCount);
    state.repCount = 0;
  }

  function processSample(gyroX: number, gyroY: number, gyroZ: number) {
    if (!state.setActive) return;

    const values = { x: gyroX, y: gyroY, z: gyroZ };

    for (const axis of ["x", "y", "z"] as GyroAxis[]) {
      const prev = state.smoothed[axis];
      state.smoothed[axis] = SMOOTHING_ALPHA * values[axis] + (1 - SMOOTHING_ALPHA) * prev;
    }

    if (onGyroData) {
      onGyroData({ ...state.smoothed });
    }

    const targetAxis = EXERCISE_AXIS[currentExercise];
    const axes: GyroAxis[] = targetAxis ? [targetAxis] : ["x", "y", "z"];

    for (const axis of axes) {
      processAxis(axis);
    }
  }

  function reset() {
    state.smoothed = { x: 0, y: 0, z: 0 };
    state.lastSign = { x: 0, y: 0, z: 0 };
    state.pendingHalfRep = { x: false, y: false, z: false };
    state.lastChangeTime = null;
    state.repCount = 0;
    state.setActive = false;
    state.lastActivityTime = null;
  }

  function setExercise(exercise: Exercise) {
    currentExercise = exercise;
  }

  function getRepCount() {
    return state.repCount;
  }

  function isSetActive() {
    return state.setActive;
  }

  function getPrimaryAxis(): GyroAxis | null {
    return EXERCISE_AXIS[currentExercise];
  }

  return {
    processSample,
    reset,
    startSet,
    forceEndSet,
    setExercise,
    getRepCount,
    isSetActive,
    getPrimaryAxis,
  };
}
