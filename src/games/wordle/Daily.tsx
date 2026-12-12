import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Animated, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiError, request } from "../../api";
import { useAuth } from "../../auth";
import { evaluate } from "../../core";
import { loadGameData } from "../../data/gameData";
import { getPref, setPref } from "../../lib/prefs";
import { caps } from "../../lib/text";
import { color, font, radius } from "../../theme";
import { Button, buzz, tap } from "../../ui/kit";
import { Grid, HowToPlay, Keyboard, revealTime, s as board, useTileSize, useWordInput } from "./Board";
import {
  MAX_TRIES,
  bakuDateKey,
  clock,
  offlineDailyWord,
  guessError,
  isSolved,
  keyStates,
  msUntilNextBakuDay,
  shareText,
  formatDay,
  type Difficulty,
  type Mark,
  type Row,
} from "./logic";
import { ShareButton } from "../../share/ShareButton";
import type { ShareData } from "../../share/types";
import { play } from "../../lib/sound";

/**
 * Daily mode: same puzzle as futgrid.az, one surname a day per difficulty. The server checks
 * every guess and keeps the attempt, so a game started on the site continues here and back.
 * When the server does not answer, the same word is picked on the phone and the game is kept
 * here only (it does not count on the server).
 */

const offlineKey = (date: string, difficulty: Difficulty) => `wordle:offline:${date}:${difficulty}`;

type Daily = {
  date: string;
  difficulty: Difficulty;
  length: number;
  attempt: {
    status: "active" | "finished";
    solved: boolean | null;
    guesses: Row[];
    attemptsLeft: number;
    answer?: string;
  };
};

type GuessResult = { word: string; marks: Mark[]; solved: boolean; finished: boolean; attemptsLeft: number; answer?: string };
type Stats = { played: number; solved: number; solvedPercent: number; wordleDistribution: number[] };

export function DailyWordle({
  difficulty,
  help,
  reduceMotion,
  onLock,
  onDate,
}: {
  difficulty: Difficulty;
  help: boolean;
  reduceMotion: boolean;
  onLock: (locked: boolean) => void;
  onDate: (date: string | null) => void;
}) {
  const insets = useSafeAreaInsets();
  const { status, user, playerRequest } = useAuth();
  const [daily, setDaily] = useState<Daily | null>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [keyRows, setKeyRows] = useState<Row[]>([]);
  const [answer, setAnswer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [revealRow, setRevealRow] = useState(-1);
  const [stats, setStats] = useState<Stats | null>(null);
  const [now, setNow] = useState(Date.now());
  /** The word when playing offline (the server is down). */
  const [offline, setOffline] = useState<string | null>(null);
  const requestId = useRef(0);

  const length = daily?.length ?? 5;
  const solved = isSolved(rows);
  const finished = solved || rows.length >= MAX_TRIES || daily?.attempt.status === "finished";
  const revealMs = revealTime(length, reduceMotion);
  const keys = useMemo(() => keyStates(keyRows), [keyRows]);

  useEffect(() => onLock(busy), [busy, onLock]);
  useEffect(() => onDate(daily?.date ?? null), [daily, onDate]);

  const load = useCallback(
    async (quiet = false) => {
      const id = ++requestId.current;
      if (!quiet) {
        setPhase("loading");
        setRevealRow(-1);
        setStats(null);
      }
      try {
        const data = await playerRequest<Daily>(`/daily/wordle?difficulty=${difficulty}`, { timeoutMs: 4000 });
        if (id !== requestId.current) return;
        setDaily(data);
        setRows(data.attempt.guesses ?? []);
        setKeyRows(data.attempt.guesses ?? []);
        setAnswer(data.attempt.answer ?? null);
        setOffline(null);
        setPhase("ready");
      } catch (error) {
        if (id !== requestId.current) return;
        // Server down or no network: play the same word on the phone.
        const down = !(error instanceof ApiError) || error.code === "NETWORK" || error.status >= 500;
        if (down) {
          try {
            const date = bakuDateKey();
            const word = offlineDailyWord(await loadGameData(), difficulty, date);
            if (id !== requestId.current) return;
            if (word) {
              const saved = getPref<Row[]>(offlineKey(date, difficulty), []);
              const over = isSolved(saved) || saved.length >= MAX_TRIES;
              setDaily({
                date,
                difficulty,
                length: word.length,
                attempt: { status: over ? "finished" : "active", solved: isSolved(saved), guesses: saved, attemptsLeft: MAX_TRIES - saved.length },
              });
              setRows(saved);
              setKeyRows(saved);
              setAnswer(over ? word : null);
              setOffline(word);
              setPhase("ready");
              return;
            }
          } catch {
            // Fall through to the error.
          }
        }
        setLoadError(error instanceof ApiError ? error.message : "Oyun yüklənmədi.");
        setPhase("error");
      }
    },
    [playerRequest, difficulty],
  );

  const ready = status !== "loading";
  useEffect(() => {
    if (ready) void load();
  }, [ready, user?.id, load]);

  // Keyboard colours change after the tiles have turned over.
  useEffect(() => {
    if (revealRow < 0) return;
    const timer = setTimeout(() => setKeyRows(rows), revealMs);
    return () => clearTimeout(timer);
  }, [rows, revealRow, revealMs]);

  useEffect(() => {
    if (!finished || !daily || offline) return;
    let alive = true;
    request<Stats>(`/daily/wordle/stats?difficulty=${difficulty}&date=${daily.date}`)
      .then((value) => alive && setStats(value))
      .catch(() => {});
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [finished, daily, difficulty, offline]);

  const submitRef = useRef<(word: string) => void>(() => {});
  const input = useWordInput({
    length,
    enabled: phase === "ready" && !finished && !busy,
    onSubmit: (word) => submitRef.current(word),
    reduceMotion,
  });

  submitRef.current = async (word: string) => {
    if (rows.some((row) => row.word === word)) return input.fail("Bu sözü artıq yazmısan");
    if (offline && daily) {
      const next = [...rows, { word, marks: evaluate(word, offline) as Mark[] }];
      setRevealRow(rows.length);
      setRows(next);
      input.clear();
      setPref(offlineKey(daily.date, difficulty), next);
      const won = word === offline;
      play(won ? "win" : next.length >= MAX_TRIES ? "lose" : "reveal");
      if (won || next.length >= MAX_TRIES) {
        setAnswer(offline);
        setTimeout(() => buzz(won ? "success" : "error"), revealMs);
      }
      return;
    }
    setBusy(true);
    try {
      const result = await playerRequest<GuessResult>("/daily/wordle/guess", {
        method: "POST",
        body: { guess: word, difficulty },
      });
      setRevealRow(rows.length);
      setRows((prev) => [...prev, { word: result.word, marks: result.marks }]);
      input.clear();
      if (result.answer) setAnswer(result.answer);
      play(result.finished ? (result.solved ? "win" : "lose") : "reveal");
      if (result.finished) setTimeout(() => buzz(result.solved ? "success" : "error"), revealMs);
    } catch (error) {
      const e = error instanceof ApiError ? error : new ApiError("UNKNOWN", "");
      input.fail(guessError(e.code, e.details.map((d) => d.rule ?? ""), e.message));
      // Already played on the site, or the day has changed: show what the server has.
      if (e.code === "CONFLICT") void load(true);
    } finally {
      setBusy(false);
    }
  };

  const share: ShareData | null = daily
    ? {
        kind: "wordle",
        game: "wordle",
        chip: caps(`Günün sözü · ${formatDay(daily.date)}`),
        rows: rows.map((row) => row.marks.map((m) => (m === "hit" ? "g" : m === "near" ? "y" : "x"))),
        score: solved ? String(rows.length) : "X",
        tail: `/${MAX_TRIES}`,
        line: solved ? `Günün futbolçusunu ${rows.length} cəhddə tapdım. Sən neçəyə?` : "Bu gün tapa bilmədim. Bəs sən?",
        text: shareText(rows, solved, daily.date, difficulty),
      }
    : null;

  const tile = useTileSize(length, !finished);

  return (
    <>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: finished ? insets.bottom + 32 : 16 }}
        showsVerticalScrollIndicator={false}
      >
        {help ? <HowToPlay length={length} ranked={false} /> : null}

        {phase === "loading" ? (
          <View style={board.center}>
            <ActivityIndicator color={color.accent} />
          </View>
        ) : phase === "error" ? (
          <View style={board.center}>
            <Text style={board.errorText}>{loadError}</Text>
            <Button title="Yenidən cəhd et" kind="ghost" onPress={() => void load()} style={{ marginTop: 14 }} />
          </View>
        ) : (
          <>
            {offline ? (
              <Text style={st.offline}>Server cavab vermir: bugünkü söz telefonda yoxlanır, nəticə yalnız burada saxlanır.</Text>
            ) : null}
            <Text style={board.caption}>
              Günün futbolçusunun soyadı ·{" "}
              <Text style={{ color: color.ink, fontFamily: font.bodyBold }}>{length} hərf</Text>
            </Text>
            <Grid
              rows={rows}
              current={input.current}
              length={length}
              finished={finished}
              revealRow={revealRow}
              tile={tile}
              shake={input.shake}
              toast={input.toast}
              reduceMotion={reduceMotion}
            />

            {status === "guest" && !finished ? (
              <Pressable accessibilityRole="link" onPress={() => router.push("/auth")} style={{ marginTop: 14 }}>
                <Text style={board.guest}>
                  Qonaq kimi oynayırsan. <Text style={{ color: color.accentHi }}>Daxil ol</Text>, seriyan hesabında qalsın.
                </Text>
              </Pressable>
            ) : null}

            {finished && daily && share ? (
              <Result
                solved={solved}
                tries={rows.length}
                answer={answer}
                stats={stats}
                countdown={clock(msUntilNextBakuDay(now))}
                share={share}
                delay={revealRow >= 0 ? revealMs : 0}
                reduceMotion={reduceMotion}
              />
            ) : null}
          </>
        )}
      </ScrollView>

      {!finished && phase === "ready" ? <Keyboard states={keys} onKey={input.press} busy={busy} /> : null}
    </>
  );
}

function Result({
  solved,
  tries,
  answer,
  stats,
  countdown,
  share,
  delay,
  reduceMotion,
}: {
  solved: boolean;
  tries: number;
  answer: string | null;
  stats: Stats | null;
  countdown: string;
  share: ShareData;
  delay: number;
  reduceMotion: boolean;
}) {
  const appear = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(appear, { toValue: 1, duration: 360, delay, useNativeDriver: Platform.OS !== "web" }).start();
  }, [appear, delay, reduceMotion]);

  const dist = stats?.wordleDistribution ?? [];
  const most = Math.max(1, ...dist);

  return (
    <Animated.View
      style={[
        board.card,
        { opacity: appear, transform: [{ translateY: appear.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] },
      ]}
      accessibilityLiveRegion="polite"
    >
      <Text style={board.kicker}>{caps(solved ? "Tapdın" : "Bu dəfə alınmadı")}</Text>
      <Text style={board.bigTitle}>
        {solved ? (tries === 1 ? "İlk cəhddə! Əfsanə." : `${tries} cəhddə tapdın`) : "Cavab:"}
      </Text>
      {answer ? <Text style={s.answer}>{answer.toUpperCase()}</Text> : null}

      <ShareButton data={share} style={{ marginTop: 16, alignSelf: "stretch" }} />

      <View style={s.next}>
        <Text style={s.nextLabel}>Növbəti söz</Text>
        <Text style={s.nextClock}>{countdown}</Text>
      </View>

      {stats && stats.played > 0 ? (
        <View style={{ marginTop: 18 }}>
          <Text style={s.statLine}>
            Bu gün <Text style={s.statStrong}>{stats.played}</Text> nəfər oynayıb,{" "}
            <Text style={s.statStrong}>{stats.solvedPercent}%</Text> tapıb
          </Text>
          <View style={{ marginTop: 10, gap: 5 }}>
            {dist.map((count, i) => {
              const mine = solved ? i === tries - 1 : i === 6;
              return (
                <View key={i} style={s.barRow}>
                  <Text style={s.barLabel}>{i < 6 ? i + 1 : "X"}</Text>
                  <View style={{ flex: 1 }}>
                    <View
                      style={[
                        s.bar,
                        { width: `${Math.max(7, (count / most) * 100)}%`, backgroundColor: mine ? color.accent : color.deep },
                      ]}
                    >
                      <Text style={s.barCount}>{count}</Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      <Text style={s.other}>Reytinq qazanmaq istəyirsən? Yuxarıdan “Reytinqli” rejimini seç.</Text>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  offline: {
    marginBottom: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: "rgba(255,194,61,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,194,61,0.3)",
    fontFamily: font.body,
    fontSize: 12,
    lineHeight: 17,
    color: "#e8d9b0",
    textAlign: "center",
  },
});

const s = StyleSheet.create({
  answer: { fontFamily: font.displayBlack, fontSize: 40, letterSpacing: 4, color: color.gold, marginTop: 4 },
  next: {
    marginTop: 14,
    alignSelf: "stretch",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 14,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: color.deep,
  },
  nextLabel: { fontFamily: font.bodyMedium, fontSize: 14, color: color.muted },
  nextClock: { fontFamily: font.num, fontSize: 20, color: color.ink },
  statLine: { fontFamily: font.body, fontSize: 14, color: color.muted, textAlign: "center" },
  statStrong: { fontFamily: font.bodyBold, color: color.ink },
  barRow: { flexDirection: "row", alignItems: "center", gap: 8, width: 280 },
  barLabel: { width: 14, fontFamily: font.num, fontSize: 13, color: color.muted, textAlign: "center" },
  bar: { height: 22, borderRadius: 6, justifyContent: "center", alignItems: "flex-end", paddingHorizontal: 7 },
  barCount: { fontFamily: font.num, fontSize: 12, color: color.ink },
  other: { fontFamily: font.body, fontSize: 12, color: color.faint, marginTop: 16, textAlign: "center" },
});
