import React, { useEffect } from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { Feather } from "@expo/vector-icons";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  Easing,
  cancelAnimation,
} from "react-native-reanimated";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import type { BLEState } from "@/lib/bleManager";

export type ConnectionState = "disconnected" | "connecting" | "connected" | "streaming" | "recovering";

export function bleStateToConnectionState(bleState: BLEState): ConnectionState {
  switch (bleState) {
    case "Disconnected":
      return "disconnected";
    case "Connecting":
      return "connecting";
    case "ConnectedIdle":
      return "connected";
    case "Streaming":
      return "streaming";
    case "Recovering":
      return "recovering";
    default:
      return "disconnected";
  }
}

interface ConnectionStatusProps {
  state: ConnectionState;
  batteryLevel?: number;
  onPress?: () => void;
}

export function ConnectionStatus({ state, batteryLevel, onPress }: ConnectionStatusProps) {
  const { theme } = useTheme();
  const rotation = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (state === "connecting" || state === "recovering") {
      rotation.value = withRepeat(
        withTiming(360, { duration: 2000, easing: Easing.linear }),
        -1,
        false
      );
      opacity.value = withRepeat(
        withTiming(0.5, { duration: 800, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      );
    } else {
      cancelAnimation(rotation);
      cancelAnimation(opacity);
      rotation.value = 0;
      opacity.value = 1;
    }
  }, [state]);

  const animatedIconStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
    opacity: opacity.value,
  }));

  const getStatusText = () => {
    switch (state) {
      case "disconnected":
        return "Disconnected";
      case "connecting":
        return "Connecting...";
      case "connected":
        return "Ready to Stream";
      case "streaming":
        return "Streaming";
      case "recovering":
        return "Reconnecting...";
    }
  };

  const getStatusColor = () => {
    switch (state) {
      case "disconnected":
        return theme.textTertiary;
      case "connecting":
      case "recovering":
        return theme.primary;
      case "connected":
        return theme.success;
      case "streaming":
        return theme.success;
    }
  };

  const getIconName = (): React.ComponentProps<typeof Feather>["name"] => {
    switch (state) {
      case "streaming":
        return "activity";
      case "connected":
        return "check-circle";
      case "recovering":
        return "refresh-cw";
      default:
        return "bluetooth";
    }
  };

  const content = (
    <>
      <View style={styles.leftContent}>
        <Animated.View style={animatedIconStyle}>
          <Feather name={getIconName()} size={18} color={getStatusColor()} />
        </Animated.View>
        <ThemedText type="small" style={{ color: getStatusColor() }}>
          {getStatusText()}
        </ThemedText>
      </View>
      {state === "connected" && batteryLevel !== undefined ? (
        <View style={[styles.batteryContainer, { backgroundColor: theme.backgroundTertiary }]}>
          <Feather name="battery" size={14} color={theme.textSecondary} />
          <ThemedText type="caption" style={{ color: theme.textSecondary }}>
            {batteryLevel}%
          </ThemedText>
        </View>
      ) : state === "disconnected" && onPress ? (
        <View style={styles.tapHint}>
          <ThemedText type="caption" style={{ color: theme.primary }}>
            Tap to connect
          </ThemedText>
          <Feather name="chevron-right" size={14} color={theme.primary} />
        </View>
      ) : null}
    </>
  );

  if (state === "disconnected" && onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.container,
          { 
            backgroundColor: theme.backgroundSecondary, 
            borderColor: theme.primary,
            opacity: pressed ? 0.7 : 1 
          },
        ]}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundSecondary, borderColor: theme.borderSubtle }]}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  leftContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  batteryContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.xs,
  },
  tapHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
});
