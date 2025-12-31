import React, { useState, useEffect, useRef, useCallback } from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";

import { ThemedView } from "@/components/ThemedView";
import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { ConnectionStatus, ConnectionState } from "@/components/ConnectionStatus";
import { RepCounter } from "@/components/RepCounter";
import { ExercisePicker } from "@/components/ExercisePicker";
import { useTheme } from "@/hooks/useTheme";
import { Spacing } from "@/constants/theme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import { Exercise, createRepCounter } from "@/lib/repCounter";
import { startSensorSimulation, stopSensorSimulation } from "@/lib/sensorSimulator";
import { DevicePairingModal, DiscoveredDevice } from "@/components/DevicePairingModal";
import {
  getSelectedExercise,
  setSelectedExercise,
  getHapticEnabled,
  ExerciseData,
  WorkoutData,
} from "@/lib/storage";

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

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

  const repCounterRef = useRef<ReturnType<typeof createRepCounter> | null>(null);
  const currentExerciseIndexRef = useRef<number>(-1);
  const workoutExercisesRef = useRef<ExerciseData[]>([]);

  useEffect(() => {
    currentExerciseIndexRef.current = currentExerciseIndex;
  }, [currentExerciseIndex]);

  useEffect(() => {
    workoutExercisesRef.current = workoutExercises;
  }, [workoutExercises]);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    const savedExercise = await getSelectedExercise();
    const haptic = await getHapticEnabled();
    setExercise(savedExercise);
    setHapticEnabledState(haptic);
  };

  const handleRepCounted = useCallback(
    (count: number) => {
      setRepCount(count);
      if (hapticEnabled) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      }
    },
    [hapticEnabled]
  );

  const handleSetStart = useCallback(() => {
    setIsSetActive(true);
    setSetStartTime(Date.now());
    setRepCount(0);
    if (hapticEnabled) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [hapticEnabled]);

  const handleSetEnd = useCallback(
    (count: number) => {
      setIsSetActive(false);
      const endTime = Date.now();
      const duration = setStartTime ? Math.floor((endTime - setStartTime) / 1000) : 0;
      const exerciseIdx = currentExerciseIndexRef.current;

      if (hapticEnabled) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }

      if (count > 0 && exerciseIdx >= 0) {
        setWorkoutExercises((prev) => {
          if (prev[exerciseIdx]) {
            const updated = prev.map((ex, idx) => {
              if (idx === exerciseIdx) {
                return {
                  ...ex,
                  sets: [
                    ...ex.sets,
                    { reps: count, duration, timestamp: Date.now() },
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
    },
    [hapticEnabled, setStartTime]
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

  const handleDeviceSelected = (device: DiscoveredDevice) => {
    setConnectionState("connecting");
    setIsPairingModalVisible(false);
    
    setTimeout(() => {
      setConnectionState("connected");
      setConnectedDevice(device);
      setBatteryLevel(device.isSimulated ? 87 : Math.floor(Math.random() * 40) + 60);
      setIsWorkoutActive(true);
      setWorkoutStartTime(Date.now());
      setRepCount(0);
      
      const initialExercise: ExerciseData = { exercise, sets: [] };
      setWorkoutExercises([initialExercise]);
      setCurrentExerciseIndex(0);
      currentExerciseIndexRef.current = 0;
      workoutExercisesRef.current = [initialExercise];

      repCounterRef.current = createRepCounter(
        exercise,
        handleRepCounted,
        handleSetStart,
        handleSetEnd
      );

      if (device.isSimulated) {
        startSensorSimulation((gyroX, gyroY, gyroZ) => {
          repCounterRef.current?.processSample(gyroX, gyroY, gyroZ);
        });
      }

      if (hapticEnabled) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    }, 1500);
  };

  const endWorkout = () => {
    if (isSetActive && repCounterRef.current) {
      repCounterRef.current.forceEndSet();
    }

    stopSensorSimulation();
    repCounterRef.current?.reset();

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

  return (
    <ThemedView style={styles.container}>
      <View
        style={[
          styles.content,
          {
            paddingTop: insets.top + Spacing.lg,
            paddingBottom: insets.bottom + Spacing.xl,
          },
        ]}
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Image
              source={require("@assets/images/icon.png")}
              style={styles.appIcon}
              contentFit="contain"
            />
            <ThemedText type="h3">Calibrex</ThemedText>
          </View>
          <View style={styles.headerRight}>
            {isWorkoutActive ? (
              <Pressable
                onPress={endWorkout}
                style={[styles.headerButton, { backgroundColor: theme.destructive + "15" }]}
              >
                <Feather name="square" size={18} color={theme.destructive} />
                <ThemedText type="small" style={{ color: theme.destructive }}>
                  End
                </ThemedText>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => navigation.navigate("Settings")}
              style={[styles.headerButton, { backgroundColor: theme.backgroundDefault }]}
            >
              <Feather name="settings" size={20} color={theme.text} />
            </Pressable>
          </View>
        </View>

        <View style={styles.statusSection}>
          <ConnectionStatus
            state={connectionState}
            batteryLevel={batteryLevel}
            onPress={connectionState === "disconnected" ? handleOpenPairingModal : undefined}
          />
        </View>

        <View style={styles.counterSection}>
          <RepCounter count={repCount} isSetActive={isSetActive} />
        </View>

        <View style={styles.controlSection}>
          <ExercisePicker
            selectedExercise={exercise}
            onSelectExercise={handleExerciseChange}
          />
          
          {isWorkoutActive ? (
            <View style={styles.workoutStatsRow}>
              <View style={[styles.statBadge, { backgroundColor: theme.backgroundDefault, borderColor: theme.border + "40" }]}>
                <ThemedText type="small" style={{ color: theme.textSecondary }}>Sets</ThemedText>
                <ThemedText type="h3" style={{ color: theme.text }}>{getTotalSets()}</ThemedText>
              </View>
              <View style={[styles.statBadge, { backgroundColor: theme.backgroundDefault, borderColor: theme.border + "40" }]}>
                <ThemedText type="small" style={{ color: theme.textSecondary }}>Total Reps</ThemedText>
                <ThemedText type="h3" style={{ color: theme.text }}>{getTotalReps()}</ThemedText>
              </View>
            </View>
          ) : null}

          {isWorkoutActive ? (
            isSetActive ? (
              <Button
                onPress={handleManualEndSet}
                variant="primary"
                style={styles.mainButton}
              >
                End Set
              </Button>
            ) : (
              <View style={[styles.readyBadge, { backgroundColor: theme.backgroundDefault }]}>
                <Feather name="activity" size={16} color={theme.textSecondary} />
                <ThemedText type="small" style={{ color: theme.textSecondary }}>
                  Start moving to begin a set
                </ThemedText>
              </View>
            )
          ) : (
            <Button
              onPress={handleOpenPairingModal}
              variant="primary"
              loading={connectionState === "connecting"}
              style={styles.mainButton}
            >
              {connectionState === "connecting" ? "Connecting..." : "Connect to Start"}
            </Button>
          )}
        </View>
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
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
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
    borderRadius: 12,
  },
  appIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  statusSection: {
    marginTop: Spacing.xl,
  },
  counterSection: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  controlSection: {
    gap: Spacing.lg,
  },
  workoutStatsRow: {
    flexDirection: "row",
    gap: Spacing.md,
  },
  statBadge: {
    flex: 1,
    padding: Spacing.lg,
    borderRadius: 16,
    alignItems: "center",
    borderWidth: 1,
    gap: Spacing.xs,
  },
  readyBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
    padding: Spacing.lg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "transparent",
  },
  mainButton: {
    width: "100%",
  },
});
