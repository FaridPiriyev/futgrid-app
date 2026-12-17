import { Check, Flag, Timer, X } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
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
import { imageUrl } from "../../api";
import { buildPuzzle, type GameData, type RawClub, type RawPlayer } from "../../core";
import { freshGameData } from "../../data/gameData";
import { getPref, setPref } from "../../lib/prefs";
import { color, font } from "../../theme";
import { buzz, tap } from "../../ui/kit";
import { useReduceMotion } from "../wordle/Board";
import {
  ClubLogo,
  GameHeader,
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
  SHUFFLE_MS,
  SPIN_FIRST_STOP,
  SPIN_STEP,
  checkGuess,
  clock,
  newSet,
  type ClubSet,
  type Difficulty,
} from "./logic";
import { verdictForRun } from "../../share/types";
import { caps } from "../../lib/text";
import { cue, useCountdownTicks } from "../../lib/sound";

/**
 * 5 klub, as on the site (components/games/besklub/FiveClubsGame.jsx): five clubs spin in,
 * the clock starts when they stop. Pick the clubs a player shares (two or more) and write his
 * name: 2 clubs = 2 points, 3 clubs = 3 points. Ranked when the server opens a session.
 */

const bestKey = (d: Difficulty, seconds: number) => `besklub:best:${d}:${seconds}`;
export const loadFiveBest = (d: Difficulty, seconds: number) => Number(getPref(bestKey(d, seconds), 0)) || 0;

type Setup = { data: GameData; set: ClubSet; sessionId: string | null; startedAt: number };
type Found = { player: RawPlayer; clubs: RawClub[]; count: number };

function setFromPuzzle(data: GameData, puzzle: Record<string, unknown>): ClubSet | null {
  const clubs = ((puzzle.clubs ?? []) as { id: number }[]).map((c) => data.clubsById.get(c.id)).filter((c): c is RawClub => Boolean(c));
  if (clubs.length !== 5) return null;
  const answers = ((puzzle.answers ?? []) as { playerId: number; count: number }[])
    .map((a) => ({ player: data.playersById.get(a.playerId)!, count: a.count }))
    .filter((a) => a.player);
  return { clubs, answers };
}

export function FiveClubsGame({
  data,
  difficulty,
  seconds,
  onSettings,
}: {
  data: GameData;
  difficulty: Difficulty;
  seconds: number;
  onSettings: () => void;
}) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const ranked = useRankedSession("fiveClubs");
  const [setup, setSetup] = useState<Setup | null>(null);
  const [found, setFound] = useState<Found[]>([]);
  const [left, setLeft] = useState(seconds);
  const [selected, setSelected] = useState<number[]>([]);
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null);
  const [shake, setShake] = useState(0);
  const [flash, setFlash] = useState<Record<number, number>>({});
  const [over, setOver] = useState(false);
  const [stopped, setStopped] = useState(0);
  const [best, setBest] = useState(() => loadFiveBest(difficulty, seconds));
  const [newRecord, setNewRecord] = useState(false);
  const answers = useRef<Record<string, unknown>[]>([]);
  const runId = useRef(0);
  const sent = useRef(false);

  const start = useCallback(async () => {
    const id = ++runId.current;
    setSetup(null);
    setFound([]);
    setLeft(seconds);
    setSelected([]);
    setMessage(null);
    setFlash({});
    setOver(false);
    setNewRecord(false);
    answers.current = [];
    sent.current = false;
    const session = await ranked.begin(difficulty, { difficulty });
    let next: Setup | null = null;
    if (session) {
      try {
        const fresh = await freshGameData();
        const set = setFromPuzzle(fresh, buildPuzzle("fiveClubs", fresh, session.seed, { difficulty }));
        if (set) next = { data: fresh, set, sessionId: session.sessionId, startedAt: Date.now() };
      } catch {
        next = null;
      }
    }
    if (id !== runId.current) return;
    if (!next) {
      const set = newSet(data, difficulty, Math.random);
      if (set) next = { data, set, sessionId: null, startedAt: Date.now() };
    }
    setSetup(next);
  }, [ranked.begin, data, difficulty, seconds]);

  useEffect(() => {
    void start();
    return () => {
      runId.current++;
    };
  }, [start]);

  // The reels: each card stops in turn; the clock waits for the last one.
  useEffect(() => {
    if (!setup) return;
    if (reduceMotion) {
      setStopped(5);
      return;
    }
    setStopped(0);
    const timers = [0, 1, 2, 3, 4].map((i) => setTimeout(() => setStopped(i + 1), SPIN_FIRST_STOP + i * SPIN_STEP));
    return () => timers.forEach(clearTimeout);
  }, [setup, reduceMotion]);
  const spinning = stopped < 5;

  const reels = useMemo(() => {
    if (!setup) return [];
    const withLogo = setup.data.clubs.filter((c) => c.logo_url);
    const src = withLogo.length >= 8 ? withLogo : setup.data.clubs;
    const list = setup.set.clubs.map(() => Array.from({ length: 14 }, () => src[Math.floor(Math.random() * src.length)]!).filter(Boolean));
    for (const club of [...list.flat(), ...setup.set.clubs]) {
      const uri = imageUrl(club.logo_url);
      if (uri) void Image.prefetch(uri).catch(() => {});
    }
    return list;
  }, [setup]);

  useCountdownTicks(left, Boolean(setup) && !over);

  // Clock.
  useEffect(() => {
    if (!setup || over || spinning) return;
    if (left <= 0) {
      setOver(true);
      return;
    }
    const t = setTimeout(() => {
      setLeft((n) => n - 1);
      if (left <= 6 && left > 1) tap();
    }, 1000);
    return () => clearTimeout(t);
  }, [setup, left, over, spinning]);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 2200);
    return () => clearTimeout(t);
  }, [message]);

  const score = found.reduce((n, f) => n + f.count, 0);

  // The end: record, then the answers to the server once.
  useEffect(() => {
    if (!over || !setup || sent.current) return;
    sent.current = true;
    buzz(score > 0 ? "success" : "error");
    if (score > best) {
      setBest(score);
      setNewRecord(true);
      setPref(bestKey(difficulty, seconds), score);
    }
    if (setup.sessionId) void ranked.send({ sessionId: setup.sessionId, answers: answers.current, startedAt: setup.startedAt });
    // Once per game end.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);

  const search = useCallback((q: string) => (setup ? searchPlayers(setup.data, q) : []), [setup]);

  if (!setup) {
    return (
      <View style={k.screen}>
        <GameHeader title="5 klub" />
        <View style={k.center}>
          <ActivityIndicator color={color.accent} />
          <Text style={[k.note, { marginTop: 12 }]}>Klublar seçilir…</Text>
        </View>
      </View>
    );
  }

  const { clubs } = setup.set;
  const chosen = clubs.filter((c) => selected.includes(c.id));
  const perClub = new Map(clubs.map((c) => [c.id, 0]));
  for (const f of found) for (const c of f.clubs) perClub.set(c.id, (perClub.get(c.id) ?? 0) + 1);
  const isRanked = Boolean(setup.sessionId);
  const level = DIFFICULTIES.find((d) => d.key === difficulty)?.label ?? "";
  const urgent = left <= 10 && !over;
  const tileW = boxWidth(width, 3);

  const toggle = (id: number) => {
    if (over || spinning) return;
    tap();
    setSelected((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  };

  const guess = (p: RawPlayer) => {
    if (over) return;
    const res = checkGuess(chosen, new Set(found.map((f) => f.player.id)), p, clubs);
    const clubIds = chosen.map((c) => c.id);
    if (!res.ok) {
      if (res.wrong) answers.current = [...answers.current, { round: found.length, playerId: p.id, clubIds }];
      setMessage(cue({ bad: true, text: res.text }));
      setShake((n) => n + 1);
      buzz("error");
      return;
    }
    answers.current = [...answers.current, { round: found.length, playerId: p.id, clubIds }];
    setFound((list) => [{ player: p, clubs: res.clubs, count: res.clubs.length }, ...list]);
    setSelected([]);
    setMessage(cue({ bad: false, text: `+${res.clubs.length} xal · ${p.name}` }));
    setFlash((fl) => {
      const n = { ...fl };
      for (const c of res.clubs) n[c.id] = (n[c.id] ?? 0) + 1;
      return n;
    });
    buzz("success");
  };

  const foundIds = new Set(found.map((f) => f.player.id));
  const missed = setup.set.answers.filter((a) => !foundIds.has(a.player.id)).slice(0, 8);

  return (
    <View style={k.screen}>
      <GameHeader title="5 klub" right={<Stat label="Xal" value={score} />} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={s.body}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View style={s.clockRow}>
            <Timer size={18} color={urgent ? color.bad : color.accentHi} />
            <Text style={[s.clock, urgent && { color: color.bad }]}>{clock(left)}</Text>
            <Text style={s.foundCount}>
              TAPILAN <Text style={s.foundNum}>{found.length}</Text>
            </Text>
            <View style={{ flex: 1 }} />
            {!over ? (
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setOver(true)} style={s.end}>
                <Flag size={14} color={color.muted} />
                <Text style={s.endText}>BİTİR</Text>
              </Pressable>
            ) : null}
          </View>
          <View style={s.track}>
            <View style={[s.trackFill, { width: `${Math.max(0, left / seconds) * 100}%` }, urgent && { backgroundColor: color.bad }]} />
          </View>

          <View style={s.tiles}>
            {clubs.map((club, i) => (
              <ClubTile
                key={club.id}
                club={club}
                index={i}
                width={tileW}
                count={perClub.get(club.id) ?? 0}
                flash={flash[club.id] ?? 0}
                selected={selected.includes(club.id)}
                spinning={i >= stopped}
                reel={reels[i] ?? []}
                disabled={over}
                reduceMotion={reduceMotion}
                onPress={() => toggle(club.id)}
              />
            ))}
          </View>

          <View style={[s.chosen, chosen.length ? s.chosenOn : null]}>
            {chosen.length ? (
              <>
                <View style={s.chips}>
                  {chosen.map((c) => (
                    <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`${c.name} sil`} onPress={() => toggle(c.id)} style={s.chip}>
                      <Text style={s.chipText} numberOfLines={1}>
                        {c.name}
                      </Text>
                      <X size={12} color={color.ink} strokeWidth={3} />
                    </Pressable>
                  ))}
                </View>
                <Text style={s.chosenPoints}>{chosen.length >= 2 ? `+${chosen.length} xal` : "1 klub da seç"}</Text>
              </>
            ) : (
              <Text style={s.chosenHint}>
                {spinning ? "Klublar gəlir…" : "1 · Futbolçunun oynadığı klubları seç (ən azı 2)\n2 · Adını aşağıda yaz"}
              </Text>
            )}
          </View>

          {found.length ? (
            <View style={s.foundList}>
              {found.map((f) => (
                <View key={f.player.id} style={s.foundRow}>
                  <Text style={s.foundName} numberOfLines={1}>
                    {f.player.name}
                  </Text>
                  <Text style={s.foundClubs} numberOfLines={1}>
                    {f.clubs.map((c) => c.short_name || c.name).join(" · ")}
                  </Text>
                  <View style={s.foundBadge}>
                    <Text style={s.foundBadgeText}>+{f.count}</Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          <View style={s.modeRow}>
            <View style={[s.modeDot, { backgroundColor: isRanked ? color.good : color.faint }]} />
            <Text style={s.modeText}>{isRanked ? `Reytinqli · ${level}` : `Məşq · ${level} · reytinqə yazılmır`}</Text>
          </View>
        </ScrollView>

        {!over ? (
          <View style={[s.bar, { paddingBottom: keyboardOpen ? 10 : insets.bottom + 12 }]}>
            {message ? (
              <Text key={`${message.text}-${shake}`} style={[s.message, { color: message.bad ? color.bad : color.good }]} numberOfLines={2}>
                {message.text}
              </Text>
            ) : null}
            <SearchBox
              search={search}
              keyOf={(p) => p.id}
              render={(p) => <PlayerRow player={p} meta={playerMeta(p)} />}
              onSelect={guess}
              placeholder={chosen.length >= 2 ? "Futbolçunun adını yaz..." : "Əvvəl ən azı 2 klub seç"}
              shake={shake}
              disabled={spinning}
            />
          </View>
        ) : null}
      </KeyboardAvoidingView>

      {over ? (
        <ResultSheet
          eyebrow={newRecord ? "YENİ REKORD!" : left <= 0 ? "VAXT BİTDİ" : "OYUN BİTDİ"}
          eyebrowColor={newRecord ? color.goldHi : color.accentHi}
          title={`${score} XAL`}
          subtitle={`${found.length} futbolçu tapdın · Rekord ${Math.max(best, score)}`}
          againLabel="YENİ KLUBLAR"
          share={{
            kind: "solo",
            game: "besklub",
            chip: caps(`5 klub · ${level}`),
            verdict: verdictForRun(score, newRecord),
            score: String(score),
            tail: " xal",
            stats: [
              { value: String(found.length), label: "futbolçu tapdı", tone: "good" },
              { value: String(Math.max(best, score)), label: "rekord" },
            ],
          }}
          note={
            <RatingNote
              game="5 klub"
              ranked={isRanked}
              finish={ranked.finish}
              sending={ranked.sending}
              sendError={ranked.sendError}
              onRetry={ranked.retry}
            />
          }
          onAgain={() => void start()}
          onSettings={onSettings}
        >
          {missed.length ? (
            <View style={{ gap: 8 }}>
              <Text style={s.missedTitle}>TAPMADIĞIN CAVABLARDAN BƏZİLƏRİ</Text>
              <View style={s.missed}>
                {missed.map((a) => (
                  <View key={a.player.id} style={s.missedChip}>
                    <Text style={s.missedName} numberOfLines={1}>
                      {a.player.name}
                    </Text>
                    <Text style={s.missedCount}>+{a.count}</Text>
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

/** One of the five clubs: a reel while spinning, then the crest, the name and how many found. */
function ClubTile({
  club,
  index,
  width,
  count,
  flash,
  selected,
  spinning,
  reel,
  disabled,
  reduceMotion,
  onPress,
}: {
  club: RawClub;
  index: number;
  width: number;
  count: number;
  flash: number;
  selected: boolean;
  spinning: boolean;
  reel: RawClub[];
  disabled: boolean;
  reduceMotion: boolean;
  onPress: () => void;
}) {
  const enter = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const land = useRef(new Animated.Value(1)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const [face, setFace] = useState(index * 3);

  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(enter, { toValue: 1, duration: 480, delay: index * 90, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [enter, index, reduceMotion]);
  useEffect(() => {
    if (!spinning) return;
    const t = setInterval(() => setFace((n) => n + 1), SHUFFLE_MS);
    return () => clearInterval(t);
  }, [spinning]);
  useEffect(() => {
    if (spinning || reduceMotion) return;
    land.setValue(0.7);
    Animated.spring(land, { toValue: 1, friction: 4, tension: 170, useNativeDriver: true }).start();
  }, [spinning, reduceMotion, land]);
  useEffect(() => {
    if (!flash || reduceMotion) return;
    land.setValue(1.1);
    Animated.spring(land, { toValue: 1, friction: 3, tension: 140, useNativeDriver: true }).start();
  }, [flash, reduceMotion, land]);
  useEffect(() => {
    Animated.timing(lift, { toValue: selected ? 1 : 0, duration: 180, useNativeDriver: true }).start();
  }, [selected, lift]);

  const shown = spinning ? reel[face % Math.max(1, reel.length)] ?? club : club;
  return (
    <Animated.View
      style={{
        opacity: enter,
        transform: [
          { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) },
          { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -5] }) },
        ],
      }}
    >
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected, disabled: disabled || spinning }}
        accessibilityLabel={club.name}
        disabled={disabled || spinning}
        onPress={onPress}
        style={[s.tile, { width }, selected && s.tileOn]}
      >
        <View style={[s.tick, selected && s.tickOn]}>{selected ? <Check size={12} color={color.ink} strokeWidth={3.5} /> : null}</View>
        <Animated.View style={[s.tileLogo, { transform: [{ scale: land }] }]}>
          <ClubLogo club={shown} size={50} />
        </Animated.View>
        <Text style={s.tileName} numberOfLines={2}>
          {spinning ? " " : club.name}
        </Text>
        <View style={[s.tileFoot, selected && s.tileFootOn]}>
          <Text style={[s.tileCount, selected && { color: color.ink }]}>{spinning ? "· · ·" : `${count} cavab`}</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 20 },
  clockRow: { marginTop: 6, flexDirection: "row", alignItems: "center", gap: 8 },
  clock: { fontFamily: font.num, fontSize: 24, color: color.ink, minWidth: 64 },
  foundCount: { fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1.4, color: color.faint },
  foundNum: { fontFamily: font.num, fontSize: 14, color: color.ink },
  end: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 4 },
  endText: { fontFamily: font.display, fontSize: 14, letterSpacing: 0.6, color: color.muted },
  track: { marginTop: 8, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.08)", overflow: "hidden" },
  trackFill: { height: "100%", borderRadius: 3, backgroundColor: color.accent },

  tiles: { marginTop: 16, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  tile: {
    alignItems: "center",
    paddingTop: 14,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.09)",
    backgroundColor: "#0e1320",
    overflow: "hidden",
  },
  tileOn: { borderColor: color.accent, backgroundColor: "#101a33" },
  tick: {
    position: "absolute",
    top: 7,
    right: 7,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#39425a",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  tickOn: { borderWidth: 0, backgroundColor: color.accent },
  tileLogo: { height: 54, alignItems: "center", justifyContent: "center" },
  tileName: { marginTop: 6, minHeight: 28, paddingHorizontal: 6, textAlign: "center", fontFamily: font.displaySemi, fontSize: 12, lineHeight: 14, color: color.soft },
  tileFoot: { alignSelf: "stretch", marginTop: 8, paddingVertical: 6, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.07)", alignItems: "center" },
  tileFootOn: { backgroundColor: color.accent, borderTopColor: color.accent },
  tileCount: { fontFamily: font.display, fontSize: 13, color: color.accentHi },

  chosen: {
    marginTop: 14,
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#2c3550",
  },
  chosenOn: { borderColor: "rgba(61,107,255,0.55)", backgroundColor: "rgba(61,107,255,0.06)" },
  chips: { flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { flexDirection: "row", alignItems: "center", gap: 5, maxWidth: 170, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: color.accent },
  chipText: { fontFamily: font.display, fontSize: 14, color: color.ink, flexShrink: 1 },
  chosenPoints: { fontFamily: font.displayHeavy, fontSize: 15, color: color.accentHi },
  chosenHint: { flex: 1, fontFamily: font.body, fontSize: 12, lineHeight: 18, color: color.muted },

  foundList: { marginTop: 14, gap: 6 },
  foundRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    backgroundColor: "#0e1320",
  },
  foundName: { flex: 1, fontFamily: font.display, fontSize: 16, color: color.ink },
  foundClubs: { maxWidth: "40%", fontFamily: font.body, fontSize: 11, color: color.faint },
  foundBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: color.accent },
  foundBadgeText: { fontFamily: font.num, fontSize: 13, color: color.ink },

  modeRow: { marginTop: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  modeDot: { width: 7, height: 7, borderRadius: 4 },
  modeText: { fontFamily: font.body, fontSize: 12, color: "#8f9ab8" },

  bar: { paddingHorizontal: 16, paddingTop: 8, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.06)", backgroundColor: color.page },
  message: { marginBottom: 8, fontFamily: font.bodySemi, fontSize: 13, lineHeight: 17 },

  missedTitle: { textAlign: "center", fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1.6, color: color.faint },
  missed: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 },
  missedChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    maxWidth: "100%",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  missedName: { fontFamily: font.body, fontSize: 13, color: color.soft, flexShrink: 1 },
  missedCount: { fontFamily: font.num, fontSize: 12, color: color.accentHi },
});
