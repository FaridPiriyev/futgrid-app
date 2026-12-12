import { ArrowRight, BellRing, ImageOff, Lock, SkipForward, Trophy } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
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
import type { GameData, RawPlayer } from "../../core";
import { getPref, setPref } from "../../lib/prefs";
import { caps } from "../../lib/text";
import { color, font } from "../../theme";
import { buzz, tap } from "../../ui/kit";
import { photoOf } from "../playerInfo";
import { useReduceMotion } from "../wordle/Board";
import { BarButton, GameHeader, PlayerRow, RevealCard, SearchBox, Stat, k, useKeyboardOpen } from "../shared/kit";
import { playerMeta, searchPlayers } from "../shared/search";
import { ANSWER_TIME, GRIDS, LAST_CALL, LOCK_TILES, pickPhoto, pointsFor, revealOrder, type Difficulty, type Era } from "./logic";
import { ShareButton } from "../../share/ShareButton";
import { verdictFor } from "../../share/types";
import { play } from "../../lib/sound";

/**
 * Kimdir bu?, as on the site (components/games/sekil): "Tək oyunçu" (PixelSolo.jsx) — the photo
 * opens tile by tile, name him early for more points; "Eyni ekran" (PixelDuo.jsx) — both watch,
 * the first to press their button answers; a wrong answer locks that player for 4 tiles.
 */

export const SIDE = {
  A: { solid: color.accent, text: color.accentHi, on: color.ink },
  B: { solid: color.gold, text: color.goldHi, on: color.onGold },
} as const;
type Side = keyof typeof SIDE;

export type SekilSettings = { grid: number; difficulty: Difficulty; era: Era; speed: number; rounds: number; target: number };

const bestKey = (s: SekilSettings) => `sekil:best:${s.difficulty}-${s.era}-${s.grid}-${s.rounds}`;
export const loadSekilBest = (s: SekilSettings) => Number(getPref(bestKey(s), 0)) || 0;

// ---- the photo under tiles ----------------------------------------------------------------------------
function Tile({ open, number, width, height, reduceMotion }: { open: boolean; number: number; width: number; height: number; reduceMotion: boolean }) {
  const fade = useRef(new Animated.Value(open ? 0 : 1)).current;
  useEffect(() => {
    // Only opening is animated; covering is instant, so a new photo is never seen.
    if (!open || reduceMotion) {
      fade.setValue(open ? 0 : 1);
      return;
    }
    Animated.timing(fade, { toValue: 0, duration: 450, useNativeDriver: true }).start();
  }, [open, fade, reduceMotion]);
  return (
    <Animated.View
      style={[
        s.tile,
        { width, height, opacity: fade, transform: [{ scale: fade.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }) }] },
      ]}
    >
      <Text style={s.tileNum}>{number}</Text>
    </Animated.View>
  );
}

export function PhotoBoard({
  player,
  size,
  order,
  opened,
  all,
  onReady,
  onBroken,
}: {
  player: RawPlayer | null;
  size: number;
  order: number[];
  opened: number;
  all: boolean;
  onReady: () => void;
  onBroken: () => void;
}) {
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const { cols, rows } = GRIDS[size] ?? GRIDS[16]!;
  const boardW = Math.min(width - 32, 360);
  const boardH = Math.round((boardW / cols) * rows * (size === 24 ? 0.68 : 1));
  // The load state belongs to one photo, so a new photo never flashes uncovered.
  const [loaded, setLoaded] = useState<{ id: number | null; state: "loading" | "ready" | "broken" }>({ id: null, state: "loading" });
  const state = loaded.id === player?.id ? loaded.state : "loading";
  const open = useMemo(() => new Set(order.slice(0, all ? order.length : opened)), [order, opened, all]);
  const uri = player ? photoOf(player) : null;
  useEffect(() => {
    if (player && !uri) {
      setLoaded({ id: player.id, state: "broken" });
      onBroken();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player?.id, uri]);
  const tileW = boardW / cols;
  const tileH = boardH / rows;
  return (
    <View style={[s.board, { width: boardW, height: boardH }]}>
      {player && uri ? (
        <Image
          key={player.id}
          source={{ uri }}
          onLoad={() => {
            setLoaded({ id: player.id, state: "ready" });
            onReady();
          }}
          onError={() => {
            setLoaded({ id: player.id, state: "broken" });
            onBroken();
          }}
          style={[StyleSheet.absoluteFill, state !== "ready" && { opacity: 0 }]}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      ) : null}
      <View style={[StyleSheet.absoluteFill, s.tiles]}>
        {Array.from({ length: cols * rows }, (_, i) => (
          <Tile key={`${player?.id}-${i}`} open={open.has(i) && state === "ready"} number={i + 1} width={tileW} height={tileH} reduceMotion={reduceMotion} />
        ))}
      </View>
      {state === "loading" && player ? (
        <View style={s.loading}>
          <Text style={s.loadingText}>ŞƏKİL YÜKLƏNİR...</Text>
        </View>
      ) : null}
      {state === "broken" ? (
        <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", backgroundColor: "rgba(10,19,51,0.8)" }]}>
          <ImageOff size={40} color="rgba(255,255,255,0.5)" />
        </View>
      ) : null}
    </View>
  );
}

function TileMeter({ size, opened }: { size: number; opened: number }) {
  return (
    <View style={s.meter} accessibilityLabel={`${opened}/${size} xana açıldı`}>
      {Array.from({ length: size }, (_, i) => (
        <View key={i} style={[s.meterBit, i < opened && { backgroundColor: color.gold }]} />
      ))}
    </View>
  );
}

// ---- Tək oyunçu ----------------------------------------------------------------------------------------
export function SekilSolo({ data, settings, onSettings }: { data: GameData; settings: SekilSettings; onSettings: () => void }) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const size = settings.grid;
  const total = settings.rounds;
  const seen = useRef(new Set<number>());
  const [round, setRound] = useState(1);
  const [player, setPlayer] = useState(() => pickPhoto(data, settings.difficulty, settings.era));
  const [order, setOrder] = useState(() => revealOrder(size));
  const [opened, setOpened] = useState(0);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<"play" | "round" | "done">("play");
  const [lastCall, setLastCall] = useState(LAST_CALL);
  const [history, setHistory] = useState<{ player: RawPlayer; points: number; opened: number }[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [best, setBest] = useState(() => loadSekilBest(settings));
  const [newRecord, setNewRecord] = useState(false);
  const score = history.reduce((n, h) => n + h.points, 0);

  const endRound = (won: boolean) => {
    if (!player) return;
    const points = won ? pointsFor(size, opened) : 0;
    const next = [...history, { player, points, opened }];
    setHistory(next);
    setPhase(round >= total ? "done" : "round");
    buzz(won ? "success" : "error");
    play(round >= total ? "finish" : won ? "correct" : "reveal");
    if (round >= total) {
      const sum = next.reduce((n, h) => n + h.points, 0);
      if (sum > best) {
        setPref(bestKey(settings), sum);
        setBest(sum);
        setNewRecord(true);
      }
    }
  };

  // Tiles open one by one; after the last one, 8 more seconds.
  useEffect(() => {
    if (phase !== "play" || !ready) return;
    if (opened < size) {
      const t = setTimeout(() => setOpened((n) => Math.min(size, n + 1)), opened === 0 ? 400 : settings.speed * 1000);
      return () => clearTimeout(t);
    }
    if (lastCall <= 0) {
      endRound(false);
      return;
    }
    const t = setTimeout(() => {
      setLastCall((n) => n - 1);
      tap();
    }, 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, ready, opened, lastCall]);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 2200);
    return () => clearTimeout(t);
  }, [message]);

  const guess = (p: RawPlayer) => {
    if (phase !== "play" || !ready || !player) return;
    if (p.id === player.id) return endRound(true);
    buzz("error");
    play("wrong");
    setMessage(`${p.name} deyil. Cəza: bir xana da açıldı.`);
    setShake((n) => n + 1);
    setOpened((n) => Math.min(size, n + 1));
  };

  const newPlayer = useCallback(() => {
    setPlayer((current) => {
      if (current) seen.current.add(current.id);
      return pickPhoto(data, settings.difficulty, settings.era, seen.current);
    });
    setOrder(revealOrder(size));
    setOpened(0);
    setReady(false);
    setLastCall(LAST_CALL);
    setMessage(null);
  }, [data, settings.difficulty, settings.era, size]);

  const next = () => {
    setRound((r) => r + 1);
    newPlayer();
    setPhase("play");
  };
  const restart = () => {
    setHistory([]);
    setNewRecord(false);
    setRound(1);
    newPlayer();
    setPhase("play");
  };

  const search = useCallback((q: string) => searchPlayers(data, q), [data]);
  const last = history[history.length - 1];
  const playing = phase === "play";

  return (
    <View style={k.screen}>
      <GameHeader title="Kimdir bu?" right={<Stat label="Xal" value={score} />} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          <View style={s.topRow}>
            <Text style={s.round}>
              RAUND <Text style={s.roundNum}>{Math.min(round, total)}</Text> / {total}
            </Text>
            {best > 0 ? (
              <Text style={[s.round, { color: color.goldHi }]}>
                REKORD <Text style={[s.roundNum, { color: color.goldHi }]}>{best}</Text>
              </Text>
            ) : null}
          </View>
          <View style={{ alignItems: "center" }}>
            <PhotoBoard player={player} size={size} order={order} opened={opened} all={!playing} onReady={() => setReady(true)} onBroken={() => setTimeout(newPlayer, 300)} />
            <View style={{ alignSelf: "stretch", marginTop: 10 }}>
              <TileMeter size={size} opened={playing ? opened : size} />
            </View>
          </View>

          {playing ? (
            <View style={{ marginTop: 14 }}>
              <Text style={s.hint}>
                {opened < size ? (
                  <>
                    Hər {settings.speed} saniyədən bir xana açılır. İndi tapsan:{" "}
                    <Text style={{ color: color.goldHi, fontFamily: font.bodyBold }}>{pointsFor(size, opened)} xal</Text>
                  </>
                ) : (
                  <Text style={{ color: color.bad, fontFamily: font.bodyBold }}>Bütün xanalar açıldı: son {lastCall} saniyə!</Text>
                )}
              </Text>
            </View>
          ) : last ? (
            <View style={{ marginTop: 16, gap: 10 }}>
              {phase === "done" ? (
                <View style={s.done}>
                  <Trophy size={30} color={color.goldHi} />
                  <Text style={[s.doneEyebrow, { color: newRecord ? color.goldHi : color.accentHi }]}>{newRecord ? "YENİ REKORD!" : "OYUN BİTDİ"}</Text>
                  <Text style={s.doneScore}>{score} xal</Text>
                  <Text style={s.hint}>
                    {total} futbolçudan {history.filter((h) => h.points).length}-nı tapdın · Rekord {Math.max(best, score)}
                  </Text>
                  <View style={{ alignSelf: "stretch", marginTop: 8 }}>
                    {history.map((h, i) => (
                      <View key={i} style={s.histRow}>
                        <Text style={s.histName} numberOfLines={1}>
                          {h.player.name}
                        </Text>
                        <Text style={[s.histPoints, { color: h.points ? color.good : color.faint }]}>{h.points ? `+${h.points}` : "—"}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : (
                <Text style={[s.verdict, { color: last.points ? color.good : color.bad }]}>{last.points ? `DÜZDÜR! +${last.points} XAL` : "TAPILMADI"}</Text>
              )}
              <RevealCard data={data} player={last.player} tone={last.points ? color.good : color.bad} />
            </View>
          ) : null}
        </ScrollView>

        <View style={[s.bar, { paddingBottom: keyboardOpen ? 10 : insets.bottom + 12 }]}>
          {playing ? (
            <>
              <View style={s.messageRow}>
                <Text style={[s.message, { color: message ? color.bad : color.faint }]} numberOfLines={2}>
                  {message ?? "Səhv cavab bir xana da açır."}
                </Text>
                <Pressable accessibilityRole="button" hitSlop={8} onPress={() => endRound(false)} style={s.skip}>
                  <SkipForward size={15} color={color.muted} />
                  <Text style={s.skipText}>BİLMİRƏM</Text>
                </Pressable>
              </View>
              <SearchBox
                search={search}
                keyOf={(p) => p.id}
                render={(p) => <PlayerRow player={p} meta={playerMeta(p)} />}
                onSelect={guess}
                placeholder="Futbolçunun adını yaz..."
                resetKey={round}
                shake={shake}
                disabled={!ready}
              />
            </>
          ) : phase === "round" ? (
            <BarButton title="Növbəti futbolçu" onPress={next} icon={<ArrowRight size={19} color={color.ink} />} />
          ) : (
            <View style={{ gap: 10 }}>
              <ShareButton
                compact
                data={{
                  kind: "solo",
                  game: "sekil",
                  verdict: verdictFor(history.filter((h) => h.points).length, total, newRecord),
                  score: String(score),
                  tail: " xal",
                  stats: [
                    { value: `${history.filter((h) => h.points).length}/${total}`, label: "futbolçu tapdı", tone: "good" },
                    { value: String(Math.max(best, score)), label: "rekord" },
                  ],
                }}
              />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <BarButton title="Yenidən oyna" onPress={restart} style={{ flex: 1 }} />
                <BarButton title="Parametrlər" onPress={onSettings} style={s.ghost} />
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>

    </View>
  );
}

// ---- Eyni ekran ----------------------------------------------------------------------------------------
export function SekilDuo({ data, settings, names, onSettings }: { data: GameData; settings: SekilSettings; names: Record<Side, string>; onSettings: () => void }) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const size = settings.grid;
  const seen = useRef(new Set<number>());
  const [scores, setScores] = useState({ A: 0, B: 0 });
  const [round, setRound] = useState(1);
  const [player, setPlayer] = useState(() => pickPhoto(data, settings.difficulty, settings.era));
  const [order, setOrder] = useState(() => revealOrder(size));
  const [opened, setOpened] = useState(0);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<"play" | "round" | "match">("play");
  const [answering, setAnswering] = useState<Side | null>(null);
  const [answerLeft, setAnswerLeft] = useState(ANSWER_TIME);
  const [lockUntil, setLockUntil] = useState({ A: 0, B: 0 });
  const [lastCall, setLastCall] = useState(LAST_CALL);
  const [message, setMessage] = useState<{ side: Side; text: string } | null>(null);
  const [result, setResult] = useState<{ winner: Side | null; player: RawPlayer } | null>(null);
  const locked = { A: opened < lockUntil.A, B: opened < lockUntil.B };
  const waitFor = (side: Side) => (lockUntil[side] > size ? 0 : Math.max(0, lockUntil[side] - opened));
  const running = phase === "play" && ready && !answering;

  const finishRound = (winner: Side | null) => {
    if (!player) return;
    setAnswering(null);
    const next = winner ? { ...scores, [winner]: scores[winner] + 1 } : scores;
    setScores(next);
    const done = Boolean(winner) && next[winner!] >= settings.target;
    setResult({ winner, player });
    setPhase(done ? "match" : "round");
    buzz(winner ? "success" : "error");
  };

  const wrong = (side: Side, why: string) => {
    const until = opened + LOCK_TILES;
    const next = { ...lockUntil, [side]: until };
    setLockUntil(next);
    setAnswering(null);
    buzz("error");
    setMessage({
      side,
      text: until > size ? `${why} · ${names[side]} bu raundda daha cavab verə bilməz` : `${why} · ${names[side]} növbəti ${LOCK_TILES} xana açılana qədər gözləyir`,
    });
    if (next.A > size && next.B > size) finishRound(null);
  };

  useEffect(() => {
    if (!running) return;
    if (opened < size) {
      const t = setTimeout(() => setOpened((n) => Math.min(size, n + 1)), opened === 0 ? 400 : settings.speed * 1000);
      return () => clearTimeout(t);
    }
    if (lastCall <= 0) {
      finishRound(null);
      return;
    }
    const t = setTimeout(() => setLastCall((n) => n - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, opened, lastCall]);

  useEffect(() => {
    if (!answering) return;
    if (answerLeft <= 0) {
      wrong(answering, "Vaxt bitdi");
      return;
    }
    const t = setTimeout(() => setAnswerLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answering, answerLeft]);

  const press = (side: Side) => {
    if (!running || locked[side]) return;
    tap();
    setAnswering(side);
    setAnswerLeft(ANSWER_TIME);
    setMessage(null);
  };

  const answer = (p: RawPlayer) => {
    if (!answering || !player) return;
    if (p.id === player.id) finishRound(answering);
    else wrong(answering, `${p.name} deyil`);
  };

  const nextRound = () => {
    if (player) seen.current.add(player.id);
    setPlayer(pickPhoto(data, settings.difficulty, settings.era, seen.current));
    setOrder(revealOrder(size));
    setOpened(0);
    setReady(false);
    setLockUntil({ A: 0, B: 0 });
    setLastCall(LAST_CALL);
    setMessage(null);
    setResult(null);
    setRound((r) => r + 1);
    setPhase("play");
  };
  const restart = () => {
    setScores({ A: 0, B: 0 });
    nextRound();
    setRound(1);
  };

  const search = useCallback((q: string) => searchPlayers(data, q), [data]);
  const playing = phase === "play";

  return (
    <View style={k.screen}>
      <GameHeader title="Kimdir bu?" right={<Stat label="Raund" value={round} />} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          <View style={s.score}>
            {(["A", "B"] as Side[]).map((side, i) => (
              <View key={side} style={[s.side, i === 1 && { alignItems: "flex-end" }, answering === side && { borderColor: SIDE[side].solid }]}>
                <Text style={s.sideName} numberOfLines={1}>
                  {names[side]}
                </Text>
                <Text style={[s.sideSub, answering === side && { color: SIDE[side].text }]}>{answering === side ? "cavab verir" : `${scores[side]} xal`}</Text>
              </View>
            ))}
            <View style={s.scoreMid} pointerEvents="none">
              <Text style={s.scoreText}>
                <Text style={{ color: SIDE.A.text }}>{scores.A}</Text>
                <Text style={{ color: color.faint }}> : </Text>
                <Text style={{ color: SIDE.B.text }}>{scores.B}</Text>
              </Text>
            </View>
          </View>
          <Text style={[s.round, { textAlign: "center", marginBottom: 10 }]}>{settings.target} XALA QƏDƏR</Text>
          <View style={{ alignItems: "center" }}>
            <PhotoBoard player={player} size={size} order={order} opened={opened} all={!playing} onReady={() => setReady(true)} onBroken={() => setTimeout(nextRound, 300)} />
            <View style={{ alignSelf: "stretch", marginTop: 10 }}>
              <TileMeter size={size} opened={playing ? opened : size} />
            </View>
          </View>
          {playing && opened >= size && !answering ? (
            <Text style={[s.hint, { color: color.bad, fontFamily: font.bodyBold, marginTop: 10 }]}>
              Son {lastCall} saniyə!
            </Text>
          ) : null}
          {message ? (
            <Text style={[s.hint, { color: SIDE[message.side].text, marginTop: 10 }]}>{message.text}</Text>
          ) : null}
          {!playing && result ? (
            <View style={{ marginTop: 16, gap: 10 }}>
              <Text style={[s.verdict, { color: result.winner ? SIDE[result.winner].text : color.muted }]}>
                {phase === "match" && result.winner
                  ? `MATÇI ${caps(names[result.winner])} QAZANDI!`
                  : result.winner
                    ? `${caps(names[result.winner])} TAPDI! +1`
                    : "HEÇ KİM TAPMADI"}
              </Text>
              <RevealCard data={data} player={result.player} tone={result.winner ? SIDE[result.winner].solid : color.lineStrong} />
            </View>
          ) : null}
        </ScrollView>

        <View style={[s.bar, { paddingBottom: keyboardOpen ? 10 : insets.bottom + 12 }]}>
          {playing ? (
            answering ? (
              <>
                <View style={s.messageRow}>
                  <Text style={[s.message, { color: SIDE[answering].text }]}>
                    {names[answering]} cavab verir · 0:{String(answerLeft).padStart(2, "0")}
                  </Text>
                </View>
                <SearchBox
                  search={search}
                  keyOf={(p) => p.id}
                  render={(p) => <PlayerRow player={p} meta={playerMeta(p)} />}
                  onSelect={answer}
                  placeholder={`${names[answering]}: futbolçunun adını yaz...`}
                  resetKey={`${round}-${answering}`}
                />
              </>
            ) : (
              <View style={{ flexDirection: "row", gap: 10 }}>
                {(["A", "B"] as Side[]).map((side) => {
                  const off = locked[side];
                  return (
                    <Pressable
                      key={side}
                      accessibilityRole="button"
                      accessibilityLabel={`${names[side]} bilir`}
                      disabled={!running || off}
                      onPress={() => press(side)}
                      style={({ pressed }) => [s.buzzer, { backgroundColor: off ? "#121828" : SIDE[side].solid }, (!running || off) && { opacity: off ? 0.7 : 0.55 }, pressed && k.pressed]}
                    >
                      {off ? <Lock size={20} color={color.muted} /> : <BellRing size={20} color={SIDE[side].on} />}
                      <Text style={[s.buzzerText, { color: off ? color.muted : SIDE[side].on }]} numberOfLines={2}>
                        {off ? (waitFor(side) > 0 ? `${waitFor(side)} xana sonra` : "Bu raund bağlı") : `${names[side]} bilir!`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )
          ) : phase === "round" ? (
            <BarButton title="Növbəti raund" onPress={nextRound} icon={<ArrowRight size={19} color={color.ink} />} />
          ) : (
            <View style={{ gap: 10 }}>
              <ShareButton
                compact
                data={{
                  kind: "duel",
                  game: "sekil",
                  chip: "KİMDİR BU? · EYNİ EKRAN",
                  players: [
                    { name: names.A, score: scores.A },
                    { name: names.B, score: scores.B },
                  ],
                  winner: scores.A === scores.B ? null : scores.A > scores.B ? 0 : 1,
                }}
              />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <BarButton title="Yenidən oyna" onPress={restart} style={{ flex: 1 }} />
                <BarButton title="Parametrlər" onPress={onSettings} style={s.ghost} />
              </View>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 20 },
  topRow: { marginTop: 6, marginBottom: 12, flexDirection: "row", justifyContent: "space-between" },
  round: { fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1.6, color: color.faint },
  roundNum: { fontFamily: font.num, fontSize: 14, color: color.ink },

  board: { borderRadius: 22, overflow: "hidden", backgroundColor: "#0a1333" },
  tiles: { flexDirection: "row", flexWrap: "wrap" },
  tile: { borderWidth: 1, borderColor: "#08102a", backgroundColor: "#142257", alignItems: "center", justifyContent: "center" },
  tileNum: { fontFamily: font.displayHeavy, fontSize: 15, color: "rgba(255,255,255,0.16)" },
  loading: { position: "absolute", left: 0, right: 0, bottom: 12, alignItems: "center" },
  loadingText: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: "rgba(0,0,0,0.4)", overflow: "hidden", fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1, color: "rgba(255,255,255,0.8)" },
  meter: { flexDirection: "row", gap: 3 },
  meterBit: { flex: 1, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.12)" },

  hint: { textAlign: "center", fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted },
  verdict: { textAlign: "center", fontFamily: font.displayHeavy, fontSize: 22, letterSpacing: 0.5 },

  bar: { paddingHorizontal: 16, paddingTop: 8, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.06)", backgroundColor: color.page },
  messageRow: { minHeight: 30, marginBottom: 6, flexDirection: "row", alignItems: "center", gap: 10 },
  message: { flex: 1, fontFamily: font.bodySemi, fontSize: 13, lineHeight: 17 },
  skip: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 4 },
  skipText: { fontFamily: font.display, fontSize: 14, letterSpacing: 0.6, color: color.muted },
  ghost: { flex: 1, backgroundColor: "transparent", borderWidth: 1, borderColor: color.lineStrong },

  done: { alignItems: "center", gap: 2, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: "rgba(255,194,61,0.35)", backgroundColor: "#0e1320" },
  doneEyebrow: { marginTop: 6, fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 2 },
  doneScore: { fontFamily: font.displayBlack, fontSize: 40, lineHeight: 44, color: color.ink },
  histRow: { flexDirection: "row", alignItems: "center", gap: 10, height: 32, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.06)" },
  histName: { flex: 1, fontFamily: font.displaySemi, fontSize: 14, color: color.soft },
  histPoints: { fontFamily: font.num, fontSize: 14 },

  score: { flexDirection: "row", gap: 8, marginTop: 6, marginBottom: 8 },
  side: { flex: 1, padding: 10, borderRadius: 14, borderWidth: 2, borderColor: "rgba(255,255,255,0.08)", backgroundColor: "#0e1320", gap: 2 },
  sideName: { fontFamily: font.displayHeavy, fontSize: 17, color: color.ink },
  sideSub: { fontFamily: font.body, fontSize: 11, color: color.faint },
  scoreMid: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  scoreText: { fontFamily: font.num, fontSize: 24, backgroundColor: color.page, paddingHorizontal: 8, borderRadius: 10, overflow: "hidden" },
  buzzer: { flex: 1, height: 78, borderRadius: 18, alignItems: "center", justifyContent: "center", gap: 4, paddingHorizontal: 8 },
  buzzerText: { textAlign: "center", fontFamily: font.displayHeavy, fontSize: 16, lineHeight: 18 },
});
