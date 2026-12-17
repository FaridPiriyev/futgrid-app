import { ArrowRight, Eye } from "lucide-react-native";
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
import { buildPuzzle, type GameData, type RawClub, type RawPlayer } from "../../core";
import { freshGameData } from "../../data/gameData";
import { getPref, setPref } from "../../lib/prefs";
import { color, font } from "../../theme";
import { buzz, tap } from "../../ui/kit";
import { chainColumns } from "../career/Game";
import { useReduceMotion } from "../wordle/Board";
import {
  DIFFICULTIES,
  ageOf,
  careerPath,
  checkClub,
  nextEmpty,
  orderPool,
  pickOrderPlayers,
  type Difficulty,
} from "../career/logic";
import { POSITION_NAME, countryOf } from "../playerInfo";
import {
  BarButton,
  ClubBox,
  ClubRow,
  GameHeader,
  Lives,
  Photo,
  RatingNote,
  ResultSheet,
  SearchBox,
  Stat,
  boxWidth,
  k,
  useKeyboardOpen,
  useRankedSession,
  type BoxState,
} from "../shared/kit";
import { searchClubs } from "../shared/search";
import { verdictFor } from "../../share/types";
import { caps } from "../../lib/text";
import { cue, play } from "../../lib/sound";

/**
 * Klubları sırala, as on the site (components/games/sirala/ClubOrderGame.jsx): 10 players, one
 * box per club of the career; pick a box and name the club that goes there. Every right club is
 * a point. Ranked when the server opens a session (the players are then game-core's).
 */

const bestKey = (d: Difficulty) => `sirala:best:${d}`;
export const loadOrderBest = (d: Difficulty) => Number(getPref(bestKey(d), 0)) || 0;

type Setup = { data: GameData; players: RawPlayer[]; sessionId: string | null; startedAt: number };
type Result = { player: RawPlayer; found: number; total: number };
type Message = { type: "ok" | "bad" | "info"; text: string } | null;

export function ClubOrderGame({
  data,
  difficulty,
  lives,
  showYears,
  onSettings,
}: {
  data: GameData;
  difficulty: Difficulty;
  lives: number;
  showYears: boolean;
  onSettings: () => void;
}) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const ranked = useRankedSession("clubOrder");
  const [setup, setSetup] = useState<Setup | null>(null);
  const [idx, setIdx] = useState(0);
  const [filled, setFilled] = useState<boolean[]>([]);
  const [active, setActive] = useState<number | null>(0);
  const [mistakes, setMistakes] = useState(0);
  const [status, setStatus] = useState<"play" | "won" | "lost">("play");
  const [results, setResults] = useState<Result[]>([]);
  const [message, setMessage] = useState<Message>(null);
  const [shake, setShake] = useState(0);
  const [over, setOver] = useState(false);
  const [best, setBest] = useState(() => loadOrderBest(difficulty));
  const [newRecord, setNewRecord] = useState(false);
  const answers = useRef<Record<string, unknown>[]>([]);
  const runId = useRef(0);

  const openRound = useCallback((s: Setup, i: number) => {
    const player = s.players[i];
    setIdx(i);
    setFilled(player ? Array(careerPath(s.data, player).length).fill(false) : []);
    setActive(0);
    setMistakes(0);
    setStatus("play");
    setMessage(null);
  }, []);

  const start = useCallback(async () => {
    const id = ++runId.current;
    setSetup(null);
    setResults([]);
    setOver(false);
    setNewRecord(false);
    answers.current = [];
    const session = await ranked.begin(difficulty, { difficulty });
    let next: Setup | null = null;
    if (session) {
      try {
        const fresh = await freshGameData();
        const puzzle = buildPuzzle("clubOrder", fresh, session.seed, { difficulty });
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
    const ready = next ?? { data, players: pickOrderPlayers(orderPool(data, difficulty), Math.random), sessionId: null, startedAt: Date.now() };
    setSetup(ready);
    openRound(ready, 0);
  }, [ranked.begin, data, difficulty, openRound]);

  useEffect(() => {
    void start();
    return () => {
      runId.current++;
    };
  }, [start]);

  const target = setup?.players[idx] ?? null;
  const gameData = setup?.data ?? data;
  const path = useMemo(() => (target ? careerPath(gameData, target) : []), [gameData, target]);
  const search = useCallback((q: string) => searchClubs(gameData, q), [gameData]);

  if (!setup || !target || filled.length !== path.length) {
    return (
      <View style={k.screen}>
        <GameHeader title="Klubları sırala" />
        <View style={k.center}>
          {setup && !target ? (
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
  const limited = lives > 0;
  const left = limited ? Math.max(0, lives - mistakes) : 0;
  const found = filled.filter(Boolean).length;
  const score = results.reduce((s, r) => s + r.found, 0);
  const shownScore = score + (status === "play" ? found : 0);

  const finishRound = (nextFilled: boolean[], wrongs = mistakes) => {
    const n = nextFilled.filter(Boolean).length;
    answers.current = [
      ...answers.current,
      {
        round: idx,
        clubIds: path.map((step, i) => (nextFilled[i] ? step.club.id : -1)),
        // Showing the answer without a single mistake is giving up, not a wrong answer.
        ...(n < path.length && !wrongs ? { skip: true } : {}),
      },
    ];
    setResults((r) => [...r, { player: target, found: n, total: path.length }]);
    setStatus(n === path.length ? "won" : "lost");
    buzz(n === path.length ? "success" : "error");
    play(n === path.length ? "win" : "lose");
  };

  const fail = (text: string) => {
    setMessage(cue({ type: "bad", text }));
    setShake((n) => n + 1);
    const m = mistakes + 1;
    setMistakes(m);
    if (limited && m >= lives) finishRound(filled, m);
    else buzz("error");
  };

  const pick = (club: RawClub) => {
    if (status !== "play" || active === null) return;
    const res = checkClub(path, filled, active, club.id);
    if (res === "hit") {
      const next = filled.map((v, i) => (i === active ? true : v));
      setFilled(next);
      setMessage(cue({ type: "ok", text: `${club.name} — düzdür!` }));
      if (next.every(Boolean)) finishRound(next);
      else {
        tap();
        setActive(nextEmpty(next, active + 1));
      }
      return;
    }
    if (res === "used") {
      setMessage(cue({ type: "info", text: `${club.name} artıq yerləşdirilib` }));
      return;
    }
    if (res === "elsewhere") return fail(`${club.name} onun karyerasında var, amma başqa qutuda`);
    fail(`${club.name} onun karyerasında yoxdur`);
  };

  const next = () => {
    if (idx + 1 >= setup.players.length) {
      if (score > best) {
        setBest(score);
        setNewRecord(true);
        setPref(bestKey(difficulty), score);
      }
      setOver(true);
      if (setup.sessionId) void ranked.send({ sessionId: setup.sessionId, answers: answers.current, startedAt: setup.startedAt });
      return;
    }
    openRound(setup, idx + 1);
  };

  const country = countryOf(gameData, target);
  const age = ageOf(target);
  const meta = [
    country ? `${target.nationality_code?.includes("-") ? "" : `${country.flag} `}${country.name}` : null,
    target.position ? POSITION_NAME[target.position] : null,
    age ? `${age} yaş` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const boxState = (i: number): BoxState =>
    filled[i] ? "hit" : status !== "play" ? "lost" : active === i ? "active" : "empty";
  const columns = chainColumns(path.length);
  const w = boxWidth(width, columns);
  const level = DIFFICULTIES.find((d) => d.key === difficulty)?.label ?? "";
  const totalBoxes = results.reduce((s, r) => s + r.total, 0);

  return (
    <View style={k.screen}>
      <GameHeader title="Klubları sırala" right={<Stat label="Xal" value={shownScore} />} />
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
            {limited ? (
              <Lives total={lives} left={left} />
            ) : (
              <Text style={s.round}>
                SƏHV <Text style={s.roundNum}>{mistakes}</Text>
              </Text>
            )}
          </View>

          <PlayerCard key={target.id} player={target} meta={meta} clubs={path.length} />

          <Text style={s.steps}>Qutuya toxun, sonra o sıradakı klubu yaz</Text>
          <View style={s.slots}>
            {path.map((step, i) => {
              const state = boxState(i);
              const open = state === "hit" || state === "lost";
              return (
                <ClubBox
                  key={`${target.id}-${i}`}
                  club={step.club}
                  index={i}
                  years={showYears || open ? step.years : "····"}
                  state={state}
                  width={w}
                  reduceMotion={reduceMotion}
                  delay={i * 70}
                  onPress={status === "play" ? () => setActive(i) : undefined}
                />
              );
            })}
          </View>

          {status !== "play" ? (
            <View style={[s.roundEnd, status === "won" ? s.roundWon : s.roundLost]}>
              <View style={{ flex: 1 }}>
                <Text style={[s.roundEndTag, { color: status === "won" ? color.good : color.bad }]}>
                  {status === "won" ? "ƏLA! BÜTÜN KLUBLAR YERİNDƏ" : "RAUND BİTDİ"}
                </Text>
                <Text style={s.roundEndText}>
                  +{found} xal <Text style={s.roundEndSub}>{found} / {path.length}</Text>
                </Text>
              </View>
            </View>
          ) : null}

          <View style={s.modeRow}>
            <View style={[s.modeDot, { backgroundColor: isRanked ? color.good : color.faint }]} />
            <Text style={s.modeText}>{isRanked ? `Reytinqli · ${level}` : `Məşq · ${level} · reytinqə yazılmır`}</Text>
          </View>
        </ScrollView>

        <View style={[s.bar, { paddingBottom: keyboardOpen ? 10 : insets.bottom + 12 }]}>
          {status === "play" ? (
            <>
              <View style={s.messageRow}>
                {message ? (
                  <Text
                    key={`${message.text}-${shake}`}
                    style={[s.message, { color: message.type === "ok" ? color.good : message.type === "bad" ? color.bad : color.muted }]}
                    numberOfLines={2}
                  >
                    {message.text}
                  </Text>
                ) : (
                  <Text style={[s.message, { color: color.faint }]}>
                    {found} / {path.length} klub tapıldı
                  </Text>
                )}
                <Pressable accessibilityRole="button" hitSlop={8} onPress={() => finishRound(filled)} style={s.reveal}>
                  <Eye size={15} color={color.muted} />
                  <Text style={s.revealText}>CAVAB</Text>
                </Pressable>
              </View>
              <SearchBox
                search={search}
                keyOf={(c) => c.id}
                render={(c) => <ClubRow club={c} />}
                onSelect={pick}
                placeholder={`Qutu ${(active ?? 0) + 1}: klubu yaz...`}
                resetKey={`${idx}-${active}`}
                shake={shake}
              />
            </>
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
          title={`${score} / ${totalBoxes}`}
          subtitle={`düzgün yerləşdirilən klub · Rekord ${Math.max(best, score)}`}
          note={
            <RatingNote
              game="Klubları sırala"
              ranked={isRanked}
              finish={ranked.finish}
              sending={ranked.sending}
              sendError={ranked.sendError}
              onRetry={ranked.retry}
            />
          }
          share={{
            kind: "solo",
            game: "sirala",
            chip: caps(`Klubları sırala · ${level}`),
            verdict: verdictFor(score, totalBoxes, newRecord),
            score: String(score),
            tail: `/${totalBoxes}`,
            stats: [
              { value: String(results.length), label: "futbolçu", tone: "good" },
              { value: String(Math.max(best, score)), label: "rekord" },
            ],
          }}
          onAgain={() => void start()}
          onSettings={onSettings}
        >
          <ScrollView style={{ maxHeight: 236 }} contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
            {results.map((r, i) => (
              <View key={`${r.player.id}-${i}`} style={s.listRow}>
                <Photo player={r.player} size={26} />
                <Text style={s.listName} numberOfLines={1}>
                  {r.player.name}
                </Text>
                <View
                  style={[
                    s.listBadge,
                    r.found === r.total ? { backgroundColor: "#1f7a52" } : r.found ? { backgroundColor: "rgba(61,107,255,0.18)" } : { backgroundColor: "rgba(248,113,113,0.16)" },
                  ]}
                >
                  <Text style={[s.listBadgeText, { color: r.found === r.total ? color.ink : r.found ? color.accentHi : "#fca5a5" }]}>
                    {r.found}/{r.total}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>
        </ResultSheet>
      ) : null}
    </View>
  );
}

function PlayerCard({ player, meta, clubs }: { player: RawPlayer; meta: string; clubs: number }) {
  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [enter]);
  return (
    <Animated.View style={[s.card, { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>
      <Photo player={player} size={64} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.cardTag}>BU FUTBOLÇUNUN KLUBLARI</Text>
        <Text style={s.cardName} numberOfLines={2}>
          {player.name.toUpperCase()}
        </Text>
        {meta ? (
          <Text style={s.cardMeta} numberOfLines={2}>
            {meta}
          </Text>
        ) : null}
      </View>
      <View style={s.count}>
        <Text style={s.countNum}>{clubs}</Text>
        <Text style={s.countLabel}>KLUB</Text>
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 20 },
  roundBar: { marginTop: 6, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  round: { fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1.6, color: color.faint },
  roundNum: { fontFamily: font.num, fontSize: 14, color: color.ink },

  card: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    backgroundColor: "#0e1320",
  },
  cardTag: { fontFamily: font.bodySemi, fontSize: 10, letterSpacing: 1.6, color: color.accentHi },
  cardName: { fontFamily: font.displayHeavy, fontSize: 23, lineHeight: 25, color: color.ink },
  cardMeta: { fontFamily: font.body, fontSize: 12, color: color.muted },
  count: { alignItems: "center", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: color.gold },
  countNum: { fontFamily: font.num, fontSize: 20, lineHeight: 22, color: color.onGold },
  countLabel: { fontFamily: font.displayHeavy, fontSize: 10, letterSpacing: 1, color: color.onGold },

  steps: { marginTop: 16, marginBottom: 10, textAlign: "center", fontFamily: font.body, fontSize: 12, color: color.faint },
  slots: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },

  roundEnd: { marginTop: 16, flexDirection: "row", alignItems: "center", padding: 14, borderRadius: 18, borderWidth: 1, backgroundColor: "#0e1320" },
  roundWon: { borderColor: "rgba(52,211,153,0.55)" },
  roundLost: { borderColor: "rgba(248,113,113,0.45)" },
  roundEndTag: { fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1.4 },
  roundEndText: { marginTop: 2, fontFamily: font.displayHeavy, fontSize: 26, color: color.ink },
  roundEndSub: { fontFamily: font.num, fontSize: 15, color: color.muted },

  modeRow: { marginTop: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  modeDot: { width: 7, height: 7, borderRadius: 4 },
  modeText: { fontFamily: font.body, fontSize: 12, color: "#8f9ab8" },

  bar: { paddingHorizontal: 16, paddingTop: 8, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.06)", backgroundColor: color.page },
  messageRow: { minHeight: 30, marginBottom: 6, flexDirection: "row", alignItems: "center", gap: 10 },
  message: { flex: 1, fontFamily: font.bodySemi, fontSize: 13, lineHeight: 17 },
  reveal: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 4 },
  revealText: { fontFamily: font.display, fontSize: 14, letterSpacing: 0.6, color: color.muted },

  list: { gap: 6, padding: 12, borderRadius: 16, backgroundColor: "#0a0e18" },
  listRow: { flexDirection: "row", alignItems: "center", gap: 10, height: 30 },
  listName: { flex: 1, fontFamily: font.body, fontSize: 14, color: "#c3cbe0" },
  listBadge: { paddingHorizontal: 9, paddingVertical: 2, borderRadius: 999 },
  listBadgeText: { fontFamily: font.num, fontSize: 13 },
});
