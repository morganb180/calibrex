import React, { useRef, useCallback, useState, forwardRef, useImperativeHandle } from "react";
import { View, StyleSheet, Dimensions } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withSpring,
  Easing,
} from "react-native-reanimated";
import Svg, { Path, Defs, LinearGradient, Stop, G, Circle, RadialGradient } from "react-native-svg";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { ThemedText } from "./ThemedText";

const CHART_HEIGHT = 100;
const CHART_PADDING = 12;
const MAX_RAW_SAMPLES = 200;
const BASELINE_Y = CHART_HEIGHT / 2;
const UPDATE_BATCH_SIZE = 2;
const EMA_ALPHA = 0.3;

interface RawSample {
  value: number;
  timestamp: number;
  isRepPeak?: boolean;
}

export interface RepWaveformHandle {
  pushSample: (data: { x: number; y: number; z: number }) => void;
  markRepPeak: () => void;
  reset: () => void;
}

interface RepWaveformProps {
  isActive: boolean;
  primaryAxis?: "x" | "y" | "z" | null;
}

function catmullRomToBezier(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
  tension: number = 0.5
): { cp1: { x: number; y: number }; cp2: { x: number; y: number } } {
  const alpha = tension / 6;
  return {
    cp1: {
      x: p1.x + alpha * (p2.x - p0.x),
      y: p1.y + alpha * (p2.y - p0.y),
    },
    cp2: {
      x: p2.x - alpha * (p3.x - p1.x),
      y: p2.y - alpha * (p3.y - p1.y),
    },
  };
}

function resampleData(samples: RawSample[], targetCount: number): number[] {
  if (samples.length === 0) return [];
  if (samples.length === 1) return new Array(targetCount).fill(samples[0].value);
  
  const result: number[] = [];
  const step = (samples.length - 1) / (targetCount - 1);
  
  for (let i = 0; i < targetCount; i++) {
    const pos = i * step;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    
    if (idx >= samples.length - 1) {
      result.push(samples[samples.length - 1].value);
    } else {
      const v0 = samples[idx].value;
      const v1 = samples[idx + 1].value;
      result.push(v0 + (v1 - v0) * frac);
    }
  }
  
  return result;
}

function smoothData(values: number[], windowSize: number = 3): number[] {
  if (values.length < windowSize) return values;
  
  const result: number[] = [];
  const halfWindow = Math.floor(windowSize / 2);
  
  for (let i = 0; i < values.length; i++) {
    let sum = 0;
    let count = 0;
    
    for (let j = Math.max(0, i - halfWindow); j <= Math.min(values.length - 1, i + halfWindow); j++) {
      sum += values[j];
      count++;
    }
    
    result.push(sum / count);
  }
  
  return result;
}

export const RepWaveform = forwardRef<RepWaveformHandle, RepWaveformProps>(
  function RepWaveform({ isActive, primaryAxis }, ref) {
    const { theme } = useTheme();
    const screenWidth = Dimensions.get("window").width;
    const chartWidth = screenWidth - Spacing.lg * 2 - CHART_PADDING * 2;
    const targetPoints = Math.floor(chartWidth);
    
    const rawSamplesRef = useRef<RawSample[]>([]);
    const previousRepDataRef = useRef<RawSample[]>([]);
    const sampleCountRef = useRef(0);
    const currentRepStartIndex = useRef(0);
    const lastEmaValue = useRef(0);
    const pulseOpacity = useSharedValue(0);
    const glowIntensity = useSharedValue(0.3);
    const [renderTrigger, setRenderTrigger] = useState(0);

    const getValue = useCallback((data: { x: number; y: number; z: number }): number => {
      if (primaryAxis) {
        return data[primaryAxis];
      }
      return Math.max(Math.abs(data.x), Math.abs(data.y), Math.abs(data.z)) * Math.sign(data.z || data.x || data.y);
    }, [primaryAxis]);

    const triggerRender = useCallback(() => {
      setRenderTrigger(prev => prev + 1);
    }, []);

    const pushSample = useCallback((data: { x: number; y: number; z: number }) => {
      const rawValue = getValue(data);
      const smoothedValue = EMA_ALPHA * rawValue + (1 - EMA_ALPHA) * lastEmaValue.current;
      lastEmaValue.current = smoothedValue;
      
      const now = Date.now();

      rawSamplesRef.current.push({
        value: smoothedValue,
        timestamp: now,
        isRepPeak: false,
      });

      if (rawSamplesRef.current.length > MAX_RAW_SAMPLES) {
        rawSamplesRef.current.shift();
        if (currentRepStartIndex.current > 0) {
          currentRepStartIndex.current--;
        }
      }

      const absValue = Math.abs(smoothedValue);
      const normalizedIntensity = Math.min(absValue / 300, 1);
      glowIntensity.value = withTiming(0.3 + normalizedIntensity * 0.5, { duration: 50 });

      sampleCountRef.current += 1;
      if (sampleCountRef.current >= UPDATE_BATCH_SIZE) {
        sampleCountRef.current = 0;
        triggerRender();
      }
    }, [getValue, triggerRender, glowIntensity]);

    const markRepPeak = useCallback(() => {
      if (rawSamplesRef.current.length > 0) {
        rawSamplesRef.current[rawSamplesRef.current.length - 1].isRepPeak = true;
        
        const repData = rawSamplesRef.current.slice(currentRepStartIndex.current);
        previousRepDataRef.current = repData.map(p => ({ ...p }));
        currentRepStartIndex.current = rawSamplesRef.current.length;
      }
      
      pulseOpacity.value = withSequence(
        withTiming(1, { duration: 80 }),
        withTiming(0, { duration: 350, easing: Easing.out(Easing.ease) })
      );
      
      glowIntensity.value = withSequence(
        withSpring(1, { damping: 6, stiffness: 400 }),
        withTiming(0.3, { duration: 400 })
      );
      
      triggerRender();
    }, [pulseOpacity, glowIntensity, triggerRender]);

    const reset = useCallback(() => {
      rawSamplesRef.current = [];
      previousRepDataRef.current = [];
      sampleCountRef.current = 0;
      currentRepStartIndex.current = 0;
      lastEmaValue.current = 0;
      setRenderTrigger(0);
    }, []);

    useImperativeHandle(ref, () => ({
      pushSample,
      markRepPeak,
      reset,
    }), [pushSample, markRepPeak, reset]);

    const generateSmoothPath = useCallback((
      samples: RawSample[],
      maxValue: number,
      numPoints: number
    ): { path: string; peakPositions: { x: number; y: number }[] } => {
      if (samples.length < 2) return { path: "", peakPositions: [] };
      
      const resampled = resampleData(samples, numPoints);
      const smoothed = smoothData(smoothData(resampled, 5), 3);
      
      const normalizeY = (value: number) => {
        const normalized = (value / maxValue) * (CHART_HEIGHT / 2 - 8);
        return BASELINE_Y - normalized;
      };
      
      const points = smoothed.map((value, index) => ({
        x: (index / (numPoints - 1)) * chartWidth,
        y: normalizeY(value),
      }));
      
      const peakPositions: { x: number; y: number }[] = [];
      const sampleStep = samples.length / numPoints;
      samples.forEach((sample, sampleIdx) => {
        if (sample.isRepPeak) {
          const pointIdx = Math.round(sampleIdx / sampleStep);
          if (pointIdx >= 0 && pointIdx < points.length) {
            peakPositions.push(points[pointIdx]);
          }
        }
      });
      
      if (points.length < 4) {
        let d = `M ${points[0].x} ${points[0].y}`;
        for (let i = 1; i < points.length; i++) {
          d += ` L ${points[i].x} ${points[i].y}`;
        }
        return { path: d, peakPositions };
      }
      
      let d = `M ${points[0].x} ${points[0].y}`;
      
      for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[Math.max(0, i - 1)];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[Math.min(points.length - 1, i + 2)];
        
        const { cp1, cp2 } = catmullRomToBezier(p0, p1, p2, p3, 1);
        d += ` C ${cp1.x.toFixed(2)} ${cp1.y.toFixed(2)} ${cp2.x.toFixed(2)} ${cp2.y.toFixed(2)} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
      }
      
      return { path: d, peakPositions };
    }, [chartWidth]);

    const generateAlignedGhostPath = useCallback((
      ghostSamples: RawSample[],
      currentSamples: RawSample[],
      currentRepStart: number,
      maxValue: number,
      numPoints: number
    ): string => {
      if (ghostSamples.length < 2) return "";
      
      const currentRepSamples = currentSamples.slice(currentRepStart);
      if (currentRepSamples.length < 2) return "";
      
      const currentProgress = currentRepSamples.length / ghostSamples.length;
      const ghostPointsToShow = Math.min(ghostSamples.length, Math.floor(ghostSamples.length * Math.min(currentProgress, 1)));
      
      if (ghostPointsToShow < 2) return "";
      
      const ghostSlice = ghostSamples.slice(0, ghostPointsToShow);
      const resampled = resampleData(ghostSlice, numPoints);
      const smoothed = smoothData(smoothData(resampled, 5), 3);
      
      const normalizeY = (value: number) => {
        const normalized = (value / maxValue) * (CHART_HEIGHT / 2 - 8);
        return BASELINE_Y - normalized;
      };
      
      const points = smoothed.map((value, index) => ({
        x: (index / (numPoints - 1)) * chartWidth,
        y: normalizeY(value),
      }));
      
      if (points.length < 4) {
        let d = `M ${points[0].x} ${points[0].y}`;
        for (let i = 1; i < points.length; i++) {
          d += ` L ${points[i].x} ${points[i].y}`;
        }
        return d;
      }
      
      let d = `M ${points[0].x} ${points[0].y}`;
      
      for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[Math.max(0, i - 1)];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[Math.min(points.length - 1, i + 2)];
        
        const { cp1, cp2 } = catmullRomToBezier(p0, p1, p2, p3, 1);
        d += ` C ${cp1.x.toFixed(2)} ${cp1.y.toFixed(2)} ${cp2.x.toFixed(2)} ${cp2.y.toFixed(2)} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
      }
      
      return d;
    }, [chartWidth]);

    const { pathData, ghostPathData, peaks, fillPath } = React.useMemo(() => {
      const samples = rawSamplesRef.current;
      const ghostSamples = previousRepDataRef.current;
      
      const allValues = [
        ...samples.map(p => Math.abs(p.value)),
        ...ghostSamples.map(p => Math.abs(p.value))
      ];
      const maxVal = Math.max(...allValues, 150);
      
      const { path: mainPath, peakPositions } = generateSmoothPath(samples, maxVal, targetPoints);
      
      const ghostPath = generateAlignedGhostPath(
        ghostSamples,
        samples,
        currentRepStartIndex.current,
        maxVal,
        targetPoints
      );
      
      let fill = "";
      if (mainPath) {
        fill = mainPath + ` L ${chartWidth} ${BASELINE_Y} L 0 ${BASELINE_Y} Z`;
      }

      return {
        pathData: mainPath,
        ghostPathData: ghostPath,
        peaks: peakPositions,
        fillPath: fill,
      };
    }, [renderTrigger, chartWidth, targetPoints, generateSmoothPath, generateAlignedGhostPath]);

    const animatedPulseStyle = useAnimatedStyle(() => ({
      opacity: pulseOpacity.value,
    }));

    if (!isActive) {
      return (
        <View style={[styles.container, { backgroundColor: theme.backgroundSecondary }]}>
          <View style={styles.inactiveContent}>
            <ThemedText type="small" style={{ color: theme.textTertiary }}>
              Start a set to see motion waveform
            </ThemedText>
          </View>
        </View>
      );
    }

    return (
      <View style={[styles.container, { backgroundColor: theme.backgroundSecondary }]}>
        <View style={styles.header}>
          <ThemedText type="caption" style={{ color: theme.textTertiary }}>
            MOTION
          </ThemedText>
          {previousRepDataRef.current.length > 0 ? (
            <View style={styles.legendRow}>
              <View style={[styles.legendDot, { backgroundColor: theme.primary }]} />
              <ThemedText type="caption" style={{ color: theme.textTertiary }}>Current</ThemedText>
              <View style={[styles.legendDot, { backgroundColor: theme.primary, opacity: 0.3 }]} />
              <ThemedText type="caption" style={{ color: theme.textTertiary }}>Previous</ThemedText>
            </View>
          ) : null}
        </View>
        
        <Svg
          width={chartWidth}
          height={CHART_HEIGHT}
          style={styles.chart}
        >
          <Defs>
            <LinearGradient id="lineGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor={theme.primary} stopOpacity={0.3} />
              <Stop offset="50%" stopColor={theme.primary} stopOpacity={0.9} />
              <Stop offset="100%" stopColor={theme.primary} stopOpacity={1} />
            </LinearGradient>
            <LinearGradient id="fillGradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={theme.primary} stopOpacity={0.15} />
              <Stop offset="100%" stopColor={theme.primary} stopOpacity={0} />
            </LinearGradient>
            <LinearGradient id="glowGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor={theme.primary} stopOpacity={0} />
              <Stop offset="60%" stopColor={theme.primary} stopOpacity={0.3} />
              <Stop offset="100%" stopColor={theme.primary} stopOpacity={0.5} />
            </LinearGradient>
            <RadialGradient id="peakGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={theme.primary} stopOpacity={0.9} />
              <Stop offset="60%" stopColor={theme.primary} stopOpacity={0.3} />
              <Stop offset="100%" stopColor={theme.primary} stopOpacity={0} />
            </RadialGradient>
          </Defs>

          <Path
            d={`M 0 ${BASELINE_Y} L ${chartWidth} ${BASELINE_Y}`}
            stroke={theme.border}
            strokeWidth={0.5}
            opacity={0.2}
          />

          {ghostPathData ? (
            <Path
              d={ghostPathData}
              stroke={theme.primary}
              strokeWidth={1.5}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.12}
            />
          ) : null}

          {fillPath ? (
            <Path
              d={fillPath}
              fill="url(#fillGradient)"
              stroke="none"
            />
          ) : null}

          {pathData ? (
            <G>
              <Path
                d={pathData}
                stroke={theme.primary}
                strokeWidth={8}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.08}
              />
              <Path
                d={pathData}
                stroke={theme.primary}
                strokeWidth={5}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.12}
              />
              <Path
                d={pathData}
                stroke={theme.primary}
                strokeWidth={3}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.2}
              />
              <Path
                d={pathData}
                stroke="url(#lineGradient)"
                strokeWidth={2}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Path
                d={pathData}
                stroke="#ffffff"
                strokeWidth={0.75}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.5}
              />
            </G>
          ) : null}

          {peaks.slice(-3).map((peak, index) => (
            <G key={`peak-${index}`}>
              <Circle
                cx={peak.x}
                cy={peak.y}
                r={14}
                fill="url(#peakGlow)"
              />
              <Circle
                cx={peak.x}
                cy={peak.y}
                r={4}
                fill={theme.primary}
              />
              <Circle
                cx={peak.x}
                cy={peak.y}
                r={2}
                fill="#ffffff"
                opacity={0.7}
              />
            </G>
          ))}
        </Svg>

        <Animated.View
          style={[
            styles.pulseOverlay,
            {
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              borderRadius: BorderRadius.md,
              borderWidth: 2,
              borderColor: theme.primary,
            },
            animatedPulseStyle,
          ]}
        />
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    borderRadius: BorderRadius.md,
    padding: CHART_PADDING,
    marginBottom: Spacing.md,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.xs,
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  legendDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginLeft: 8,
  },
  chart: {
    alignSelf: "center",
  },
  inactiveContent: {
    height: CHART_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  pulseOverlay: {},
});
