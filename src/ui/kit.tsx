import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { caps } from "../lib/text";
import { color, font, radius } from "../theme";

export const tap = () => void Haptics.selectionAsync().catch(() => {});
export const buzz = (kind: "success" | "error") =>
  void Haptics.notificationAsync(
    kind === "success" ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
  ).catch(() => {});

// ---- layout ---------------------------------------------------------------------------------
/** Room the floating tab bar takes at the bottom of tab screens. */
export const TAB_BAR_SPACE = 116;

export function Screen({
  children,
  scroll = false,
  tabbed = false,
  edges = ["top"],
  style,
}: {
  children: ReactNode;
  scroll?: boolean;
  /** A tab screen: leave room under the content for the floating tab bar. */
  tabbed?: boolean;
  edges?: ("top" | "bottom")[];
  style?: StyleProp<ViewStyle>;
}) {
  const bottom = tabbed ? { paddingBottom: TAB_BAR_SPACE } : null;
  return (
    <SafeAreaView edges={edges} style={styles.screen}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.pad, bottom, style]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.pad, { flex: 1 }, bottom, style]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Loading() {
  return (
    <View style={[styles.screen, { alignItems: "center", justifyContent: "center" }]}>
      <ActivityIndicator color={color.accent} />
    </View>
  );
}

// ---- type -----------------------------------------------------------------------------------
type TextProps = { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number };

export const Title = ({ children, style, numberOfLines }: TextProps) => (
  <Text numberOfLines={numberOfLines} style={[styles.title, style]}>
    {children}
  </Text>
);
export const Heading = ({ children, style, numberOfLines }: TextProps) => (
  <Text numberOfLines={numberOfLines} style={[styles.heading, style]}>
    {children}
  </Text>
);
export const Label = ({ children, style, numberOfLines }: TextProps) => (
  <Text numberOfLines={numberOfLines} style={[styles.label, style]}>
    {typeof children === "string" ? caps(children) : children}
  </Text>
);
export const Body = ({ children, style, numberOfLines }: TextProps) => (
  <Text numberOfLines={numberOfLines} style={[styles.body, style]}>
    {children}
  </Text>
);
export const Num = ({ children, style }: TextProps) => <Text style={[styles.num, style]}>{children}</Text>;

// ---- controls -------------------------------------------------------------------------------
export function Button({
  title,
  onPress,
  kind = "primary",
  icon,
  iconAfter,
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  kind?: "primary" | "gold" | "ghost";
  icon?: ReactNode;
  iconAfter?: ReactNode;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = {
    primary: { bg: color.accent, fg: color.ink, border: color.accent },
    gold: { bg: color.gold, fg: color.onGold, border: color.gold },
    ghost: { bg: "transparent", fg: color.soft, border: color.lineStrong },
  }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: palette.bg, borderColor: palette.border, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {icon}
      <Text style={[styles.buttonText, { color: palette.fg }]}>{caps(title)}</Text>
      {iconAfter}
    </Pressable>
  );
}

export function BackHeader({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Geri"
        hitSlop={12}
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        style={styles.back}
      >
        <ChevronLeft size={22} color={color.soft} />
      </Pressable>
      <Heading style={{ flex: 1, fontSize: 20 }} numberOfLines={1}>
        {title}
      </Heading>
      {right}
    </View>
  );
}


/** Section title with an optional link on the right ("Hamısı"). */
export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {caps(title)}
      </Text>
      {action && onAction ? (
        <Pressable accessibilityRole="link" hitSlop={10} onPress={onAction}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.page },
  pad: { paddingHorizontal: 16, paddingBottom: 24 },
  title: { fontFamily: font.displayHeavy, fontSize: 30, lineHeight: 32, color: color.ink, letterSpacing: 0.2 },
  heading: { fontFamily: font.display, fontSize: 22, lineHeight: 26, color: color.ink },
  label: {
    fontFamily: font.displaySemi,
    fontSize: 13,
    color: color.muted,
    letterSpacing: 1.2,
  },
  body: { fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.muted },
  num: { fontFamily: font.num, fontSize: 18, color: color.ink },
  button: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  buttonText: { fontFamily: font.display, fontSize: 17, letterSpacing: 0.4 },
  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 6, paddingBottom: 12 },
  back: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  section: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 12 },
  sectionTitle: { fontFamily: font.displayHeavy, fontSize: 22, lineHeight: 26, color: color.ink, letterSpacing: 0.4 },
  sectionAction: { fontFamily: font.display, fontSize: 15, color: color.accentHi },
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
  },
});
