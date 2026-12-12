import { Bot, CornerDownLeft, Flag as FlagIcon, Keyboard as KeyboardIcon, Trophy } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { GameData, RawPlayer } from "../../core";
import { getPref, setPref } from "../../lib/prefs";
import { caps } from "../../lib/text";
import { color, font } from "../../theme";
import { buzz, tap } from "../../ui/kit";
import { useReduceMotion } from "../wordle/Board";
import { BarButton, GameHeader, Stat, TimerBar, k, useCountdown, useKeyboardOpen } from "../shared/kit";
import { findByFullName } from "../shared/search";
import { LETTERS, PENALTY, countFor, examples, hasLetters, highlight, letterOptions, type Difficulty } from "./logic";
import { ShareButton } from "../../share/ShareButton";
import { verdictForRun } from "../../share/types";
import { cue, useCountdownTicks } from "../../lib/sound";

/**
 * İki hərf, as on the site (components/games/ikiherf): "Botla" (BotLettersGame.jsx) — you pick
 * one letter, the bot the other, then write as many players as you can before the clock ends;
 * "Eyni ekran" (TwoLettersGame.jsx) — two players on one phone take turns, whoever runs out of
 * time loses the round. Names are typed in full or by surname, with no suggestions (like the site).
 */

export const SIDE = {
  A: { solid: color.accent, text: color.accentHi, soft: "rgba(61,107,255,0.14)", on: color.ink },
  B: { solid: color.gold, text: color.goldHi, soft: "rgba(255,194,61,0.12)", on: color.onGold },
} as const;
type Side = keyof typeof SIDE;
const other = (s: Side): Side => (s === "A" ? "B" : "A");

const bestKey = (d: Difficulty, seconds: number, rounds: number) => `ikiherf:best:${d}-${seconds}-${rounds}`;
export const loadLettersBest = (d: Difficulty, seconds: number, rounds: number) => Number(getPref(bestKey(d, seconds, rounds), 0)) || 0;
const randomOf = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)]!;

// ---- shared pieces --------------------------------------------------------------------------------------
function Tile({ letter, side, big, spinning, reduceMotion }: { letter: string | null; side: Side; big: boolean; spinning?: boolean; reduceMotion: boolean }) {
  const pop = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!letter || spinning || reduceMotion) return;
    pop.setValue(0.5);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
  }, [letter, spinning, reduceMotion, pop]);
  const size = big ? { width: 78, height: 90, borderRadius: 20 } : { width: 52, height: 60, borderRadius: 14 };
  const s = SIDE[side];
  if (!letter) {
    return (
      <View style={[t.tile, size, { borderWidth: 3, borderStyle: "dashed", borderColor: s.solid, backgroundColor: s.soft }]}>
        <Text style={[t.tileText, { fontSize: big ? 48 : 32, color: s.text }]}>?</Text>
      </View>
    );
  }
  return (
    <Animated.View style={[t.tile, size, { backgroundColor: s.solid, opacity: spinning ? 0.8 : 1, transform: [{ scale: pop }] }]}>
      <Text style={[t.tileText, { fontSize: big ? 52 : 34, color: s.on }]}>{letter}</Text>
    </Animated.View>
  );
}

export function Tiles({ letters, sides, big, spinAt = -1, reduceMotion }: { letters: (string | null)[]; sides: Side[]; big: boolean; spinAt?: number; reduceMotion: boolean }) {
  return (
    <View style={t.tiles}>
      <Tile letter={letters[0] ?? null} side={sides[0]!} big={big} spinning={spinAt === 0} reduceMotion={reduceMotion} />
      <Text style={t.plus}>+</Text>
      <Tile letter={letters[1] ?? null} side={sides[1]!} big={big} spinning={spinAt === 1} reduceMotion={reduceMotion} />
    </View>
  );
}

function LetterGrid({ options, taken, picked, onPick, side }: { options: Record<string, boolean>; taken?: string; picked: string | null; onPick: (l: string) => void; side: Side }) {
  return (
    <View style={t.grid}>
      {LETTERS.map((l) => {
        const off = !options[l] || l === taken;
        const on = picked === l;
        return (
          <Pressable
            key={l}
            accessibilityRole="button"
            accessibilityLabel={`${l} hərfi`}
            accessibilityState={{ disabled: off, selected: on }}
            disabled={off}
            onPress={() => {
              tap();
              onPick(l);
            }}
            style={[t.key, on && { backgroundColor: SIDE[side].solid, borderColor: SIDE[side].solid }, off && t.keyOff]}
          >
            <Text style={[t.keyText, on && { color: SIDE[side].on }, off && { color: color.dim }]}>{l}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A name with the two letters coloured (first blue, second gold). */
function Marked({ name, letters }: { name: string; letters: string[] }) {
  return (
    <Text style={t.chipText} numberOfLines={1}>
      {highlight(name, letters[0]!, letters[1]!).map((c, i) =>
        c.mark ? (
          <Text key={i} style={{ color: c.mark === "a" ? color.accentHi : color.goldHi, fontFamily: font.displayBlack }}>
            {c.ch}
          </Text>
        ) : (
          c.ch
        ),
      )}
    </Text>
  );
}

function Chips({ players, letters }: { players: RawPlayer[]; letters: string[] }) {
  return (
    <View style={t.chips}>
      {players.map((p) => (
        <View key={p.id} style={t.chip}>
          <Marked name={p.name.toUpperCase()} letters={letters} />
        </View>
      ))}
    </View>
  );
}

/** The answer box: type the full name or the surname and send. No suggestions, like the site. */
function NameGuess({
  data,
  onGuess,
  onUnknown,
  pickFrom,
  shake,
  resetKey,
}: {
  data: GameData;
  onGuess: (p: RawPlayer) => void;
  onUnknown: (text: string) => void;
  pickFrom: (list: RawPlayer[]) => RawPlayer;
  shake: number;
  resetKey: string;
}) {
  const [text, setText] = useState("");
  const shift = useRef(new Animated.Value(0)).current;
  useEffect(() => setText(""), [resetKey]);
  useEffect(() => {
    if (!shake) return;
    shift.setValue(0);
    Animated.sequence([-7, 7, -5, 5, 0].map((x) => Animated.timing(shift, { toValue: x, duration: 60, useNativeDriver: true }))).start();
  }, [shake, shift]);
  const submit = () => {
    const value = text.trim();
    if (!value) return;
    const found = findByFullName(data, value);
    if (!found.length) {
      onUnknown(value);
      return;
    }
    setText("");
    onGuess(pickFrom(found));
  };
  return (
    <Animated.View style={[t.guess, { transform: [{ translateX: shift }] }]}>
      <View style={t.guessField}>
        <KeyboardIcon size={19} color={color.faint} />
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={submit}
          blurOnSubmit={false}
          placeholder="Soyadı və ya tam adı yaz..."
          placeholderTextColor={color.dim}
          autoCorrect={false}
          autoCapitalize="words"
          spellCheck={false}
          returnKeyType="send"
          style={t.guessInput}
          accessibilityLabel="Futbolçunun adı"
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Yaz"
        disabled={!text.trim()}
        onPress={submit}
        style={[t.send, !text.trim() && { opacity: 0.45 }]}
      >
        <CornerDownLeft size={20} color={color.ink} />
      </Pressable>
    </Animated.View>
  );
}

function PickCard({
  title,
  titleColor,
  text,
  icon,
  letters,
  sides,
  spinAt,
  showGrid,
  options,
  picked,
  onPick,
  onConfirm,
  side,
  reduceMotion,
}: {
  title: string;
  titleColor: string;
  text: string;
  icon?: React.ReactNode;
  letters: (string | null)[];
  sides: Side[];
  spinAt: number;
  showGrid: boolean;
  options: Record<string, boolean>;
  picked: string | null;
  onPick: (l: string) => void;
  onConfirm: () => void;
  side: Side;
  reduceMotion: boolean;
}) {
  return (
    <View style={t.card}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        {icon}
        <Text style={[t.cardTitle, { color: titleColor }]}>{title}</Text>
      </View>
      <Text style={t.cardText}>{text}</Text>
      <View style={{ marginTop: 16 }}>
        <Tiles letters={letters} sides={sides} big spinAt={spinAt} reduceMotion={reduceMotion} />
      </View>
      {showGrid ? (
        <>
          <View style={{ marginTop: 18 }}>
            <LetterGrid options={options} taken={letters[0] ?? undefined} picked={picked} onPick={onPick} side={side} />
          </View>
          <Text style={t.small}>Sönük hərflərlə çox az futbolçu var, onları seçmək olmur.</Text>
          <Pressable
            accessibilityRole="button"
            disabled={!picked}
            onPress={() => {
              tap();
              onConfirm();
            }}
            style={[t.confirm, { backgroundColor: SIDE[side].solid }, !picked && { opacity: 0.4 }]}
          >
            <Text style={[t.confirmText, { color: SIDE[side].on }]}>{picked ? `${picked} hərfini təsdiqlə` : "Hərf seç"}</Text>
          </Pressable>
        </>
      ) : null}
    </View>
  );
}

// ---- Botla ----------------------------------------------------------------------------------------------
export function BotLettersGame({
  data,
  difficulty,
  seconds,
  rounds: total,
  name,
  onSettings,
}: {
  data: GameData;
  difficulty: Difficulty;
  seconds: number;
  rounds: number;
  name: string;
  onSettings: () => void;
}) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const reduceMotion = useReduceMotion();
  const [round, setRound] = useState(1);
  const [phase, setPhase] = useState<"pick" | "play" | "round" | "done">("pick");
  const [letters, setLetters] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [rolling, setRolling] = useState<string | null>(null);
  const [found, setFound] = useState<RawPlayer[]>([]);
  const [history, setHistory] = useState<{ letters: string[]; found: RawPlayer[] }[]>([]);
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null);
  const [shake, setShake] = useState(0);
  const [penalty, setPenalty] = useState(0);
  const [best, setBest] = useState(() => loadLettersBest(difficulty, seconds, total));
  const [newRecord, setNewRecord] = useState(false);

  const botFirst = round % 2 === 0;
  const order: Side[] = botFirst ? ["B", "A"] : ["A", "B"];
  const botTurn = phase === "pick" && order[letters.length] === "B";
  const options = useMemo(() => letterOptions(data, letters[0] ?? null, difficulty), [data, letters, difficulty]);

  const finishRound = () => {
    setHistory((h) => [...h, { letters, found }]);
    setPhase(round >= total ? "done" : "round");
    buzz(found.length ? "success" : "error");
  };
  const [left, setLeft] = useCountdown(seconds, `${round}-${phase}`, phase === "play", finishRound);

  // The bot picks its letter after a short roll.
  useEffect(() => {
    if (!botTurn) return;
    const valid = LETTERS.filter((l) => options[l] && l !== letters[0]);
    const choice = randomOf(valid.length ? valid : LETTERS.filter((l) => l !== letters[0]));
    const spin = setInterval(() => setRolling(randomOf(LETTERS)), 80);
    const done = setTimeout(() => {
      clearInterval(spin);
      setRolling(null);
      const next = [...letters, choice];
      setLetters(next);
      tap();
      if (next.length === 2) startPlay();
    }, 1100);
    return () => {
      clearInterval(spin);
      clearTimeout(done);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [botTurn, letters]);

  useEffect(() => {
    if (!message) return;
    const tm = setTimeout(() => setMessage(null), 2200);
    return () => clearTimeout(tm);
  }, [message]);

  useEffect(() => {
    if (phase !== "done") return;
    const score = history.reduce((s, r) => s + r.found.length, 0);
    if (score > best) {
      setPref(bestKey(difficulty, seconds, total), score);
      setBest(score);
      setNewRecord(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  function startPlay() {
    setPhase("play");
    setLeft(seconds);
    setFound([]);
  }

  const confirmLetter = () => {
    if (!picked) return;
    const next = [...letters, picked];
    setLetters(next);
    setPicked(null);
    if (next.length === 2) startPlay();
  };

  const guess = (p: RawPlayer) => {
    if (phase !== "play") return;
    if (found.some((f) => f.id === p.id)) {
      setMessage(cue({ bad: true, text: `${p.name} artıq yazılıb` }));
      setShake((n) => n + 1);
      buzz("error");
      return;
    }
    if (!hasLetters(data, p, letters[0]!, letters[1]!)) {
      setMessage(cue({ bad: true, text: `${p.name} adında hər iki hərf yoxdur` }));
      setShake((n) => n + 1);
      setPenalty((n) => n + 1);
      setLeft((n) => Math.max(0, n - PENALTY));
      buzz("error");
      return;
    }
    setFound((f) => [...f, p]);
    setMessage(cue({ bad: false, text: `${p.name} ✓` }));
    buzz("success");
  };

  const unknown = (text: string) => {
    setMessage(cue({ bad: true, text: `“${text}” tanınmadı. Soyadını düzgün yaz.` }));
    setShake((n) => n + 1);
    buzz("error");
  };

  const nextRound = () => {
    setRound((r) => r + 1);
    setLetters([]);
    setPicked(null);
    setFound([]);
    setMessage(null);
    setPhase("pick");
  };

  const restart = () => {
    setHistory([]);
    setNewRecord(false);
    setRound(1);
    setLetters([]);
    setPicked(null);
    setFound([]);
    setMessage(null);
    setPhase("pick");
  };

  const score = history.reduce((s, r) => s + r.found.length, 0) + (phase === "play" ? found.length : 0);
  const shown: (string | null)[] = [...letters];
  if (phase === "pick") shown[letters.length] = botTurn ? rolling : picked;
  const last = history[history.length - 1];

  return (
    <View style={k.screen}>
      <GameHeader title="İki hərf" right={<Stat label="Xal" value={score} />} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={t.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          <View style={t.topRow}>
            <Text style={t.round}>
              RAUND <Text style={t.roundNum}>{Math.min(round, total)}</Text> / {total}
            </Text>
            <Text style={t.round}>
              REKORD <Text style={t.roundNum}>{best}</Text>
            </Text>
          </View>

          {phase === "pick" ? (
            <PickCard
              key={`${round}-${letters.length}`}
              title={botTurn ? "Bot hərf seçir..." : `${name}, hərfini seç`}
              titleColor={botTurn ? SIDE.B.text : SIDE.A.text}
              icon={botTurn ? <Bot size={24} color={SIDE.B.text} /> : undefined}
              text={
                botTurn
                  ? "Bir anlıq..."
                  : letters.length
                    ? `Bot ${letters[0]} verdi. İndi ikinci hərfi sən seç.`
                    : "Birinci hərfi sən seç, ikincisini bot təsadüfi verəcək."
              }
              letters={shown}
              sides={order}
              spinAt={botTurn ? letters.length : -1}
              showGrid={!botTurn}
              options={options}
              picked={picked}
              onPick={setPicked}
              onConfirm={confirmLetter}
              side="A"
              reduceMotion={reduceMotion}
            />
          ) : null}

          {phase === "play" ? (
            <View style={t.card}>
              <Tiles letters={letters} sides={order} big={false} reduceMotion={reduceMotion} />
              <Text style={[t.cardText, { textAlign: "center", marginTop: 10 }]}>
                Vaxt bitənə qədər adında həm {letters[0]}, həm {letters[1]} olan bacardığın qədər futbolçu yaz
              </Text>
              <View style={{ marginTop: 12, flexDirection: "row", alignItems: "flex-end", gap: 12 }}>
                <Text style={[t.foundNum, { flex: 1 }]}>{found.length} TAPILDI</Text>
                <View style={{ width: 150 }}>
                  <TimerBar left={left} total={seconds} penalty={penalty} />
                </View>
              </View>
              {found.length ? (
                <View style={{ marginTop: 14 }}>
                  <Chips players={[...found].reverse()} letters={letters} />
                </View>
              ) : null}
              <Text style={t.small}>Bu hərflərlə təxminən {countFor(data, letters[0]!, letters[1]!, difficulty)} məşhur futbolçu var</Text>
            </View>
          ) : null}

          {phase === "round" && last ? (
            <View style={[t.card, { alignItems: "center" }]}>
              <Tiles letters={last.letters} sides={order} big={false} reduceMotion={reduceMotion} />
              <Text style={t.plusScore}>+{last.found.length} xal</Text>
              <Text style={t.sectionLabel}>{caps("Yaza biləcəkdin")}</Text>
              <Chips players={examples(data, last.letters[0]!, last.letters[1]!, last.found)} letters={last.letters} />
              <Text style={t.small}>{round % 2 === 1 ? "Növbəti raundda ilk hərfi bot verir" : "Növbəti raundda ilk hərfi sən seçirsən"}</Text>
            </View>
          ) : null}

          {phase === "done" ? (
            <View style={[t.card, { alignItems: "center" }]}>
              <Trophy size={34} color={color.goldHi} />
              <Text style={[t.sectionLabel, { color: newRecord ? color.goldHi : color.accentHi }]}>{newRecord ? "YENİ REKORD!" : "OYUN BİTDİ"}</Text>
              <Text style={t.bigScore}>{score}</Text>
              <Text style={t.cardText}>Rekord: {Math.max(best, score)}</Text>
              <View style={{ alignSelf: "stretch", marginTop: 14, gap: 8 }}>
                {history.map((r, i) => (
                  <View key={i} style={t.histRow}>
                    <Text style={t.histLabel}>RAUND {i + 1}</Text>
                    <Text style={t.histLetters}>
                      <Text style={{ color: color.accentHi }}>{r.letters[0]}</Text> + <Text style={{ color: color.goldHi }}>{r.letters[1]}</Text>
                    </Text>
                    <View style={t.histBadge}>
                      <Text style={t.histBadgeText}>{r.found.length}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </ScrollView>

        <View style={[t.bar, { paddingBottom: keyboardOpen ? 10 : insets.bottom + 12 }]}>
          {phase === "play" ? (
            <>
              <View style={t.messageRow}>
                {message ? (
                  <Text key={`${message.text}-${shake}`} style={[t.message, { color: message.bad ? color.bad : color.good }]} numberOfLines={2}>
                    {message.text}
                  </Text>
                ) : (
                  <Text style={[t.message, { color: color.faint, fontFamily: font.body }]}>Səhv cavab: −{PENALTY} saniyə</Text>
                )}
                <Pressable accessibilityRole="button" hitSlop={8} onPress={finishRound} style={t.end}>
                  <FlagIcon size={14} color={color.muted} />
                  <Text style={t.endText}>BİTİR</Text>
                </Pressable>
              </View>
              <NameGuess
                data={data}
                onGuess={guess}
                onUnknown={unknown}
                pickFrom={(list) => list.find((p) => !found.some((f) => f.id === p.id) && hasLetters(data, p, letters[0]!, letters[1]!)) ?? list[0]!}
                shake={shake}
                resetKey={`${round}`}
              />
            </>
          ) : phase === "round" ? (
            <BarButton title="Növbəti raund" onPress={nextRound} />
          ) : phase === "done" ? (
            <View style={{ gap: 10 }}>
              <ShareButton
                compact
                data={{
                  kind: "solo",
                  game: "ikiherf",
                  verdict: verdictForRun(score, newRecord),
                  score: String(score),
                  tail: " futbolçu",
                  stats: [
                    { value: String(history.length), label: "raund", tone: "good" },
                    { value: String(Math.max(best, score)), label: "rekord" },
                  ],
                }}
              />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <BarButton title="Yenidən oyna" onPress={restart} style={{ flex: 1 }} />
                <BarButton title="Parametrlər" onPress={onSettings} style={{ flex: 1, backgroundColor: "transparent", borderWidth: 1, borderColor: color.lineStrong }} />
              </View>
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

// ---- Eyni ekran -----------------------------------------------------------------------------------------
export function DuelLettersGame({
  data,
  difficulty,
  seconds,
  target,
  names,
  onSettings,
}: {
  data: GameData;
  difficulty: Difficulty;
  seconds: number;
  target: number;
  names: Record<Side, string>;
  onSettings: () => void;
}) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const reduceMotion = useReduceMotion();
  const [scores, setScores] = useState({ A: 0, B: 0 });
  const [round, setRound] = useState(1);
  const [phase, setPhase] = useState<"pick" | "play" | "round" | "match">("pick");
  const [letters, setLetters] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [turn, setTurn] = useState<Side>("A");
  const [used, setUsed] = useState<{ player: RawPlayer; side: Side }[]>([]);
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null);
  const [shake, setShake] = useState(0);
  const [penalty, setPenalty] = useState(0);
  const [result, setResult] = useState<{ winner: Side; loser: Side; reason: "time" | "gave_up" } | null>(null);
  const [turnId, setTurnId] = useState(0);

  const starter: Side = round % 2 === 1 ? "A" : "B";
  const pickers: Side[] = [starter, other(starter)];
  const picker = pickers[letters.length] ?? starter;
  const options = useMemo(() => letterOptions(data, letters[0] ?? null, difficulty), [data, letters, difficulty]);

  const endRound = (winner: Side, reason: "time" | "gave_up") => {
    const next = { ...scores, [winner]: scores[winner] + 1 };
    setScores(next);
    const done = next[winner] >= target;
    setResult({ winner, loser: other(winner), reason });
    setPhase(done ? "match" : "round");
    buzz("success");
  };
  const [left, setLeft] = useCountdown(seconds, turnId, phase === "play", () => endRound(other(turn), "time"));
  useCountdownTicks(left, phase === "play");

  useEffect(() => {
    if (!message) return;
    const tm = setTimeout(() => setMessage(null), 2200);
    return () => clearTimeout(tm);
  }, [message]);

  const confirmLetter = () => {
    if (!picked) return;
    const next = [...letters, picked];
    setLetters(next);
    setPicked(null);
    if (next.length === 2) {
      setPhase("play");
      setTurn(starter);
      setTurnId((n) => n + 1);
      setUsed([]);
    }
  };

  const guess = (p: RawPlayer) => {
    if (phase !== "play") return;
    if (used.some((u) => u.player.id === p.id)) {
      setMessage(cue({ bad: true, text: `${p.name} artıq yazılıb` }));
      setShake((n) => n + 1);
      buzz("error");
      return;
    }
    if (!hasLetters(data, p, letters[0]!, letters[1]!)) {
      setMessage(cue({ bad: true, text: `${p.name} adında hər iki hərf yoxdur` }));
      setShake((n) => n + 1);
      setPenalty((n) => n + 1);
      setLeft((n) => Math.max(0, n - PENALTY));
      buzz("error");
      return;
    }
    setUsed((u) => [...u, { player: p, side: turn }]);
    setMessage(cue({ bad: false, text: `${p.name} ✓ · Növbə: ${names[other(turn)]}` }));
    setTurn(other(turn));
    setTurnId((n) => n + 1);
    buzz("success");
  };

  const unknown = (text: string) => {
    setMessage(cue({ bad: true, text: `“${text}” tanınmadı. Soyadını düzgün yaz.` }));
    setShake((n) => n + 1);
    buzz("error");
  };

  const nextRound = () => {
    setRound((r) => r + 1);
    setLetters([]);
    setPicked(null);
    setUsed([]);
    setResult(null);
    setMessage(null);
    setPhase("pick");
  };
  const restart = () => {
    setScores({ A: 0, B: 0 });
    setRound(1);
    setLetters([]);
    setPicked(null);
    setUsed([]);
    setResult(null);
    setMessage(null);
    setPhase("pick");
  };

  const active: Side | undefined = phase === "pick" ? picker : phase === "play" ? turn : result?.winner;
  const sub = (side: Side) => {
    if (phase === "pick") {
      const i = pickers.indexOf(side);
      if (letters[i]) return `${letters[i]} seçdi`;
      return picker === side ? "seçir..." : "gözləyir";
    }
    if (phase === "play") return turn === side ? "növbə səndədir" : `${used.filter((u) => u.side === side).length} tapdı`;
    return result?.winner === side ? "raund qalibi" : "";
  };
  const shown: (string | null)[] = [letters[0] ?? (letters.length === 0 ? picked : null), letters.length === 1 ? picked : letters[1] ?? null];

  return (
    <View style={k.screen}>
      <GameHeader title="İki hərf" right={<Stat label="Raund" value={round} />} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={t.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          <Text style={[t.round, { marginBottom: 8 }]}>{target} XALA QƏDƏR</Text>
          <View style={t.board}>
            {(["A", "B"] as Side[]).map((side, i) => (
              <View key={side} style={[t.player, i === 1 && { alignItems: "flex-end" }, active === side && { borderColor: SIDE[side].solid }]}>
                <Text style={t.playerName} numberOfLines={1}>
                  {names[side]}
                </Text>
                <Text style={[t.playerSub, active === side && { color: SIDE[side].text }]} numberOfLines={1}>
                  {sub(side)}
                </Text>
              </View>
            ))}
            <View style={t.score}>
              <Text style={t.scoreText}>
                <Text style={{ color: SIDE.A.text }}>{scores.A}</Text>
                <Text style={{ color: color.faint }}> : </Text>
                <Text style={{ color: SIDE.B.text }}>{scores.B}</Text>
              </Text>
            </View>
          </View>

          {phase === "pick" ? (
            <PickCard
              key={`${round}-${letters.length}`}
              title={`${names[picker]}, hərfini seç`}
              titleColor={SIDE[picker].text}
              text={letters.length ? `${names[pickers[0]!]} ${letters[0]} seçdi. İndi ikinci hərfi sən seç.` : "Birinci hərfi seç. Sonra rəqibin ikinci hərfi seçəcək."}
              letters={shown}
              sides={pickers}
              spinAt={-1}
              showGrid
              options={options}
              picked={picked}
              onPick={setPicked}
              onConfirm={confirmLetter}
              side={picker}
              reduceMotion={reduceMotion}
            />
          ) : null}

          {phase === "play" ? (
            <View style={[t.card, { borderColor: SIDE[turn].solid }]}>
              <Tiles letters={letters} sides={pickers} big={false} reduceMotion={reduceMotion} />
              <Text style={[t.cardText, { textAlign: "center", marginTop: 10 }]}>
                Adında həm {letters[0]}, həm {letters[1]} olan futbolçu yaz
              </Text>
              <View style={{ marginTop: 12, flexDirection: "row", alignItems: "flex-end", gap: 12 }}>
                <Text style={[t.foundNum, { flex: 1, color: SIDE[turn].text }]} numberOfLines={1}>
                  NÖVBƏ: {names[turn].toUpperCase()}
                </Text>
                <View style={{ width: 130 }}>
                  <TimerBar left={left} total={seconds} penalty={penalty} danger={5} />
                </View>
              </View>
              {used.length ? (
                <View style={{ marginTop: 14 }}>
                  <View style={t.chips}>
                    {[...used].reverse().map((u) => (
                      <View key={u.player.id} style={[t.chip, { borderColor: SIDE[u.side].solid }]}>
                        <Marked name={u.player.name.toUpperCase()} letters={letters} />
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
              <Text style={t.small}>Bu hərflərlə təxminən {countFor(data, letters[0]!, letters[1]!, difficulty)} məşhur futbolçu var</Text>
            </View>
          ) : null}

          {(phase === "round" || phase === "match") && result ? (
            <View style={[t.card, { alignItems: "center", borderColor: SIDE[result.winner].solid }]}>
              <Trophy size={32} color={SIDE[result.winner].text} />
              <Text style={[t.cardTitle, { color: SIDE[result.winner].text, textAlign: "center", marginTop: 8 }]}>
                {phase === "match" ? `Matçı ${names[result.winner]} qazandı!` : `${names[result.winner]} qalib gəldi!`}
              </Text>
              <Text style={t.cardText}>
                {result.reason === "time" ? `Vaxt bitdi: ${names[result.loser]}` : `${names[result.loser]} təslim oldu`} · {names[result.winner]} +1 xal
              </Text>
              <Text style={t.sectionLabel}>{caps("Yaza biləcəkdiniz")}</Text>
              <Chips players={examples(data, letters[0]!, letters[1]!, used.map((u) => u.player))} letters={letters} />
              {phase === "round" ? <Text style={t.small}>Növbəti raundda ilk hərfi {names[other(starter)]} seçir</Text> : null}
            </View>
          ) : null}
        </ScrollView>

        <View style={[t.bar, { paddingBottom: keyboardOpen ? 10 : insets.bottom + 12 }]}>
          {phase === "play" ? (
            <>
              <View style={t.messageRow}>
                {message ? (
                  <Text key={`${message.text}-${shake}`} style={[t.message, { color: message.bad ? color.bad : color.good }]} numberOfLines={2}>
                    {message.text}
                  </Text>
                ) : (
                  <Text style={[t.message, { color: color.faint, fontFamily: font.body }]}>Səhv cavab: −{PENALTY} saniyə</Text>
                )}
                <Pressable accessibilityRole="button" hitSlop={8} onPress={() => endRound(other(turn), "gave_up")} style={t.end}>
                  <FlagIcon size={14} color={color.muted} />
                  <Text style={t.endText}>TƏSLİM OL</Text>
                </Pressable>
              </View>
              <NameGuess
                data={data}
                onGuess={guess}
                onUnknown={unknown}
                pickFrom={(list) => list.find((p) => !used.some((u) => u.player.id === p.id) && hasLetters(data, p, letters[0]!, letters[1]!)) ?? list[0]!}
                shake={shake}
                resetKey={`${round}-${turnId}`}
              />
            </>
          ) : phase === "round" ? (
            <BarButton title="Növbəti raund" onPress={nextRound} />
          ) : phase === "match" ? (
            <View style={{ gap: 10 }}>
              <ShareButton
                compact
                data={{
                  kind: "duel",
                  game: "ikiherf",
                  chip: "İKİ HƏRF · EYNİ EKRAN",
                  players: [
                    { name: names.A, score: scores.A },
                    { name: names.B, score: scores.B },
                  ],
                  winner: scores.A === scores.B ? null : scores.A > scores.B ? 0 : 1,
                }}
              />
              <View style={{ flexDirection: "row", gap: 10 }}>
                <BarButton title="Yenidən oyna" onPress={restart} style={{ flex: 1 }} />
                <BarButton title="Parametrlər" onPress={onSettings} style={{ flex: 1, backgroundColor: "transparent", borderWidth: 1, borderColor: color.lineStrong }} />
              </View>
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const t = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 20 },
  topRow: { marginTop: 6, marginBottom: 10, flexDirection: "row", justifyContent: "space-between" },
  round: { fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1.6, color: color.faint },
  roundNum: { fontFamily: font.num, fontSize: 14, color: color.ink },

  card: { padding: 16, borderRadius: 20, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", backgroundColor: "#0e1320" },
  cardTitle: { fontFamily: font.displayHeavy, fontSize: 24, lineHeight: 27 },
  cardText: { marginTop: 4, fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted },
  small: { marginTop: 12, textAlign: "center", fontFamily: font.body, fontSize: 12, color: color.faint },

  tiles: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 },
  tile: { alignItems: "center", justifyContent: "center" },
  tileText: { fontFamily: font.displayBlack },
  plus: { fontFamily: font.displayBlack, fontSize: 28, color: color.faint },

  grid: { flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "center" },
  key: {
    width: "12.6%",
    aspectRatio: 0.95,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "#121828",
    alignItems: "center",
    justifyContent: "center",
  },
  keyOff: { opacity: 0.45, backgroundColor: "#0a0e18", borderColor: "rgba(255,255,255,0.05)" },
  keyText: { fontFamily: font.displayHeavy, fontSize: 19, color: color.ink },
  confirm: { marginTop: 14, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  confirmText: { fontFamily: font.displayHeavy, fontSize: 17, letterSpacing: 0.5 },

  foundNum: { fontFamily: font.displayHeavy, fontSize: 15, letterSpacing: 0.8, color: color.accentHi },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "center" },
  chip: { maxWidth: "100%", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1, borderColor: "rgba(255,255,255,0.12)", backgroundColor: "#0a0e18" },
  chipText: { fontFamily: font.displaySemi, fontSize: 13, color: color.ink },

  plusScore: { marginTop: 12, fontFamily: font.displayBlack, fontSize: 34, color: color.ink },
  sectionLabel: { marginTop: 12, marginBottom: 8, fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1.6, color: color.faint },
  bigScore: { fontFamily: font.num, fontSize: 52, lineHeight: 58, color: color.ink },
  histRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, height: 42, borderRadius: 12, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" },
  histLabel: { flex: 1, fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1.2, color: color.muted },
  histLetters: { fontFamily: font.displayHeavy, fontSize: 18, color: color.faint },
  histBadge: { minWidth: 30, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: "rgba(61,107,255,0.15)", alignItems: "center" },
  histBadgeText: { fontFamily: font.num, fontSize: 14, color: color.accentHi },

  board: { flexDirection: "row", gap: 8, marginBottom: 12 },
  player: { flex: 1, padding: 10, borderRadius: 14, borderWidth: 2, borderColor: "rgba(255,255,255,0.08)", backgroundColor: "#0e1320" },
  playerName: { fontFamily: font.displayHeavy, fontSize: 17, color: color.ink },
  playerSub: { fontFamily: font.body, fontSize: 11, color: color.faint },
  score: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center", pointerEvents: "none" },
  scoreText: { fontFamily: font.num, fontSize: 26, backgroundColor: color.page, paddingHorizontal: 8, borderRadius: 10, overflow: "hidden" },

  bar: { paddingHorizontal: 16, paddingTop: 8, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.06)", backgroundColor: color.page },
  messageRow: { minHeight: 30, marginBottom: 6, flexDirection: "row", alignItems: "center", gap: 10 },
  message: { flex: 1, fontFamily: font.bodySemi, fontSize: 13, lineHeight: 17 },
  end: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 4 },
  endText: { fontFamily: font.display, fontSize: 14, letterSpacing: 0.6, color: color.muted },

  guess: { flexDirection: "row", gap: 8 },
  guessField: {
    flex: 1,
    height: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "rgba(61,107,255,0.7)",
    backgroundColor: "#0e1320",
  },
  guessInput: {
    flex: 1,
    height: "100%",
    fontFamily: font.bodyMedium,
    fontSize: 16,
    color: color.ink,
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null),
  },
  send: { width: 54, height: 54, borderRadius: 16, backgroundColor: color.accent, alignItems: "center", justifyContent: "center" },
});
