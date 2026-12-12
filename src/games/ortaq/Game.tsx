import { ArrowRight, Eye, EyeOff, Flag as FlagIcon, Hand, RotateCcw, Undo2 } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { buildPuzzle, commonPlayers, isCommon, type Entity, type GameData, type RawPlayer } from "../../core";
import { freshGameData } from "../../data/gameData";
import { caps } from "../../lib/text";
import { color, font } from "../../theme";
import { buzz, tap } from "../../ui/kit";
import { photoOf } from "../playerInfo";
import { useReduceMotion } from "../wordle/Board";
import { datasetFor } from "../shared/era";
import { countryEmoji, countryLabel } from "../shared/labels";
import { BarButton, CategoryMark, GameHeader, PlayerRow, RatingNote, ResultSheet, SearchBox, Stat, k, useKeyboardOpen, useRankedSession } from "../shared/kit";
import { playerMeta, searchEntities, searchPlayers } from "../shared/search";
import { pairProblem, randomPair, type Difficulty, type Era, type Pair, type Target } from "./logic";
import { verdictFor } from "../../share/types";
import { cue } from "../../lib/sound";

/**
 * Ortaq oyunçu, as on the site (components/games/ortaq): "Tək oyunçu" (OrtaqSolo.jsx) — the system
 * deals a club and a club or a country, name a player of both (+1, a wrong name −1); "Eyni ekran"
 * (OrtaqVersus.jsx) — each player secretly picks a card, they open together, the first to name a
 * common player gets +1, every 2nd wrong answer in a round −1.
 */

export const SIDE = {
  A: { solid: color.accent, text: color.accentHi, on: color.ink, soft: "rgba(61,107,255,0.14)" },
  B: { solid: color.gold, text: color.goldHi, on: color.onGold, soft: "rgba(255,194,61,0.12)" },
} as const;
type Side = keyof typeof SIDE;
const other = (s: Side): Side => (s === "A" ? "B" : "A");

export type OrtaqSettings = { era: Era; difficulty: Difficulty; rounds: number; target: Target };
type Feedback = { tone: "ok" | "wrong" | "info"; text: string } | null;

const toneColor = (f: Feedback) => (f?.tone === "ok" ? color.good : f?.tone === "wrong" ? color.bad : color.muted);
const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

// ---- the card ------------------------------------------------------------------------------------------
/** The site's PokerCard: dealt face down, flips to show the club or the country. */
export function PokerCard({
  data,
  entity,
  state,
  owner,
  side,
  width,
}: {
  data: GameData;
  entity: Entity | null;
  state: "hidden" | "revealed" | "waiting" | "idle";
  owner: string;
  side: Side;
  width: number;
}) {
  const reduceMotion = useReduceMotion();
  const height = Math.round((width * 7) / 5);
  const deal = useRef(new Animated.Value(entity ? 0 : 1)).current;
  const flip = useRef(new Animated.Value(state === "revealed" ? 1 : 0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const tint = SIDE[side];

  useEffect(() => {
    if (!entity) return;
    deal.setValue(reduceMotion ? 1 : 0);
    if (!reduceMotion) Animated.timing(deal, { toValue: 1, duration: 500, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start();
  }, [entity?.key, deal, reduceMotion]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (state !== "revealed") {
      flip.setValue(0);
      return;
    }
    if (reduceMotion) {
      flip.setValue(1);
      return;
    }
    Animated.timing(flip, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start();
  }, [state, flip, reduceMotion]);

  useEffect(() => {
    if (state !== "waiting" || reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [state, pulse, reduceMotion]);

  if (!entity) {
    const waiting = state === "waiting";
    return (
      <View style={[c.empty, { width, height, borderColor: waiting ? tint.solid : "rgba(255,255,255,0.1)", opacity: waiting ? 1 : 0.45 }]}>
        <Animated.View style={[c.emptyQ, { borderColor: waiting ? tint.solid : "rgba(255,255,255,0.15)" }, waiting && { transform: [{ translateY: pulse.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) }] }]}>
          <Text style={[c.emptyQText, { color: waiting ? tint.text : "rgba(255,255,255,0.2)" }]}>?</Text>
        </Animated.View>
        <Text style={[c.emptyLabel, { color: waiting ? color.ink : color.faint }]} numberOfLines={1}>
          {caps(waiting ? `${owner} seçir` : owner)}
        </Text>
      </View>
    );
  }

  // Back while flip < 0.5 (folds away), front after (unfolds): works the same on every platform.
  const lift = { translateY: flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -16, 0] }) };
  const backScale = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.001, 0.001] });
  const frontScale = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.001, 0.001, 1] });
  const enter = {
    opacity: deal,
    transform: [{ translateY: deal.interpolate({ inputRange: [0, 1], outputRange: [-50, 0] }) }, { rotate: deal.interpolate({ inputRange: [0, 1], outputRange: ["-10deg", "0deg"] }) }],
  };
  const emoji = entity.code ? countryEmoji(data, entity.code) : "";
  const label = entity.type === "country" ? countryLabel(data, entity.code ?? "") : entity.label;
  return (
    <Animated.View style={[{ width, height }, enter]} accessibilityLabel={state === "revealed" ? label : `${owner}: gizli kart`}>
      <Animated.View style={[c.face, c.back, { borderColor: tint.solid, transform: [lift, { scaleX: backScale }] }]}>
        <View style={c.backPattern} />
        <View style={[c.diamond, { backgroundColor: tint.solid }]}>
          <Text style={[c.diamondQ, { color: tint.on }]}>?</Text>
        </View>
        <Text style={c.brandTop}>FUTGRID</Text>
        <Text style={[c.backOwner, { color: tint.text }]} numberOfLines={1}>
          {caps(owner)}
        </Text>
      </Animated.View>
      <Animated.View style={[c.face, c.front, { borderColor: tint.solid, transform: [lift, { scaleX: frontScale }] }]}>
        <Text style={c.corner}>{entity.type === "club" ? entity.short ?? "" : entity.code}</Text>
        <View style={{ height: width * 0.46, justifyContent: "center" }}>
          <CategoryMark cat={entity} size={width * 0.42} emoji={emoji} />
        </View>
        <Text style={[c.frontLabel, { fontSize: width > 150 ? 17 : 15 }]} numberOfLines={2}>
          {caps(label)}
        </Text>
        <View style={[c.ownerPill, { backgroundColor: tint.solid }]}>
          <Text style={[c.ownerPillText, { color: tint.on }]} numberOfLines={1}>
            {caps(owner)}
          </Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

// ---- answers --------------------------------------------------------------------------------------------
function Face({ player, size }: { player: RawPlayer; size: number }) {
  const uri = photoOf(player);
  const [failed, setFailed] = useState(false);
  if (uri && !failed) return <Image source={{ uri }} onError={() => setFailed(true)} style={{ width: size, height: size, backgroundColor: "#141b2c" }} />;
  return (
    <View style={{ width: size, height: size, backgroundColor: "rgba(255,255,255,0.08)", alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontFamily: font.displayHeavy, fontSize: size * 0.34, color: color.soft }}>{initials(player.name)}</Text>
    </View>
  );
}

export function FoundPlayer({ player, title, tint = color.good }: { player: RawPlayer; title: string; tint?: string }) {
  return (
    <View style={[c.found, { borderLeftColor: tint }]}>
      <Face player={player} size={52} />
      <View style={{ flex: 1 }}>
        <Text style={c.foundTitle}>{caps(title)}</Text>
        <Text style={c.foundName} numberOfLines={1}>
          {player.name.toUpperCase()}
        </Text>
      </View>
    </View>
  );
}

/** "Mümkün cavablar: 23" and the first 8 of them. */
export function AnswerList({ answers, exclude, limit = 8 }: { answers: RawPlayer[]; exclude?: number; limit?: number }) {
  if (!answers.length) return null;
  const list = answers.filter((p) => p.id !== exclude).slice(0, limit);
  return (
    <View>
      <Text style={c.answersTitle}>MÜMKÜN CAVABLAR: {answers.length}</Text>
      <View style={c.answers}>
        {list.map((p) => (
          <View key={p.id} style={c.chip}>
            <Face player={p} size={28} />
            <Text style={c.chipName} numberOfLines={1}>
              {p.name.toUpperCase()}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function FeedbackLine({ feedback, fallback }: { feedback: Feedback; fallback?: string }) {
  const text = feedback?.text ?? fallback;
  if (!text) return null;
  return (
    <View style={[c.feedback, { borderLeftColor: feedback ? toneColor(feedback) : "rgba(255,255,255,0.2)" }]} accessibilityLiveRegion="polite">
      <Text style={[c.feedbackText, { color: feedback ? (feedback.tone === "info" ? color.soft : toneColor(feedback)) : color.muted }]}>{text}</Text>
    </View>
  );
}

const cardWidth = (screen: number) => Math.min(170, Math.floor((Math.min(screen, 520) - 32 - 44 - 20) / 2));

// ---- Tək oyunçu -----------------------------------------------------------------------------------------
type Setup = { data: GameData; pairs: Pair[] | null; sessionId: string | null; startedAt: number };

export function OrtaqSolo({ data, settings, onSettings }: { data: GameData; settings: OrtaqSettings; onSettings: () => void }) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const { width } = useWindowDimensions();
  const ranked = useRankedSession("orta");
  const local = useMemo(() => datasetFor(data, settings.era), [data, settings.era]);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [index, setIndex] = useState(1);
  const [pair, setPair] = useState<Pair | null | undefined>(undefined);
  const [revealed, setRevealed] = useState(false);
  const [phase, setPhase] = useState<"guess" | "done">("guess");
  const [score, setScore] = useState(0);
  const [stats, setStats] = useState({ correct: 0, wrong: 0, skipped: 0 });
  const [found, setFound] = useState<RawPlayer | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [shake, setShake] = useState(0);
  const [over, setOver] = useState(false);
  const seen = useRef(new Set<string>());
  const answers = useRef<Record<string, unknown>[]>([]);
  const runId = useRef(0);

  const deal = useCallback(
    (no: number, s: Setup) => {
      let next: Pair | null;
      if (s.pairs) next = s.pairs[no - 1] ?? null;
      else {
        next = randomPair(s.data, { difficulty: settings.difficulty, avoid: seen.current });
        if (next) seen.current.add(next.key);
      }
      setPair(next);
      setRevealed(false);
      setPhase("guess");
      setFound(null);
      setFeedback(null);
    },
    [settings.difficulty],
  );

  const start = useCallback(async () => {
    const id = ++runId.current;
    seen.current = new Set();
    answers.current = [];
    setSetup(null);
    setPair(undefined);
    setIndex(1);
    setScore(0);
    setStats({ correct: 0, wrong: 0, skipped: 0 });
    setOver(false);
    const session = await ranked.begin(settings.difficulty, { difficulty: settings.difficulty, rounds: settings.rounds });
    let next: Setup | null = null;
    if (session) {
      try {
        // The server checks answers against its own pairs (built from all players), so a ranked
        // game plays exactly those and searches all players.
        const fresh = await freshGameData();
        const puzzle = buildPuzzle("orta", fresh, session.seed, { difficulty: settings.difficulty, rounds: settings.rounds });
        const pairs = (puzzle.pairs ?? []) as Pair[];
        if (pairs.length) next = { data: fresh, pairs, sessionId: session.sessionId, startedAt: Date.now() };
      } catch {
        next = null;
      }
    }
    if (id !== runId.current) return;
    const s = next ?? { data: local, pairs: null, sessionId: null, startedAt: Date.now() };
    setSetup(s);
    deal(1, s);
  }, [ranked.begin, local, settings.difficulty, settings.rounds, deal]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void start();
    return () => {
      runId.current++;
    };
  }, [start]);

  useEffect(() => {
    if (!pair) return;
    const t = setTimeout(() => setRevealed(true), 650);
    return () => clearTimeout(t);
  }, [pair]);

  const gameData = setup?.data ?? local;
  const total = setup?.pairs ? setup.pairs.length : settings.rounds;
  const last = index >= total;
  const list = useMemo(() => (pair && phase === "done" ? commonPlayers(gameData, pair.a, pair.b) : []), [gameData, pair, phase]);
  const search = useCallback((q: string) => searchPlayers(gameData, q), [gameData]);

  if (!setup || pair === undefined) {
    return (
      <View style={k.screen}>
        <GameHeader title="Ortaq oyunçu" />
        <View style={k.center}>
          <ActivityIndicator color={color.accent} />
          <Text style={[k.note, { marginTop: 12 }]}>Kartlar paylanır…</Text>
        </View>
      </View>
    );
  }
  if (!pair) {
    return (
      <View style={k.screen}>
        <GameHeader title="Ortaq oyunçu" />
        <View style={k.center}>
          <Text style={k.note}>Bu səviyyədə uyğun klub və ölkə cütü qalmadı. Səviyyəni dəyiş.</Text>
          <BarButton title="Parametrlər" onPress={onSettings} style={{ marginTop: 16, alignSelf: "stretch" }} />
        </View>
      </View>
    );
  }

  const guess = (player: RawPlayer) => {
    if (phase !== "guess") return;
    if (setup.sessionId) answers.current = [...answers.current, { round: index - 1, playerId: player.id }];
    if (isCommon(pair.a, pair.b, player)) {
      setScore((s) => s + 1);
      setStats((s) => ({ ...s, correct: s.correct + 1 }));
      setFound(player);
      setPhase("done");
      setFeedback(cue({ tone: "ok", text: "Düzdür! +1 xal" }));
      buzz("success");
    } else {
      setScore((s) => s - 1);
      setStats((s) => ({ ...s, wrong: s.wrong + 1 }));
      setFeedback(cue({ tone: "wrong", text: `${player.name} ortaq oyunçu deyil. −1 xal` }));
      setShake((n) => n + 1);
      buzz("error");
    }
  };

  const skip = () => {
    setStats((s) => ({ ...s, skipped: s.skipped + 1 }));
    setPhase("done");
    setFeedback(cue({ tone: "info", text: "Keçdin. Cavablar aşağıdadır." }));
  };

  const next = () => {
    if (last) {
      if (!over && setup.sessionId) void ranked.send({ sessionId: setup.sessionId, answers: answers.current, startedAt: setup.startedAt });
      setOver(true);
      buzz("success");
      return;
    }
    setIndex((i) => i + 1);
    deal(index + 1, setup);
  };

  const w = cardWidth(width);
  const labelA = pair.a.type === "country" ? countryLabel(gameData, pair.a.code ?? "") : pair.a.label;
  const labelB = pair.b.type === "country" ? countryLabel(gameData, pair.b.code ?? "") : pair.b.label;

  return (
    <View style={k.screen}>
      <GameHeader title="Ortaq oyunçu" right={<Stat label="Xal" value={score} tint={score < 0 ? color.bad : color.ink} />} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={c.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          <View style={c.topRow}>
            <Text style={c.topText}>
              SUAL <Text style={c.topNum}>{index}</Text> / {total}
            </Text>
            <Text style={c.topText}>
              {stats.correct} DÜZ · {stats.wrong} SƏHV
            </Text>
          </View>
          <View style={c.table}>
            <PokerCard key={`a-${pair.key}`} data={gameData} entity={pair.a} state={revealed ? "revealed" : "hidden"} owner="Sistem" side="A" width={w} />
            <View style={c.plus}>
              <Text style={c.plusText}>+</Text>
            </View>
            <PokerCard key={`b-${pair.key}`} data={gameData} entity={pair.b} state={revealed ? "revealed" : "hidden"} owner="Sistem" side="B" width={w} />
          </View>
          <View style={{ marginTop: 14, gap: 12 }}>
            {phase === "done" && found ? <FoundPlayer player={found} title="Düzgün cavab" /> : null}
            {phase === "done" ? <AnswerList answers={list} exclude={found?.id} /> : null}
            {!(phase === "done" && found) ? <FeedbackLine feedback={feedback} fallback="Hər iki karta uyğun oyunçunu tap. Düz cavab +1, səhv cavab −1 xal." /> : null}
          </View>
        </ScrollView>

        <View style={[c.bar, { paddingBottom: keyboardOpen ? 10 : insets.bottom + 12 }]}>
          {phase === "guess" ? (
            <>
              <View style={c.messageRow}>
                <Text style={c.message} numberOfLines={1}>
                  {labelA} + {labelB}
                </Text>
                <Pressable accessibilityRole="button" hitSlop={8} onPress={skip} style={c.skip}>
                  <FlagIcon size={14} color={color.muted} />
                  <Text style={c.skipText}>KEÇ</Text>
                </Pressable>
              </View>
              <SearchBox
                search={search}
                keyOf={(p) => p.id}
                render={(p) => <PlayerRow player={p} meta={playerMeta(p)} />}
                onSelect={guess}
                placeholder={`${labelA} və ${labelB} ilə bağlı oyunçunu yaz...`}
                resetKey={`${index}-${phase}`}
                shake={shake}
              />
            </>
          ) : (
            <BarButton title={last ? "Nəticə" : "Növbəti sual"} onPress={next} icon={<ArrowRight size={19} color={color.ink} />} />
          )}
        </View>
      </KeyboardAvoidingView>

      {over ? (
        <ResultSheet
          eyebrow="OYUN BİTDİ"
          eyebrowColor={color.goldHi}
          title={`${score} xal`}
          subtitle={`${total} sualdan ${stats.correct} düz, ${stats.wrong} səhv cavab, ${stats.skipped} keçid.`}
          sound="finish"
          share={{
            kind: "solo",
            game: "ortaq",
            verdict: verdictFor(score, total),
            score: String(score),
            tail: " xal",
            stats: [
              { value: `${stats.correct}/${total}`, label: "düz cavab", tone: "good" },
              { value: String(stats.wrong), label: "səhv", tone: "bad" },
            ],
          }}
          note={
            <RatingNote game="Ortaq oyunçu" ranked={Boolean(setup.sessionId)} finish={ranked.finish} sending={ranked.sending} sendError={ranked.sendError} onRetry={ranked.retry} />
          }
          onAgain={() => void start()}
          onSettings={onSettings}
        />
      ) : null}
    </View>
  );
}

// ---- Eyni ekran ---------------------------------------------------------------------------------------
function ScorePanel({ name, score, side, status, active }: { name: string; score: number; side: Side; status: string; active: boolean }) {
  const tint = SIDE[side];
  return (
    <View style={[c.panel, active && { borderColor: tint.solid, backgroundColor: tint.soft }]}>
      <Text style={[c.panelName, { color: tint.text }]} numberOfLines={1}>
        {caps(name)}
      </Text>
      <Text style={c.panelScore}>{score}</Text>
      <Text style={c.panelStatus} numberOfLines={1}>
        {caps(status)}
      </Text>
    </View>
  );
}

function Curtain({ picker, otherName, side, step, round, onReady }: { picker: string; otherName: string; side: Side; step: 1 | 2; round: number; onReady: () => void }) {
  const tint = SIDE[side];
  const steps = [step === 1 ? picker : otherName, step === 1 ? otherName : picker];
  return (
    <View style={c.curtain}>
      <Text style={c.curtainEyebrow}>
        RAUND {round} · ADDIM {step} / 2
      </Text>
      <Text style={c.curtainSmall}>İndi seçim edir</Text>
      <Text style={[c.curtainName, { color: tint.text }]} numberOfLines={1}>
        {caps(picker)}
      </Text>
      <View style={[c.curtainCard, { borderColor: tint.solid }]}>
        <View style={c.curtainHead}>
          <View style={[c.curtainIcon, { backgroundColor: tint.solid }]}>
            <Hand size={17} color={tint.on} />
          </View>
          <Text style={c.curtainWho}>{caps(picker)}</Text>
        </View>
        <Text style={c.curtainText}>
          {step === 1
            ? "Cihazı götür və bir klub seç. Seçimin kart açılana qədər gizli qalacaq."
            : "Cihazı götür və bir klub və ya ölkə seç. Seçimin kart açılana qədər gizli qalacaq."}
        </Text>
      </View>
      <View style={c.curtainCard}>
        <View style={c.curtainHead}>
          <View style={[c.curtainIcon, { backgroundColor: color.deep }]}>
            <EyeOff size={17} color={color.ink} />
          </View>
          <Text style={[c.curtainWho, { color: SIDE[other(side)].text }]}>{caps(otherName)}</Text>
        </View>
        <Text style={c.curtainText}>
          Ekrana baxma, üzünü çevir. {step === 1 ? `${picker} seçəndən sonra növbə sənə keçəcək.` : "Seçimdən sonra kartlar birlikdə açılacaq."}
        </Text>
      </View>
      <BarButton title={`${picker} hazırdır, seçimə başla`} onPress={onReady} icon={<ArrowRight size={19} color={color.ink} />} style={{ marginTop: 14, alignSelf: "stretch" }} />
      <View style={c.steps}>
        {[`${steps[0]} seçir`, `${steps[1]} seçir`, "Kartlar açılır"].map((label, i) => {
          const state = i + 1 < step ? "done" : i + 1 === step ? "now" : "next";
          return (
            <View key={i} style={[c.stepPill, state === "now" && { backgroundColor: color.accent }, state === "done" && { backgroundColor: color.goodSoft }]}>
              <Text style={[c.stepText, state === "now" && { color: color.ink }, state === "done" && { color: color.good }]}>
                {state === "done" ? "✓" : i + 1} {label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function OrtaqVersus({ data, settings, names, onSettings }: { data: GameData; settings: OrtaqSettings; names: Record<Side, string>; onSettings: () => void }) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const { width } = useWindowDimensions();
  const gameData = useMemo(() => datasetFor(data, settings.era), [data, settings.era]);
  const target = settings.target === "unlimited" ? Infinity : settings.target;
  const [round, setRound] = useState(1);
  const [starter, setStarter] = useState<Side>("A");
  const [picks, setPicks] = useState<Record<Side, Entity | null>>({ A: null, B: null });
  const [phase, setPhase] = useState<"pick1" | "pick2" | "ready" | "answer" | "done">("pick1");
  const [curtain, setCurtain] = useState(true);
  const [answerer, setAnswerer] = useState<Side | null>(null);
  const [score, setScore] = useState({ A: 0, B: 0 });
  const [wrongs, setWrongs] = useState({ A: 0, B: 0 });
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [result, setResult] = useState<{ player?: RawPlayer; by?: Side; none?: boolean } | null>(null);
  const [showAnswers, setShowAnswers] = useState(false);
  const [showEnd, setShowEnd] = useState(false);
  const [shake, setShake] = useState(0);

  const second = other(starter);
  const picker: Side | null = phase === "pick1" ? starter : phase === "pick2" ? second : null;
  const revealed = phase === "answer" || phase === "done";
  const answers = useMemo(() => (revealed && picks.A && picks.B ? commonPlayers(gameData, picks.A, picks.B) : []), [revealed, gameData, picks]);
  const problem = revealed ? pairProblem(picks.A, picks.B) : null;
  const winner: Side | null = score.A >= target ? "A" : score.B >= target ? "B" : null;

  const cardState = (s: Side) => (picks[s] ? (revealed ? "revealed" : "hidden") : picker === s && !curtain ? "waiting" : "idle");
  const status = (s: Side) =>
    picker === s ? "seçir" : answerer === s ? "cavab verir" : result?.by === s ? "+1" : phase === "ready" && picks[s] ? "hazır" : "";

  const searchEntity = useCallback(
    (q: string) => searchEntities(gameData, q, { types: phase === "pick1" ? ["club"] : ["club", "country"] }),
    [gameData, phase],
  );
  const searchPlayer = useCallback((q: string) => searchPlayers(gameData, q), [gameData]);

  const pick = (entity: Entity) => {
    if (!picker) return;
    setPicks((p) => ({ ...p, [picker]: entity }));
    setFeedback(null);
    if (phase === "pick1") {
      setPhase("pick2");
      setCurtain(true);
    } else setPhase("ready");
  };

  const reveal = () => {
    setPhase("answer");
    setAnswerer(null);
    const issue = pairProblem(picks.A, picks.B);
    if (issue) {
      setFeedback(cue({ tone: "wrong", text: issue }));
      return;
    }
    if (!commonPlayers(gameData, picks.A!, picks.B!).length) {
      setPhase("done");
      setResult({ none: true });
      setFeedback(cue({ tone: "info", text: "Bu cütün ortaq oyunçusu yoxdur. Xal verilmir." }));
      return;
    }
    setFeedback(cue({ tone: "info", text: "Kim birinci deyirsə, adını seçsin və oyunçunu yazsın." }));
  };

  const answer = (player: RawPlayer) => {
    if (!answerer || !picks.A || !picks.B) return;
    if (isCommon(picks.A, picks.B, player)) {
      const next = { ...score, [answerer]: score[answerer] + 1 };
      setScore(next);
      setResult({ player, by: answerer });
      setPhase("done");
      setFeedback(null);
      buzz("success");
      if (next[answerer] >= target) setShowEnd(true);
    } else {
      // Every 2nd wrong answer in a round costs a point; the 1st is a warning.
      const count = (wrongs[answerer] ?? 0) + 1;
      const penalty = count % 2 === 0;
      setWrongs((w) => ({ ...w, [answerer]: count }));
      if (penalty) setScore((s) => ({ ...s, [answerer]: s[answerer] - 1 }));
      setFeedback(cue({
        tone: "wrong",
        text: penalty
          ? `${names[answerer]}: ${player.name} ortaq oyunçu deyil. −1 xal`
          : `${names[answerer]}: ${player.name} ortaq oyunçu deyil. Xəbərdarlıq — növbəti səhv −1 xal`,
      }));
      setShake((n) => n + 1);
      buzz("error");
      setAnswerer(null);
    }
  };

  const giveUp = () => {
    setPhase("done");
    setResult({ none: false });
    setShowAnswers(true);
    setFeedback(cue({ tone: "info", text: "Heç kim tapmadı. Xal verilmir." }));
  };

  const startRound = (no: number, first: Side) => {
    setWrongs({ A: 0, B: 0 });
    setRound(no);
    setStarter(first);
    setPicks({ A: null, B: null });
    setPhase("pick1");
    setCurtain(true);
    setAnswerer(null);
    setFeedback(null);
    setResult(null);
    setShowAnswers(false);
  };
  const newMatch = () => {
    setScore({ A: 0, B: 0 });
    setShowEnd(false);
    startRound(1, "A");
  };

  const w = cardWidth(width);
  const showCurtain = Boolean(picker && curtain);

  return (
    <View style={k.screen}>
      <GameHeader title="Ortaq oyunçu" right={<Stat label="Raund" value={round} />} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={c.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          <View style={c.panels}>
            <ScorePanel name={names.A} score={score.A} side="A" status={status("A")} active={picker === "A" || answerer === "A" || result?.by === "A"} />
            <ScorePanel name={names.B} score={score.B} side="B" status={status("B")} active={picker === "B" || answerer === "B" || result?.by === "B"} />
          </View>
          <Text style={c.targetText}>{target === Infinity ? "LİMİTSİZ OYUN" : `${target} XALA QƏDƏR`}</Text>

          {showCurtain && picker ? (
            <Curtain picker={names[picker]} otherName={names[other(picker)]} side={picker} step={phase === "pick1" ? 1 : 2} round={round} onReady={() => setCurtain(false)} />
          ) : (
            <>
              <View style={c.table}>
                <PokerCard key={`A-${round}-${picks.A?.key ?? "x"}`} data={gameData} entity={picks.A} state={cardState("A")} owner={names.A} side="A" width={w} />
                <View style={c.plus}>
                  <Text style={[c.plusText, { fontSize: 13 }]}>VS</Text>
                </View>
                <PokerCard key={`B-${round}-${picks.B?.key ?? "x"}`} data={gameData} entity={picks.B} state={cardState("B")} owner={names.B} side="B" width={w} />
              </View>
              <View style={{ marginTop: 14, gap: 12 }}>
                {picker ? (
                  <Text style={c.pickTitle}>
                    <Text style={{ color: SIDE[picker].text }}>{phase === "pick1" ? "1 / 2  " : "2 / 2  "}</Text>
                    {names[picker]}, {phase === "pick1" ? "klub seç" : "klub və ya ölkə seç"}
                  </Text>
                ) : null}
                {phase === "done" && result?.player && result.by ? <FoundPlayer player={result.player} title={`${names[result.by]} tapdı · +1`} tint={SIDE[result.by].solid} /> : null}
                {phase === "done" && (showAnswers || result?.player) ? <AnswerList answers={answers} exclude={result?.player?.id} /> : null}
                <FeedbackLine feedback={feedback} />
              </View>
            </>
          )}
        </ScrollView>

        {!showCurtain ? (
          <View style={[c.bar, { paddingBottom: keyboardOpen ? 10 : insets.bottom + 12 }]}>
            {picker ? (
              <SearchBox<Entity>
                search={searchEntity}
                keyOf={(e) => e.key}
                render={(e) => (
                  <>
                    <View style={{ width: 34, alignItems: "center" }}>
                      <CategoryMark cat={e} size={26} emoji={e.code ? countryEmoji(gameData, e.code) : ""} />
                    </View>
                    <Text style={k.resultName} numberOfLines={1}>
                      {e.type === "country" ? countryLabel(gameData, e.code ?? "") : e.label}
                    </Text>
                    <Text style={k.resultMeta}>{e.type === "club" ? "klub" : "ölkə"}</Text>
                  </>
                )}
                onSelect={pick}
                placeholder={phase === "pick1" ? "Klubun adını yaz..." : "Klub və ya ölkə yaz..."}
                resetKey={`${round}-${phase}`}
                secret
                tint={SIDE[picker].solid}
              />
            ) : phase === "ready" ? (
              <BarButton title="Kartları aç" onPress={reveal} icon={<Eye size={19} color={color.ink} />} />
            ) : phase === "answer" && problem ? (
              <BarButton title="Yenidən seçin" onPress={() => startRound(round, starter)} icon={<Undo2 size={19} color={color.ink} />} />
            ) : phase === "answer" ? (
              <>
                <View style={c.sayRow}>
                  {(["A", "B"] as Side[]).map((s) => {
                    const on = answerer === s;
                    return (
                      <Pressable
                        key={s}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        onPress={() => {
                          tap();
                          setAnswerer(s);
                        }}
                        style={[c.say, { borderColor: on ? SIDE[s].solid : "rgba(255,255,255,0.1)", backgroundColor: on ? SIDE[s].solid : "rgba(255,255,255,0.04)" }]}
                      >
                        <Text style={[c.sayText, { color: on ? SIDE[s].on : SIDE[s].text }]} numberOfLines={1}>
                          {caps(`${names[s]} deyir`)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <SearchBox
                  search={searchPlayer}
                  keyOf={(p) => p.id}
                  render={(p) => <PlayerRow player={p} meta={playerMeta(p)} />}
                  onSelect={answer}
                  placeholder={answerer ? `${names[answerer]}, ortaq oyunçunu yaz...` : "Əvvəlcə kimin cavab verdiyini seç"}
                  resetKey={`${round}-${answerer ?? ""}`}
                  disabled={!answerer}
                  shake={shake}
                  tint={answerer ? SIDE[answerer].solid : undefined}
                />
                <Pressable accessibilityRole="button" onPress={giveUp} style={c.giveUp}>
                  <FlagIcon size={14} color={color.muted} />
                  <Text style={c.skipText}>TAPA BİLMƏDİK</Text>
                </Pressable>
              </>
            ) : (
              <View style={{ flexDirection: "row", gap: 10 }}>
                {winner ? (
                  <BarButton title="Yeni oyun" onPress={newMatch} icon={<RotateCcw size={18} color={color.ink} />} style={{ flex: 1 }} />
                ) : (
                  <BarButton title="Növbəti raund" onPress={() => startRound(round + 1, second)} icon={<ArrowRight size={18} color={color.ink} />} style={{ flex: 1 }} />
                )}
                {!showAnswers && !result?.player && answers.length > 0 ? (
                  <BarButton title="Cavablar" onPress={() => setShowAnswers(true)} icon={<Eye size={18} color={color.ink} />} style={c.ghost} />
                ) : (
                  <BarButton title="Parametrlər" onPress={onSettings} style={c.ghost} />
                )}
              </View>
            )}
          </View>
        ) : null}
      </KeyboardAvoidingView>

      {showEnd && winner ? (
        <ResultSheet
          eyebrow="OYUN BİTDİ"
          eyebrowColor={SIDE[winner].text}
          title={`${names[winner]} qazandı!`}
          subtitle={`Hesab: ${names.A} ${score.A} – ${score.B} ${names.B}`}
          note={null}
          againLabel="YENİ OYUN"
          sound="finish"
          share={{
            kind: "duel",
            game: "ortaq",
            chip: "ORTAQ OYUNÇU · EYNİ EKRAN",
            players: [
              { name: names.A, score: score.A },
              { name: names.B, score: score.B },
            ],
            winner: winner === "A" ? 0 : 1,
          }}
          onAgain={newMatch}
          onSettings={onSettings}
        />
      ) : null}
    </View>
  );
}

const c = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 24 },
  topRow: { marginTop: 6, marginBottom: 12, flexDirection: "row", justifyContent: "space-between" },
  topText: { fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1.4, color: color.faint },
  topNum: { fontFamily: font.num, fontSize: 14, color: color.ink },
  table: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 14, borderRadius: 24, borderWidth: 1, borderColor: "rgba(255,255,255,0.05)", backgroundColor: "rgba(61,107,255,0.05)" },
  plus: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: "rgba(255,255,255,0.15)", backgroundColor: color.surface, alignItems: "center", justifyContent: "center" },
  plusText: { fontFamily: font.displayHeavy, fontSize: 18, color: color.soft },

  face: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0, borderRadius: 18, borderWidth: 2, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  back: { backgroundColor: "#0c1426" },
  backPattern: { position: "absolute", left: 8, top: 8, right: 8, bottom: 8, borderRadius: 12, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", backgroundColor: "rgba(61,107,255,0.08)" },
  diamond: { width: 58, height: 58, borderRadius: 12, transform: [{ rotate: "45deg" }], alignItems: "center", justifyContent: "center" },
  diamondQ: { transform: [{ rotate: "-45deg" }], fontFamily: font.displayBlack, fontSize: 30 },
  brandTop: { position: "absolute", left: 12, top: 10, fontFamily: font.displayHeavy, fontSize: 10, letterSpacing: 2, color: "rgba(255,255,255,0.45)" },
  backOwner: { position: "absolute", left: 8, right: 8, bottom: 22, textAlign: "center", fontFamily: font.displayHeavy, fontSize: 12, letterSpacing: 1.6 },
  front: { backgroundColor: "#111827", paddingHorizontal: 8, gap: 8 },
  corner: { position: "absolute", left: 10, top: 8, fontFamily: font.displayHeavy, fontSize: 13, color: color.ink },
  frontLabel: { textAlign: "center", fontFamily: font.displayHeavy, lineHeight: 19, color: color.ink },
  ownerPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, maxWidth: "90%" },
  ownerPillText: { fontFamily: font.displayHeavy, fontSize: 11, letterSpacing: 1 },
  empty: { borderRadius: 18, borderWidth: 2, borderStyle: "dashed", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: "rgba(255,255,255,0.03)" },
  emptyQ: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  emptyQText: { fontFamily: font.displayHeavy, fontSize: 24 },
  emptyLabel: { maxWidth: "90%", fontFamily: font.displayHeavy, fontSize: 12, letterSpacing: 1.6 },

  found: { flexDirection: "row", alignItems: "center", gap: 12, padding: 8, borderLeftWidth: 3, backgroundColor: "rgba(52,211,153,0.08)" },
  foundTitle: { fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1.4, color: color.good },
  foundName: { fontFamily: font.displayHeavy, fontSize: 21, color: color.ink },
  answersTitle: { marginBottom: 8, fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1.4, color: color.muted },
  answers: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { width: "48.8%", flexDirection: "row", alignItems: "center", gap: 7, paddingRight: 8, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", backgroundColor: "rgba(255,255,255,0.04)" },
  chipName: { flex: 1, fontFamily: font.displayHeavy, fontSize: 12, letterSpacing: 0.4, color: color.ink },
  feedback: { paddingHorizontal: 14, paddingVertical: 10, borderLeftWidth: 2, backgroundColor: "rgba(255,255,255,0.04)" },
  feedbackText: { textAlign: "center", fontFamily: font.bodySemi, fontSize: 14, lineHeight: 19 },

  bar: { paddingHorizontal: 16, paddingTop: 8, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.06)", backgroundColor: color.page },
  messageRow: { minHeight: 30, marginBottom: 6, flexDirection: "row", alignItems: "center", gap: 10 },
  message: { flex: 1, fontFamily: font.displayHeavy, fontSize: 14, color: color.soft },
  skip: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 },
  skipText: { fontFamily: font.display, fontSize: 14, letterSpacing: 0.6, color: color.muted },
  giveUp: { marginTop: 8, alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 },
  ghost: { flex: 1, backgroundColor: "transparent", borderWidth: 1, borderColor: color.lineStrong },

  panels: { marginTop: 6, flexDirection: "row", gap: 10 },
  panel: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 16, borderWidth: 2, borderColor: "rgba(255,255,255,0.08)", backgroundColor: "rgba(255,255,255,0.03)" },
  panelName: { fontFamily: font.displayHeavy, fontSize: 14, letterSpacing: 0.8 },
  panelScore: { fontFamily: font.num, fontSize: 30, lineHeight: 36, color: color.ink },
  panelStatus: { height: 15, fontFamily: font.bodySemi, fontSize: 10, letterSpacing: 1.4, color: color.faint },
  targetText: { marginTop: 8, marginBottom: 10, textAlign: "center", fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1.8, color: color.faint },
  pickTitle: { textAlign: "center", fontFamily: font.displayHeavy, fontSize: 18, color: color.ink },
  sayRow: { flexDirection: "row", gap: 8, marginBottom: 8 },
  say: { flex: 1, height: 46, borderRadius: 14, borderWidth: 2, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  sayText: { fontFamily: font.displayHeavy, fontSize: 15, letterSpacing: 0.5 },

  curtain: { marginTop: 4, alignItems: "center", padding: 16, borderRadius: 24, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", backgroundColor: "#0b1020" },
  curtainEyebrow: { fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1.8, color: color.faint },
  curtainSmall: { marginTop: 8, fontFamily: font.body, fontSize: 14, color: color.muted },
  curtainName: { marginTop: 2, fontFamily: font.displayBlack, fontSize: 38, lineHeight: 42 },
  curtainCard: { marginTop: 12, alignSelf: "stretch", padding: 14, borderRadius: 18, borderWidth: 2, borderColor: "rgba(255,255,255,0.1)", backgroundColor: color.surface },
  curtainHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  curtainIcon: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  curtainWho: { fontFamily: font.displayHeavy, fontSize: 16, color: color.ink },
  curtainText: { marginTop: 8, fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.inkSoft },
  steps: { marginTop: 14, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 },
  stepPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: color.page2 },
  stepText: { fontFamily: font.bodySemi, fontSize: 11, color: color.muted },
});
