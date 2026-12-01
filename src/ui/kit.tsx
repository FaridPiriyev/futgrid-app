import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { ChevronLeft, Heart, Lock, Star } from "lucide-react-native";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Modal,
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
import { caps } from "../lib/rules";
import { color, font, radius } from "../theme";

export const tap = () => void Haptics.selectionAsync().catch(() => {});
export const buzz = (kind: "success" | "error") =>
  void Haptics.notificationAsync(
    kind === "success" ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
  ).catch(() => {});

// ---- layout ---------------------------------------------------------------------------------
export function Screen({
  children,
  scroll = false,
  edges = ["top"],
  style,
}: {
  children: ReactNode;
  scroll?: boolean;
  edges?: ("top" | "bottom")[];
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <SafeAreaView edges={edges} style={styles.screen}>
      {scroll ? (
        <ScrollView contentContainerStyle={[styles.pad, style]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.pad, { flex: 1 }, style]}>{children}</View>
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

// ---- game state -----------------------------------------------------------------------------
export function Stars({ count, size = 14, gap = 2 }: { count: number; size?: number; gap?: number }) {
  return (
    <View style={{ flexDirection: "row", gap }} accessibilityLabel={`${count} ulduz`}>
      {[1, 2, 3].map((i) => (
        <Star
          key={i}
          size={size}
          color={i <= count ? color.gold : color.dim}
          fill={i <= count ? color.gold : "transparent"}
          strokeWidth={2}
        />
      ))}
    </View>
  );
}

export function Lives({ left, total = 3 }: { left: number; total?: number }) {
  return (
    <View style={{ flexDirection: "row", gap: 4 }} accessibilityLabel={`${left} can qalıb`}>
      {Array.from({ length: total }, (_, i) => (
        <Heart key={i} size={18} color={i < left ? color.bad : color.dim} fill={i < left ? color.bad : "transparent"} />
      ))}
    </View>
  );
}

/** The line above a game: lives on the left, progress on the right. */
export function Status({ lives, progress }: { lives?: number; progress?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 28 }}>
      {lives === undefined ? <View /> : <Lives left={lives} />}
      {progress ? <Text style={styles.progress}>{progress}</Text> : null}
    </View>
  );
}

/** Short message under the game (wrong answer, not in the list...). Fades on the next one. */
export function Hint({ text, tone = "muted" }: { text: string | null; tone?: "muted" | "bad" | "good" }) {
  const tint = { muted: color.muted, bad: color.bad, good: color.good }[tone];
  return (
    <Text style={[styles.hint, { color: tint }]} accessibilityLiveRegion="polite">
      {text ?? " "}
    </Text>
  );
}

export function LockIcon() {
  return <Lock size={16} color={color.dim} />;
}

/** End of a level: stars, a line about what happened, and the next step. */
export function ResultSheet({
  visible,
  won,
  stars,
  title,
  detail,
  onNext,
  onRetry,
  onMap,
  hasNext,
}: {
  visible: boolean;
  won: boolean;
  stars: number;
  title: string;
  detail?: ReactNode;
  onNext: () => void;
  onRetry: () => void;
  onMap: () => void;
  hasNext: boolean;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {won ? <Stars count={stars} size={34} gap={8} /> : null}
          <Title style={{ marginTop: won ? 14 : 0, textAlign: "center" }}>{title}</Title>
          {detail ? <View style={{ marginTop: 10, alignSelf: "stretch" }}>{detail}</View> : null}
          <View style={{ marginTop: 22, alignSelf: "stretch", gap: 10 }}>
            {won && hasNext ? <Button title="Növbəti səviyyə" onPress={onNext} /> : null}
            {!won ? <Button title="Yenidən cəhd et" onPress={onRetry} /> : null}
            <View style={{ flexDirection: "row", gap: 10 }}>
              {won ? <Button kind="ghost" title="Yenidən" onPress={onRetry} style={{ flex: 1 }} /> : null}
              <Button kind="ghost" title="Səviyyələr" onPress={onMap} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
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
  progress: { fontFamily: font.numSemi, fontSize: 15, color: color.muted },
  hint: { fontFamily: font.bodyMedium, fontSize: 14, textAlign: "center", minHeight: 20 },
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
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
  },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.72)", justifyContent: "flex-end" },
  sheet: {
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderColor: color.line,
    padding: 22,
    paddingBottom: 34,
    alignItems: "center",
  },
});
