import React, { useEffect } from "react";
import { View, StyleSheet } from "react-native";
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

export type ConnectionState = "disconnected" | "connecting" | "connected";

interface ConnectionStatusProps {
  state: ConnectionState;
  batteryLevel?: number;
}

export function ConnectionStatus({ state, batteryLevel }: ConnectionStatusProps) {
  const { theme } = useTheme();
  const rotation = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (state === "connecting") {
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
        return "Connected to Calibrex";
    }
  };

  const getStatusColor = () => {
    switch (state) {
      case "disconnected":
        return theme.textSecondary;
      case "connecting":
        return theme.primary;
      case "connected":
        return theme.success;
    }
  };

  const getIconName = (): React.ComponentProps<typeof Feather>["name"] => {
    switch (state) {
      case "connected":
        return "check-circle";
      default:
        return "bluetooth";
    }
  };

  const getBatteryIcon = (): React.ComponentProps<typeof Feather>["name"] => {
    if (!batteryLevel) return "battery";
    if (batteryLevel > 80) return "battery";
    if (batteryLevel > 50) return "battery";
    if (batteryLevel > 20) return "battery";
    return "battery";
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundDefault, borderColor: theme.border }]}>
      <View style={styles.leftContent}>
        <Animated.View style={animatedIconStyle}>
          <Feather name={getIconName()} size={20} color={getStatusColor()} />
        </Animated.View>
        <ThemedText type="body" style={[styles.statusText, { color: getStatusColor() }]}>
          {getStatusText()}
        </ThemedText>
      </View>
      {state === "connected" && batteryLevel !== undefined ? (
        <View style={styles.batteryContainer}>
          <Feather name={getBatteryIcon()} size={18} color={theme.textSecondary} />
          <ThemedText type="small" style={{ color: theme.textSecondary }}>
            {batteryLevel}%
          </ThemedText>
        </View>
      ) : null}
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
  statusText: {
    fontWeight: "500",
  },
  batteryContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
});
