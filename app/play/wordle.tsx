import { router } from "expo-router";
import { ChevronLeft, CircleHelp, CornerDownLeft, Delete, Share2 } from "lucide-react-native";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiError, request } from "../../src/api";
import { useAuth } from "../../src/auth";
import {
  DIFFICULTIES,
  KEYBOARD,
  MAX_TRIES,
  clock,
  formatDay,
  guessError,
  isLetter,
  isSolved,
  keyStates,
  msUntilNextBakuDay,
  shareText,
  type Difficulty,
  type Mark,
  type Row,
} from "../../src/games/wordle/logic";
import { caps } from "../../src/lib/text";
import { color, font, radius } from "../../src/theme";
import { Button, buzz, tap } from "../../src/ui/kit";

/**
 * Futbol Wordle, daily mode. Same puzzle as futgrid.az: one surname a day per difficulty,
 * the server checks every guess and keeps the attempt, so it continues on the site and back.
 */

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

const MARK_BG: Record<Mark, string> = { hit: "#1f9d66", near: "#e0a92a", miss: "#2a3247" };
const MARK_FG: Record<Mark, string> = { hit: color.ink, near: color.onGold, miss: color.ink };
const FLIP_MS = 460;
const FLIP_STEP = 110;
const GAP = 6;

export default function WordleScreen() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { status, user, playerRequest } = useAuth();
  const reduceMotion = useReduceMotion();

  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [daily, setDaily] = useState<Daily | null>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [keyRows, setKeyRows] = useState<Row[]>([]);
  const [answer, setAnswer] = useState<string | null>(null);
  const [current, setCurrent] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [revealRow, setRevealRow] = useState(-1);
  const [help, setHelp] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);
  const [now, setNow] = useState(Date.now());
  const shake = useRef(new Animated.Value(0)).current;
  const requestId = useRef(0);

  const length = daily?.length ?? 5;
  const solved = isSolved(rows);
  const finished = solved || rows.length >= MAX_TRIES || daily?.attempt.status === "finished";
  const revealMs = reduceMotion ? 0 : FLIP_MS + FLIP_STEP * (length - 1);
  const keys = useMemo(() => keyStates(keyRows), [keyRows]);

  // ---- load today's puzzle (again when the difficulty or the account changes) ----------------
  const load = useCallback(
    async (quiet = false) => {
      const id = ++requestId.current;
      if (!quiet) {
        setPhase("loading");
        setCurrent("");
        setRevealRow(-1);
        setStats(null);
      }
      try {
        const data = await playerRequest<Daily>(`/daily/wordle?difficulty=${difficulty}`);
        if (id !== requestId.current) return;
        setDaily(data);
        setRows(data.attempt.guesses ?? []);
        setKeyRows(data.attempt.guesses ?? []);
        setAnswer(data.attempt.answer ?? null);
        setPhase("ready");
      } catch (error) {
        if (id !== requestId.current) return;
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
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 1900);
    return () => clearTimeout(timer);
  }, [toast]);

  // Results: how everyone did today, and the countdown to the next word.
  useEffect(() => {
    if (!finished || !daily) return;
    let alive = true;
    request<Stats>(`/daily/wordle/stats?difficulty=${difficulty}&date=${daily.date}`)
      .then((s) => alive && setStats(s))
      .catch(() => {});
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [finished, daily, difficulty]);

  // ---- typing ----------------------------------------------------------------------------------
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

  const submit = useCallback(async () => {
    if (busy || finished || phase !== "ready") return;
    if (current.length < length) return fail(`${length} hərf lazımdır`);
    if (rows.some((row) => row.word === current)) return fail("Bu sözü artıq yazmısan");
    setBusy(true);
    try {
      const result = await playerRequest<GuessResult>("/daily/wordle/guess", {
        method: "POST",
        body: { guess: current, difficulty },
      });
      setRevealRow(rows.length);
      setRows((prev) => [...prev, { word: result.word, marks: result.marks }]);
      setCurrent("");
      if (result.answer) setAnswer(result.answer);
      if (result.finished) setTimeout(() => buzz(result.solved ? "success" : "error"), revealMs);
    } catch (error) {
      const e = error instanceof ApiError ? error : new ApiError("UNKNOWN", "");
      fail(guessError(e.code, e.details.map((d) => d.rule ?? ""), e.message));
      // Already played on the site, or the day has changed: show what the server has.
      if (e.code === "CONFLICT") void load(true);
    } finally {
      setBusy(false);
    }
  }, [busy, finished, phase, current, length, rows, fail, playerRequest, difficulty, revealMs, load]);

  const press = useCallback(
    (key: string) => {
      if (finished || phase !== "ready") return;
      if (key === "enter") return void submit();
      tap();
      if (key === "back") return setCurrent((c) => c.slice(0, -1));
      if (isLetter(key)) setCurrent((c) => (c.length < length ? c + key : c));
    },
    [finished, phase, submit, length],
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

  const share = () => {
    if (!daily) return;
    tap();
    void Share.share({ message: `${shareText(rows, solved, daily.date, difficulty)}\nfutgrid.az` }).catch(() => {});
  };

  const changeDifficulty = (next: Difficulty) => {
    if (next === difficulty || busy) return;
    tap();
    setDifficulty(next);
  };

  // ---- sizes -----------------------------------------------------------------------------------
  const keyboardHeight = finished ? 0 : 3 * 54 + 2 * 8 + 16;
  const byWidth = (Math.min(width, 480) - 32 - GAP * (length - 1)) / length;
  const byHeight = (height - insets.top - insets.bottom - 200 - keyboardHeight) / MAX_TRIES - GAP;
  const tile = Math.floor(Math.max(36, Math.min(62, byWidth, byHeight)));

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
          <Text style={s.subtitle}>Günün oyunçusu{daily ? ` · ${formatDay(daily.date)}` : ""}</Text>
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

      <View style={s.levels} accessibilityRole="tablist">
        {DIFFICULTIES.map((d) => {
          const on = d.key === difficulty;
          return (
            <Pressable
              key={d.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => changeDifficulty(d.key)}
              style={[s.level, on && s.levelOn]}
            >
              <Text style={[s.levelText, on && { color: color.ink }]}>{caps(d.label)}</Text>
              <Text style={[s.levelSub, on && { color: color.accentHi }]}>{d.sub}</Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: finished ? insets.bottom + 32 : 16 }}
        showsVerticalScrollIndicator={false}
      >
        {help ? <HowToPlay length={length} /> : null}

        {phase === "loading" ? (
          <View style={s.center}>
            <ActivityIndicator color={color.accent} />
          </View>
        ) : phase === "error" ? (
          <View style={s.center}>
            <Text style={s.errorText}>{loadError}</Text>
            <Button title="Yenidən cəhd et" kind="ghost" onPress={() => void load()} style={{ marginTop: 14 }} />
          </View>
        ) : (
          <>
            <Text style={s.caption}>
              Futbolçunun soyadı · <Text style={{ color: color.ink, fontFamily: font.bodyBold }}>{length} hərf</Text>
            </Text>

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

            {status === "guest" && !finished ? (
              <Pressable accessibilityRole="link" onPress={() => router.push("/auth")} style={{ marginTop: 14 }}>
                <Text style={s.guest}>
                  Qonaq kimi oynayırsan. <Text style={{ color: color.accentHi }}>Daxil ol</Text>, seriyan hesabında qalsın.
                </Text>
              </Pressable>
            ) : null}

            {finished && daily ? (
              <Result
                solved={solved}
                tries={rows.length}
                answer={answer}
                stats={stats}
                countdown={clock(msUntilNextBakuDay(now))}
                onShare={share}
                delay={revealRow >= 0 ? revealMs : 0}
                reduceMotion={reduceMotion}
              />
            ) : null}
          </>
        )}
      </ScrollView>

      {!finished && phase === "ready" ? (
        <Keyboard
          states={keys}
          onKey={press}
          busy={busy}
          width={Math.min(width, 520)}
          bottom={Math.max(insets.bottom, 10)}
        />
      ) : null}
    </View>
  );
}

function describeRow(row: Row): string {
  const name: Record<Mark, string> = { hit: "yerində", near: "başqa yerdə", miss: "yoxdur" };
  return row.word
    .split("")
    .map((letter, i) => `${letter.toUpperCase()} ${name[row.marks[i] ?? "miss"]}`)
    .join(", ");
}

// ---- tile ----------------------------------------------------------------------------------------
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
function Keyboard({
  states,
  onKey,
  busy,
  width,
  bottom,
}: {
  states: Record<string, Mark>;
  onKey: (key: string) => void;
  busy: boolean;
  width: number;
  bottom: number;
}) {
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
    <View style={[s.keyboard, { paddingBottom: bottom }]}>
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

// ---- result --------------------------------------------------------------------------------------
function Result({
  solved,
  tries,
  answer,
  stats,
  countdown,
  onShare,
  delay,
  reduceMotion,
}: {
  solved: boolean;
  tries: number;
  answer: string | null;
  stats: Stats | null;
  countdown: string;
  onShare: () => void;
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
        s.result,
        { opacity: appear, transform: [{ translateY: appear.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] },
      ]}
      accessibilityLiveRegion="polite"
    >
      <Text style={s.resultKicker}>{caps(solved ? "Tapdın" : "Bu dəfə alınmadı")}</Text>
      <Text style={s.resultTitle}>
        {solved ? (tries === 1 ? "İlk cəhddə! Əfsanə." : `${tries} cəhddə tapdın`) : "Cavab:"}
      </Text>
      {answer ? <Text style={s.answer}>{answer.toUpperCase()}</Text> : null}

      <Button
        title="Nəticəni paylaş"
        kind="gold"
        icon={<Share2 size={18} color={color.onGold} />}
        onPress={onShare}
        style={{ marginTop: 16, alignSelf: "stretch" }}
      />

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
                        {
                          width: `${Math.max(7, (count / most) * 100)}%`,
                          backgroundColor: mine ? color.accent : color.deep,
                        },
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

      <Text style={s.otherLevels}>Başqa çətinliyin də öz sözü var. Yuxarıdan seç.</Text>
    </Animated.View>
  );
}

function HowToPlay({ length }: { length: number }) {
  const sample: { letter: string; mark?: Mark; text: string }[] = [
    { letter: "S", mark: "hit", text: "Yaşıl: hərf sözdə var və yerindədir." },
    { letter: "A", mark: "near", text: "Sarı: hərf sözdə var, amma başqa yerdədir." },
    { letter: "K", mark: "miss", text: "Boz: bu hərf sözdə yoxdur." },
  ];
  return (
    <View style={s.help}>
      <Text style={s.helpTitle}>{caps("Necə oynanır")}</Text>
      <Text style={s.helpText}>
        Günün futbolçusunun soyadını 6 cəhddə tap. Hər cəhd {length} hərfli olmalı və futbolçu adları arasında olmalıdır.
      </Text>
      {sample.map((item) => (
        <View key={item.letter} style={s.helpRow}>
          <View style={[s.helpTile, item.mark && { backgroundColor: MARK_BG[item.mark], borderColor: MARK_BG[item.mark] }]}>
            <Text style={[s.helpTileText, item.mark && { color: MARK_FG[item.mark] }]}>{item.letter}</Text>
          </View>
          <Text style={[s.helpText, { flex: 1, marginTop: 0 }]}>{item.text}</Text>
        </View>
      ))}
      <Text style={[s.helpText, { color: color.faint }]}>
        Hər gün Bakı vaxtı ilə gecə yarısı yeni söz. Hamı eyni sözü axtarır, saytda da eyni oyundur.
      </Text>
    </View>
  );
}

function useReduceMotion(): boolean {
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
  level: { flex: 1, alignItems: "center", paddingVertical: 7, borderRadius: radius.sm },
  levelOn: { backgroundColor: color.accentSoft },
  levelText: { fontFamily: font.display, fontSize: 15, color: color.muted, letterSpacing: 0.5 },
  levelSub: { fontFamily: font.body, fontSize: 11, color: color.faint },
  center: { paddingVertical: 80, alignItems: "center" },
  errorText: { fontFamily: font.body, fontSize: 15, color: color.soft, textAlign: "center" },
  caption: { fontFamily: font.body, fontSize: 13, color: color.muted, textAlign: "center", marginTop: 12 },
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
  guest: { fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted, textAlign: "center" },
  keyboard: { paddingHorizontal: 6, paddingTop: 8, gap: 8, borderTopWidth: 1, borderTopColor: color.line, backgroundColor: color.page },
  keyRow: { flexDirection: "row", justifyContent: "center" },
  key: { height: 54, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  keyWide: { backgroundColor: color.accent },
  keyText: { fontFamily: font.display, fontSize: 19 },
  result: {
    marginTop: 18,
    padding: 18,
    borderRadius: radius.xl,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: "center",
  },
  resultKicker: { fontFamily: font.display, fontSize: 13, letterSpacing: 1.4, color: color.gold },
  resultTitle: { fontFamily: font.displayHeavy, fontSize: 28, color: color.ink, marginTop: 4, textAlign: "center" },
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
  otherLevels: { fontFamily: font.body, fontSize: 12, color: color.faint, marginTop: 16, textAlign: "center" },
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
});
