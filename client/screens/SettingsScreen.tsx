import React, { useState, useEffect } from "react";
import { View, StyleSheet, ScrollView, TextInput, Pressable, Switch, Platform, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { useNavigation } from "@react-navigation/native";
import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";

import { ThemedView } from "@/components/ThemedView";
import { ThemedText } from "@/components/ThemedText";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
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
  getHealthSyncEnabled,
  setHealthSyncEnabled,
} from "@/lib/storage";
import {
  isHealthKitAvailable,
  requestHealthKitAuthorization,
} from "@/lib/healthKit";

const AVATARS = [
  require("@assets/images/avatars/avatar-curl.png"),
  require("@assets/images/avatars/avatar-squat.png"),
  require("@assets/images/avatars/avatar-press.png"),
];

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const navigation = useNavigation();
  const { theme } = useTheme();

  const [displayName, setDisplayNameState] = useState("");
  const [avatarIdx, setAvatarIdx] = useState(0);
  const [hapticEnabled, setHapticEnabledState] = useState(true);
  const [healthSyncEnabled, setHealthSyncEnabledState] = useState(false);
  const [healthKitAvailable, setHealthKitAvailable] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    const name = await getDisplayName();
    const avatar = await getAvatarIndex();
    const haptic = await getHapticEnabled();
    const healthSync = await getHealthSyncEnabled();
    setDisplayNameState(name);
    setAvatarIdx(avatar);
    setHapticEnabledState(haptic);
    setHealthSyncEnabledState(healthSync);
    setHealthKitAvailable(isHealthKitAvailable());
  };

  const handleNameChange = async (text: string) => {
    setDisplayNameState(text);
    await setDisplayName(text || "Athlete");
  };

  const handleAvatarSelect = async (index: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setAvatarIdx(index);
    await setAvatarIndex(index);
  };

  const handleHapticToggle = async (value: boolean) => {
    if (value) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setHapticEnabledState(value);
    await setHapticEnabled(value);
  };

  const handleResetStats = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    await resetSetCount();
  };

  const handleHealthSyncToggle = async (value: boolean) => {
    if (value) {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const authStatus = await requestHealthKitAuthorization();
        if (authStatus.isAuthorized) {
          setHealthSyncEnabledState(true);
          await setHealthSyncEnabled(true);
        } else {
          Alert.alert(
            "Apple Health Access",
            authStatus.error || "Unable to access Apple Health. Please enable access in Settings.",
            [{ text: "OK" }]
          );
          setHealthSyncEnabledState(false);
          await setHealthSyncEnabled(false);
        }
      } catch (error) {
        console.error("HealthKit authorization error:", error);
        Alert.alert(
          "Apple Health Error",
          "Failed to connect to Apple Health. Please try again.",
          [{ text: "OK" }]
        );
        setHealthSyncEnabledState(false);
        await setHealthSyncEnabled(false);
      }
    } else {
      setHealthSyncEnabledState(false);
      await setHealthSyncEnabled(false);
    }
  };

  useEffect(() => {
    navigation.setOptions({
      headerLeft: () => (
        <Pressable onPress={() => navigation.goBack()}>
          <ThemedText type="body" style={{ color: theme.primary }}>
            Done
          </ThemedText>
        </Pressable>
      ),
    });
  }, [navigation, theme.primary]);

  return (
    <ThemedView style={styles.container}>
      <KeyboardAwareScrollViewCompat
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: headerHeight + Spacing.lg,
            paddingBottom: insets.bottom + Spacing.xl,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.section}>
          <ThemedText type="label" style={[styles.sectionTitle, { color: theme.textTertiary }]}>
            PROFILE
          </ThemedText>
          <View style={[styles.card, { backgroundColor: theme.backgroundSecondary }]}>
            <ThemedText type="small" style={[styles.label, { color: theme.textSecondary }]}>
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
                      backgroundColor: theme.backgroundTertiary,
                      borderColor: avatarIdx === index ? theme.primary : theme.borderSubtle,
                    },
                  ]}
                >
                  <Image source={avatar} style={styles.avatarImage} contentFit="cover" />
                  {avatarIdx === index ? (
                    <View style={[styles.avatarCheck, { backgroundColor: theme.primary }]}>
                      <Feather name="check" size={12} color="#000000" />
                    </View>
                  ) : null}
                </Pressable>
              ))}
            </View>
            <View style={[styles.divider, { backgroundColor: theme.borderSubtle }]} />
            <ThemedText type="small" style={[styles.label, { color: theme.textSecondary }]}>
              Display Name
            </ThemedText>
            <TextInput
              value={displayName}
              onChangeText={handleNameChange}
              placeholder="Enter your name"
              placeholderTextColor={theme.textTertiary}
              style={[
                styles.input,
                {
                  backgroundColor: theme.backgroundTertiary,
                  color: theme.text,
                  borderColor: theme.borderSubtle,
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText type="label" style={[styles.sectionTitle, { color: theme.textTertiary }]}>
            PREFERENCES
          </ThemedText>
          <View style={[styles.card, { backgroundColor: theme.backgroundSecondary }]}>
            <View style={styles.settingRow}>
              <View style={styles.settingLabel}>
                <ThemedText type="body">Haptic Feedback</ThemedText>
                <ThemedText type="caption" style={{ color: theme.textTertiary }}>
                  Vibrate on rep count
                </ThemedText>
              </View>
              <Switch
                value={hapticEnabled}
                onValueChange={handleHapticToggle}
                trackColor={{ false: theme.backgroundTertiary, true: theme.primary }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        </View>

        {Platform.OS === "ios" && healthKitAvailable ? (
          <View style={styles.section}>
            <ThemedText type="label" style={[styles.sectionTitle, { color: theme.textTertiary }]}>
              APPLE HEALTH
            </ThemedText>
            <View style={[styles.card, { backgroundColor: theme.backgroundSecondary }]}>
              <View style={styles.settingRow}>
                <View style={styles.settingLabel}>
                  <ThemedText type="body">Sync Workouts</ThemedText>
                  <ThemedText type="caption" style={{ color: theme.textTertiary }}>
                    Save completed workouts to Apple Health
                  </ThemedText>
                </View>
                <Switch
                  value={healthSyncEnabled}
                  onValueChange={handleHealthSyncToggle}
                  trackColor={{ false: theme.backgroundTertiary, true: theme.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <ThemedText type="label" style={[styles.sectionTitle, { color: theme.textTertiary }]}>
            DATA
          </ThemedText>
          <Pressable 
            onPress={handleResetStats} 
            style={[styles.card, { backgroundColor: theme.backgroundSecondary }]}
          >
            <View style={styles.settingRow}>
              <View style={styles.settingLabel}>
                <ThemedText type="body" style={{ color: theme.destructive }}>
                  Reset Workout Stats
                </ThemedText>
                <ThemedText type="caption" style={{ color: theme.textTertiary }}>
                  Clear all saved workout data
                </ThemedText>
              </View>
              <Feather name="trash-2" size={18} color={theme.destructive} />
            </View>
          </Pressable>
        </View>

        <View style={styles.section}>
          <ThemedText type="label" style={[styles.sectionTitle, { color: theme.textTertiary }]}>
            ABOUT
          </ThemedText>
          <View style={[styles.card, { backgroundColor: theme.backgroundSecondary }]}>
            <View style={styles.settingRow}>
              <ThemedText type="body">Version</ThemedText>
              <ThemedText type="body" style={{ color: theme.textTertiary }}>
                1.0.0
              </ThemedText>
            </View>
          </View>
        </View>
      </KeyboardAwareScrollViewCompat>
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
    borderWidth: 2,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  avatarCheck: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  divider: {
    height: 1,
    marginVertical: Spacing.lg,
  },
  input: {
    height: 52,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.lg,
    fontSize: 16,
    borderWidth: 1,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 44,
  },
  settingLabel: {
    flex: 1,
    gap: Spacing.xs,
  },
});
