import React, { useState } from "react";
import { View, StyleSheet, Pressable, Modal, ScrollView } from "react-native";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { ThemedView } from "@/components/ThemedView";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import { Exercise, EXERCISE_LABELS, EXERCISES } from "@/lib/repCounter";

interface ExercisePickerProps {
  selectedExercise: Exercise;
  onSelectExercise: (exercise: Exercise) => void;
}

export function ExercisePicker({
  selectedExercise,
  onSelectExercise,
}: ExercisePickerProps) {
  const { theme } = useTheme();
  const [showModal, setShowModal] = useState(false);
  const [showInfo, setShowInfo] = useState(false);

  const handleSelect = (exercise: Exercise) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSelectExercise(exercise);
    setShowModal(false);
  };

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Pressable
          onPress={() => setShowModal(true)}
          style={[
            styles.pickerButton,
            { backgroundColor: theme.backgroundSecondary, borderColor: theme.borderSubtle },
          ]}
        >
          <View style={styles.pickerContent}>
            <ThemedText type="caption" style={{ color: theme.textTertiary }}>
              EXERCISE
            </ThemedText>
            <ThemedText type="h4">
              {EXERCISE_LABELS[selectedExercise]}
            </ThemedText>
          </View>
          <View style={[styles.chevronContainer, { backgroundColor: theme.backgroundTertiary }]}>
            <Feather name="chevron-down" size={18} color={theme.textSecondary} />
          </View>
        </Pressable>
      </View>

      <Modal
        visible={showModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowModal(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowModal(false)}
        >
          <View style={[styles.modalContent, { backgroundColor: theme.backgroundDefault }]}>
            <View style={styles.modalHeader}>
              <ThemedText type="h3">
                Select Exercise
              </ThemedText>
              <Pressable
                onPress={() => setShowInfo(true)}
                style={[styles.infoButtonSmall, { backgroundColor: theme.backgroundSecondary }]}
              >
                <Feather name="info" size={16} color={theme.primary} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {EXERCISES.map((exercise) => (
                <Pressable
                  key={exercise}
                  onPress={() => handleSelect(exercise)}
                  style={[
                    styles.exerciseOption,
                    { backgroundColor: theme.backgroundSecondary },
                    selectedExercise === exercise && {
                      backgroundColor: theme.primaryMuted,
                      borderColor: theme.primary,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <ThemedText
                    type="body"
                    style={[
                      styles.optionText,
                      selectedExercise === exercise && { color: theme.primary },
                    ]}
                  >
                    {EXERCISE_LABELS[exercise]}
                  </ThemedText>
                  {selectedExercise === exercise ? (
                    <Feather name="check" size={18} color={theme.primary} />
                  ) : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      <Modal
        visible={showInfo}
        transparent
        animationType="fade"
        onRequestClose={() => setShowInfo(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setShowInfo(false)}
        >
          <View style={[styles.infoModalContent, { backgroundColor: theme.backgroundDefault }]}>
            <View style={[styles.infoIcon, { backgroundColor: theme.primaryMuted }]}>
              <Feather name="cpu" size={24} color={theme.primary} />
            </View>
            <ThemedText type="h3" style={styles.infoTitle}>
              Exercise Detection
            </ThemedText>
            <ThemedText type="body" style={{ color: theme.textSecondary, textAlign: "center" }}>
              Auto mode works for any exercise by monitoring all movement axes. Select a specific exercise for more accurate rep counting tuned to that movement pattern.
            </ThemedText>
            <Pressable
              onPress={() => setShowInfo(false)}
              style={[styles.closeButton, { backgroundColor: theme.primary }]}
            >
              <ThemedText type="h4" style={{ color: "#000000" }}>
                Got it
              </ThemedText>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  pickerButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: Spacing.lg,
    paddingRight: Spacing.sm,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  pickerContent: {
    gap: Spacing.xs,
  },
  chevronContainer: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.xs,
    alignItems: "center",
    justifyContent: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.xl,
  },
  modalContent: {
    width: "100%",
    maxHeight: 450,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.lg,
  },
  infoButtonSmall: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.xs,
    alignItems: "center",
    justifyContent: "center",
  },
  exerciseOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.md,
    marginBottom: Spacing.sm,
  },
  optionText: {
    fontWeight: "500",
  },
  infoModalContent: {
    width: "100%",
    borderRadius: BorderRadius.lg,
    padding: Spacing.xxl,
    alignItems: "center",
  },
  infoIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: Spacing.lg,
  },
  infoTitle: {
    marginBottom: Spacing.md,
  },
  closeButton: {
    marginTop: Spacing.xl,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xxl,
    borderRadius: BorderRadius.md,
    alignItems: "center",
  },
});
