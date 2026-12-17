import { ArrowRight, Check, Lightbulb, SkipForward, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { buildPuzzle, type GameData, type RawPlayer } from "../../core";
import { freshGameData } from "../../data/gameData";
import { getPref, setPref } from "../../lib/prefs";
import { caps } from "../../lib/text";
import { color, font } from "../../theme";
import { buzz } from "../../ui/kit";
import { useReduceMotion } from "../wordle/Board";
import { POSITION_NAME, countryOf } from "../playerInfo";
import {
  BarButton,
  ClubBox,
  GameHeader,
  Lives,
  Photo,
  PlayerRow,
  RatingNote,
  ResultSheet,
  SearchBox,
  Stat,
  boxWidth,
  k,
  useKeyboardOpen,
  useRankedSession,
} from "../shared/kit";
import { playerMeta, searchPlayers } from "../shared/search";
import {
  DIFFICULTIES,
  MAX_WRONG,
  birthDate,
  careerPath,
  careerPool,
  initialsOf,
  pathKey,
  pickRounds,
  roundPoints,
  type Difficulty,
} from "./logic";
import { verdictFor } from "../../share/types";
import { play } from "../../lib/sound";

/**
 * Karyera yolu, as on the site (components/games/karyera/CareerGame.jsx): 10 players, the clubs
 * in order, 3 wrong guesses per player, up to 4 hints (3 → 2 → 1 points). Ranked when the
 * server opens a session: the players are then the server's (game-core buildPuzzle).
 */

const bestKey = (d: Difficulty) => `karyera:best:${d}`;
export const loadCareerBest = (d: Difficulty) => Number(getPref(bestKey(d), 0)) || 0;

type Setup = { data: GameData; players: RawPlayer[]; sessionId: string | null; startedAt: number };
type Result = { player: RawPlayer; points: number };

/** Columns of the club chain: 3 or 4 per row, never a lonely box on the last row if avoidable. */
export const chainColumns = (n: number) => (n <= 4 ? Math.max(n, 3) : n <= 6 ? 3 : 4);

export function CareerGame({ data, difficulty, onSettings }: { data: GameData; difficulty: Difficulty; onSettings: () => void }) {
  const reduceMotion = useReduceMotion();
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const { width } = useWindowDimensions();
  const ranked = useRankedSession("career");
  const [setup, setSetup] = useState<Setup | null>(null);
  const [idx, setIdx] = useState(0);
  const [hints, setHints] = useState(0);
  const [wrong, setWrong] = useState<RawPlayer[]>([]);
  const [status, setStatus] = useState<"play" | "right" | "lost">("play");
  const [results, setResults] = useState<Result[]>([]);
  const [over, setOver] = useState(false);
  const [shake, setShake] = useState(0);
  const [best, setBest] = useState(() => loadCareerBest(difficulty));
  const [newRecord, setNewRecord] = useState(false);
  const answers = useRef<Record<string, unknown>[]>([]);
  const runId = useRef(0);

  const start = useCallback(async () => {
    const id = ++runId.current;
    setSetup(null);
    setIdx(0);
    setHints(0);
    setWrong([]);
    setStatus("play");
    setResults([]);
    setOver(false);
    setNewRecord(false);
    answers.current = [];
    const session = await ranked.begin(difficulty, { difficulty });
    let next: Setup | null = null;
    if (session) {
      try {
        const fresh = await freshGameData();
        const puzzle = buildPuzzle("career", fresh, session.seed, { difficulty });
        const targets = (puzzle.targets ?? []) as { playerId: number }[];
        const players = targets.map((t) => fresh.playersById.get(t.playerId)).filter((p): p is RawPlayer => Boolean(p));
        if (players.length === targets.length && players.length) {
          next = { data: fresh, players, sessionId: session.sessionId, startedAt: Date.now() };
        }
      } catch {
        next = null;
      }
    }
    if (id !== runId.current) return;
    setSetup(next ?? { data, players: pickRounds(careerPool(data, difficulty), Math.random), sessionId: null, startedAt: Date.now() });
  }, [ranked.begin, data, difficulty]);

  useEffect(() => {
    void start();
    return () => {
      runId.current++;
    };
  }, [start]);

  const target = setup?.players[idx] ?? null;
  const gameData = setup?.data ?? data;
  const path = useMemo(() => (target ? careerPath(gameData, target) : []), [gameData, target]);
  const score = results.reduce((s, r) => s + r.points, 0);
  const search = useCallback((q: string) => searchPlayers(gameData, q), [gameData]);

  if (!setup || !target) {
    return (
      <View style={k.screen}>
        <GameHeader title="Karyera yolu" />
        <View style={k.center}>
          {setup ? (
            <Text style={k.note}>Bu səviyyədə oyunçu tapılmadı.</Text>
          ) : (
            <>
              <ActivityIndicator color={color.accent} />
              <Text style={[k.note, { marginTop: 12 }]}>Oyunçular seçilir…</Text>
            </>
          )}
        </View>
      </View>
    );
  }

  const isRanked = Boolean(setup.sessionId);
  const key = pathKey(gameData, target);
  const country = countryOf(gameData, target);
  const hintList = [
    { label: "Doğum tarixi", value: birthDate(target.birth_date) },
    { label: "Ölkə", value: country ? `${target.nationality_code?.includes("-") ? "" : `${country.flag} `}${country.name}` : "—" },
    { label: "Mövqe", value: (target.position && POSITION_NAME[target.position]) || "—" },
    { label: "Baş hərflər", value: initialsOf(target.name) },
  ];

  const finishRound = (points: number) => {
    setResults((r) => [...r, { player: target, points }]);
    setStatus(points ? "right" : "lost");
    buzz(points ? "success" : "error");
    play(points ? "correct" : "wrong");
  };

  const guess = (p: RawPlayer) => {
    if (status !== "play") return;
    if (pathKey(gameData, p) === key) {
      answers.current = [...answers.current, { round: idx, playerId: p.id, hints }];
      finishRound(roundPoints(hints));
      return;
    }
    const next = [...wrong, p];
    setWrong(next);
    setShake((n) => n + 1);
    if (next.length >= MAX_WRONG) loseRound(p);
    else buzz("error");
  };

  // Like the site: a round lost after a wrong name is one wrong answer, "Bilmirəm" without a try is not.
  const loseRound = (lastWrong?: RawPlayer) => {
    if (lastWrong) answers.current = [...answers.current, { round: idx, playerId: lastWrong.id, hints }];
    finishRound(0);
  };

  const next = () => {
    if (idx + 1 >= setup.players.length) {
      const total = results.reduce((s, r) => s + r.points, 0);
      if (total > best) {
        setBest(total);
        setNewRecord(true);
        setPref(bestKey(difficulty), total);
      }
      setOver(true);
      if (setup.sessionId) void ranked.send({ sessionId: setup.sessionId, answers: answers.current, startedAt: setup.startedAt });
      return;
    }
    setIdx((i) => i + 1);
    setHints(0);
    setWrong([]);
    setStatus("play");
  };

  const columns = chainColumns(path.length);
  const w = boxWidth(width, columns);
  const level = DIFFICULTIES.find((d) => d.key === difficulty)?.label ?? "";
  const maxScore = setup.players.length * 3;
  const right = status === "right";

  return (
    <View style={k.screen}>
      <GameHeader title="Karyera yolu" right={<Stat label="Xal" value={score} />} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={s.body}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View style={s.roundBar}>
            <Text style={s.round}>
              RAUND <Text style={s.roundNum}>{idx + 1}</Text> / {setup.players.length}
            </Text>
            <Lives total={MAX_WRONG} left={status === "lost" ? 0 : MAX_WRONG - wrong.length} />
          </View>
          <Text style={s.question}>BU KARYERA KİMİNDİR?</Text>

          <View style={s.chain}>
            {path.map((step, i) => (
              <ClubBox
                key={`${idx}-${i}`}
                club={step.club}
                index={i}
                years={step.years}
                state="shown"
                width={w}
                reduceMotion={reduceMotion}
                delay={i * 90}
              />
            ))}
          </View>

          {status === "play" ? (
            <>
              {wrong.length ? (
                <View style={s.wrongRow}>
                  {wrong.map((p) => (
                    <View key={p.id} style={s.wrongChip}>
                      <X size={12} color="#fca5a5" strokeWidth={3} />
                      <Text style={s.wrongText} numberOfLines={1}>
                        {p.name}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={s.hints}>
                {hintList.map((h, i) =>
                  i < hints ? (
                    <View key={h.label} style={[s.hint, s.hintOpen]}>
                      <Text style={s.hintLabel}>{caps(h.label)}</Text>
                      <Text style={s.hintValue} numberOfLines={1}>
                        {h.value}
                      </Text>
                    </View>
                  ) : (
                    <Pressable
                      key={h.label}
                      accessibilityRole="button"
                      accessibilityLabel={`İpucu: ${h.label}`}
                      disabled={i !== hints}
                      onPress={() => setHints((n) => n + 1)}
                      style={({ pressed }) => [s.hint, s.hintClosed, i !== hints && { opacity: 0.38 }, pressed && k.pressed]}
                    >
                      <Lightbulb size={15} color={i === hints ? color.goldHi : color.faint} />
                      <Text style={[s.hintButton, i === hints && { color: color.soft }]} numberOfLines={1}>
                        {h.label}
                      </Text>
                    </Pressable>
                  ),
                )}
              </View>

              <View style={s.pointsRow}>
                <Text style={s.points}>
                  İndi düzgün cavab: <Text style={s.pointsNum}>+{roundPoints(hints)} xal</Text>
                </Text>
                <Pressable accessibilityRole="button" hitSlop={8} onPress={() => loseRound(wrong[wrong.length - 1])} style={s.skip}>
                  <SkipForward size={15} color={color.muted} />
                  <Text style={s.skipText}>BİLMİRƏM</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <Reveal player={target} data={gameData} right={right} points={results[results.length - 1]?.points ?? 0} reduceMotion={reduceMotion} />
          )}

          <View style={s.modeRow}>
            <View style={[s.modeDot, { backgroundColor: isRanked ? color.good : color.faint }]} />
            <Text style={s.modeText}>{isRanked ? `Reytinqli · ${level}` : `Məşq · ${level} · reytinqə yazılmır`}</Text>
          </View>
        </ScrollView>

        <View style={[s.bar, { paddingBottom: keyboardOpen ? 10 : insets.bottom + 12 }]}>
          {status === "play" ? (
            <SearchBox
              search={search}
              keyOf={(p) => p.id}
              render={(p) => <PlayerRow player={p} meta={playerMeta(p)} />}
              onSelect={guess}
              placeholder="Futbolçunun adını yaz..."
              resetKey={idx}
              shake={shake}
            />
          ) : (
            <BarButton
              title={idx + 1 < setup.players.length ? "Növbəti" : "Nəticə"}
              onPress={next}
              icon={<ArrowRight size={19} color={color.ink} />}
            />
          )}
        </View>
      </KeyboardAvoidingView>

      {over ? (
        <ResultSheet
          eyebrow={newRecord ? "YENİ REKORD!" : "OYUN BİTDİ"}
          eyebrowColor={newRecord ? color.goldHi : color.accentHi}
          title={`${score} / ${maxScore}`}
          subtitle={`${results.filter((r) => r.points).length} futbolçu tapdın · Rekord ${Math.max(best, score)}`}
          note={
            <RatingNote
              game="Karyera yolu"
              ranked={isRanked}
              finish={ranked.finish}
              sending={ranked.sending}
              sendError={ranked.sendError}
              onRetry={ranked.retry}
            />
          }
          share={{
            kind: "solo",
            game: "karyera",
            chip: caps(`Karyera yolu · ${level}`),
            verdict: verdictFor(score, maxScore, newRecord),
            score: String(score),
            tail: `/${maxScore}`,
            stats: [
              { value: String(results.filter((r) => r.points).length), label: "futbolçu tapdı", tone: "good" },
              { value: String(Math.max(best, score)), label: "rekord" },
            ],
          }}
          onAgain={() => void start()}
          onSettings={onSettings}
        >
          <ResultList results={results} />
        </ResultSheet>
      ) : null}
    </View>
  );
}

function Reveal({ player, data, right, points, reduceMotion }: { player: RawPlayer; data: GameData; right: boolean; points: number; reduceMotion: boolean }) {
  const enter = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(enter, { toValue: 1, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [enter, reduceMotion]);
  const country = countryOf(data, player);
  const meta = [country?.name, player.position ? POSITION_NAME[player.position] : null].filter(Boolean).join(" · ");
  return (
    <Animated.View
      style={[
        s.reveal,
        right ? s.revealGood : s.revealBad,
        { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
      ]}
    >
      <Photo player={player} size={68} ring={right ? "rgba(52,211,153,0.7)" : "rgba(248,113,113,0.6)"} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[s.revealTag, { color: right ? color.good : color.bad }]}>{right ? `DÜZDÜR! +${points} XAL` : "CAVAB"}</Text>
        <Text style={s.revealName} numberOfLines={2}>
          {player.name.toUpperCase()}
        </Text>
        {meta ? <Text style={s.revealMeta}>{meta}</Text> : null}
      </View>
    </Animated.View>
  );
}

function ResultList({ results }: { results: Result[] }) {
  return (
    <ScrollView style={{ maxHeight: 236 }} contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
      {results.map((r, i) => (
        <View key={`${r.player.id}-${i}`} style={s.listRow}>
          <View style={[s.listMark, { backgroundColor: r.points ? "#1f7a52" : "#7a1f1f" }]}>
            {r.points ? <Check size={13} color={color.ink} strokeWidth={3} /> : <X size={13} color={color.ink} strokeWidth={3} />}
          </View>
          <Text style={s.listName} numberOfLines={1}>
            {r.player.name}
          </Text>
          <Text style={s.listPoints}>+{r.points}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 20 },
  roundBar: { marginTop: 6, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  round: { fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1.6, color: color.faint },
  roundNum: { fontFamily: font.num, fontSize: 14, color: color.ink },
  question: { marginTop: 12, marginBottom: 14, textAlign: "center", fontFamily: font.displayHeavy, fontSize: 24, color: color.ink },
  chain: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },

  wrongRow: { marginTop: 14, flexDirection: "row", flexWrap: "wrap", gap: 6 },
  wrongChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    maxWidth: "100%",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(248,113,113,0.12)",
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.35)",
  },
  wrongText: { fontFamily: font.body, fontSize: 13, color: "#fca5a5", textDecorationLine: "line-through" },

  hints: { marginTop: 16, flexDirection: "row", flexWrap: "wrap", gap: 8 },
  hint: { flexGrow: 1, flexBasis: "45%", minHeight: 52, borderRadius: 14, paddingHorizontal: 12, justifyContent: "center" },
  hintClosed: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1.5, borderStyle: "dashed", borderColor: "#2c3550" },
  hintOpen: { borderWidth: 1, borderColor: "rgba(255,194,61,0.35)", backgroundColor: "rgba(255,194,61,0.07)", gap: 1 },
  hintButton: { flex: 1, fontFamily: font.display, fontSize: 15, color: color.faint },
  hintLabel: { fontFamily: font.bodySemi, fontSize: 10, letterSpacing: 1.2, color: "#d9c79a" },
  hintValue: { fontFamily: font.display, fontSize: 17, color: color.ink },

  pointsRow: { marginTop: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  points: { fontFamily: font.body, fontSize: 13, color: color.faint },
  pointsNum: { fontFamily: font.bodyBold, color: color.ink },
  skip: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 6 },
  skipText: { fontFamily: font.display, fontSize: 14, letterSpacing: 0.6, color: color.muted },

  reveal: { marginTop: 18, flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 20, borderWidth: 1, backgroundColor: "#0e1320" },
  revealGood: { borderColor: "rgba(52,211,153,0.55)" },
  revealBad: { borderColor: "rgba(248,113,113,0.5)" },
  revealTag: { fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1.6 },
  revealName: { fontFamily: font.displayHeavy, fontSize: 24, lineHeight: 26, color: color.ink },
  revealMeta: { fontFamily: font.body, fontSize: 12, color: color.muted },

  modeRow: { marginTop: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  modeDot: { width: 7, height: 7, borderRadius: 4 },
  modeText: { fontFamily: font.body, fontSize: 12, color: "#8f9ab8" },

  bar: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.06)", backgroundColor: color.page },

  list: { gap: 6, padding: 12, borderRadius: 16, backgroundColor: "#0a0e18" },
  listRow: { flexDirection: "row", alignItems: "center", gap: 10, height: 26 },
  listMark: { width: 20, height: 20, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  listName: { flex: 1, fontFamily: font.body, fontSize: 14, color: "#c3cbe0" },
  listPoints: { fontFamily: font.num, fontSize: 14, color: color.ink },
});
