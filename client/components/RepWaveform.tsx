import React, { useEffect, useRef, useMemo, useCallback, useState, forwardRef, useImperativeHandle } from "react";
import { View, StyleSheet, Dimensions } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withSpring,
  Easing,
  runOnJS,
} from "react-native-reanimated";
import Svg, { Path, Defs, LinearGradient, Stop, G, Circle } from "react-native-svg";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { ThemedText } from "./ThemedText";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const CHART_HEIGHT = 120;
const CHART_PADDING = 16;
const MAX_DATA_POINTS = 60;
const BASELINE_Y = CHART_HEIGHT / 2;
const UPDATE_BATCH_SIZE = 3;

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
    const sampleCountRef = useRef(0);
    const pulseOpacity = useSharedValue(0);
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
      }

      sampleCountRef.current += 1;
      if (sampleCountRef.current >= UPDATE_BATCH_SIZE) {
        sampleCountRef.current = 0;
        triggerRender();
      }
    }, [getValue, triggerRender]);

    const markRepPeak = useCallback(() => {
      if (dataPointsRef.current.length > 0) {
        dataPointsRef.current[dataPointsRef.current.length - 1].isRepPeak = true;
      }
      
      pulseOpacity.value = withSequence(
        withTiming(1, { duration: 100 }),
        withTiming(0, { duration: 400, easing: Easing.out(Easing.ease) })
      );
      
      triggerRender();
    }, [pulseOpacity, triggerRender]);

    const reset = useCallback(() => {
      dataPointsRef.current = [];
      sampleCountRef.current = 0;
      setRenderTrigger(0);
    }, []);

    useImperativeHandle(ref, () => ({
      pushSample,
      markRepPeak,
      reset,
    }), [pushSample, markRepPeak, reset]);

    useEffect(() => {
      if (!isActive) {
        reset();
      }
    }, [isActive, reset]);

    const { pathData, peaks } = useMemo(() => {
      const points = dataPointsRef.current;
      if (points.length < 2) {
        return { pathData: "", peaks: [] as { x: number; y: number }[] };
      }

      const maxValue = Math.max(...points.map((p) => Math.abs(p.value)), 150);
      const normalizeY = (value: number) => {
        const normalized = (value / maxValue) * (CHART_HEIGHT / 2 - 10);
        return BASELINE_Y - normalized;
      };

      const stepX = chartWidth / (MAX_DATA_POINTS - 1);
      const peakPositions: { x: number; y: number }[] = [];

      let d = "";
      points.forEach((point, index) => {
        const x = index * stepX;
        const y = normalizeY(point.value);

        if (index === 0) {
          d += `M ${x} ${y}`;
        } else {
          const prevX = (index - 1) * stepX;
          const prevY = normalizeY(points[index - 1].value);
          const cpX1 = prevX + stepX / 3;
          const cpX2 = x - stepX / 3;
          d += ` C ${cpX1} ${prevY} ${cpX2} ${y} ${x} ${y}`;
        }

        if (point.isRepPeak) {
          peakPositions.push({ x, y });
        }
      });

      return { pathData: d, peaks: peakPositions };
    }, [renderTrigger, chartWidth]);

    const animatedPulseProps = useAnimatedProps(() => ({
      opacity: pulseOpacity.value,
    }));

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
          <ThemedText type="label" style={{ color: theme.textTertiary }}>
            MOTION
          </ThemedText>
        </View>
        
        <Svg
          width={chartWidth}
          height={CHART_HEIGHT}
          style={styles.chart}
        >
          <Defs>
            <LinearGradient id="lineGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor={theme.primary} stopOpacity={0.3} />
              <Stop offset="50%" stopColor={theme.primary} stopOpacity={1} />
              <Stop offset="100%" stopColor={theme.primary} stopOpacity={1} />
            </LinearGradient>
            <LinearGradient id="glowGradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={theme.primary} stopOpacity={0.4} />
              <Stop offset="100%" stopColor={theme.primary} stopOpacity={0} />
            </LinearGradient>
          </Defs>

          <Path
            d={`M 0 ${BASELINE_Y} L ${chartWidth} ${BASELINE_Y}`}
            stroke={theme.border}
            strokeWidth={1}
            strokeDasharray="4,4"
            opacity={0.5}
          />

          {pathData ? (
            <G>
              <Path
                d={pathData}
                stroke={theme.primary}
                strokeWidth={3}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.3}
              />
              <Path
                d={pathData}
                stroke="url(#lineGradient)"
                strokeWidth={2}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </G>
          ) : null}

          {peaks.slice(-3).map((peak, index) => (
            <G key={`peak-${index}`}>
              <Circle
                cx={peak.x}
                cy={peak.y}
                r={8}
                fill={theme.primary}
                opacity={0.2}
              />
              <Circle
                cx={peak.x}
                cy={peak.y}
                r={4}
                fill={theme.primary}
              />
            </G>
          ))}

          {peaks.length > 0 ? (
            <AnimatedCircle
              cx={peaks[peaks.length - 1]?.x || 0}
              cy={peaks[peaks.length - 1]?.y || BASELINE_Y}
              r={16}
              fill={theme.primary}
              animatedProps={animatedPulseProps}
            />
          ) : null}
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
    marginBottom: Spacing.lg,
    overflow: "hidden",
  },
  header: {
    marginBottom: Spacing.sm,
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
