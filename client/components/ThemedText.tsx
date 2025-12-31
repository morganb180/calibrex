import { Text, type TextProps } from "react-native";

import { useTheme } from "@/hooks/useTheme";
import { Typography, Fonts } from "@/constants/theme";

export type ThemedTextProps = TextProps & {
  type?: "metric" | "huge" | "h1" | "h2" | "h3" | "h4" | "body" | "small" | "caption" | "label";
};

export function ThemedText({
  style,
  type = "body",
  ...rest
}: ThemedTextProps) {
  const { theme } = useTheme();

  const getTypeStyle = () => {
    switch (type) {
      case "metric":
        return Typography.metric;
      case "huge":
        return Typography.huge;
      case "h1":
        return Typography.h1;
      case "h2":
        return Typography.h2;
      case "h3":
        return Typography.h3;
      case "h4":
        return Typography.h4;
      case "body":
        return Typography.body;
      case "small":
        return Typography.small;
      case "caption":
        return Typography.caption;
      case "label":
        return Typography.label;
      default:
        return Typography.body;
    }
  };

  const useMonoFont = type === "body" || type === "small" || type === "caption" || type === "label";
  
  return (
    <Text style={[{ color: theme.text, fontFamily: useMonoFont ? Fonts.primary : undefined }, getTypeStyle(), style]} {...rest} />
  );
}
