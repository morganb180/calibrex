import React from "react";
import { View, StyleSheet, FlatList, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useQuery } from "@tanstack/react-query";
import { Feather } from "@expo/vector-icons";

import { ThemedView } from "@/components/ThemedView";
import { ThemedText } from "@/components/ThemedText";
import { Card } from "@/components/Card";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { EXERCISE_LABELS, Exercise } from "@/lib/repCounter";

interface ExerciseDataFromAPI {
  exercise: Exercise;
  sets: Array<{
    reps: number;
    duration: number;
    timestamp: number;
  }>;
}

interface WorkoutFromAPI {
  id: string;
  startTime: string;
  endTime: string;
  totalReps: number;
  totalDuration: number;
  totalSets: number;
  exercises: ExerciseDataFromAPI[];
  createdAt: string;
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) {
    return "Today";
  } else if (diffDays === 1) {
    return "Yesterday";
  } else if (diffDays < 7) {
    return date.toLocaleDateString("en-US", { weekday: "long" });
  } else {
    return date.toLocaleDateString("en-US", { 
      month: "short", 
      day: "numeric",
      year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined
    });
  }
}

function formatTime(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleTimeString("en-US", { 
    hour: "numeric", 
    minute: "2-digit",
    hour12: true 
  });
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) {
    return `${secs}s`;
  }
  return `${mins}m ${secs}s`;
}

function getExerciseSummary(exercises: ExerciseDataFromAPI[]): string {
  if (!exercises || exercises.length === 0) return "No exercises";
  
  const exerciseNames = exercises
    .filter(e => e.exercise !== "auto")
    .map(e => EXERCISE_LABELS[e.exercise] || e.exercise);
  
  if (exerciseNames.length === 0) {
    return "Mixed exercises";
  }
  
  if (exerciseNames.length === 1) {
    return exerciseNames[0];
  }
  
  if (exerciseNames.length === 2) {
    return exerciseNames.join(" & ");
  }
  
  return `${exerciseNames[0]} + ${exerciseNames.length - 1} more`;
}

function WorkoutCard({ workout }: { workout: WorkoutFromAPI }) {
  const { theme } = useTheme();

  return (
    <Card style={styles.card}>
      <View style={styles.cardHeader}>
        <View>
          <ThemedText type="h4" style={{ color: theme.text }}>
            {formatDate(workout.startTime)}
          </ThemedText>
          <ThemedText type="caption" style={{ color: theme.textTertiary }}>
            {formatTime(workout.startTime)}
          </ThemedText>
        </View>
        <View style={[styles.durationBadge, { backgroundColor: theme.primary + "20" }]}>
          <Feather name="clock" size={12} color={theme.primary} />
          <ThemedText type="small" style={{ color: theme.primary, marginLeft: 4 }}>
            {formatDuration(workout.totalDuration)}
          </ThemedText>
        </View>
      </View>
      
      <View style={styles.cardContent}>
        <ThemedText type="body" style={{ color: theme.textSecondary, marginBottom: Spacing.md }}>
          {getExerciseSummary(workout.exercises)}
        </ThemedText>
        
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <View style={[styles.statIcon, { backgroundColor: theme.success + "20" }]}>
              <Feather name="repeat" size={14} color={theme.success} />
            </View>
            <View>
              <ThemedText type="h4" style={{ color: theme.text }}>
                {workout.totalReps}
              </ThemedText>
              <ThemedText type="caption" style={{ color: theme.textTertiary }}>
                reps
              </ThemedText>
            </View>
          </View>
          
          <View style={styles.statItem}>
            <View style={[styles.statIcon, { backgroundColor: theme.accent + "20" }]}>
              <Feather name="layers" size={14} color={theme.accent} />
            </View>
            <View>
              <ThemedText type="h4" style={{ color: theme.text }}>
                {workout.totalSets}
              </ThemedText>
              <ThemedText type="caption" style={{ color: theme.textTertiary }}>
                sets
              </ThemedText>
            </View>
          </View>
        </View>
      </View>
    </Card>
  );
}

function EmptyState() {
  const { theme } = useTheme();
  
  return (
    <View style={styles.emptyContainer}>
      <View style={[styles.emptyIcon, { backgroundColor: theme.backgroundSecondary }]}>
        <Feather name="activity" size={40} color={theme.textTertiary} />
      </View>
      <ThemedText type="h3" style={{ color: theme.text, marginTop: Spacing.lg }}>
        No workouts yet
      </ThemedText>
      <ThemedText type="body" style={{ color: theme.textSecondary, textAlign: "center", marginTop: Spacing.sm }}>
        Complete your first workout to see it here
      </ThemedText>
    </View>
  );
}

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { theme } = useTheme();

  const { data: workouts, isLoading, error, refetch } = useQuery<WorkoutFromAPI[]>({
    queryKey: ["/api/workouts"],
  });

  const renderItem = ({ item }: { item: WorkoutFromAPI }) => (
    <WorkoutCard workout={item} />
  );

  return (
    <ThemedView style={styles.container}>
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ThemedText type="body" style={{ color: theme.textSecondary }}>
            Loading workouts...
          </ThemedText>
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <Feather name="alert-circle" size={24} color={theme.destructive} />
          <ThemedText type="body" style={{ color: theme.destructive, marginTop: Spacing.sm }}>
            Failed to load workouts
          </ThemedText>
          <Pressable 
            style={[styles.retryButton, { backgroundColor: theme.primary }]}
            onPress={() => refetch()}
          >
            <ThemedText type="body" style={{ color: "#fff" }}>
              Retry
            </ThemedText>
          </Pressable>
        </View>
      ) : !workouts || workouts.length === 0 ? (
        <EmptyState />
      ) : (
        <FlatList
          data={workouts}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            paddingTop: headerHeight + Spacing.lg,
            paddingBottom: insets.bottom + Spacing.xl,
            paddingHorizontal: Spacing.lg,
          }}
          showsVerticalScrollIndicator={false}
          ItemSeparatorComponent={() => <View style={{ height: Spacing.md }} />}
        />
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  errorContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.xl,
  },
  retryButton: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  emptyContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.xl,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    padding: Spacing.lg,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: Spacing.md,
  },
  durationBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
  },
  cardContent: {
    borderTopWidth: 1,
    borderTopColor: "rgba(128, 128, 128, 0.1)",
    paddingTop: Spacing.md,
  },
  statsRow: {
    flexDirection: "row",
    gap: Spacing.xl,
  },
  statItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});
