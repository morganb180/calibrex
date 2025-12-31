import React, { useState, useEffect } from "react";
import { View, StyleSheet, ScrollView, TextInput, Pressable, Switch } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";

import { ThemedView } from "@/components/ThemedView";
import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import {
  getDisplayName,
  setDisplayName,
  getAvatarIndex,
  setAvatarIndex,
  getHapticEnabled,
  setHapticEnabled,
  resetSetCount,
} from "@/lib/storage";

const AVATARS = [
  require("@assets/images/avatars/avatar-curl.png"),
  require("@assets/images/avatars/avatar-squat.png"),
  require("@assets/images/avatars/avatar-press.png"),
];

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { theme, isDark } = useTheme();

  const [displayName, setDisplayNameState] = useState("");
  const [avatarIdx, setAvatarIdx] = useState(0);
  const [hapticEnabled, setHapticEnabledState] = useState(true);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    const name = await getDisplayName();
    const avatar = await getAvatarIndex();
    const haptic = await getHapticEnabled();
    setDisplayNameState(name);
    setAvatarIdx(avatar);
    setHapticEnabledState(haptic);
  };

  const handleNameChange = (text: string) => {
    setDisplayNameState(text);
    setHasChanges(true);
  };

  const handleAvatarSelect = (index: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setAvatarIdx(index);
    setHasChanges(true);
  };

  const handleHapticToggle = (value: boolean) => {
    if (value) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setHapticEnabledState(value);
    setHasChanges(true);
  };

  const handleSave = async () => {
    await setDisplayName(displayName || "Athlete");
    await setAvatarIndex(avatarIdx);
    await setHapticEnabled(hapticEnabled);
    setHasChanges(false);
    navigation.goBack();
  };

  const handleResetStats = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    await resetSetCount();
  };

  useEffect(() => {
    navigation.setOptions({
      headerLeft: () => (
        <Pressable onPress={() => navigation.goBack()}>
          <ThemedText type="body" style={{ color: theme.primary }}>
            Cancel
          </ThemedText>
        </Pressable>
      ),
      headerRight: hasChanges
        ? () => (
            <Pressable onPress={handleSave}>
              <ThemedText type="body" style={{ color: theme.primary, fontWeight: "600" }}>
                Save
              </ThemedText>
            </Pressable>
          )
        : undefined,
    });
  }, [navigation, hasChanges, theme.primary]);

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
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.section}>
          <ThemedText type="label" style={[styles.sectionTitle, { color: theme.textSecondary }]}>
            PROFILE
          </ThemedText>
          <View style={[styles.card, { backgroundColor: theme.backgroundDefault }]}>
            <ThemedText type="body" style={styles.label}>
              Avatar
            </ThemedText>
            <View style={styles.avatarRow}>
              {AVATARS.map((avatar, index) => (
                <Pressable
                  key={index}
                  onPress={() => handleAvatarSelect(index)}
                  style={[
                    styles.avatarOption,
                    {
                      backgroundColor: theme.backgroundSecondary,
                      borderColor: avatarIdx === index ? theme.primary : "transparent",
                    },
                  ]}
                >
                  <Image source={avatar} style={styles.avatarImage} contentFit="cover" />
                </Pressable>
              ))}
            </View>
            <View style={[styles.divider, { backgroundColor: theme.border }]} />
            <ThemedText type="body" style={styles.label}>
              Display Name
            </ThemedText>
            <TextInput
              value={displayName}
              onChangeText={handleNameChange}
              placeholder="Enter your name"
              placeholderTextColor={theme.textSecondary}
              style={[
                styles.input,
                {
                  backgroundColor: theme.backgroundSecondary,
                  color: theme.text,
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText type="label" style={[styles.sectionTitle, { color: theme.textSecondary }]}>
            PREFERENCES
          </ThemedText>
          <View style={[styles.card, { backgroundColor: theme.backgroundDefault }]}>
            <View style={styles.settingRow}>
              <ThemedText type="body">Haptic Feedback</ThemedText>
              <Switch
                value={hapticEnabled}
                onValueChange={handleHapticToggle}
                trackColor={{ false: theme.backgroundTertiary, true: theme.primary }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText type="label" style={[styles.sectionTitle, { color: theme.textSecondary }]}>
            DATA
          </ThemedText>
          <View style={[styles.card, { backgroundColor: theme.backgroundDefault }]}>
            <Pressable onPress={handleResetStats} style={styles.settingRow}>
              <ThemedText type="body" style={{ color: theme.destructive }}>
                Reset Workout Stats
              </ThemedText>
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText type="label" style={[styles.sectionTitle, { color: theme.textSecondary }]}>
            ABOUT
          </ThemedText>
          <View style={[styles.card, { backgroundColor: theme.backgroundDefault }]}>
            <View style={styles.settingRow}>
              <ThemedText type="body">Version</ThemedText>
              <ThemedText type="body" style={{ color: theme.textSecondary }}>
                1.0.0
              </ThemedText>
            </View>
          </View>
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
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    marginBottom: Spacing.sm,
    marginLeft: Spacing.xs,
  },
  card: {
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
  },
  label: {
    marginBottom: Spacing.sm,
    fontWeight: "500",
  },
  avatarRow: {
    flexDirection: "row",
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  avatarOption: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  divider: {
    height: 1,
    marginVertical: Spacing.lg,
  },
  input: {
    height: 48,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.lg,
    fontSize: 16,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 44,
  },
});
