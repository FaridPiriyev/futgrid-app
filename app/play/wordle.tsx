import { router } from "expo-router";
import { ChevronLeft, CircleHelp } from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReduceMotion } from "../../src/games/wordle/Board";
import { DailyWordle } from "../../src/games/wordle/Daily";
import { RankedWordle } from "../../src/games/wordle/Ranked";
import { DIFFICULTIES, formatDay, type Difficulty } from "../../src/games/wordle/logic";
import { caps } from "../../src/lib/text";
import { color, font, radius } from "../../src/theme";
import { tap } from "../../src/ui/kit";

/**
 * Futbol Wordle. Two modes:
 * - Günün sözü: the daily word, same as on futgrid.az, checked by the server guess by guess.
 * - Reytinqli: endless words, each one a server session that moves the rating.
 */

type Mode = "daily" | "ranked";

const MODES: { key: Mode; label: string }[] = [
  { key: "daily", label: "Günün sözü" },
  { key: "ranked", label: "Reytinqli" },
];

export default function WordleScreen() {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const [mode, setMode] = useState<Mode>("daily");
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [help, setHelp] = useState(false);
  const [locked, setLocked] = useState(false);
  const [date, setDate] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 2200);
    return () => clearTimeout(timer);
  }, [message]);
  const warn = () => setMessage("Əvvəl bu sözü bitir, sonra rejimi dəyiş.");

  const onLock = useCallback((value: boolean) => setLocked(value), []);
  const onDate = useCallback((value: string | null) => setDate(value), []);

  const change = (apply: () => void) => {
    if (locked) return warn();
    tap();
    setLocked(false);
    apply();
  };

  return (
    <View style={s.screen}>
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Geri"
          hitSlop={10}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          style={s.round}
        >
          <ChevronLeft size={22} color={color.ink} />
        </Pressable>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={s.title}>{caps("Futbol Wordle")}</Text>
          <Text style={s.subtitle}>
            {mode === "daily" ? `Günün oyunçusu${date ? ` · ${formatDay(date)}` : ""}` : "Reytinq üçün sonsuz sözlər"}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Necə oynanır"
          accessibilityState={{ expanded: help }}
          hitSlop={10}
          onPress={() => {
            tap();
            setHelp((h) => !h);
          }}
          style={[s.round, help && { borderColor: color.accent }]}
        >
          <CircleHelp size={20} color={help ? color.accentHi : color.ink} />
        </Pressable>
      </View>

      <View style={s.modes} accessibilityRole="tablist">
        {MODES.map((m) => {
          const on = m.key === mode;
          return (
            <Pressable
              key={m.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => m.key !== mode && change(() => setMode(m.key))}
              style={[s.mode, on && s.modeOn]}
            >
              <Text style={[s.modeText, on && { color: color.onGold }]}>
                {caps(m.label)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={s.levels} accessibilityRole="tablist">
        {DIFFICULTIES.map((d) => {
          const on = d.key === difficulty;
          return (
            <Pressable
              key={d.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => d.key !== difficulty && change(() => setDifficulty(d.key))}
              style={[s.level, on && s.levelOn]}
            >
              <Text style={[s.levelText, on && { color: color.ink }]}>{caps(d.label)}</Text>
              <Text style={[s.levelSub, on && { color: color.accentHi }]}>{d.sub}</Text>
            </Pressable>
          );
        })}
      </View>

      {message ? (
        <Text style={s.lock} accessibilityLiveRegion="polite">
          {message}
        </Text>
      ) : null}

      {mode === "daily" ? (
        <DailyWordle
          key={`daily-${difficulty}`}
          difficulty={difficulty}
          help={help}
          reduceMotion={reduceMotion}
          onLock={onLock}
          onDate={onDate}
        />
      ) : (
        <RankedWordle
          key={`ranked-${difficulty}`}
          difficulty={difficulty}
          help={help}
          reduceMotion={reduceMotion}
          onLock={onLock}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.page },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  round: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  title: { fontFamily: font.displayHeavy, fontSize: 24, lineHeight: 26, color: color.ink, letterSpacing: 0.4 },
  subtitle: { fontFamily: font.bodyMedium, fontSize: 12, color: color.gold, marginTop: 1 },
  modes: { flexDirection: "row", marginHorizontal: 16, marginBottom: 6, gap: 6 },
  mode: {
    flex: 1,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.lineStrong,
  },
  modeOn: { backgroundColor: color.gold, borderColor: color.gold },
  modeText: { fontFamily: font.display, fontSize: 15, letterSpacing: 0.6, color: color.muted },
  levels: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginBottom: 4,
    padding: 4,
    gap: 4,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  level: { flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: radius.sm },
  levelOn: { backgroundColor: color.accentSoft },
  levelText: { fontFamily: font.display, fontSize: 15, color: color.muted, letterSpacing: 0.5 },
  levelSub: { fontFamily: font.body, fontSize: 11, color: color.faint },
  lock: { fontFamily: font.bodyMedium, fontSize: 13, color: color.goldHi, textAlign: "center", marginTop: 4 },
});
