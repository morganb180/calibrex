import React, { useState, useEffect, useRef, useCallback } from "react";
import { View, StyleSheet, Pressable, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { ThemedView } from "@/components/ThemedView";
import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { ConnectionStatus, ConnectionState, bleStateToConnectionState } from "@/components/ConnectionStatus";
import { ExercisePicker } from "@/components/ExercisePicker";
import { RepWaveform, RepWaveformHandle } from "@/components/RepWaveform";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import { createRepCounterV2, Exercise, SetMetrics } from "@/lib/repCounterV2";
import { createBLEManager, BLEManager, BLEState, SensorPacket } from "@/lib/bleManager";
import { DevicePairingModal, DiscoveredDevice } from "@/components/DevicePairingModal";
import {
  getSelectedExercise,
  setSelectedExercise,
  getHapticEnabled,
  ExerciseData,
  WorkoutData,
} from "@/lib/storage";

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

function CompactMetric({ 
  label, 
  value, 
  color,
}: { 
  label: string; 
  value: string | number; 
  color?: string;
}) {
  const { theme } = useTheme();
  
  return (
    <View style={styles.compactMetric}>
      <ThemedText type="h3" style={{ color: color || theme.text }}>
        {value}
      </ThemedText>
      <ThemedText type="caption" style={{ color: theme.textTertiary }}>
        {label}
      </ThemedText>
    </View>
  );
}

function LiveMetric({ 
  value, 
  isActive 
}: { 
  value: number; 
  isActive: boolean;
}) {
  const { theme } = useTheme();
  const scale = useSharedValue(1);
  const prevValue = useRef(value);

  useEffect(() => {
    if (value !== prevValue.current && value > 0) {
      scale.value = withSequence(
        withSpring(1.05, { damping: 8, stiffness: 400 }),
        withSpring(1, { damping: 12, stiffness: 200 })
      );
      prevValue.current = value;
    }
  }, [value]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <View style={styles.liveMetricContainer}>
      <Animated.View style={animatedStyle}>
        <ThemedText type="metric" style={[styles.liveMetricValue, { color: isActive ? theme.primary : theme.text }]}>
          {value}
        </ThemedText>
      </Animated.View>
      <ThemedText type="label" style={{ color: theme.textTertiary }}>
        REPS THIS SET
      </ThemedText>
      {isActive ? (
        <View style={[styles.activeIndicator, { backgroundColor: theme.successMuted }]}>
          <View style={[styles.activeDot, { backgroundColor: theme.success }]} />
          <ThemedText type="caption" style={{ color: theme.success }}>
            SET IN PROGRESS
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

export default function WorkoutScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp>();
  const { theme } = useTheme();

  const [connectionState, setConnectionState] = useState<ConnectionState>("disconnected");
  const [batteryLevel, setBatteryLevel] = useState<number | undefined>(undefined);
  const [repCount, setRepCount] = useState(0);
  const [isSetActive, setIsSetActive] = useState(false);
  const [exercise, setExercise] = useState<Exercise>("auto");
  const [isWorkoutActive, setIsWorkoutActive] = useState(false);
  const [hapticEnabled, setHapticEnabledState] = useState(true);
  const [setStartTime, setSetStartTime] = useState<number | null>(null);
  const [workoutStartTime, setWorkoutStartTime] = useState<number | null>(null);
  const [isPairingModalVisible, setIsPairingModalVisible] = useState(false);
  const [connectedDevice, setConnectedDevice] = useState<DiscoveredDevice | null>(null);
  const [workoutExercises, setWorkoutExercises] = useState<ExerciseData[]>([]);
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState<number>(-1);
  const [elapsedTime, setElapsedTime] = useState(0);

  const repCounterRef = useRef<ReturnType<typeof createRepCounterV2> | null>(null);
  const bleManagerRef = useRef<BLEManager | null>(null);
  const waveformRef = useRef<RepWaveformHandle>(null);
  const currentExerciseIndexRef = useRef<number>(-1);
  const workoutExercisesRef = useRef<ExerciseData[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const setStartTimeRef = useRef<number | null>(null);

  useEffect(() => {
    currentExerciseIndexRef.current = currentExerciseIndex;
  }, [currentExerciseIndex]);

  useEffect(() => {
    workoutExercisesRef.current = workoutExercises;
  }, [workoutExercises]);

  useEffect(() => {
    loadSettings();
  }, []);

  useEffect(() => {
    if (isWorkoutActive && workoutStartTime) {
      timerRef.current = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - workoutStartTime) / 1000));
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setElapsedTime(0);
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [isWorkoutActive, workoutStartTime]);

  const loadSettings = async () => {
    const savedExercise = await getSelectedExercise();
    const haptic = await getHapticEnabled();
    setExercise(savedExercise);
    setHapticEnabledState(haptic);
  };

  const handleRepCounted = useCallback(
    (count: number, metrics: { amplitude: number; tempo: number }) => {
      setRepCount(count);
      waveformRef.current?.markRepPeak();
      if (hapticEnabled) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      }
    },
    [hapticEnabled]
  );

  const handlePacket = useCallback(
    (packet: SensorPacket) => {
      waveformRef.current?.pushSample(packet.gyro);
      repCounterRef.current?.processPacket(packet);
    },
    []
  );

  const handleBLEStateChange = useCallback(
    (bleState: BLEState) => {
      setConnectionState(bleStateToConnectionState(bleState));
    },
    []
  );

  const handleSetStart = useCallback(() => {
    const now = Date.now();
    setIsSetActive(true);
    setSetStartTime(now);
    setStartTimeRef.current = now;
    setRepCount(0);
    if (hapticEnabled) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [hapticEnabled]);

  const handleSetEnd = useCallback(
    (metrics: SetMetrics) => {
      setIsSetActive(false);
      const duration = Math.floor((metrics.endTime - metrics.startTime) / 1000);
      const exerciseIdx = currentExerciseIndexRef.current;

      if (hapticEnabled) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }

      if (metrics.reps > 0 && exerciseIdx >= 0) {
        setWorkoutExercises((prev) => {
          if (prev[exerciseIdx]) {
            const updated = prev.map((ex, idx) => {
              if (idx === exerciseIdx) {
                return {
                  ...ex,
                  sets: [
                    ...ex.sets,
                    { reps: metrics.reps, duration, timestamp: Date.now() },
                  ],
                };
              }
              return ex;
            });
            return updated;
          }
          return prev;
        });
      }

      setRepCount(0);
      setSetStartTime(null);
      setStartTimeRef.current = null;
    },
    [hapticEnabled]
  );

  const handleExerciseChange = async (newExercise: Exercise) => {
    if (isSetActive && repCounterRef.current) {
      repCounterRef.current.forceEndSet();
    }

    setExercise(newExercise);
    await setSelectedExercise(newExercise);
    
    if (repCounterRef.current) {
      repCounterRef.current.setExercise(newExercise);
    }

    if (isWorkoutActive) {
      setWorkoutExercises((prev) => {
        const existingIndex = prev.findIndex((e) => e.exercise === newExercise);
        if (existingIndex >= 0) {
          setCurrentExerciseIndex(existingIndex);
          return prev;
        }
        const newExerciseData: ExerciseData = { exercise: newExercise, sets: [] };
        setCurrentExerciseIndex(prev.length);
        return [...prev, newExerciseData];
      });
    }
  };

  const handleStartSet = () => {
    if (repCounterRef.current) {
      repCounterRef.current.startSet();
    }
  };

  const handleManualEndSet = () => {
    if (repCounterRef.current) {
      repCounterRef.current.forceEndSet();
    }
  };

  const handleOpenPairingModal = () => {
    setIsPairingModalVisible(true);
  };

  const handleClosePairingModal = () => {
    setIsPairingModalVisible(false);
  };

  const handleDeviceSelected = async (device: DiscoveredDevice) => {
    setIsPairingModalVisible(false);
    
    repCounterRef.current = createRepCounterV2(exercise, {
      onRep: handleRepCounted,
      onSetStart: handleSetStart,
      onSetEnd: handleSetEnd,
    });

    bleManagerRef.current = createBLEManager({
      onStateChange: handleBLEStateChange,
      onPacket: handlePacket,
      onBatteryLevel: (level) => setBatteryLevel(level),
      onError: (error) => console.warn("BLE Error:", error),
    });

    const connected = await bleManagerRef.current.connect({
      id: device.id,
      name: device.name,
      rssi: device.rssi,
      isSimulated: device.isSimulated,
    });

    if (connected) {
      setConnectedDevice(device);
      setIsWorkoutActive(true);
      setWorkoutStartTime(Date.now());
      setRepCount(0);
      
      const initialExercise: ExerciseData = { exercise, sets: [] };
      setWorkoutExercises([initialExercise]);
      setCurrentExerciseIndex(0);
      currentExerciseIndexRef.current = 0;
      workoutExercisesRef.current = [initialExercise];

      await bleManagerRef.current.startStreaming();

      if (hapticEnabled) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    }
  };

  const endWorkout = async () => {
    if (isSetActive && repCounterRef.current) {
      repCounterRef.current.forceEndSet();
    }

    if (bleManagerRef.current) {
      await bleManagerRef.current.stopStreaming();
      const sessionLog = bleManagerRef.current.exportSessionLogJSONL();
      if (sessionLog) {
        console.log("Session log saved:", sessionLog.split('\n').length, "entries");
      }
      bleManagerRef.current.disconnect();
    }
    
    repCounterRef.current?.reset();
    waveformRef.current?.reset();

    const endTime = Date.now();
    const totalDuration = workoutStartTime ? Math.floor((endTime - workoutStartTime) / 1000) : 0;
    
    let totalReps = 0;
    workoutExercises.forEach((ex) => {
      ex.sets.forEach((set) => {
        totalReps += set.reps;
      });
    });

    const workoutData: WorkoutData = {
      startTime: workoutStartTime || endTime,
      endTime,
      exercises: workoutExercises,
      totalReps,
      totalDuration,
    };

    setIsWorkoutActive(false);
    setConnectionState("disconnected");
    setConnectedDevice(null);
    setBatteryLevel(undefined);
    setRepCount(0);
    setIsSetActive(false);
    setSetStartTime(null);
    setWorkoutStartTime(null);
    setWorkoutExercises([]);
    setCurrentExerciseIndex(-1);

    navigation.navigate("WorkoutSummary", { workoutData });
  };

  const getTotalSets = () => {
    return workoutExercises.reduce((total, ex) => total + ex.sets.length, 0);
  };

  const getTotalReps = () => {
    let total = 0;
    workoutExercises.forEach((ex) => {
      ex.sets.forEach((set) => {
        total += set.reps;
      });
    });
    return total + repCount;
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <ThemedView style={styles.container}>
      <View
        style={[
          styles.content,
          {
            paddingTop: insets.top + Spacing.md,
            paddingBottom: insets.bottom + Spacing.lg,
          },
        ]}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <ThemedText type="h3" style={{ color: theme.text }}>Calibrex</ThemedText>
          </View>
          <View style={styles.headerRight}>
            {isWorkoutActive ? (
              <Pressable
                onPress={endWorkout}
                style={[styles.headerButton, { backgroundColor: theme.destructiveMuted }]}
              >
                <Feather name="square" size={16} color={theme.destructive} />
                <ThemedText type="small" style={{ color: theme.destructive }}>
                  End
                </ThemedText>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => navigation.navigate("History")}
                style={[styles.headerButton, { backgroundColor: theme.backgroundSecondary }]}
              >
                <Feather name="clock" size={18} color={theme.textSecondary} />
              </Pressable>
            )}
            <Pressable
              onPress={() => navigation.navigate("Settings")}
              style={[styles.headerButton, { backgroundColor: theme.backgroundSecondary }]}
            >
              <Feather name="settings" size={18} color={theme.textSecondary} />
            </Pressable>
          </View>
        </View>

        {isWorkoutActive ? (
          <>
            <ScrollView 
              style={styles.scrollView}
              contentContainerStyle={[styles.scrollContent, { paddingBottom: 120 + insets.bottom }]}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.connectionRow}>
                <ConnectionStatus
                  state={connectionState}
                  batteryLevel={batteryLevel}
                />
              </View>

              <LiveMetric value={repCount} isActive={isSetActive} />

              <RepWaveform
                ref={waveformRef}
                isActive={isSetActive}
                primaryAxis={repCounterRef.current?.getPrimaryAxis() || null}
              />

              <View style={[styles.metricsStrip, { backgroundColor: theme.backgroundSecondary }]}>
                <CompactMetric label="REPS" value={getTotalReps()} color={theme.primary} />
                <View style={[styles.metricDivider, { backgroundColor: theme.border }]} />
                <CompactMetric label="SETS" value={getTotalSets()} />
                <View style={[styles.metricDivider, { backgroundColor: theme.border }]} />
                <CompactMetric label="TIME" value={formatTime(elapsedTime)} />
                <View style={[styles.metricDivider, { backgroundColor: theme.border }]} />
                <CompactMetric label="EXERCISES" value={workoutExercises.length} />
              </View>
            </ScrollView>

            <View style={[styles.stickyFooter, { paddingBottom: insets.bottom + Spacing.md, backgroundColor: theme.backgroundDefault }]}>
              <ExercisePicker
                selectedExercise={exercise}
                onSelectExercise={handleExerciseChange}
              />
              
              {isSetActive ? (
                <Button
                  onPress={handleManualEndSet}
                  variant="secondary"
                  style={styles.mainButton}
                >
                  End Set
                </Button>
              ) : (
                <Button
                  onPress={handleStartSet}
                  variant="primary"
                  style={styles.mainButton}
                >
                  Start Set
                </Button>
              )}
            </View>
          </>
        ) : (
          <View style={styles.disconnectedContainer}>
            <View style={styles.heroSection}>
              <View style={[styles.heroIcon, { backgroundColor: theme.primaryMuted }]}>
                <Feather name="activity" size={48} color={theme.primary} />
              </View>
              <ThemedText type="h2" style={styles.heroTitle}>
                Ready to Train
              </ThemedText>
              <ThemedText type="body" style={{ color: theme.textSecondary, textAlign: "center" }}>
                Connect your Calibrex sensor to start tracking your workout in real-time.
              </ThemedText>
            </View>

            <View style={styles.controlSection}>
              <ExercisePicker
                selectedExercise={exercise}
                onSelectExercise={handleExerciseChange}
              />
              
              <Button
                onPress={handleOpenPairingModal}
                variant="primary"
                loading={connectionState === "connecting"}
                style={styles.mainButton}
              >
                {connectionState === "connecting" ? "Connecting..." : "Connect Sensor"}
              </Button>
            </View>
          </View>
        )}
      </View>

      <DevicePairingModal
        visible={isPairingModalVisible}
        onClose={handleClosePairingModal}
        onDeviceSelected={handleDeviceSelected}
        isConnecting={connectionState === "connecting"}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Spacing.lg,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  headerButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.sm,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: Spacing.xxl,
  },
  connectionRow: {
    marginBottom: Spacing.lg,
  },
  liveMetricContainer: {
    alignItems: "center",
    paddingVertical: Spacing.lg,
  },
  liveMetricValue: {
    lineHeight: 80,
  },
  activeIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
    marginTop: Spacing.md,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  metricsStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
  },
  compactMetric: {
    alignItems: "center",
    flex: 1,
  },
  metricDivider: {
    width: 1,
    height: 32,
    opacity: 0.3,
  },
  stickyFooter: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: Spacing.md,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.1)",
  },
  mainButton: {
    width: "100%",
  },
  controlSection: {
    gap: Spacing.lg,
  },
  disconnectedContainer: {
    flex: 1,
    justifyContent: "space-between",
  },
  heroSection: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: Spacing.xl,
  },
  heroIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.xl,
  },
  heroTitle: {
    marginBottom: Spacing.sm,
  },
});
