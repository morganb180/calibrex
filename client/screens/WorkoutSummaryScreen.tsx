import React, { useState, useEffect } from "react";
import { View, StyleSheet, ScrollView, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Image } from "expo-image";
import { Feather } from "@expo/vector-icons";

import { ThemedView } from "@/components/ThemedView";
import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { RootStackParamList } from "@/navigation/RootStackNavigator";
import { EXERCISE_LABELS, Exercise } from "@/lib/repCounter";
import { getDisplayName, getAvatarIndex, ExerciseData } from "@/lib/storage";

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

export default function WorkoutSummaryScreen({ route }: Props) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { theme } = useTheme();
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

  useEffect(() => {
    loadUserInfo();
  }, []);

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
        scrollIndicatorInsets={{ bottom: insets.bottom }}
      >
        <View style={styles.headerSection}>
          <View style={[styles.avatarContainer, { backgroundColor: theme.backgroundSecondary }]}>
            <Image source={AVATARS[avatarIdx]} style={styles.avatar} contentFit="cover" />
          </View>
          <ThemedText type="h2" style={styles.greeting}>
            Great work, {displayName}!
          </ThemedText>
          <ThemedText type="body" style={{ color: theme.textSecondary }}>
            Workout Complete
          </ThemedText>
        </View>

        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { backgroundColor: theme.backgroundDefault }]}>
            <View style={[styles.statIconContainer, { backgroundColor: theme.success + "20" }]}>
              <Feather name="repeat" size={24} color={theme.success} />
            </View>
            <ThemedText type="h1" style={styles.statNumber}>
              {safeWorkoutData.totalReps}
            </ThemedText>
            <ThemedText type="small" style={{ color: theme.textSecondary }}>
              Total Reps
            </ThemedText>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.backgroundDefault }]}>
            <View style={[styles.statIconContainer, { backgroundColor: theme.primary + "20" }]}>
              <Feather name="clock" size={24} color={theme.primary} />
            </View>
            <ThemedText type="h1" style={styles.statNumber}>
              {formatDuration(safeWorkoutData.totalDuration)}
            </ThemedText>
            <ThemedText type="small" style={{ color: theme.textSecondary }}>
              Duration
            </ThemedText>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.backgroundDefault }]}>
            <View style={[styles.statIconContainer, { backgroundColor: theme.primary + "20" }]}>
              <Feather name="layers" size={24} color={theme.primary} />
            </View>
            <ThemedText type="h1" style={styles.statNumber}>
              {getTotalSets()}
            </ThemedText>
            <ThemedText type="small" style={{ color: theme.textSecondary }}>
              Total Sets
            </ThemedText>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.backgroundDefault }]}>
            <View style={[styles.statIconContainer, { backgroundColor: theme.success + "20" }]}>
              <Feather name="target" size={24} color={theme.success} />
            </View>
            <ThemedText type="h1" style={styles.statNumber}>
              {exercisesWithSets.length}
            </ThemedText>
            <ThemedText type="small" style={{ color: theme.textSecondary }}>
              Exercises
            </ThemedText>
          </View>
        </View>

        {exercisesWithSets.length > 0 ? (
          <View style={styles.exercisesSection}>
            <ThemedText type="h4" style={styles.sectionTitle}>
              Exercise Breakdown
            </ThemedText>
            {exercisesWithSets.map((exerciseData, idx) => (
              <View
                key={idx}
                style={[styles.exerciseCard, { backgroundColor: theme.backgroundDefault }]}
              >
                <View style={styles.exerciseHeader}>
                  <ThemedText type="body" style={{ fontWeight: "600" }}>
                    {EXERCISE_LABELS[exerciseData.exercise as Exercise] || exerciseData.exercise}
                  </ThemedText>
                  <ThemedText type="body" style={{ color: theme.primary, fontWeight: "600" }}>
                    {getExerciseReps(exerciseData)} reps
                  </ThemedText>
                </View>
                <View style={styles.setsContainer}>
                  {exerciseData.sets.map((set, setIdx) => (
                    <View key={setIdx} style={styles.setRow}>
                      <ThemedText type="small" style={{ color: theme.textSecondary }}>
                        Set {setIdx + 1}
                      </ThemedText>
                      <ThemedText type="small">
                        {set.reps} reps
                      </ThemedText>
                      <ThemedText type="small" style={{ color: theme.textSecondary }}>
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
          <Button onPress={() => navigation.goBack()} style={styles.primaryButton}>
            Done
          </Button>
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
  avatarContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    overflow: "hidden",
    marginBottom: Spacing.lg,
  },
  avatar: {
    width: "100%",
    height: "100%",
  },
  greeting: {
    marginBottom: Spacing.xs,
    textAlign: "center",
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.md,
    marginBottom: Spacing.xxl,
  },
  statCard: {
    width: "47%",
    padding: Spacing.lg,
    borderRadius: BorderRadius.md,
    alignItems: "center",
  },
  statIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.sm,
  },
  statNumber: {
    marginBottom: Spacing.xs,
  },
  exercisesSection: {
    marginBottom: Spacing.xxl,
  },
  sectionTitle: {
    marginBottom: Spacing.md,
  },
  exerciseCard: {
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
  },
  exerciseHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.sm,
  },
  setsContainer: {
    gap: Spacing.xs,
  },
  setRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: Spacing.xs,
  },
  actionSection: {
    gap: Spacing.md,
  },
  primaryButton: {
    width: "100%",
  },
});
