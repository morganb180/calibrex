import React, { useState, useEffect, useRef } from "react";
import { View, StyleSheet, ScrollView, Pressable, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Image } from "expo-image";
import { Feather } from "@expo/vector-icons";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ThemedView } from "@/components/ThemedView";
import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import { EXERCISE_LABELS, Exercise } from "@/lib/repCounter";
import { getDisplayName, getAvatarIndex, ExerciseData, getHealthSyncEnabled } from "@/lib/storage";
import { apiRequest } from "@/lib/query-client";
import { isHealthKitAvailable, saveStrengthWorkout, SaveWorkoutResult } from "@/lib/healthKit";

const AVATARS = [
  require("@assets/images/avatars/avatar-curl.png"),
  require("@assets/images/avatars/avatar-squat.png"),
  require("@assets/images/avatars/avatar-press.png"),
];

type Props = NativeStackScreenProps<RootStackParamList, "WorkoutSummary">;

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function SummaryMetric({ 
  label, 
  value, 
  icon,
  color 
}: { 
  label: string; 
  value: string | number; 
  icon: React.ComponentProps<typeof Feather>["name"];
  color: string;
}) {
  const { theme } = useTheme();
  
  return (
    <View style={[styles.metricCard, { backgroundColor: theme.backgroundSecondary }]}>
      <View style={[styles.metricIcon, { backgroundColor: color + "20" }]}>
        <Feather name={icon} size={20} color={color} />
      </View>
      <ThemedText type="h2" style={{ color: theme.text }}>
        {value}
      </ThemedText>
      <ThemedText type="caption" style={{ color: theme.textTertiary }}>
        {label}
      </ThemedText>
    </View>
  );
}

export default function WorkoutSummaryScreen({ route }: Props) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { theme } = useTheme();
  const queryClient = useQueryClient();
  const { workoutData } = route.params;

  const safeWorkoutData = workoutData || {
    startTime: Date.now(),
    endTime: Date.now(),
    exercises: [],
    totalReps: 0,
    totalDuration: 0,
  };

  const [displayName, setDisplayNameState] = useState("Athlete");
  const [avatarIdx, setAvatarIdx] = useState(0);
  const hasSavedRef = useRef(false);
  const [healthKitStatus, setHealthKitStatus] = useState<"idle" | "saving" | "success" | "error">("idle");
  const [healthKitMessage, setHealthKitMessage] = useState("");

  const saveWorkoutMutation = useMutation({
    mutationFn: async (data: typeof safeWorkoutData) => {
      const totalSets = data.exercises.reduce((total, ex) => total + ex.sets.length, 0);
      
      const response = await apiRequest("POST", "/api/workouts", {
        startTime: data.startTime,
        endTime: data.endTime || Date.now(),
        totalReps: data.totalReps,
        totalDuration: data.totalDuration,
        totalSets,
        exercises: data.exercises,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/workouts"] });
    },
    onError: (error) => {
      console.error("Failed to save workout:", error);
    },
  });

  useEffect(() => {
    loadUserInfo();
  }, []);

  useEffect(() => {
    const saveWorkouts = async () => {
      if (safeWorkoutData.totalReps > 0 && !hasSavedRef.current) {
        hasSavedRef.current = true;
        saveWorkoutMutation.mutate(safeWorkoutData);

        if (Platform.OS === "ios" && isHealthKitAvailable()) {
          const healthSyncEnabled = await getHealthSyncEnabled();
          if (healthSyncEnabled) {
            setHealthKitStatus("saving");
            const result: SaveWorkoutResult = await saveStrengthWorkout(safeWorkoutData);
            if (result.success) {
              setHealthKitStatus("success");
              setHealthKitMessage("Saved to Apple Health");
            } else {
              setHealthKitStatus("error");
              setHealthKitMessage(result.error || "Failed to save to Apple Health");
            }
          }
        }
      }
    };
    saveWorkouts();
  }, [safeWorkoutData]);

  const loadUserInfo = async () => {
    const name = await getDisplayName();
    const avatar = await getAvatarIndex();
    setDisplayNameState(name);
    setAvatarIdx(avatar);
  };

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable onPress={() => navigation.goBack()}>
          <ThemedText type="body" style={{ color: theme.primary, fontWeight: "600" }}>
            Done
          </ThemedText>
        </Pressable>
      ),
    });
  }, [navigation, theme.primary]);

  const getTotalSets = () => {
    return safeWorkoutData.exercises.reduce((total, ex) => total + ex.sets.length, 0);
  };

  const getExerciseReps = (exerciseData: ExerciseData) => {
    return exerciseData.sets.reduce((total, set) => total + set.reps, 0);
  };

  const getExerciseDuration = (exerciseData: ExerciseData) => {
    return exerciseData.sets.reduce((total, set) => total + set.duration, 0);
  };

  const exercisesWithSets = safeWorkoutData.exercises.filter((ex) => ex.sets.length > 0);

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Spacing.xl,
            paddingBottom: insets.bottom + Spacing.xl,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerSection}>
          <View style={[styles.checkmarkContainer, { backgroundColor: theme.successMuted }]}>
            <Feather name="check" size={32} color={theme.success} />
          </View>
          <ThemedText type="h1" style={styles.greeting}>
            Workout Complete
          </ThemedText>
          <ThemedText type="body" style={{ color: theme.textSecondary }}>
            Great work, {displayName}
          </ThemedText>
          {saveWorkoutMutation.isPending ? (
            <ThemedText type="caption" style={{ color: theme.textTertiary, marginTop: Spacing.xs }}>
              Saving workout...
            </ThemedText>
          ) : saveWorkoutMutation.isSuccess ? (
            <View style={{ alignItems: "center", marginTop: Spacing.xs }}>
              <ThemedText type="caption" style={{ color: theme.success }}>
                Workout saved
              </ThemedText>
              {healthKitStatus === "saving" ? (
                <ThemedText type="caption" style={{ color: theme.textTertiary, marginTop: 2 }}>
                  Syncing to Apple Health...
                </ThemedText>
              ) : healthKitStatus === "success" ? (
                <ThemedText type="caption" style={{ color: theme.success, marginTop: 2 }}>
                  {healthKitMessage}
                </ThemedText>
              ) : healthKitStatus === "error" ? (
                <ThemedText type="caption" style={{ color: theme.warning, marginTop: 2 }}>
                  {healthKitMessage}
                </ThemedText>
              ) : null}
            </View>
          ) : null}
        </View>

        <View style={styles.metricsRow}>
          <SummaryMetric 
            label="TOTAL REPS" 
            value={safeWorkoutData.totalReps} 
            icon="repeat"
            color={theme.primary}
          />
          <SummaryMetric 
            label="DURATION" 
            value={formatDuration(safeWorkoutData.totalDuration)} 
            icon="clock"
            color={theme.success}
          />
        </View>

        <View style={styles.metricsRow}>
          <SummaryMetric 
            label="SETS" 
            value={getTotalSets()} 
            icon="layers"
            color={theme.accent}
          />
          <SummaryMetric 
            label="EXERCISES" 
            value={exercisesWithSets.length} 
            icon="target"
            color={theme.warning}
          />
        </View>

        {exercisesWithSets.length > 0 ? (
          <View style={styles.exercisesSection}>
            <ThemedText type="label" style={{ color: theme.textTertiary, marginBottom: Spacing.md }}>
              BREAKDOWN BY EXERCISE
            </ThemedText>
            {exercisesWithSets.map((exerciseData, idx) => (
              <View
                key={idx}
                style={[styles.exerciseCard, { backgroundColor: theme.backgroundSecondary }]}
              >
                <View style={styles.exerciseHeader}>
                  <View style={{ flex: 1 }}>
                    <ThemedText type="h4">
                      {EXERCISE_LABELS[exerciseData.exercise as Exercise] || exerciseData.exercise}
                    </ThemedText>
                    <ThemedText type="small" style={{ color: theme.textTertiary, marginTop: 2 }}>
                      {formatDuration(getExerciseDuration(exerciseData))} total
                    </ThemedText>
                  </View>
                  <View style={[styles.repsBadge, { backgroundColor: theme.primaryMuted }]}>
                    <ThemedText type="small" style={{ color: theme.primary, fontWeight: "600" }}>
                      {getExerciseReps(exerciseData)} reps
                    </ThemedText>
                  </View>
                </View>
                <View style={styles.setsContainer}>
                  {exerciseData.sets.map((set, setIdx) => (
                    <View 
                      key={setIdx} 
                      style={[styles.setRow, { borderTopColor: theme.borderSubtle }]}
                    >
                      <View style={styles.setLabel}>
                        <View style={[styles.setDot, { backgroundColor: theme.primary }]} />
                        <ThemedText type="small" style={{ color: theme.textSecondary }}>
                          Set {setIdx + 1}
                        </ThemedText>
                      </View>
                      <ThemedText type="body" style={{ fontWeight: "500" }}>
                        {set.reps} reps
                      </ThemedText>
                      <ThemedText type="small" style={{ color: theme.textTertiary }}>
                        {formatDuration(set.duration)}
                      </ThemedText>
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.actionSection}>
          <Pressable 
            onPress={() => navigation.goBack()} 
            style={[styles.doneButton, { backgroundColor: theme.success }]}
          >
            <Feather name="check" size={20} color="#FFFFFF" style={{ marginRight: Spacing.sm }} />
            <ThemedText type="h4" style={{ color: "#FFFFFF", fontWeight: "600" }}>
              Done
            </ThemedText>
          </Pressable>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.lg,
  },
  headerSection: {
    alignItems: "center",
    marginBottom: Spacing.xxl,
  },
  checkmarkContainer: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.lg,
  },
  greeting: {
    marginBottom: Spacing.xs,
    textAlign: "center",
  },
  metricsRow: {
    flexDirection: "row",
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  metricCard: {
    flex: 1,
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    alignItems: "center",
    gap: Spacing.xs,
  },
  metricIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.xs,
  },
  exercisesSection: {
    marginTop: Spacing.xl,
    marginBottom: Spacing.xl,
  },
  exerciseCard: {
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.md,
    overflow: "hidden",
  },
  exerciseHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: Spacing.lg,
  },
  repsBadge: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.full,
  },
  setsContainer: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  setRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
  },
  setLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  setDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  actionSection: {
    gap: Spacing.md,
  },
  doneButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: Spacing.buttonHeight,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.xl,
  },
});
