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
const MAX_DATA_POINTS = 80;
const BASELINE_Y = CHART_HEIGHT / 2;
const UPDATE_BATCH_SIZE = 2;

interface WaveformDataPoint {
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

export const RepWaveform = forwardRef<RepWaveformHandle, RepWaveformProps>(
  function RepWaveform({ isActive, primaryAxis }, ref) {
    const { theme } = useTheme();
    const screenWidth = Dimensions.get("window").width;
    const chartWidth = screenWidth - Spacing.lg * 2 - CHART_PADDING * 2;
    
    const dataPointsRef = useRef<WaveformDataPoint[]>([]);
    const previousRepDataRef = useRef<WaveformDataPoint[]>([]);
    const sampleCountRef = useRef(0);
    const currentRepStartIndex = useRef(0);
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
      const value = getValue(data);
      const now = Date.now();

      dataPointsRef.current.push({
        value,
        timestamp: now,
        isRepPeak: false,
      });

      if (dataPointsRef.current.length > MAX_DATA_POINTS) {
        dataPointsRef.current.shift();
        if (currentRepStartIndex.current > 0) {
          currentRepStartIndex.current--;
        }
      }

      const absValue = Math.abs(value);
      const normalizedIntensity = Math.min(absValue / 300, 1);
      glowIntensity.value = withTiming(0.3 + normalizedIntensity * 0.5, { duration: 50 });

      sampleCountRef.current += 1;
      if (sampleCountRef.current >= UPDATE_BATCH_SIZE) {
        sampleCountRef.current = 0;
        triggerRender();
      }
    }, [getValue, triggerRender, glowIntensity]);

    const markRepPeak = useCallback(() => {
      if (dataPointsRef.current.length > 0) {
        dataPointsRef.current[dataPointsRef.current.length - 1].isRepPeak = true;
        
        const repData = dataPointsRef.current.slice(currentRepStartIndex.current);
        previousRepDataRef.current = repData.map(p => ({ ...p }));
        currentRepStartIndex.current = dataPointsRef.current.length;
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
      dataPointsRef.current = [];
      previousRepDataRef.current = [];
      sampleCountRef.current = 0;
      currentRepStartIndex.current = 0;
      setRenderTrigger(0);
    }, []);

    useImperativeHandle(ref, () => ({
      pushSample,
      markRepPeak,
      reset,
    }), [pushSample, markRepPeak, reset]);

    const generatePath = (points: WaveformDataPoint[], maxValue: number): string => {
      if (points.length < 2) return "";
      
      const stepX = chartWidth / (MAX_DATA_POINTS - 1);
      const startOffset = MAX_DATA_POINTS - points.length;
      
      const normalizeY = (value: number) => {
        const normalized = (value / maxValue) * (CHART_HEIGHT / 2 - 8);
        return BASELINE_Y - normalized;
      };

      let d = "";
      points.forEach((point, index) => {
        const x = (startOffset + index) * stepX;
        const y = normalizeY(point.value);

        if (index === 0) {
          d += `M ${x} ${y}`;
        } else {
          const prevX = (startOffset + index - 1) * stepX;
          const prevY = normalizeY(points[index - 1].value);
          const tension = 0.3;
          const cpX1 = prevX + (x - prevX) * tension;
          const cpX2 = x - (x - prevX) * tension;
          d += ` C ${cpX1} ${prevY} ${cpX2} ${y} ${x} ${y}`;
        }
      });

      return d;
    };

    const { pathData, ghostPathData, peaks, maxValue } = React.useMemo(() => {
      const points = dataPointsRef.current;
      const ghostPoints = previousRepDataRef.current;
      
      const allValues = [...points.map(p => Math.abs(p.value)), ...ghostPoints.map(p => Math.abs(p.value))];
      const max = Math.max(...allValues, 150);
      
      const stepX = chartWidth / (MAX_DATA_POINTS - 1);
      const startOffset = MAX_DATA_POINTS - points.length;
      const peakPositions: { x: number; y: number }[] = [];
      
      const normalizeY = (value: number) => {
        const normalized = (value / max) * (CHART_HEIGHT / 2 - 8);
        return BASELINE_Y - normalized;
      };
      
      points.forEach((point, index) => {
        if (point.isRepPeak) {
          const x = (startOffset + index) * stepX;
          const y = normalizeY(point.value);
          peakPositions.push({ x, y });
        }
      });

      return {
        pathData: generatePath(points, max),
        ghostPathData: generatePath(ghostPoints, max),
        peaks: peakPositions,
        maxValue: max,
      };
    }, [renderTrigger, chartWidth]);

    const animatedPulseStyle = useAnimatedStyle(() => ({
      opacity: pulseOpacity.value,
    }));

    const animatedGlowStyle = useAnimatedStyle(() => ({
      opacity: glowIntensity.value,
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
              <Stop offset="0%" stopColor={theme.primary} stopOpacity={0.2} />
              <Stop offset="60%" stopColor={theme.primary} stopOpacity={0.8} />
              <Stop offset="100%" stopColor={theme.primary} stopOpacity={1} />
            </LinearGradient>
            <LinearGradient id="glowGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor={theme.primary} stopOpacity={0} />
              <Stop offset="60%" stopColor={theme.primary} stopOpacity={0.4} />
              <Stop offset="100%" stopColor={theme.primary} stopOpacity={0.6} />
            </LinearGradient>
            <RadialGradient id="peakGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0%" stopColor={theme.primary} stopOpacity={0.8} />
              <Stop offset="100%" stopColor={theme.primary} stopOpacity={0} />
            </RadialGradient>
          </Defs>

          <Path
            d={`M 0 ${BASELINE_Y} L ${chartWidth} ${BASELINE_Y}`}
            stroke={theme.border}
            strokeWidth={1}
            strokeDasharray="2,6"
            opacity={0.3}
          />

          {ghostPathData ? (
            <Path
              d={ghostPathData}
              stroke={theme.primary}
              strokeWidth={2}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.15}
              strokeDasharray="4,4"
            />
          ) : null}

          {pathData ? (
            <G>
              <Path
                d={pathData}
                stroke={theme.primary}
                strokeWidth={6}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.15}
              />
              <Path
                d={pathData}
                stroke={theme.primary}
                strokeWidth={4}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.25}
              />
              <Path
                d={pathData}
                stroke="url(#lineGradient)"
                strokeWidth={2.5}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Path
                d={pathData}
                stroke="#ffffff"
                strokeWidth={1}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.4}
              />
            </G>
          ) : null}

          {peaks.slice(-3).map((peak, index) => (
            <G key={`peak-${index}`}>
              <Circle
                cx={peak.x}
                cy={peak.y}
                r={12}
                fill="url(#peakGlow)"
              />
              <Circle
                cx={peak.x}
                cy={peak.y}
                r={5}
                fill={theme.primary}
              />
              <Circle
                cx={peak.x}
                cy={peak.y}
                r={3}
                fill="#ffffff"
                opacity={0.6}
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
