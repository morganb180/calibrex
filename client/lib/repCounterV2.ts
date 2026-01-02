import type { SensorPacket } from './bleManager';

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

export interface RepCounterConfig {
  smoothingAlpha: number;
  baselineAlpha: number;
  dynamicThresholdK: number;
  minRepIntervalMs: number;
  maxRepIntervalMs: number;
  inactivityTimeoutMs: number;
  hysteresisLowerRatio: number;
  windowSizeMs: number;
  minSamplesForStats: number;
}

export interface SetMetrics {
  reps: number;
  startTime: number;
  endTime: number;
  averageTempo: number;
  amplitudeConsistency: number;
  repTimestamps: number[];
  repAmplitudes: number[];
}

export interface RepCounterCallbacks {
  onRep: (count: number, metrics: { amplitude: number; tempo: number }) => void;
  onSetStart: () => void;
  onSetEnd: (metrics: SetMetrics) => void;
  onSignalUpdate?: (data: SignalData) => void;
}

export interface SignalData {
  accelMagSq: number;
  smoothed: number;
  baseline: number;
  delta: number;
  threshold: number;
  lowerThreshold: number;
}

const DEFAULT_CONFIG: RepCounterConfig = {
  smoothingAlpha: 0.35,
  baselineAlpha: 0.02,
  dynamicThresholdK: 2.5,
  minRepIntervalMs: 350,
  maxRepIntervalMs: 6000,
  inactivityTimeoutMs: 8000,
  hysteresisLowerRatio: 0.4,
  windowSizeMs: 1500,
  minSamplesForStats: 10,
};

interface SamplePoint {
  timestamp: number;
  accelMagSq: number;
  delta: number;
}

interface RepCounterState {
  smoothedMag: number;
  baseline: number;
  movingWindow: SamplePoint[];
  currentThreshold: number;
  lowerThreshold: number;
  aboveThreshold: boolean;
  peakValue: number;
  peakTime: number;
  repCount: number;
  setActive: boolean;
  lastRepTime: number | null;
  repTimestamps: number[];
  repAmplitudes: number[];
  setStartTime: number | null;
  lastActivityTime: number;
}

export function createRepCounterV2(
  exercise: Exercise,
  callbacks: RepCounterCallbacks,
  config: Partial<RepCounterConfig> = {}
) {
  const cfg: RepCounterConfig = { ...DEFAULT_CONFIG, ...config };
  let currentExercise = exercise;
  let inactivityTimer: NodeJS.Timeout | null = null;

  const state: RepCounterState = {
    smoothedMag: 0,
    baseline: 0,
    movingWindow: [],
    currentThreshold: 1000000,
    lowerThreshold: 400000,
    aboveThreshold: false,
    peakValue: 0,
    peakTime: 0,
    repCount: 0,
    setActive: false,
    lastRepTime: null,
    repTimestamps: [],
    repAmplitudes: [],
    setStartTime: null,
    lastActivityTime: Date.now(),
  };

  function computeAccelMagSq(accel: { x: number; y: number; z: number }): number {
    return accel.x * accel.x + accel.y * accel.y + accel.z * accel.z;
  }

  function computeGyroMagSq(gyro: { x: number; y: number; z: number }): number {
    return gyro.x * gyro.x + gyro.y * gyro.y + gyro.z * gyro.z;
  }

  function updateMovingWindow(timestamp: number, accelMagSq: number, delta: number) {
    const cutoff = timestamp - cfg.windowSizeMs;
    state.movingWindow = state.movingWindow.filter(p => p.timestamp > cutoff);
    state.movingWindow.push({ timestamp, accelMagSq, delta });
  }

  function computeMAD(): number {
    if (state.movingWindow.length < cfg.minSamplesForStats) {
      return 500000;
    }
    
    const deltas = state.movingWindow.map(p => p.delta);
    const sorted = [...deltas].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    
    const absDeviations = deltas.map(d => Math.abs(d - median));
    const sortedDevs = [...absDeviations].sort((a, b) => a - b);
    const mad = sortedDevs[Math.floor(sortedDevs.length / 2)];
    
    return Math.max(mad, 100000);
  }

  function updateThresholds() {
    const mad = computeMAD();
    state.currentThreshold = cfg.dynamicThresholdK * mad;
    state.lowerThreshold = state.currentThreshold * cfg.hysteresisLowerRatio;
  }

  function resetInactivityTimer() {
    if (inactivityTimer) {
      clearTimeout(inactivityTimer);
    }
    if (state.setActive) {
      inactivityTimer = setTimeout(() => {
        if (state.setActive) {
          endSet();
        }
      }, cfg.inactivityTimeoutMs);
    }
  }

  function startSet() {
    if (state.setActive) return;
    
    state.setActive = true;
    state.repCount = 0;
    state.repTimestamps = [];
    state.repAmplitudes = [];
    state.setStartTime = Date.now();
    state.lastRepTime = null;
    state.aboveThreshold = false;
    state.peakValue = 0;
    state.movingWindow = [];
    state.lastActivityTime = Date.now();
    
    callbacks.onSetStart();
    resetInactivityTimer();
  }

  function endSet() {
    if (!state.setActive) return;
    
    if (inactivityTimer) {
      clearTimeout(inactivityTimer);
      inactivityTimer = null;
    }
    
    state.setActive = false;
    const endTime = Date.now();
    const startTime = state.setStartTime || endTime;
    
    let averageTempo = 0;
    if (state.repTimestamps.length > 1) {
      const intervals: number[] = [];
      for (let i = 1; i < state.repTimestamps.length; i++) {
        intervals.push(state.repTimestamps[i] - state.repTimestamps[i - 1]);
      }
      const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
      averageTempo = avgInterval > 0 ? 60000 / avgInterval : 0;
    }
    
    let amplitudeConsistency = 1.0;
    if (state.repAmplitudes.length > 1) {
      const mean = state.repAmplitudes.reduce((a, b) => a + b, 0) / state.repAmplitudes.length;
      const variance = state.repAmplitudes.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / state.repAmplitudes.length;
      const stdDev = Math.sqrt(variance);
      const cv = mean > 0 ? stdDev / mean : 0;
      amplitudeConsistency = Math.max(0, 1 - cv);
    }
    
    const metrics: SetMetrics = {
      reps: state.repCount,
      startTime,
      endTime,
      averageTempo,
      amplitudeConsistency,
      repTimestamps: [...state.repTimestamps],
      repAmplitudes: [...state.repAmplitudes],
    };
    
    callbacks.onSetEnd(metrics);
    
    state.repCount = 0;
    state.setStartTime = null;
  }

  function processPacket(packet: SensorPacket) {
    if (!state.setActive) return;
    
    const now = packet.timestamp;
    const accelMagSq = computeAccelMagSq(packet.accel);
    
    if (state.smoothedMag === 0) {
      state.smoothedMag = accelMagSq;
      state.baseline = accelMagSq;
    }
    
    state.smoothedMag = cfg.smoothingAlpha * accelMagSq + (1 - cfg.smoothingAlpha) * state.smoothedMag;
    state.baseline = cfg.baselineAlpha * state.smoothedMag + (1 - cfg.baselineAlpha) * state.baseline;
    
    const delta = state.smoothedMag - state.baseline;
    
    updateMovingWindow(now, accelMagSq, delta);
    updateThresholds();
    
    callbacks.onSignalUpdate?.({
      accelMagSq,
      smoothed: state.smoothedMag,
      baseline: state.baseline,
      delta,
      threshold: state.currentThreshold,
      lowerThreshold: state.lowerThreshold,
    });
    
    if (!state.aboveThreshold && delta > state.currentThreshold) {
      state.aboveThreshold = true;
      state.peakValue = delta;
      state.peakTime = now;
    } else if (state.aboveThreshold && delta > state.peakValue) {
      state.peakValue = delta;
      state.peakTime = now;
    }
    
    if (state.aboveThreshold && delta < state.lowerThreshold) {
      const timeSinceLastRep = state.lastRepTime ? now - state.lastRepTime : Infinity;
      
      if (timeSinceLastRep >= cfg.minRepIntervalMs) {
        const tempo = state.lastRepTime ? 60000 / timeSinceLastRep : 0;
        
        state.repCount++;
        state.repTimestamps.push(now);
        state.repAmplitudes.push(state.peakValue);
        state.lastRepTime = now;
        state.lastActivityTime = now;
        
        callbacks.onRep(state.repCount, { amplitude: state.peakValue, tempo });
        resetInactivityTimer();
      }
      
      state.aboveThreshold = false;
      state.peakValue = 0;
    }
  }

  function processSample(gyroX: number, gyroY: number, gyroZ: number) {
    const fakePacket: SensorPacket = {
      timestamp: Date.now(),
      wallClock: Date.now(),
      counter: 0,
      accel: { x: gyroX * 10, y: gyroY * 10, z: gyroZ * 10 + 16384 },
      gyro: { x: gyroX, y: gyroY, z: gyroZ },
    };
    processPacket(fakePacket);
  }

  function reset() {
    if (inactivityTimer) {
      clearTimeout(inactivityTimer);
      inactivityTimer = null;
    }
    
    state.smoothedMag = 0;
    state.baseline = 0;
    state.movingWindow = [];
    state.currentThreshold = 1000000;
    state.lowerThreshold = 400000;
    state.aboveThreshold = false;
    state.peakValue = 0;
    state.peakTime = 0;
    state.repCount = 0;
    state.setActive = false;
    state.lastRepTime = null;
    state.repTimestamps = [];
    state.repAmplitudes = [];
    state.setStartTime = null;
    state.lastActivityTime = Date.now();
  }

  function setExercise(exercise: Exercise) {
    currentExercise = exercise;
  }

  function getRepCount(): number {
    return state.repCount;
  }

  function isSetActive(): boolean {
    return state.setActive;
  }

  function forceEndSet() {
    if (inactivityTimer) {
      clearTimeout(inactivityTimer);
      inactivityTimer = null;
    }
    endSet();
  }

  function getConfig(): RepCounterConfig {
    return { ...cfg };
  }

  function updateConfig(updates: Partial<RepCounterConfig>) {
    Object.assign(cfg, updates);
  }

  function getPrimaryAxis(): GyroAxis | null {
    return EXERCISE_AXIS[currentExercise];
  }

  return {
    processPacket,
    processSample,
    startSet,
    forceEndSet,
    reset,
    setExercise,
    getRepCount,
    isSetActive,
    getConfig,
    updateConfig,
    getPrimaryAxis,
  };
}

export type RepCounterV2 = ReturnType<typeof createRepCounterV2>;
