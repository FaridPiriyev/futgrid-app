import { CornerDownLeft, Delete } from "lucide-react-native";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { caps } from "../../lib/text";
import { color, font, radius } from "../../theme";
import { buzz, tap } from "../../ui/kit";
import { KEYBOARD, MAX_TRIES, isLetter, type Mark, type Row } from "./logic";

/** The Wordle board, keyboard and typing, shared by the daily and the ranked game. */

export const MARK_BG: Record<Mark, string> = { hit: "#1f9d66", near: "#e0a92a", miss: "#2a3247" };
export const MARK_FG: Record<Mark, string> = { hit: color.ink, near: color.onGold, miss: color.ink };
export const FLIP_MS = 460;
export const FLIP_STEP = 110;
const GAP = 6;
export const KEYBOARD_HEIGHT = 3 * 54 + 2 * 8 + 16;

export function revealTime(length: number, reduceMotion: boolean): number {
  return reduceMotion ? 0 : FLIP_MS + FLIP_STEP * (length - 1);
}

export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduce)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

/**
 * The word being typed. `onSubmit` gets it on Enter; the caller checks it and calls
 * `clear()` when it is accepted or `fail(message)` to shake the row.
 */
export function useWordInput({
  length,
  enabled,
  onSubmit,
  reduceMotion,
}: {
  length: number;
  enabled: boolean;
  onSubmit: (word: string) => void;
  reduceMotion: boolean;
}) {
  const [current, setCurrent] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const shake = useRef(new Animated.Value(0)).current;
  const submitRef = useRef(onSubmit);
  submitRef.current = onSubmit;
  const currentRef = useRef(current);
  currentRef.current = current;

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 1900);
    return () => clearTimeout(timer);
  }, [toast]);

  const fail = useCallback(
    (message: string) => {
      setToast(message);
      buzz("error");
      if (reduceMotion) return;
      shake.setValue(0);
      Animated.sequence(
        [10, -10, 8, -8, 4, 0].map((x) =>
          Animated.timing(shake, { toValue: x, duration: 55, easing: Easing.linear, useNativeDriver: Platform.OS !== "web" }),
        ),
      ).start();
    },
    [reduceMotion, shake],
  );

  const press = useCallback(
    (key: string) => {
      if (!enabled) return;
      if (key === "enter") {
        const word = currentRef.current;
        if (word.length < length) return fail(`${length} hərf lazımdır`);
        submitRef.current(word);
        return;
      }
      tap();
      if (key === "back") return setCurrent((c) => c.slice(0, -1));
      if (isLetter(key)) setCurrent((c) => (c.length < length ? c + key : c));
    },
    [enabled, length, fail],
  );

  // Browser preview: the computer keyboard works too.
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Enter") press("enter");
      else if (e.key === "Backspace") press("back");
      else if (/^[a-zA-Z]$/.test(e.key)) press(e.key.toLowerCase());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press]);

  const clear = useCallback(() => setCurrent(""), []);
  return { current, press, fail, clear, toast, shake };
}

/** Tile size that fits the screen width and the height left above the keyboard. */
export function useTileSize(length: number, withKeyboard: boolean, reserved = 230): number {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const byWidth = (Math.min(width, 480) - 32 - GAP * (length - 1)) / length;
  const byHeight =
    (height - insets.top - insets.bottom - reserved - (withKeyboard ? KEYBOARD_HEIGHT : 0)) / MAX_TRIES - GAP;
  return Math.floor(Math.max(34, Math.min(62, byWidth, byHeight)));
}

export function describeRow(row: Row): string {
  const name: Record<Mark, string> = { hit: "yerində", near: "başqa yerdə", miss: "yoxdur" };
  return row.word
    .split("")
    .map((letter, i) => `${letter.toUpperCase()} ${name[row.marks[i] ?? "miss"]}`)
    .join(", ");
}

// ---- grid ----------------------------------------------------------------------------------------
export function Grid({
  rows,
  current,
  length,
  finished,
  revealRow,
  tile,
  shake,
  toast,
  reduceMotion,
}: {
  rows: Row[];
  current: string;
  length: number;
  finished: boolean;
  revealRow: number;
  tile: number;
  shake: Animated.Value;
  toast: string | null;
  reduceMotion: boolean;
}) {
  return (
    <View style={{ alignItems: "center", marginTop: 12 }}>
      {Array.from({ length: MAX_TRIES }, (_, r) => {
        const row = rows[r];
        const isCurrent = r === rows.length && !finished;
        const letters = row ? row.word : isCurrent ? current : "";
        return (
          <Animated.View
            key={r}
            style={[s.row, isCurrent && { transform: [{ translateX: shake }] }]}
            accessible
            accessibilityLabel={row ? describeRow(row) : isCurrent && current ? `Yazılır: ${current}` : undefined}
          >
            {Array.from({ length }, (_, i) => (
              <Tile
                key={i}
                size={tile}
                letter={letters[i] ?? ""}
                mark={row?.marks[i]}
                animate={r === revealRow}
                delay={i * FLIP_STEP}
                reduceMotion={reduceMotion}
                active={isCurrent && i === current.length}
              />
            ))}
          </Animated.View>
        );
      })}
      {toast ? (
        <View style={s.toast} accessibilityLiveRegion="assertive" pointerEvents="none">
          <Text style={s.toastText}>{toast}</Text>
        </View>
      ) : null}
    </View>
  );
}

const Tile = memo(function Tile({
  size,
  letter,
  mark,
  animate,
  delay,
  reduceMotion,
  active,
}: {
  size: number;
  letter: string;
  mark?: Mark;
  animate: boolean;
  delay: number;
  reduceMotion: boolean;
  active: boolean;
}) {
  const flip = useRef(new Animated.Value(mark ? 1 : 0)).current;
  const pop = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!mark) {
      flip.setValue(0);
      return;
    }
    if (!animate || reduceMotion) {
      flip.setValue(1);
      return;
    }
    flip.setValue(0);
    Animated.timing(flip, {
      toValue: 1,
      duration: FLIP_MS,
      delay,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: false,
    }).start();
  }, [mark, animate, delay, reduceMotion, flip]);

  // A small bump when a letter is typed.
  useEffect(() => {
    if (!letter || mark || reduceMotion) return;
    pop.setValue(1.1);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 220, useNativeDriver: false }).start();
  }, [letter, mark, reduceMotion, pop]);

  const filled = mark
    ? flip.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [color.page, color.page, MARK_BG[mark], MARK_BG[mark]] })
    : color.page;
  const border = mark
    ? flip.interpolate({
        inputRange: [0, 0.5, 0.501, 1],
        outputRange: [color.lineStrong, color.lineStrong, MARK_BG[mark], MARK_BG[mark]],
      })
    : active
      ? color.accent
      : letter
        ? "rgba(255,255,255,0.32)"
        : color.lineStrong;
  const scaleY = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 1] });

  return (
    <Animated.View
      style={[
        s.tile,
        {
          width: size,
          height: size,
          backgroundColor: filled,
          borderColor: border,
          transform: [{ scaleY: mark ? scaleY : 1 }, { scale: pop }],
        },
      ]}
    >
      <Text style={[s.tileText, { fontSize: size * 0.5, color: mark ? MARK_FG[mark] : color.ink }]}>
        {letter.toUpperCase()}
      </Text>
    </Animated.View>
  );
});

// ---- keyboard ------------------------------------------------------------------------------------
export function Keyboard({
  states,
  onKey,
  busy,
}: {
  states: Record<string, Mark>;
  onKey: (key: string) => void;
  busy: boolean;
}) {
  const { width: screen } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const width = Math.min(screen, 520);
  const gap = 5;
  const key = (width - 12 - gap * 9) / 10;
  const wide = (key * 3 + gap) / 2;

  const letter = (k: string) => {
    const state = states[k];
    return (
      <Pressable
        key={k}
        accessibilityRole="button"
        accessibilityLabel={k.toUpperCase()}
        onPress={() => onKey(k)}
        style={({ pressed }) => [
          s.key,
          { width: key, backgroundColor: state ? MARK_BG[state] : color.deep },
          pressed && { opacity: 0.7 },
        ]}
      >
        <Text style={[s.keyText, { color: state ? MARK_FG[state] : color.ink }]}>{k.toUpperCase()}</Text>
      </Pressable>
    );
  };

  return (
    <View style={[s.keyboard, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {KEYBOARD.slice(0, 2).map((line) => (
        <View key={line} style={[s.keyRow, { gap }]}>
          {line.split("").map(letter)}
        </View>
      ))}
      <View style={[s.keyRow, { gap }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Təsdiqlə"
          disabled={busy}
          onPress={() => onKey("enter")}
          style={({ pressed }) => [s.key, s.keyWide, { width: wide }, pressed && { opacity: 0.7 }]}
        >
          {busy ? <ActivityIndicator size="small" color={color.ink} /> : <CornerDownLeft size={20} color={color.ink} />}
        </Pressable>
        {KEYBOARD[2].split("").map(letter)}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sil"
          onPress={() => onKey("back")}
          style={({ pressed }) => [s.key, { width: wide, backgroundColor: color.deep }, pressed && { opacity: 0.7 }]}
        >
          <Delete size={20} color={color.ink} />
        </Pressable>
      </View>
    </View>
  );
}

// ---- how to play ---------------------------------------------------------------------------------
export function HowToPlay({ length, ranked }: { length: number; ranked: boolean }) {
  const sample: { letter: string; mark: Mark; text: string }[] = [
    { letter: "S", mark: "hit", text: "Yaşıl: hərf sözdə var və yerindədir." },
    { letter: "A", mark: "near", text: "Sarı: hərf sözdə var, amma başqa yerdədir." },
    { letter: "K", mark: "miss", text: "Boz: bu hərf sözdə yoxdur." },
  ];
  return (
    <View style={s.help}>
      <Text style={s.helpTitle}>{caps("Necə oynanır")}</Text>
      <Text style={s.helpText}>
        Futbolçunun soyadını 6 cəhddə tap. Hər cəhd {length} hərfli olmalı və futbolçu adları arasında olmalıdır.
      </Text>
      {sample.map((item) => (
        <View key={item.letter} style={s.helpRow}>
          <View style={[s.helpTile, { backgroundColor: MARK_BG[item.mark], borderColor: MARK_BG[item.mark] }]}>
            <Text style={[s.helpTileText, { color: MARK_FG[item.mark] }]}>{item.letter}</Text>
          </View>
          <Text style={[s.helpText, { flex: 1, marginTop: 0 }]}>{item.text}</Text>
        </View>
      ))}
      <Text style={[s.helpText, { color: color.faint }]}>
        {ranked
          ? "Reytinqli: sözləri ardıcıl tap. Asanda 4, normalda 3, çətində 2 söz ardıcıl tapsan reytinqin +1 artır. Tapa bilmədiyin söz seriyanı sıfırlayır, reytinq azalmır. Mövqe əvvəldən görünür, ölkə 3-cü, klub 4-cü səhvdən sonra açılır."
          : "Günün sözü: hər gün Bakı vaxtı ilə gecə yarısı yeni söz. Hamı eyni sözü axtarır, saytda da eyni oyundur."}
      </Text>
    </View>
  );
}

export const s = StyleSheet.create({
  row: { flexDirection: "row", gap: GAP, marginBottom: GAP },
  tile: { borderWidth: 2, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  tileText: { fontFamily: font.displayHeavy, includeFontPadding: false },
  toast: {
    position: "absolute",
    top: -6,
    alignSelf: "center",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: color.ink,
  },
  toastText: { fontFamily: font.bodySemi, fontSize: 14, color: color.page },
  keyboard: { paddingHorizontal: 6, paddingTop: 8, gap: 8, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.page },
  keyRow: { flexDirection: "row", justifyContent: "center" },
  key: { height: 54, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  keyWide: { backgroundColor: color.accent },
  keyText: { fontFamily: font.display, fontSize: 19 },
  help: {
    marginTop: 10,
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    gap: 10,
  },
  helpTitle: { fontFamily: font.displayHeavy, fontSize: 18, color: color.ink },
  helpText: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.soft },
  helpRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  helpTile: {
    width: 34,
    height: 34,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: color.lineStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  helpTileText: { fontFamily: font.displayHeavy, fontSize: 18, color: color.ink },
  caption: { fontFamily: font.body, fontSize: 13, color: color.muted, textAlign: "center", marginTop: 12 },
  center: { paddingVertical: 70, alignItems: "center", paddingHorizontal: 16 },
  errorText: { fontFamily: font.body, fontSize: 15, color: color.soft, textAlign: "center" },
  guest: { fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted, textAlign: "center" },
  card: {
    marginTop: 18,
    padding: 18,
    borderRadius: radius.xl,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: "center",
  },
  kicker: { fontFamily: font.display, fontSize: 13, letterSpacing: 1.4, color: color.gold },
  bigTitle: { fontFamily: font.displayHeavy, fontSize: 28, color: color.ink, marginTop: 4, textAlign: "center" },
});
