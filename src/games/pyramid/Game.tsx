import { Check, Flag as FlagIcon, Lock } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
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
  type ScrollViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { seeded, type GameData, type RawPlayer } from "../../core";
import { freshGameData } from "../../data/gameData";
import { getPref, setPref } from "../../lib/prefs";
import { caps } from "../../lib/text";
import { color, font } from "../../theme";
import { buzz } from "../../ui/kit";
import { useReduceMotion } from "../wordle/Board";
import { catLabel, countryEmoji } from "../shared/labels";
import {
  CategoryMark,
  GameHeader,
  PlayerRow,
  RatingNote,
  ResultSheet,
  SearchBox,
  Stat,
  TimerBar,
  k,
  useCountdown,
  useKeyboardOpen,
  useRankedSession,
} from "../shared/kit";
import { playerMeta, searchPlayers } from "../shared/search";
import { DIFFICULTIES, PENALTY, STEPS, buildPyramid, examplesForLevel, fits, type Difficulty, type PyramidLevel } from "./logic";
import { verdictFor } from "../../share/types";
import { cue, play, useCountdownTicks } from "../../lib/sound";

/**
 * Piramida, as on the site (components/games/piramida/PyramidGame.jsx): five levels from the
 * bottom (5 players) to the top (1), each with two conditions and its own clock; a wrong name
 * costs 3 seconds. Ranked when the server opens a session (the levels are then game-core's).
 */

const bestKey = (d: Difficulty, s: number) => `piramida:best:${d}:${s}`;
export const loadPyramidBest = (d: Difficulty, s: number) => Number(getPref(bestKey(d, s), 0)) || 0;
const TOTAL = STEPS.reduce((a, b) => a + b, 0);

type Setup = { data: GameData; levels: PyramidLevel[] | null; sessionId: string | null; startedAt: number };

export function PyramidGame({ data, difficulty, seconds, onSettings }: { data: GameData; difficulty: Difficulty; seconds: number; onSettings: () => void }) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const reduceMotion = useReduceMotion();
  const { width } = useWindowDimensions();
  const ranked = useRankedSession("pyramid");
  const [setup, setSetup] = useState<Setup | null>(null);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<RawPlayer[][]>(() => STEPS.map(() => []));
  const [status, setStatus] = useState<"play" | "won" | "lost">("play");
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null);
  const [shake, setShake] = useState(0);
  const [penalty, setPenalty] = useState(0);
  const [best, setBest] = useState(() => loadPyramidBest(difficulty, seconds));
  const [newRecord, setNewRecord] = useState(false);
  const sent = useRef<Record<string, unknown>[]>([]);
  const runId = useRef(0);
  const finished = useRef(false);
  const scroll = useRef<ScrollViewInstance>(null);

  const start = useCallback(async () => {
    const id = ++runId.current;
    setSetup(null);
    setCurrent(0);
    setAnswers(STEPS.map(() => []));
    setStatus("play");
    setMessage(null);
    setPenalty(0);
    setNewRecord(false);
    sent.current = [];
    finished.current = false;
    const session = await ranked.begin(difficulty, { difficulty });
    let next: Setup | null = null;
    if (session) {
      try {
        const fresh = await freshGameData();
        // The same levels as the server's puzzle (buildPuzzle uses seeded(seed) the same way).
        next = { data: fresh, levels: buildPyramid(fresh, difficulty, seeded(session.seed)), sessionId: session.sessionId, startedAt: Date.now() };
      } catch {
        next = null;
      }
    }
    if (id !== runId.current) return;
    setSetup(next ?? { data, levels: buildPyramid(data, difficulty, Math.random), sessionId: null, startedAt: Date.now() });
  }, [ranked.begin, data, difficulty]);

  useEffect(() => {
    void start();
    return () => {
      runId.current++;
    };
  }, [start]);

  const [left, setLeft] = useCountdown(seconds, `${setup?.startedAt}-${current}`, Boolean(setup?.levels) && status === "play", () =>
    setStatus("lost"),
  );
  useCountdownTicks(left, Boolean(setup?.levels) && status === "play");

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 2400);
    return () => clearTimeout(t);
  }, [message]);

  const found = answers.reduce((s, a) => s + a.length, 0);

  // The end: record and the answers to the server, once.
  useEffect(() => {
    if (status === "play" || !setup || finished.current) return;
    finished.current = true;
    buzz(status === "won" ? "success" : "error");
    play(status === "won" ? "win" : "lose");
    if (found > best) {
      setBest(found);
      setNewRecord(true);
      setPref(bestKey(difficulty, seconds), found);
    }
    if (setup.sessionId) void ranked.send({ sessionId: setup.sessionId, answers: sent.current, startedAt: setup.startedAt });
    // Once per game end.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const search = useCallback((q: string) => (setup ? searchPlayers(setup.data, q) : []), [setup]);

  if (!setup || !setup.levels) {
    return (
      <View style={k.screen}>
        <GameHeader title="Piramida" />
        <View style={k.center}>
          {setup ? (
            <Text style={k.note}>Bu çətinlikdə piramida qurmaq üçün kifayət qədər oyunçu tapılmadı. Başqa çətinlik seç.</Text>
          ) : (
            <>
              <ActivityIndicator color={color.accent} />
              <Text style={[k.note, { marginTop: 12 }]}>Piramida qurulur…</Text>
            </>
          )}
        </View>
      </View>
    );
  }

  const { levels } = setup;
  const gameData = setup.data;
  const level = levels[current]!;
  const isRanked = Boolean(setup.sessionId);
  const levelName = DIFFICULTIES.find((d) => d.key === difficulty)?.label ?? "";

  const guess = (p: RawPlayer) => {
    if (status !== "play") return;
    const mine = answers[current]!;
    if (mine.some((x) => x.id === p.id)) {
      setMessage(cue({ bad: true, text: `${p.name} artıq yazılıb` }));
      setShake((n) => n + 1);
      buzz("error");
      return;
    }
    if (!fits(level, p.id)) {
      sent.current = [...sent.current, { round: current, playerId: p.id }];
      setMessage(cue({ bad: true, text: `${p.name} bu şərtə uyğun deyil` }));
      setShake((n) => n + 1);
      setPenalty((n) => n + 1);
      setLeft((n) => Math.max(0, n - PENALTY));
      buzz("error");
      return;
    }
    const nextMine = [...mine, p];
    sent.current = [...sent.current, { round: current, playerId: p.id }];
    setAnswers((all) => all.map((a, i) => (i === current ? nextMine : a)));
    if (nextMine.length < level.need) {
      setMessage(cue({ bad: false, text: `${p.name} ✓` }));
      buzz("success");
      return;
    }
    if (current === levels.length - 1) {
      setStatus("won");
      return;
    }
    buzz("success");
    setCurrent((c) => c + 1);
    setMessage(cue({ bad: false, text: `Səviyyə ${current + 1} tamamlandı!` }));
  };

  const missing = status === "lost" ? examplesForLevel(gameData, level, answers[current]!.map((p) => p.id), level.need) : [];
  const slotW = Math.floor((Math.min(width, 520) - 32 - 4 * 6) / 5);

  return (
    <View style={k.screen}>
      <GameHeader title="Piramida" right={<Stat label="Tapılan" value={`${found}/${TOTAL}`} />} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          ref={scroll}
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
          contentContainerStyle={s.body}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View style={s.pyramid}>
            {levels
              .map((lv, i) => ({ lv, i }))
              .reverse()
              .map(({ lv, i }) => (
                <Row
                  key={i}
                  level={lv}
                  index={i}
                  current={status === "won" ? levels.length : current}
                  status={status}
                  answers={answers[i]!}
                  missing={i === current ? missing.filter((p) => !answers[i]!.some((x) => x.id === p.id)) : []}
                  slotWidth={slotW}
                  data={gameData}
                />
              ))}
          </View>

          <View style={s.panel}>
            <View style={s.panelTop}>
              <Text style={s.levelText}>
                SƏVİYYƏ <Text style={s.levelNum}>{Math.min(current + 1, levels.length)}</Text> / {levels.length}
              </Text>
              <View style={{ width: 150 }}>
                <TimerBar left={status === "play" ? left : 0} total={seconds} penalty={penalty} />
              </View>
            </View>
            {status === "play" ? (
              <LevelCard key={current} level={level} data={gameData} found={answers[current]!.length} reduceMotion={reduceMotion} />
            ) : null}
          </View>

          <View style={s.modeRow}>
            <View style={[s.modeDot, { backgroundColor: isRanked ? color.good : color.faint }]} />
            <Text style={s.modeText}>{isRanked ? `Reytinqli · ${levelName}` : `Məşq · ${levelName} · reytinqə yazılmır`}</Text>
          </View>
        </ScrollView>

        {status === "play" ? (
          <View style={[s.bar, { paddingBottom: keyboardOpen ? 10 : insets.bottom + 12 }]}>
            <View style={s.messageRow}>
              {message ? (
                <Text key={`${message.text}-${shake}`} style={[s.message, { color: message.bad ? color.bad : color.good }]} numberOfLines={2}>
                  {message.text}
                </Text>
              ) : (
                <Text style={[s.message, { color: color.faint, fontFamily: font.body }]}>Səhv cavab: −{PENALTY} saniyə</Text>
              )}
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setStatus("lost")} style={s.end}>
                <FlagIcon size={14} color={color.muted} />
                <Text style={s.endText}>BİTİR</Text>
              </Pressable>
            </View>
            <SearchBox
              search={search}
              keyOf={(p) => p.id}
              render={(p) => <PlayerRow player={p} meta={playerMeta(p)} />}
              onSelect={guess}
              placeholder="Futbolçunun adını yaz..."
              resetKey={current}
              shake={shake}
            />
          </View>
        ) : null}
      </KeyboardAvoidingView>

      {status !== "play" ? (
        <ResultSheet
          eyebrow={newRecord ? "YENİ REKORD!" : status === "won" ? "TƏBRİKLƏR" : "OYUN BİTDİ"}
          eyebrowColor={newRecord || status === "won" ? color.goldHi : color.accentHi}
          title={status === "won" ? "Piramida tamam!" : `${found} / ${TOTAL}`}
          subtitle={`${found} futbolçu · ${status === "won" ? levels.length : current} səviyyə · Rekord ${Math.max(best, found)}`}
          againLabel="YENİ PİRAMİDA"
          share={{
            kind: "solo",
            game: "piramida",
            chip: caps(`Piramida · ${levelName}`),
            verdict: status === "won" ? "PİRAMİDA TAMAM!" : verdictFor(found, TOTAL, newRecord),
            score: String(found),
            tail: `/${TOTAL}`,
            stats: [
              { value: `${status === "won" ? levels.length : current}/${levels.length}`, label: "səviyyə", tone: "good" },
              { value: String(Math.max(best, found)), label: "rekord" },
            ],
          }}
          note={
            <RatingNote game="Piramida" ranked={isRanked} finish={ranked.finish} sending={ranked.sending} sendError={ranked.sendError} onRetry={ranked.retry} />
          }
          onAgain={() => void start()}
          onSettings={onSettings}
        >
          {missing.length ? (
            <View style={{ gap: 8 }}>
              <Text style={s.missedTitle}>{caps("Bu səviyyədə yaza biləcəkdin")}</Text>
              <View style={s.missed}>
                {missing.map((p) => (
                  <View key={p.id} style={s.missedChip}>
                    <Text style={s.missedName} numberOfLines={1}>
                      {p.name}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </ResultSheet>
      ) : null}
    </View>
  );
}

function LevelCard({ level, data, found, reduceMotion }: { level: PyramidLevel; data: GameData; found: number; reduceMotion: boolean }) {
  const enter = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(enter, { toValue: 1, duration: 360, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [enter, reduceMotion]);
  const side = (cat: PyramidLevel["a"]) => (
    <View style={s.side}>
      <View style={s.sideMark}>
        <CategoryMark cat={cat} size={40} emoji={cat.code ? countryEmoji(data, cat.code) : ""} />
      </View>
      <Text style={s.sideName} numberOfLines={2}>
        {catLabel(data, cat).toUpperCase()}
      </Text>
    </View>
  );
  return (
    <Animated.View style={{ opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
      <Text style={s.ask}>HƏR İKİ ŞƏRTƏ UYĞUN {level.need} FUTBOLÇU YAZ</Text>
      <View style={s.pair}>
        {side(level.a)}
        <Text style={s.times}>×</Text>
        {side(level.b)}
      </View>
      <Text style={s.foundLine}>
        Tapılan <Text style={{ color: color.ink, fontFamily: font.bodyBold }}>{found}</Text> / {level.need}
      </Text>
    </Animated.View>
  );
}

function Row({
  level,
  index,
  current,
  status,
  answers,
  missing,
  slotWidth,
  data,
}: {
  level: PyramidLevel;
  index: number;
  current: number;
  status: "play" | "won" | "lost";
  answers: RawPlayer[];
  missing: RawPlayer[];
  slotWidth: number;
  data: GameData;
}) {
  const done = index < current;
  const active = index === current && status === "play";
  const failed = index === current && status === "lost";
  const hidden = index > current && status === "play";
  return (
    <View style={[s.row, hidden && { opacity: 0.55 }]}>
      <View style={[s.crit, active && s.critActive, done && s.critDone]}>
        {done ? <Check size={13} color={color.good} strokeWidth={3} /> : null}
        {hidden ? (
          <>
            <Lock size={12} color={color.faint} />
            <Text style={[s.critText, { color: color.faint }]}>GİZLİ</Text>
          </>
        ) : (
          <>
            <CategoryMark cat={level.a} size={16} emoji={level.a.code ? countryEmoji(data, level.a.code) : ""} />
            <Text style={s.critText} numberOfLines={1}>
              {catLabel(data, level.a)}
            </Text>
            <Text style={[s.critText, { color: color.accentHi }]}>×</Text>
            <CategoryMark cat={level.b} size={16} emoji={level.b.code ? countryEmoji(data, level.b.code) : ""} />
            <Text style={s.critText} numberOfLines={1}>
              {catLabel(data, level.b)}
            </Text>
          </>
        )}
      </View>
      <View style={s.slots}>
        {Array.from({ length: level.need }, (_, i) => {
          const p = answers[i];
          const ghost = !p && failed ? missing[i - answers.length] : null;
          return (
            <View
              key={p ? p.id : `e${i}`}
              style={[s.slot, { width: slotWidth }, p ? s.slotHit : ghost ? s.slotGhost : active ? s.slotActive : null]}
            >
              <Text style={[s.slotText, p ? { color: "#04150e" } : ghost ? { color: color.bad } : null]} numberOfLines={2}>
                {p ? p.name.toUpperCase() : ghost ? ghost.name.toUpperCase() : ""}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 20 },
  panel: { marginTop: 12, padding: 14, borderRadius: 20, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", backgroundColor: "#0e1320", gap: 12 },
  panelTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  levelText: { fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1.6, color: color.faint },
  levelNum: { fontFamily: font.num, fontSize: 16, color: color.ink },
  ask: { fontFamily: font.displayHeavy, fontSize: 14, letterSpacing: 0.6, color: color.accentHi },
  pair: { marginTop: 10, flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 16, backgroundColor: "#0a0e18" },
  side: { flex: 1, alignItems: "center", gap: 8 },
  sideMark: { height: 44, alignItems: "center", justifyContent: "center" },
  sideName: { textAlign: "center", fontFamily: font.displayHeavy, fontSize: 15, lineHeight: 17, color: color.ink },
  times: { fontFamily: font.displayBlack, fontSize: 28, color: color.accent },
  foundLine: { marginTop: 8, textAlign: "center", fontFamily: font.body, fontSize: 13, color: color.muted },

  pyramid: { marginTop: 6, gap: 10, paddingVertical: 14, paddingHorizontal: 6, borderRadius: 20, borderWidth: 1, borderColor: "rgba(255,255,255,0.06)", backgroundColor: "rgba(14,19,32,0.6)" },
  row: { alignItems: "center", gap: 6 },
  crit: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    maxWidth: "100%",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "#0a0e18",
  },
  critActive: { backgroundColor: "rgba(61,107,255,0.12)", borderWidth: 1.5, borderColor: color.accent },
  critDone: { backgroundColor: "rgba(52,211,153,0.1)" },
  critText: { flexShrink: 1, fontFamily: font.displayHeavy, fontSize: 11, letterSpacing: 0.4, color: color.ink },
  slots: { flexDirection: "row", justifyContent: "center", gap: 6 },
  slot: {
    height: 40,
    paddingHorizontal: 3,
    borderRadius: 10,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#2c3550",
    backgroundColor: "#0e1320",
    alignItems: "center",
    justifyContent: "center",
  },
  slotActive: { borderColor: color.accent, backgroundColor: "rgba(61,107,255,0.06)" },
  slotHit: { borderStyle: "solid", borderColor: color.good, backgroundColor: color.good },
  slotGhost: { borderStyle: "solid", borderColor: "rgba(248,113,113,0.6)", backgroundColor: "rgba(248,113,113,0.1)" },
  slotText: { textAlign: "center", fontFamily: font.displayHeavy, fontSize: 9.5, lineHeight: 11, color: color.ink },

  modeRow: { marginTop: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  modeDot: { width: 7, height: 7, borderRadius: 4 },
  modeText: { fontFamily: font.body, fontSize: 12, color: "#8f9ab8" },

  bar: { paddingHorizontal: 16, paddingTop: 8, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.06)", backgroundColor: color.page },
  messageRow: { minHeight: 30, marginBottom: 6, flexDirection: "row", alignItems: "center", gap: 10 },
  message: { flex: 1, fontFamily: font.bodySemi, fontSize: 13, lineHeight: 17 },
  end: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 4 },
  endText: { fontFamily: font.display, fontSize: 14, letterSpacing: 0.6, color: color.muted },

  missedTitle: { textAlign: "center", fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1.6, color: color.faint },
  missed: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 },
  missedChip: { maxWidth: "100%", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)" },
  missedName: { fontFamily: font.body, fontSize: 13, color: color.soft },
});
