import React, { useEffect } from "react";
import { View, StyleSheet } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withRepeat,
  withTiming,
  Easing,
} from "react-native-reanimated";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius, Typography } from "@/constants/theme";

interface RepCounterProps {
  count: number;
  isSetActive: boolean;
}

export function RepCounter({ count, isSetActive }: RepCounterProps) {
  const { theme } = useTheme();
  const scale = useSharedValue(1);
  const glowOpacity = useSharedValue(0.4);

  useEffect(() => {
    scale.value = withSpring(1.1, { damping: 10, stiffness: 200 });
    setTimeout(() => {
      scale.value = withSpring(1, { damping: 15, stiffness: 150 });
    }, 100);
  }, [count]);

  useEffect(() => {
    if (isSetActive) {
      glowOpacity.value = withRepeat(
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      );
    } else {
      glowOpacity.value = 0.4;
    }
  }, [isSetActive]);

  const animatedCountStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const animatedGlowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.counterContainer, animatedCountStyle]}>
        <ThemedText
          style={[
            styles.counter,
            { color: isSetActive ? theme.success : theme.text },
          ]}
        >
          {count}
        </ThemedText>
      </Animated.View>
      <ThemedText type="label" style={[styles.label, { color: theme.textSecondary }]}>
        REPS
      </ThemedText>
      {isSetActive ? (
        <Animated.View
          style={[
            styles.setIndicator,
            { backgroundColor: theme.success },
            animatedGlowStyle,
          ]}
        >
          <ThemedText type="small" style={styles.setIndicatorText}>
            SET IN PROGRESS
          </ThemedText>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  counterContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  counter: {
    fontSize: Typography.huge.fontSize,
    fontWeight: Typography.huge.fontWeight,
  },
  label: {
    marginTop: -Spacing.sm,
  },
  setIndicator: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  setIndicatorText: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
});
