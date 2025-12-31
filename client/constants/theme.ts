import { Platform } from "react-native";

export const Colors = {
  dark: {
    text: "#FFFFFF",
    textSecondary: "#9CA3AF",
    textTertiary: "#6B7280",
    buttonText: "#FFFFFF",
    tabIconDefault: "#6B7280",
    tabIconSelected: "#22D3EE",
    link: "#22D3EE",
    backgroundRoot: "#0A0A0B",
    backgroundDefault: "#141517",
    backgroundSecondary: "#1E2023",
    backgroundTertiary: "#282A2E",
    backgroundElevated: "#32353A",
    primary: "#22D3EE",
    primaryMuted: "rgba(34, 211, 238, 0.15)",
    success: "#22C55E",
    successMuted: "rgba(34, 197, 94, 0.15)",
    warning: "#F59E0B",
    warningMuted: "rgba(245, 158, 11, 0.15)",
    destructive: "#EF4444",
    destructiveMuted: "rgba(239, 68, 68, 0.15)",
    border: "#2A2D32",
    borderSubtle: "#1F2227",
    accent: "#A855F7",
    accentMuted: "rgba(168, 85, 247, 0.15)",
  },
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
  inputHeight: 52,
  buttonHeight: 56,
};

export const BorderRadius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  full: 9999,
};

export const Typography = {
  metric: {
    fontSize: 72,
    fontWeight: "700" as const,
    letterSpacing: -2,
  },
  huge: {
    fontSize: 120,
    fontWeight: "800" as const,
    letterSpacing: -3,
  },
  h1: {
    fontSize: 32,
    fontWeight: "700" as const,
    letterSpacing: -0.5,
  },
  h2: {
    fontSize: 24,
    fontWeight: "600" as const,
    letterSpacing: -0.3,
  },
  h3: {
    fontSize: 20,
    fontWeight: "600" as const,
  },
  h4: {
    fontSize: 17,
    fontWeight: "600" as const,
  },
  body: {
    fontSize: 15,
    fontWeight: "400" as const,
  },
  small: {
    fontSize: 13,
    fontWeight: "500" as const,
  },
  caption: {
    fontSize: 11,
    fontWeight: "500" as const,
    letterSpacing: 0.5,
  },
  label: {
    fontSize: 11,
    fontWeight: "600" as const,
    textTransform: "uppercase" as const,
    letterSpacing: 1,
  },
};

export const Fonts = Platform.select({
  ios: {
    sans: "system-ui",
    serif: "ui-serif",
    rounded: "ui-rounded",
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded:
      "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
