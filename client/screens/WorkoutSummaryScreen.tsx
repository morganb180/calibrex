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
import { getDisplayName, getAvatarIndex } from "@/lib/storage";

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
  const { totalReps, setNumber, duration, exerciseName } = route.params;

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

  const handleNewSet = () => {
    navigation.goBack();
  };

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
            {EXERCISE_LABELS[exerciseName as Exercise] || exerciseName}
          </ThemedText>
        </View>

        <View style={styles.statsGrid}>
          <View style={[styles.statCard, { backgroundColor: theme.backgroundDefault }]}>
            <View style={[styles.statIconContainer, { backgroundColor: theme.success + "20" }]}>
              <Feather name="repeat" size={24} color={theme.success} />
            </View>
            <ThemedText type="h1" style={styles.statNumber}>
              {totalReps}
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
              {formatDuration(duration)}
            </ThemedText>
            <ThemedText type="small" style={{ color: theme.textSecondary }}>
              Duration
            </ThemedText>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.backgroundDefault }]}>
            <View style={[styles.statIconContainer, { backgroundColor: theme.primary + "20" }]}>
              <Feather name="activity" size={24} color={theme.primary} />
            </View>
            <ThemedText type="h1" style={styles.statNumber}>
              --
            </ThemedText>
            <ThemedText type="small" style={{ color: theme.textSecondary }}>
              Avg Tempo
            </ThemedText>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.backgroundDefault }]}>
            <View style={[styles.statIconContainer, { backgroundColor: theme.success + "20" }]}>
              <Feather name="hash" size={24} color={theme.success} />
            </View>
            <ThemedText type="h1" style={styles.statNumber}>
              {setNumber}
            </ThemedText>
            <ThemedText type="small" style={{ color: theme.textSecondary }}>
              Set Number
            </ThemedText>
          </View>
        </View>

        <View style={styles.actionSection}>
          <Button onPress={handleNewSet} style={styles.primaryButton}>
            Start New Set
          </Button>
          <Button
            onPress={() => navigation.goBack()}
            variant="secondary"
            style={styles.secondaryButton}
          >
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
  actionSection: {
    gap: Spacing.md,
  },
  primaryButton: {
    width: "100%",
  },
  secondaryButton: {
    width: "100%",
  },
});
