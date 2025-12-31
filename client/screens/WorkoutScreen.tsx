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
import { startSensorSimulation, stopSensorSimulation, isSensorSimulating } from "@/lib/sensorSimulator";
import { DevicePairingModal, DiscoveredDevice } from "@/components/DevicePairingModal";
import {
  getSelectedExercise,
  setSelectedExercise,
  getHapticEnabled,
  incrementSetCount,
  getSetCount,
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
  const [setNumber, setSetNumber] = useState(0);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [isPairingModalVisible, setIsPairingModalVisible] = useState(false);
  const [connectedDevice, setConnectedDevice] = useState<DiscoveredDevice | null>(null);

  const repCounterRef = useRef<ReturnType<typeof createRepCounter> | null>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    const savedExercise = await getSelectedExercise();
    const haptic = await getHapticEnabled();
    const sets = await getSetCount();
    setExercise(savedExercise);
    setHapticEnabledState(haptic);
    setSetNumber(sets);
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
    setStartTime(Date.now());
    if (hapticEnabled) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [hapticEnabled]);

  const handleSetEnd = useCallback(
    async (count: number) => {
      setIsSetActive(false);
      const endTime = Date.now();
      const duration = startTime ? Math.floor((endTime - startTime) / 1000) : 0;
      const newSetNumber = await incrementSetCount();
      setSetNumber(newSetNumber);

      if (hapticEnabled) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }

      navigation.navigate("WorkoutSummary", {
        totalReps: count,
        setNumber: newSetNumber,
        duration,
        exerciseName: exercise,
      });
    },
    [hapticEnabled, startTime, exercise, navigation]
  );

  const handleExerciseChange = async (newExercise: Exercise) => {
    setExercise(newExercise);
    await setSelectedExercise(newExercise);
    if (repCounterRef.current) {
      repCounterRef.current.setExercise(newExercise);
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
      setRepCount(0);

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

  const stopWorkout = () => {
    stopSensorSimulation();
    repCounterRef.current?.forceEndSet();
    repCounterRef.current?.reset();
    setIsWorkoutActive(false);
    setConnectionState("disconnected");
    setConnectedDevice(null);
    setBatteryLevel(undefined);
    setRepCount(0);
    setIsSetActive(false);
    setStartTime(null);
  };

  const getButtonText = () => {
    if (connectionState === "connecting") return "Connecting...";
    if (isWorkoutActive) return "Stop Workout";
    return "Connect to Start";
  };

  const handleButtonPress = () => {
    if (isWorkoutActive) {
      stopWorkout();
    } else {
      handleOpenPairingModal();
    }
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
          <Pressable
            onPress={() => navigation.navigate("Settings")}
            style={[styles.settingsButton, { backgroundColor: theme.backgroundDefault }]}
          >
            <Feather name="settings" size={22} color={theme.text} />
          </Pressable>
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
          <Button
            onPress={handleButtonPress}
            variant={isWorkoutActive ? "destructive" : "primary"}
            loading={connectionState === "connecting"}
            style={styles.mainButton}
          >
            {getButtonText()}
          </Button>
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
  appIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  settingsButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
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
  mainButton: {
    width: "100%",
  },
});
