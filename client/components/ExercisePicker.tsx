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
  const { theme, isDark } = useTheme();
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
            { backgroundColor: theme.backgroundDefault, borderColor: theme.border },
          ]}
        >
          <ThemedText type="body" style={{ fontWeight: "500" }}>
            {EXERCISE_LABELS[selectedExercise]}
          </ThemedText>
          <Feather name="chevron-down" size={20} color={theme.textSecondary} />
        </Pressable>
        <Pressable
          onPress={() => setShowInfo(true)}
          style={[styles.infoButton, { backgroundColor: theme.backgroundDefault }]}
        >
          <Feather name="info" size={20} color={theme.primary} />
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
          <ThemedView style={styles.modalContent}>
            <ThemedText type="h4" style={styles.modalTitle}>
              Select Exercise
            </ThemedText>
            <ScrollView>
              {EXERCISES.map((exercise) => (
                <Pressable
                  key={exercise}
                  onPress={() => handleSelect(exercise)}
                  style={[
                    styles.exerciseOption,
                    selectedExercise === exercise && {
                      backgroundColor: theme.primary + "20",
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
                    <Feather name="check" size={20} color={theme.primary} />
                  ) : null}
                </Pressable>
              ))}
            </ScrollView>
          </ThemedView>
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
          <ThemedView style={styles.infoModalContent}>
            <ThemedText type="h4" style={styles.modalTitle}>
              Exercise Selection
            </ThemedText>
            <ThemedText type="body" style={{ color: theme.textSecondary }}>
              Auto mode works for any exercise by monitoring all movement axes. Select a specific exercise for more accurate rep counting.
            </ThemedText>
            <Pressable
              onPress={() => setShowInfo(false)}
              style={[styles.closeButton, { backgroundColor: theme.primary }]}
            >
              <ThemedText type="body" style={{ color: "#FFFFFF", fontWeight: "600" }}>
                Got it
              </ThemedText>
            </Pressable>
          </ThemedView>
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
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  infoButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: BorderRadius.md,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.xl,
  },
  modalContent: {
    width: "100%",
    maxHeight: 400,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
  },
  modalTitle: {
    marginBottom: Spacing.lg,
  },
  exerciseOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.sm,
  },
  optionText: {
    fontWeight: "500",
  },
  infoModalContent: {
    width: "100%",
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
  },
  closeButton: {
    marginTop: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.sm,
    alignItems: "center",
  },
});
