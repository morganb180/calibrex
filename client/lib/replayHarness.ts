import { createRepCounterV2, RepCounterConfig, SetMetrics } from './repCounterV2';
import type { SessionLogEntry } from './bleManager';

export interface LabeledRep {
  timestamp: number;
  setIndex: number;
}

export interface LabeledSet {
  startTime: number;
  endTime: number;
  reps: number;
}

export interface ReplayMetrics {
  detectedReps: number;
  labeledReps: number;
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
  precision: number;
  recall: number;
  f1Score: number;
  detectedSets: SetMetrics[];
  matchedReps: { detected: number; labeled: number; offset: number }[];
}

export interface ReplayResult {
  config: RepCounterConfig;
  metrics: ReplayMetrics;
  signalHistory: Array<{
    timestamp: number;
    accelMagSq: number;
    delta: number;
    threshold: number;
  }>;
}

const MATCH_TOLERANCE_MS = 500;

export function replaySessionLog(
  logEntries: SessionLogEntry[],
  labeledReps: LabeledRep[],
  config: Partial<RepCounterConfig> = {}
): ReplayResult {
  const detectedReps: number[] = [];
  const detectedSets: SetMetrics[] = [];
  const signalHistory: ReplayResult['signalHistory'] = [];
  let currentPacketIndex = 0;

  const counter = createRepCounterV2('auto', {
    onRep: (count, metrics) => {
      if (currentPacketIndex > 0 && currentPacketIndex <= logEntries.length) {
        detectedReps.push(logEntries[currentPacketIndex - 1].wallClock);
      }
    },
    onSetStart: () => {},
    onSetEnd: (metrics) => {
      detectedSets.push(metrics);
    },
    onSignalUpdate: (data) => {
      if (currentPacketIndex > 0 && currentPacketIndex <= logEntries.length) {
        signalHistory.push({
          timestamp: logEntries[currentPacketIndex - 1].wallClock,
          accelMagSq: data.accelMagSq,
          delta: data.delta,
          threshold: data.threshold,
        });
      }
    },
  }, config);

  counter.startSet();

  for (let i = 0; i < logEntries.length; i++) {
    currentPacketIndex = i + 1;
    const entry = logEntries[i];
    const packet = {
      timestamp: entry.wallClock,
      wallClock: entry.wallClock,
      counter: entry.counter,
      accel: entry.accel,
      gyro: entry.gyro,
      rawHex: entry.rawHex,
    };
    counter.processPacket(packet);
  }

  counter.forceEndSet();

  const labeledTimestamps = labeledReps.map(r => r.timestamp);
  const matchedReps: ReplayMetrics['matchedReps'] = [];
  const usedLabeled = new Set<number>();
  const usedDetected = new Set<number>();

  for (const detected of detectedReps) {
    let bestMatch = -1;
    let bestOffset = Infinity;
    
    for (let i = 0; i < labeledTimestamps.length; i++) {
      if (usedLabeled.has(i)) continue;
      const offset = Math.abs(detected - labeledTimestamps[i]);
      if (offset < bestOffset && offset <= MATCH_TOLERANCE_MS) {
        bestOffset = offset;
        bestMatch = i;
      }
    }
    
    if (bestMatch >= 0) {
      usedLabeled.add(bestMatch);
      usedDetected.add(detectedReps.indexOf(detected));
      matchedReps.push({
        detected,
        labeled: labeledTimestamps[bestMatch],
        offset: bestOffset,
      });
    }
  }

  const truePositives = matchedReps.length;
  const falsePositives = detectedReps.length - truePositives;
  const falseNegatives = labeledReps.length - truePositives;
  
  const precision = detectedReps.length > 0 ? truePositives / detectedReps.length : 0;
  const recall = labeledReps.length > 0 ? truePositives / labeledReps.length : 0;
  const f1Score = precision + recall > 0 ? 2 * (precision * recall) / (precision + recall) : 0;

  return {
    config: counter.getConfig(),
    metrics: {
      detectedReps: detectedReps.length,
      labeledReps: labeledReps.length,
      truePositives,
      falsePositives,
      falseNegatives,
      precision,
      recall,
      f1Score,
      detectedSets,
      matchedReps,
    },
    signalHistory,
  };
}

export interface TuningRange {
  min: number;
  max: number;
  step: number;
}

export interface TuningOptions {
  smoothingAlpha?: TuningRange;
  baselineAlpha?: TuningRange;
  dynamicThresholdK?: TuningRange;
  minRepIntervalMs?: TuningRange;
  hysteresisLowerRatio?: TuningRange;
}

export function tuneParameters(
  logEntries: SessionLogEntry[],
  labeledReps: LabeledRep[],
  options: TuningOptions
): { bestConfig: Partial<RepCounterConfig>; bestMetrics: ReplayMetrics; allResults: ReplayResult[] } {
  const allResults: ReplayResult[] = [];
  let bestResult: ReplayResult | null = null;

  const paramRanges: Array<{ key: keyof RepCounterConfig; values: number[] }> = [];

  for (const [key, range] of Object.entries(options) as [keyof TuningOptions, TuningRange | undefined][]) {
    if (range) {
      const values: number[] = [];
      for (let v = range.min; v <= range.max; v += range.step) {
        values.push(Math.round(v * 1000) / 1000);
      }
      paramRanges.push({ key: key as keyof RepCounterConfig, values });
    }
  }

  function* generateCombinations(
    ranges: typeof paramRanges,
    current: Partial<RepCounterConfig> = {}
  ): Generator<Partial<RepCounterConfig>> {
    if (ranges.length === 0) {
      yield current;
      return;
    }
    
    const [first, ...rest] = ranges;
    for (const value of first.values) {
      yield* generateCombinations(rest, { ...current, [first.key]: value });
    }
  }

  for (const config of generateCombinations(paramRanges)) {
    const result = replaySessionLog(logEntries, labeledReps, config);
    allResults.push(result);
    
    if (!bestResult || result.metrics.f1Score > bestResult.metrics.f1Score) {
      bestResult = result;
    }
  }

  return {
    bestConfig: bestResult?.config || {},
    bestMetrics: bestResult?.metrics || {
      detectedReps: 0,
      labeledReps: labeledReps.length,
      truePositives: 0,
      falsePositives: 0,
      falseNegatives: labeledReps.length,
      precision: 0,
      recall: 0,
      f1Score: 0,
      detectedSets: [],
      matchedReps: [],
    },
    allResults,
  };
}

export function printMetrics(metrics: ReplayMetrics): string {
  const lines = [
    '=== Rep Detection Metrics ===',
    `Detected Reps: ${metrics.detectedReps}`,
    `Labeled Reps: ${metrics.labeledReps}`,
    `True Positives: ${metrics.truePositives}`,
    `False Positives: ${metrics.falsePositives}`,
    `False Negatives: ${metrics.falseNegatives}`,
    `Precision: ${(metrics.precision * 100).toFixed(1)}%`,
    `Recall: ${(metrics.recall * 100).toFixed(1)}%`,
    `F1 Score: ${(metrics.f1Score * 100).toFixed(1)}%`,
    '',
    `Sets Detected: ${metrics.detectedSets.length}`,
  ];
  
  metrics.detectedSets.forEach((set, i) => {
    lines.push(`  Set ${i + 1}: ${set.reps} reps, tempo ${set.averageTempo.toFixed(1)} rpm, consistency ${(set.amplitudeConsistency * 100).toFixed(0)}%`);
  });
  
  return lines.join('\n');
}

export function parseJSONLLog(jsonlContent: string): SessionLogEntry[] {
  const lines = jsonlContent.trim().split('\n');
  const entries: SessionLogEntry[] = [];
  
  for (const line of lines) {
    if (line.trim()) {
      try {
        entries.push(JSON.parse(line));
      } catch (e) {
        console.warn('Failed to parse log line:', line);
      }
    }
  }
  
  return entries;
}
