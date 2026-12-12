import { router } from "expo-router";
import { ArrowDown, ArrowUp, Check, ChevronLeft, Equal, Flame, Trophy, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Animated, Easing, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { useAuth } from "../../auth";
import { buildPuzzle, type GameData, type RawPlayer } from "../../core";
import { freshGameData } from "../../data/gameData";
import { caps, groupDigits, initial } from "../../lib/text";
import { getPref, setPref } from "../../lib/prefs";
import { color, font } from "../../theme";
import { buzz, tap } from "../../ui/kit";
import { useReduceMotion } from "../wordle/Board";
import { POSITION_NAME, clubOf, countryOf, photoOf } from "../playerInfo";
import {
  DIFFICULTIES,
  LINE_CHOICES,
  LINE_NEXT_MS,
  NEXT_MS,
  RANKED_ROUNDS,
  REVEAL_MS,
  buildPool,
  euro,
  firstRound,
  isCorrect,
  lineAnswer,
  lineRecent,
  nextRecent,
  pickChallenger,
  pickLine,
  pickLinePlayer,
  rankedPairs,
  valueOf,
  type Difficulty,
  type Direction,
  type LineAnswer,
} from "./logic";
import { ShareButton } from "../../share/ShareButton";
import { verdictForRun, type ShareData } from "../../share/types";
import { play } from "../../lib/sound";

/** Ardıcıl bu qədər düzgün cavab +1 reytinq verir (server: SOLO_RUN). */
export const RUN_FOR_POINT: Record<Difficulty, number> = { easy: 4, normal: 3, hard: 2 };

const bestKey = (difficulty: Difficulty, line = false) => `yuksek:best:${difficulty}${line ? ":line" : ""}`;
export const loadBest = (difficulty: Difficulty, line = false) => Number(getPref(bestKey(difficulty, line), 0)) || 0;
const saveBest = (difficulty: Difficulty, value: number, line = false) => setPref(bestKey(difficulty, line), value);

type Finish = {
  counted: boolean;
  reason: "session" | "unranked" | "flagged" | "daily_limit";
  rating: { delta: number; after: number; overallAfter: number; overallDelta: number; streak: number; need: number } | null;
};

// ---- small pieces -------------------------------------------------------------------------------
/** The value counts up when it is revealed (the site: 900 ms, ease-out). */
function RevealNumber({ value, style, reduceMotion }: { value: number; style: object; reduceMotion: boolean }) {
  const [shown, setShown] = useState(reduceMotion ? value : 0);
  useEffect(() => {
    if (reduceMotion) {
      setShown(value);
      return;
    }
    let frame = 0;
    let start: number | null = null;
    const step = (t: number) => {
      start ??= t;
      const p = Math.min(1, (t - start) / REVEAL_MS);
      setShown(value * (1 - Math.pow(1 - p, 3)));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, reduceMotion]);
  return <Text style={style}>{euro(Math.round(shown))}</Text>;
}

function Photo({ player, size }: { player: RawPlayer; size: number }) {
  const uri = photoOf(player);
  const [failed, setFailed] = useState(false);
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (uri && !failed) {
    return (
      <Image
        source={{ uri }}
        onError={() => setFailed(true)}
        style={[round, s.photo]}
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <View style={[round, s.photo, s.photoEmpty]}>
      <Text style={[s.photoText, { fontSize: size * 0.36 }]}>{initial(player.name)}</Text>
    </View>
  );
}

/** "🇧🇷 Braziliya · Real Madrid · Hücumçu". England, Scotland and Wales have no flag emoji on Android. */
function metaLine(data: GameData, player: RawPlayer): string {
  const country = countryOf(data, player);
  const club = clubOf(data, player);
  const flag = country && player.nationality_code && !player.nationality_code.includes("-") ? `${country.flag} ` : "";
  return [country ? `${flag}${country.name}` : null, club?.name, player.position ? POSITION_NAME[player.position] : null]
    .filter(Boolean)
    .join(" · ");
}

type CardTone = "plain" | "good" | "bad";

/** Soft light at the top of a card (the site: a blurred circle). */
function Glow({ color: tint }: { color: string }) {
  return (
    <View pointerEvents="none" style={s.glow}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="0%" rx="55%" ry="100%">
            <Stop offset="0" stopColor={tint} stopOpacity={1} />
            <Stop offset="1" stopColor={tint} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#glow)" />
      </Svg>
    </View>
  );
}

function PlayerCard({
  data,
  player,
  glow,
  tone = "plain",
  compact,
  children,
}: {
  data: GameData;
  player: RawPlayer;
  glow: string;
  tone?: CardTone;
  compact: boolean;
  children: ReactNode;
}) {
  return (
    <View style={[s.card, tone === "good" && s.cardGood, tone === "bad" && s.cardBad, compact && { paddingTop: 12 }]}>
      <Glow color={glow} />
      <Photo player={player} size={compact ? 64 : 84} />
      <Text style={[s.name, compact && { fontSize: 21 }]} numberOfLines={1}>
        {player.name.toUpperCase()}
      </Text>
      <Text style={s.meta} numberOfLines={1}>
        {metaLine(data, player)}
      </Text>
      <View style={s.valueBox}>
        <Text style={s.valueLabel}>BAZAR DƏYƏRİ</Text>
        {children}
      </View>
    </View>
  );
}

function Header({ title, streak, best }: { title: string; streak: number; best: number }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: insets.top + 6 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Geri"
        hitSlop={10}
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        style={s.back}
      >
        <ChevronLeft size={24} color={color.ink} />
      </Pressable>
      <Text style={s.headerTitle}>{title}</Text>
      <View style={s.stats}>
        <View style={s.stat} accessibilityLabel={`Seriya ${streak}`}>
          <Flame size={18} color="#fb923c" />
          <Text style={s.statNum}>{streak}</Text>
        </View>
        <View style={s.stat} accessibilityLabel={`Rekord ${best}`}>
          <Trophy size={17} color={color.goldHi} />
          <Text style={[s.statNum, { color: color.goldHi }]}>{best}</Text>
        </View>
      </View>
    </View>
  );
}

/** VS before the answer, then ✓ or ✗ with a pop or a shake. */
function Badge({ state, reduceMotion }: { state: "vs" | "right" | "wrong"; reduceMotion: boolean }) {
  const scale = useRef(new Animated.Value(1)).current;
  const shift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    if (state === "right") {
      scale.setValue(1);
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.35, duration: 180, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 270, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]).start();
    }
    if (state === "wrong") {
      shift.setValue(0);
      Animated.sequence(
        [-8, 8, -5, 5, 0].map((x) => Animated.timing(shift, { toValue: x, duration: 100, useNativeDriver: true })),
      ).start();
    }
  }, [state, reduceMotion, scale, shift]);
  return (
    <View pointerEvents="none" style={s.badgeRow}>
      <Animated.View
        style={[
          s.badge,
          state === "right" && { backgroundColor: "#1f7a52", borderWidth: 0 },
          state === "wrong" && { backgroundColor: "#b42318", borderWidth: 0 },
          { transform: [{ scale }, { translateX: shift }] },
        ]}
      >
        {state === "vs" ? (
          <Text style={s.badgeText}>VS</Text>
        ) : state === "right" ? (
          <Check size={26} color={color.ink} strokeWidth={3} />
        ) : (
          <X size={26} color={color.ink} strokeWidth={3} />
        )}
      </Animated.View>
    </View>
  );
}

/** New cards slide in (the site: hlIn / hlShift). */
function useEnter(key: string, reduceMotion: boolean, delay = 0) {
  const value = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduceMotion) return;
    value.setValue(0);
    Animated.timing(value, { toValue: 1, duration: 450, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [key, reduceMotion, value, delay]);
  return {
    opacity: value,
    transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
  };
}

function GuessButtons({ onGuess, compact }: { onGuess: (dir: Direction) => void; compact: boolean }) {
  return (
    <View style={s.guessRow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Daha çox"
        onPress={() => onGuess("up")}
        style={({ pressed }) => [s.guess, s.guessUp, compact && { height: 50 }, pressed && s.pressed]}
      >
        <ArrowUp size={20} color="#6ee7b7" strokeWidth={2.4} />
        <Text style={[s.guessText, { color: "#6ee7b7" }]}>DAHA ÇOX</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Daha az"
        onPress={() => onGuess("down")}
        style={({ pressed }) => [s.guess, s.guessDown, compact && { height: 50 }, pressed && s.pressed]}
      >
        <ArrowDown size={20} color="#fca5a5" strokeWidth={2.4} />
        <Text style={[s.guessText, { color: "#fca5a5" }]}>DAHA AZ</Text>
      </Pressable>
    </View>
  );
}

// ---- result sheet -------------------------------------------------------------------------------
function RatingNote({
  ranked,
  finish,
  sending,
  sendError,
  onRetry,
}: {
  ranked: boolean;
  finish: Finish | null;
  sending: boolean;
  sendError: boolean;
  onRetry: () => void;
}) {
  const { status, user } = useAuth();
  if (!ranked) return <Text style={s.sheetNote}>Məşq oyunu: reytinqə yazılmadı.</Text>;
  if (sending) return <ActivityIndicator color={color.accent} style={{ marginVertical: 6 }} />;
  if (sendError) {
    return (
      <Pressable accessibilityRole="button" onPress={onRetry} style={s.rating}>
        <Text style={s.ratingText}>Nəticə göndərilmədi. Yenidən göndərmək üçün toxun.</Text>
      </Pressable>
    );
  }
  if (status !== "signed") {
    return (
      <Pressable accessibilityRole="button" onPress={() => router.push("/auth")} style={s.rating}>
        <Text style={s.ratingText}>Qonaq kimi oynadın. Daxil ol, nəticələr reytinqinə yazılsın →</Text>
      </Pressable>
    );
  }
  if (finish?.reason === "daily_limit") return <Text style={s.sheetNote}>Bu gün bu oyun üçün reytinq limiti doldu. Sabah yenə qazanacaqsan.</Text>;
  if (finish?.reason === "flagged") return <Text style={s.sheetNote}>Bu nəticə yoxlamaya düşdü və reytinqə yazılmadı.</Text>;
  if (user && !user.emailVerified) return <Text style={s.sheetNote}>Reytinq qazanmaq üçün e-poçtunu təsdiqlə.</Text>;
  const rating = finish?.rating;
  if (!rating) return null;
  if (rating.delta > 0) {
    return (
      <View style={s.rating}>
        <Text style={s.ratingPlus}>+{rating.delta}</Text>
        <Text style={s.ratingText}>
          Yüksək/Aşağı reytinqi: {groupDigits(rating.after)} · Ümumi: {groupDigits(rating.overallAfter)}
        </Text>
      </View>
    );
  }
  const left = Math.max(1, rating.need - rating.streak);
  return (
    <View style={s.rating}>
      <Text style={s.ratingText}>
        {rating.streak > 0
          ? `Ardıcıl ${rating.streak}/${rating.need}. Daha ${left} düzgün cavab +1 reytinq verəcək.`
          : `Seriya qırıldı, reytinq dəyişmədi. Ardıcıl ${rating.need} düzgün cavab +1 reytinq verir.`}
      </Text>
    </View>
  );
}

function ResultSheet({
  title,
  eyebrow,
  eyebrowColor,
  best,
  lines,
  note,
  onAgain,
  onSettings,
  share,
}: {
  share: ShareData;
  title: string;
  eyebrow: string;
  eyebrowColor: string;
  best: number;
  lines: { name: string; value: string; color: string }[];
  note: ReactNode;
  onAgain: () => void;
  onSettings: () => void;
}) {
  const insets = useSafeAreaInsets();
  useEffect(() => play("finish"), []);
  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={s.backdrop} />
      <View style={[s.sheet, { paddingBottom: insets.bottom + 20 }]} accessibilityViewIsModal>
        <View style={s.grip} />
        <Text style={[s.eyebrow, { color: eyebrowColor }]}>{eyebrow}</Text>
        <Text style={s.sheetTitle}>{title}</Text>
        <Text style={s.sheetBest}>
          Rekord: <Text style={{ fontFamily: font.num, color: color.goldHi }}>{best}</Text>
        </Text>
        {lines.length ? (
          <View style={s.lines}>
            {lines.map((line) => (
              <View key={line.name} style={s.line}>
                <Text style={s.lineName} numberOfLines={1}>
                  {line.name}
                </Text>
                <Text style={[s.lineValue, { color: line.color }]}>{line.value}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {note}
        <ShareButton data={share} style={{ marginBottom: 10 }} />
        <View style={s.sheetButtons}>
          <Pressable accessibilityRole="button" onPress={onAgain} style={({ pressed }) => [s.btn, s.btnPrimary, pressed && s.pressed]}>
            <Text style={s.btnText}>YENİDƏN OYNA</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={onSettings} style={({ pressed }) => [s.btn, s.btnGhost, pressed && s.pressed]}>
            <Text style={s.btnText}>PARAMETRLƏR</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

// ---- compare game: ranked (server's pairs) or practice (site rules) -----------------------------
type Round = { a: RawPlayer; b: RawPlayer };
type CompareState = {
  data: GameData;
  /** Ranked: the server's 20 pairs. Practice: null, pairs are picked as the game goes. */
  pairs: Round[] | null;
  sessionId: string | null;
  round: Round;
  index: number;
  streak: number;
  phase: "guess" | "reveal" | "wrong" | "over";
  correct: boolean | null;
  recent: number[];
  answers: { round: number; direction: Direction }[];
  startedAt: number;
};

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function CompareGame({ data, difficulty, onSettings }: { data: GameData; difficulty: Difficulty; onSettings: () => void }) {
  const { playerRequest } = useAuth();
  const reduceMotion = useReduceMotion();
  const { height } = useWindowDimensions();
  const compact = height < 760;
  const pool = useMemo(() => buildPool(data, difficulty), [data, difficulty]);
  const [game, setGame] = useState<CompareState | null>(null);
  const [starting, setStarting] = useState(true);
  const [best, setBest] = useState(() => loadBest(difficulty));
  const [newRecord, setNewRecord] = useState(false);
  const [finish, setFinish] = useState<Finish | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(false);
  const runId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const practice = useCallback((): CompareState | null => {
    const first = firstRound(pool, Math.random);
    if (!first) return null;
    return {
      data, pairs: null, sessionId: null, round: first, index: 0, streak: 0, phase: "guess", correct: null,
      recent: [first.a.id, first.b.id], answers: [], startedAt: Date.now(),
    };
  }, [pool, data]);

  const start = useCallback(async () => {
    const id = ++runId.current;
    if (timer.current) clearTimeout(timer.current);
    setStarting(true);
    setNewRecord(false);
    setFinish(null);
    setSendError(false);
    // Like the site: a ranked session if the server answers quickly, otherwise a practice game.
    const session = await withTimeout(
      playerRequest<{ sessionId: string; seed: number }>("/sessions", {
        method: "POST",
        body: { game: "higherLower", mode: "ranked", difficulty, settings: { difficulty, rounds: RANKED_ROUNDS } },
      }),
      2500,
    );
    let next: CompareState | null = null;
    if (session) {
      try {
        const fresh = await freshGameData();
        const puzzle = buildPuzzle("higherLower", fresh, session.seed, { difficulty, rounds: RANKED_ROUNDS });
        const pairs = rankedPairs(fresh, puzzle.sequence as { aId: number; bId: number }[]);
        if (pairs.length) {
          next = {
            data: fresh, pairs, sessionId: session.sessionId, round: pairs[0]!, index: 0, streak: 0, phase: "guess",
            correct: null, recent: [], answers: [], startedAt: Date.now(),
          };
        }
      } catch {
        next = null;
      }
    }
    if (id !== runId.current) return;
    setGame(next ?? practice());
    setStarting(false);
  }, [playerRequest, difficulty, practice]);

  useEffect(() => {
    void start();
    return () => {
      runId.current++;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [start]);

  const send = useCallback(
    async (state: CompareState) => {
      if (!state.sessionId) return;
      setSending(true);
      setSendError(false);
      try {
        const result = await playerRequest<Finish>(`/sessions/${state.sessionId}/finish`, {
          method: "POST",
          body: { answers: state.answers, durationMs: Date.now() - state.startedAt },
        });
        setFinish(result);
      } catch {
        setSendError(true);
      } finally {
        setSending(false);
      }
    },
    [playerRequest],
  );

  const guess = (dir: Direction) => {
    if (!game || game.phase !== "guess") return;
    const ok = isCorrect(game.round.a, game.round.b, dir);
    play(ok ? ((game.streak + 1) % 5 === 0 ? "streak" : "correct") : "wrong");
    if (ok) {
      if ((game.streak + 1) % 5 === 0) buzz("success");
      else tap();
    } else buzz("error");
    setGame({ ...game, phase: ok ? "reveal" : "wrong", correct: ok, answers: [...game.answers, { round: game.index, direction: dir }] });
  };

  // After the reveal: the next pair, or the end.
  useEffect(() => {
    if (!game || game.phase === "guess" || game.phase === "over") return;
    timer.current = setTimeout(() => {
      if (game.phase === "wrong") {
        if (game.streak > best) {
          setBest(game.streak);
          saveBest(difficulty, game.streak);
          setNewRecord(true);
        }
        const over = { ...game, phase: "over" as const };
        setGame(over);
        void send(over);
        return;
      }
      const streak = game.streak + 1;
      if (game.pairs) {
        const index = game.index + 1;
        const round = game.pairs[index];
        if (!round) {
          // All 20 of the session's pairs right.
          if (streak > best) {
            setBest(streak);
            saveBest(difficulty, streak);
            setNewRecord(true);
          }
          const over = { ...game, streak, phase: "over" as const };
          setGame(over);
          void send(over);
          return;
        }
        setGame({ ...game, round, index, streak, phase: "guess", correct: null });
        return;
      }
      const a = game.round.b;
      const recent = nextRecent(game.recent, a);
      const b = pickChallenger(pool, a, streak, new Set(recent), Math.random);
      if (!b) {
        setGame({ ...game, streak, phase: "over" });
        return;
      }
      setGame({ ...game, round: { a, b }, index: game.index + 1, streak, phase: "guess", correct: null, recent: [...recent, b.id] });
    }, NEXT_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // Runs once per phase change of a round.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.phase, game?.index]);

  const enterA = useEnter(`a-${game?.round.a.id}-${game?.index}`, reduceMotion);
  const enterB = useEnter(`b-${game?.round.b.id}-${game?.index}`, reduceMotion, 120);

  if (starting || !game) {
    return (
      <View style={s.screen}>
        <Header title="Seriya" streak={0} best={best} />
        <View style={s.center}>
          {starting ? <ActivityIndicator color={color.accent} /> : <Text style={s.sheetNote}>Bazar dəyəri olan kifayət qədər oyunçu yoxdur.</Text>}
        </View>
      </View>
    );
  }

  const { a, b } = game.round;
  const shownStreak = game.phase === "reveal" ? game.streak + 1 : game.streak;
  const answered = game.phase !== "guess";
  const ranked = Boolean(game.pairs);
  const level = DIFFICULTIES.find((d) => d.key === difficulty)?.label ?? "";

  return (
    <View style={s.screen}>
      <Header title="Seriya" streak={shownStreak} best={Math.max(best, shownStreak)} />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false} scrollEnabled={!answered || game.phase === "over"}>
        <Text style={s.question}>KİMİN BAZAR DƏYƏRİ DAHA YÜKSƏKDİR?</Text>
        <Animated.View style={[enterA, { zIndex: 2, elevation: 2 }]}>
          <PlayerCard data={game.data} player={a} glow="rgba(61,107,255,0.22)" compact={compact}>
            <Text style={[s.value, compact && { fontSize: 32 }]}>{euro(valueOf(a))}</Text>
          </PlayerCard>
          <Badge state={!answered ? "vs" : game.correct ? "right" : "wrong"} reduceMotion={reduceMotion} />
        </Animated.View>
        <Animated.View style={[enterB, { marginTop: 10 }]}>
          <PlayerCard
            data={game.data}
            player={b}
            glow={answered ? (game.correct ? "rgba(52,211,153,0.22)" : "rgba(248,113,113,0.22)") : "rgba(255,194,61,0.16)"}
            tone={answered ? (game.correct ? "good" : "bad") : "plain"}
            compact={compact}
          >
            {answered ? (
              <RevealNumber
                value={valueOf(b) ?? 0}
                reduceMotion={reduceMotion}
                style={[s.value, compact && { fontSize: 32 }, { color: game.correct ? "#6ee7b7" : "#fca5a5" }]}
              />
            ) : (
              <>
                <Text style={[s.value, compact && { fontSize: 32 }, { color: color.goldHi }]}>?</Text>
                <GuessButtons onGuess={guess} compact={compact} />
              </>
            )}
          </PlayerCard>
        </Animated.View>
        <View style={s.modeRow}>
          <View style={[s.modeDot, { backgroundColor: ranked ? color.good : color.faint }]} />
          <Text style={s.modeText}>
            {ranked ? `Reytinqli · ${level} · ${RANKED_ROUNDS} cütlük` : `Məşq · ${level} · reytinqə yazılmır`}
          </Text>
        </View>
      </ScrollView>

      {game.phase === "over" ? (
        <ResultSheet
          eyebrow={game.pairs && game.streak >= game.pairs.length ? "HAMISI DÜZGÜN!" : newRecord ? "YENİ REKORD!" : "SERİYA BİTDİ"}
          eyebrowColor={newRecord || (game.pairs && game.streak >= game.pairs.length) ? color.goldHi : color.bad}
          title={`${game.streak} DÜZGÜN CAVAB`}
          best={best}
          lines={
            game.correct === false
              ? [
                  { name: b.name, value: euro(valueOf(b)), color: color.bad },
                  { name: a.name, value: euro(valueOf(a)), color: color.ink },
                ]
              : []
          }
          note={<RatingNote ranked={ranked} finish={finish} sending={sending} sendError={sendError} onRetry={() => void send(game)} />}
          share={{
            kind: "solo",
            game: "yuksek",
            chip: caps(`Yüksək / Aşağı · ${DIFFICULTIES.find((d) => d.key === difficulty)?.label ?? ""}`),
            verdict: verdictForRun(game.streak, newRecord),
            score: String(game.streak),
            tail: " seriya",
            stats: [
              { value: String(game.streak), label: "düzgün cavab", tone: "good" },
              { value: String(Math.max(best, game.streak)), label: "rekord" },
            ],
          }}
          onAgain={() => {
            tap();
            void start();
          }}
          onSettings={onSettings}
        />
      ) : null}
    </View>
  );
}

// ---- line mode: practice only, like the site -----------------------------------------------------
type LineState = { player: RawPlayer; line: number };

export function LineGame({ data, difficulty, onSettings }: { data: GameData; difficulty: Difficulty; onSettings: () => void }) {
  const reduceMotion = useReduceMotion();
  const { height } = useWindowDimensions();
  const compact = height < 760;
  const pool = useMemo(() => buildPool(data, difficulty), [data, difficulty]);
  const recent = useRef(new Set<number>());
  const fresh = useCallback((): LineState | null => {
    const player = pickLinePlayer(pool, recent.current, Math.random);
    return player ? { player, line: pickLine(player, Math.random) } : null;
  }, [pool]);
  const [round, setRound] = useState<LineState | null>(() => fresh());
  const [count, setCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(() => loadBest(difficulty, true));
  const [phase, setPhase] = useState<"guess" | "right" | "wrong" | "over">("guess");
  const [picked, setPicked] = useState<LineAnswer | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const enter = useEnter(`line-${round?.player.id}-${count}`, reduceMotion);

  if (!round) {
    return (
      <View style={s.screen}>
        <Header title="Rəqəmlə" streak={0} best={best} />
        <View style={s.center}>
          <Text style={s.sheetNote}>Bazar dəyəri olan kifayət qədər oyunçu yoxdur.</Text>
        </View>
      </View>
    );
  }

  const answer = lineAnswer(round.player, round.line);
  const guess = (dir: LineAnswer) => {
    if (phase !== "guess") return;
    const ok = dir === answer;
    setPicked(dir);
    setPhase(ok ? "right" : "wrong");
    play(ok ? ((streak + 1) % 5 === 0 ? "streak" : "correct") : "wrong");
    if (ok) {
      if ((streak + 1) % 5 === 0) buzz("success");
      else tap();
    } else buzz("error");
    timer.current = setTimeout(() => {
      if (ok) {
        recent.current = lineRecent(recent.current, round.player.id);
        setStreak((n) => n + 1);
        setRound(fresh());
        setCount((n) => n + 1);
        setPicked(null);
        setPhase("guess");
      } else {
        if (streak > best) {
          setBest(streak);
          saveBest(difficulty, streak, true);
        }
        setPhase("over");
      }
    }, LINE_NEXT_MS);
  };

  const restart = () => {
    tap();
    if (timer.current) clearTimeout(timer.current);
    recent.current = new Set();
    setStreak(0);
    setRound(fresh());
    setCount((n) => n + 1);
    setPicked(null);
    setPhase("guess");
  };

  const shown = phase === "right" ? streak + 1 : streak;
  const answered = phase !== "guess";
  const ICON = { up: ArrowUp, equal: Equal, down: ArrowDown } as const;
  const TONE = {
    up: { fg: "#6ee7b7", border: "rgba(52,211,153,0.45)", bg: "rgba(52,211,153,0.12)" },
    equal: { fg: color.goldHi, border: "rgba(255,194,61,0.45)", bg: "rgba(255,194,61,0.10)" },
    down: { fg: "#fca5a5", border: "rgba(248,113,113,0.45)", bg: "rgba(248,113,113,0.12)" },
  } as const;

  return (
    <View style={s.screen}>
      <Header title="Rəqəmlə" streak={shown} best={Math.max(best, shown)} />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <Text style={s.question}>DƏYƏRİ BU RƏQƏMDƏN ÇOXDUR, YOXSA AZ?</Text>
        <Animated.View style={enter}>
          <PlayerCard
            data={data}
            player={round.player}
            glow={answered ? (phase === "wrong" || phase === "over" ? "rgba(248,113,113,0.22)" : "rgba(52,211,153,0.22)") : "rgba(255,194,61,0.16)"}
            tone={answered ? (phase === "right" ? "good" : "bad") : "plain"}
            compact={compact}
          >
            {answered ? (
              <RevealNumber
                value={valueOf(round.player) ?? 0}
                reduceMotion={reduceMotion}
                style={[s.value, compact && { fontSize: 32 }, { color: phase === "right" ? "#6ee7b7" : "#fca5a5" }]}
              />
            ) : (
              <Text style={[s.value, compact && { fontSize: 32 }, { color: color.goldHi }]}>?</Text>
            )}
          </PlayerCard>
        </Animated.View>
        <View style={s.lineBox}>
          <Text style={s.lineLabel}>XƏTT</Text>
          <Text style={s.lineNum}>{euro(round.line)}</Text>
        </View>
        <View style={s.lineButtons}>
          {LINE_CHOICES.map(({ dir, label }) => {
            const Icon = ICON[dir];
            const tone = TONE[dir];
            const dim = answered && picked !== dir && answer !== dir;
            return (
              <Pressable
                key={dir}
                accessibilityRole="button"
                accessibilityLabel={label}
                disabled={answered}
                onPress={() => guess(dir)}
                style={({ pressed }) => [
                  s.lineButton,
                  { borderColor: tone.border, backgroundColor: tone.bg },
                  answered && answer === dir && { borderColor: color.good, borderWidth: 2 },
                  dim && { opacity: 0.35 },
                  pressed && s.pressed,
                ]}
              >
                <Icon size={20} color={tone.fg} strokeWidth={2.4} />
                <Text style={[s.lineButtonText, { color: tone.fg }]}>{caps(label)}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[s.modeText, { textAlign: "center", marginTop: 14 }]}>Məşq rejimi · reytinqə yazılmır</Text>
      </ScrollView>

      {phase === "over" ? (
        <ResultSheet
          eyebrow={streak > 0 && streak >= best ? "YENİ REKORD!" : "SERİYA BİTDİ"}
          eyebrowColor={streak > 0 && streak >= best ? color.goldHi : color.bad}
          title={`${streak} DÜZGÜN CAVAB`}
          best={Math.max(best, streak)}
          lines={[{ name: round.player.name, value: euro(valueOf(round.player)), color: color.ink }]}
          share={{
            kind: "solo",
            game: "yuksek",
            chip: caps(`Yüksək / Aşağı · Rəqəmlə`),
            verdict: verdictForRun(streak, streak > 0 && streak >= best),
            score: String(streak),
            tail: " seriya",
            stats: [
              { value: String(streak), label: "düzgün cavab", tone: "good" },
              { value: String(Math.max(best, streak)), label: "rekord" },
            ],
          }}
          note={null}
          onAgain={restart}
          onSettings={onSettings}
        />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.page },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  body: { paddingHorizontal: 16, paddingBottom: 32 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },

  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingBottom: 4 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontFamily: font.displayHeavy, fontSize: 22, color: color.ink },
  stats: { flexDirection: "row", alignItems: "center", gap: 14, paddingRight: 6 },
  stat: { flexDirection: "row", alignItems: "center", gap: 5 },
  statNum: { fontFamily: font.num, fontSize: 18, color: color.ink },

  question: { marginVertical: 12, textAlign: "center", fontFamily: font.displayHeavy, fontSize: 22, color: color.ink },

  card: {
    borderRadius: 24,
    backgroundColor: "#0e1320",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    paddingTop: 18,
    paddingHorizontal: 16,
    paddingBottom: 16,
    alignItems: "center",
    gap: 6,
    overflow: "hidden",
  },
  cardGood: { borderColor: "rgba(52,211,153,0.6)" },
  cardBad: { borderColor: "rgba(248,113,113,0.6)" },
  glow: { position: "absolute", top: 0, left: 0, right: 0, height: 150 },
  photo: { borderWidth: 2, borderColor: "rgba(255,255,255,0.12)", backgroundColor: "#1b2336" },
  photoEmpty: { alignItems: "center", justifyContent: "center" },
  photoText: { fontFamily: font.displayHeavy, color: "#c3cbe0" },
  name: { fontFamily: font.displayHeavy, fontSize: 24, color: color.ink, textAlign: "center" },
  meta: { fontFamily: font.body, fontSize: 13, color: color.muted, textAlign: "center" },
  valueBox: {
    alignSelf: "stretch",
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.07)",
    alignItems: "center",
    gap: 2,
  },
  valueLabel: { fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 2, color: color.faint },
  value: { fontFamily: font.num, fontSize: 40, color: color.ink },

  badgeRow: { position: "absolute", left: 0, right: 0, bottom: -31, alignItems: "center", zIndex: 2, elevation: 2 },
  badge: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: color.page,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { fontFamily: font.displayHeavy, fontSize: 18, color: color.soft },

  guessRow: { alignSelf: "stretch", flexDirection: "row", gap: 10, marginTop: 8 },
  guess: { flex: 1, height: 56, borderRadius: 16, borderWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  guessUp: { borderColor: "rgba(52,211,153,0.45)", backgroundColor: "rgba(52,211,153,0.12)" },
  guessDown: { borderColor: "rgba(248,113,113,0.45)", backgroundColor: "rgba(248,113,113,0.12)" },
  guessText: { fontFamily: font.displayHeavy, fontSize: 18 },

  modeRow: { marginTop: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  modeDot: { width: 7, height: 7, borderRadius: 4 },
  modeText: { fontFamily: font.body, fontSize: 12, color: "#8f9ab8" },

  lineBox: {
    marginTop: 14,
    alignItems: "center",
    gap: 4,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(255,211,110,0.45)",
    backgroundColor: "rgba(255,194,61,0.06)",
  },
  lineLabel: { fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 2, color: "#d9c79a" },
  lineNum: { fontFamily: font.num, fontSize: 44, color: color.goldHi },
  lineButtons: { marginTop: 14, flexDirection: "row", gap: 8 },
  lineButton: { flex: 1, height: 64, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  lineButtonText: { fontFamily: font.displayHeavy, fontSize: 16 },

  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(5,6,10,0.6)" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 14,
    paddingHorizontal: 20,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: "#0e1320",
    borderTopWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    gap: 14,
  },
  grip: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: "#39425a" },
  eyebrow: { textAlign: "center", fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 2 },
  sheetTitle: { textAlign: "center", fontFamily: font.displayBlack, fontSize: 40, lineHeight: 44, color: color.ink, marginTop: -8 },
  sheetBest: { textAlign: "center", fontFamily: font.body, fontSize: 13, color: color.muted, marginTop: -10 },
  sheetNote: { textAlign: "center", fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted },
  lines: { gap: 8, padding: 14, borderRadius: 16, backgroundColor: "#0a0e18" },
  line: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  lineName: { flex: 1, fontFamily: font.body, fontSize: 14, color: "#c3cbe0" },
  lineValue: { fontFamily: font.num, fontSize: 14 },
  rating: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 16,
    backgroundColor: "rgba(61,107,255,0.10)",
    borderWidth: 1,
    borderColor: "rgba(61,107,255,0.25)",
  },
  ratingPlus: { fontFamily: font.num, fontSize: 20, color: "#9fb6ff" },
  ratingText: { flex: 1, fontFamily: font.body, fontSize: 13, lineHeight: 19, color: "#c3cbe0" },
  sheetButtons: { flexDirection: "row", gap: 10 },
  btn: { flex: 1, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  btnPrimary: { backgroundColor: color.accent },
  btnGhost: { borderWidth: 1, borderColor: color.lineStrong },
  btnText: { fontFamily: font.displayHeavy, fontSize: 17, color: color.ink },
});

