import { router } from "expo-router";
import { ArrowRight, RotateCcw } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ApiError } from "../../api";
import { useAuth } from "../../auth";
import { buildPuzzle, evaluate, wordlePool, type Answer, type GameData, type RawPlayer } from "../../core";
import { freshGameData, loadGameData, normWorks, useGameData } from "../../data/gameData";
import { withTimeout } from "../shared/kit";
import { caps, initial } from "../../lib/text";
import { color, font, radius } from "../../theme";
import { Button, buzz } from "../../ui/kit";
import { POSITION_NAME, clubOf, countryOf, photoOf } from "../playerInfo";
import { Grid, HowToPlay, Keyboard, revealTime, s as board, useTileSize, useWordInput } from "./Board";
import { DIFFICULTIES, MAX_TRIES, isSolved, keyStates, type Difficulty, type Mark, type Row } from "./logic";
import { ShareButton } from "../../share/ShareButton";
import type { ShareData } from "../../share/types";
import { play } from "../../lib/sound";

/**
 * Ranked mode: one word per server session. The server gives a seed, the app builds the same
 * puzzle the server will check (same rules, same data), the player guesses on the phone and the
 * answers go to /sessions/:id/finish, which scores them and moves the rating. Without a
 * connection the word is a practice word and nothing is sent.
 */

type Game = {
  sessionId: string | null;
  practice: string | null;
  word: string;
  target: RawPlayer | null;
  dict: Set<string>;
  data: GameData;
  startedAt: number;
};

type Finish = {
  counted: boolean;
  reason: "session" | "unranked" | "flagged" | "daily_limit";
  rating: {
    delta: number;
    after: number;
    overallAfter: number;
    overallDelta: number;
    streak: number;
    need: number;
  } | null;
};

export function RankedWordle({
  difficulty,
  help,
  reduceMotion,
  onLock,
}: {
  difficulty: Difficulty;
  help: boolean;
  reduceMotion: boolean;
  onLock: (locked: boolean) => void;
}) {
  const insets = useSafeAreaInsets();
  const { status, user, playerRequest } = useAuth();
  const gameData = useGameData();
  const [game, setGame] = useState<Game | null>(null);
  const [phase, setPhase] = useState<"starting" | "playing" | "sending" | "done" | "error">("starting");
  const [error, setError] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [keyRows, setKeyRows] = useState<Row[]>([]);
  const [revealRow, setRevealRow] = useState(-1);
  const [result, setResult] = useState<Finish | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const answers = useRef<Answer[]>([]);
  const lastAt = useRef(0);
  const startId = useRef(0);

  const length = game?.word.length ?? 5;
  const solved = isSolved(rows);
  const revealMs = revealTime(length, reduceMotion);
  const keys = useMemo(() => keyStates(keyRows), [keyRows]);
  const misses = rows.filter((row) => !row.marks.every((m) => m === "hit")).length;

  useEffect(() => onLock((phase === "playing" && rows.length > 0) || phase === "sending"), [phase, rows.length, onLock]);

  const start = useCallback(async () => {
    const id = ++startId.current;
    setPhase("starting");
    setRows([]);
    setKeyRows([]);
    setRevealRow(-1);
    setResult(null);
    setSendError(null);
    answers.current = [];
    try {
      if (!normWorks()) {
        throw new ApiError("NORM", "Bu telefonda oyun qaydaları düzgün işləmir. Tətbiqi yenilə və ya bizə yaz.");
      }
      let seed: number;
      let sessionId: string | null = null;
      let practice: string | null = null;
      // The session first, with a short wait: a server that is down must not hold the game.
      const session = await withTimeout(
        playerRequest<{ sessionId: string; seed: number }>("/sessions", {
          method: "POST",
          body: { game: "wordle", mode: "ranked", difficulty, settings: { difficulty } },
        }).catch((e: unknown) => (e instanceof ApiError && e.code === "RATE_LIMITED" ? ("limited" as const) : null)),
        2500,
      );
      if (session && session !== "limited") {
        seed = session.seed;
        sessionId = session.sessionId;
      } else {
        seed = Math.floor(Math.random() * 4_294_967_296);
        practice =
          session === "limited"
            ? "Çox tez-tez oyun başladın. Bu söz reytinqə yazılmayacaq, bir az sonra yenə yazılacaq."
            : "Serverə qoşulmaq olmadı. Bu söz məşqdir, reytinqə yazılmayacaq.";
      }
      // A ranked word must come from the server's data; a practice word plays with what is here.
      const data = sessionId ? await freshGameData() : await loadGameData();
      if (id !== startId.current) return;
      const puzzle = buildPuzzle("wordle", data, seed, { difficulty });
      setGame({
        sessionId,
        practice,
        word: String(puzzle.word),
        target: data.playersById.get(Number(puzzle.targetPlayerId)) ?? null,
        dict: wordlePool(data, difficulty).dict,
        data,
        startedAt: Date.now(),
      });
      lastAt.current = Date.now();
      setPhase("playing");
    } catch (e) {
      if (id !== startId.current) return;
      setError(e instanceof ApiError ? e.message : "Oyun başlamadı. İnternetini yoxla.");
      setPhase("error");
    }
  }, [difficulty, playerRequest]);

  const canStart = gameData.status === "ready" && status !== "loading";
  useEffect(() => {
    if (canStart) void start();
  }, [canStart, start, user?.id]);

  // Keyboard colours change after the tiles have turned over.
  useEffect(() => {
    if (revealRow < 0) return;
    const timer = setTimeout(() => setKeyRows(rows), revealMs);
    return () => clearTimeout(timer);
  }, [rows, revealRow, revealMs]);

  const send = useCallback(
    async (current: Game) => {
      if (!current.sessionId) {
        setPhase("done");
        return;
      }
      setPhase("sending");
      setSendError(null);
      try {
        const finish = await playerRequest<Finish>(`/sessions/${current.sessionId}/finish`, {
          method: "POST",
          body: { answers: answers.current, durationMs: Date.now() - current.startedAt },
        });
        setResult(finish);
      } catch (e) {
        const err = e instanceof ApiError ? e : null;
        if (err?.code !== "SESSION_FINISHED") {
          setSendError(
            err?.code === "SESSION_EXPIRED"
              ? "Oyun vaxtı bitdi, nəticə reytinqə yazılmadı."
              : (err?.message ?? "Nəticə göndərilmədi."),
          );
        }
      }
      setPhase("done");
    },
    [playerRequest],
  );

  const submitRef = useRef<(word: string) => void>(() => {});
  const input = useWordInput({
    length,
    enabled: phase === "playing",
    onSubmit: (word) => submitRef.current(word),
    reduceMotion,
  });

  submitRef.current = (word: string) => {
    if (!game) return;
    if (rows.some((row) => row.word === word)) return input.fail("Bu sözü artıq yazmısan");
    const now = Date.now();
    answers.current = [...answers.current, { round: rows.length, guess: word, ms: now - lastAt.current }];
    lastAt.current = now;
    const next = [...rows, { word, marks: evaluate(word, game.word) as Mark[] }];
    setRevealRow(rows.length);
    setRows(next);
    input.clear();
    const won = word === game.word;
    play(won ? "win" : next.length >= MAX_TRIES ? "lose" : "reveal");
    if (won || next.length >= MAX_TRIES) {
      setPhase("sending");
      setTimeout(() => {
        buzz(won ? "success" : "error");
        void send(game);
      }, revealMs);
    }
  };

  const tile = useTileSize(length, phase !== "done", 290);

  if (gameData.status !== "ready") {
    return (
      <View style={board.center}>
        {gameData.status === "loading" ? (
          <>
            <ActivityIndicator color={color.accent} />
            <Text style={[board.caption, { marginTop: 14 }]}>
              {gameData.first
                ? "Oyunçu bazası yüklənir (təxminən 1.5 MB). Bu, yalnız ilk dəfə olur."
                : "Hazırlanır…"}
            </Text>
          </>
        ) : (
          <>
            <Text style={board.errorText}>Oyunçu bazası yüklənmədi. İnternetini yoxla.</Text>
            <Button title="Yenidən cəhd et" kind="ghost" onPress={gameData.retry} style={{ marginTop: 14 }} />
          </>
        )}
      </View>
    );
  }

  const done = phase === "done";

  return (
    <>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: done ? insets.bottom + 32 : 16 }}
        showsVerticalScrollIndicator={false}
      >
        {help ? <HowToPlay length={length} ranked /> : null}

        {phase === "starting" || !game ? (
          phase === "error" ? (
            <View style={board.center}>
              <Text style={board.errorText}>{error}</Text>
              <Button title="Yenidən cəhd et" kind="ghost" onPress={() => void start()} style={{ marginTop: 14 }} />
            </View>
          ) : (
            <View style={board.center}>
              <ActivityIndicator color={color.accent} />
            </View>
          )
        ) : (
          <>
            {game.practice ? <Text style={s.practice}>{game.practice}</Text> : null}
            <Text style={board.caption}>
              Futbolçunun soyadı · <Text style={{ color: color.ink, fontFamily: font.bodyBold }}>{length} hərf</Text>
            </Text>

            {game.target ? <Hints data={game.data} player={game.target} misses={done ? MAX_TRIES : misses} /> : null}

            <Grid
              rows={rows}
              current={input.current}
              length={length}
              finished={phase !== "playing"}
              revealRow={revealRow}
              tile={tile}
              shake={input.shake}
              toast={input.toast}
              reduceMotion={reduceMotion}
            />

            {status === "guest" && phase === "playing" ? (
              <Pressable accessibilityRole="link" onPress={() => router.push("/auth")} style={{ marginTop: 14 }}>
                <Text style={board.guest}>
                  Qonaq kimi oynayırsan: reytinq yalnız hesabda yazılır.{" "}
                  <Text style={{ color: color.accentHi }}>Daxil ol</Text>
                </Text>
              </Pressable>
            ) : null}

            {done ? (
              <Result
                game={game}
                solved={solved}
                tries={rows.length}
                result={result}
                sendError={sendError}
                guest={status === "guest"}
                unverified={Boolean(user && !user.emailVerified)}
                onRetrySend={() => void send(game)}
                onNext={() => void start()}
                reduceMotion={reduceMotion}
                share={{
                  kind: "wordle",
                  game: "wordle",
                  chip: caps(`Reytinqli Wordle · ${DIFFICULTIES.find((d) => d.key === difficulty)?.label ?? ""}`),
                  rows: rows.map((row) => row.marks.map((m) => (m === "hit" ? "g" : m === "near" ? "y" : "x"))),
                  score: solved ? String(rows.length) : "X",
                  tail: `/${MAX_TRIES}`,
                  line: solved ? `Futbolçunu ${rows.length} cəhddə tapdım. Sən neçəyə?` : "Bu dəfə tapa bilmədim. Bəs sən?",
                }}
              />
            ) : null}
          </>
        )}
      </ScrollView>

      {phase === "playing" || phase === "sending" ? (
        <Keyboard states={keys} onKey={input.press} busy={phase === "sending"} />
      ) : null}
    </>
  );
}

// ---- hints ---------------------------------------------------------------------------------------
function Hints({ data, player, misses }: { data: GameData; player: RawPlayer; misses: number }) {
  const country = countryOf(data, player);
  const club = clubOf(data, player);
  const items = [
    { label: "Mövqe", value: POSITION_NAME[String(player.position)] ?? "—", open: true, at: "" },
    { label: "Ölkə", value: country ? `${country.flag} ${country.name}`.trim() : "—", open: misses >= 3, at: "3 səhvdən sonra" },
    {
      label: player.is_active === false ? "Son klub" : "Klub",
      value: club?.name ?? "—",
      open: misses >= 4,
      at: "4 səhvdən sonra",
    },
  ];
  return (
    <View style={s.hints}>
      {items.map((item) => (
        <View
          key={item.label}
          style={[s.hint, item.open && s.hintOpen]}
          accessible
          accessibilityLabel={`${item.label}: ${item.open ? item.value : `bağlıdır, ${item.at} açılır`}`}
        >
          <Text style={s.hintLabel}>{caps(item.label)}</Text>
          <Text style={[s.hintValue, !item.open && { color: color.dim }]} numberOfLines={2}>
            {item.open ? item.value : item.at}
          </Text>
        </View>
      ))}
    </View>
  );
}

// ---- result --------------------------------------------------------------------------------------
function Result({
  game,
  solved,
  tries,
  share,
  result,
  sendError,
  guest,
  unverified,
  onRetrySend,
  onNext,
  reduceMotion,
}: {
  game: Game;
  solved: boolean;
  tries: number;
  share: ShareData;
  result: Finish | null;
  sendError: string | null;
  guest: boolean;
  unverified: boolean;
  onRetrySend: () => void;
  onNext: () => void;
  reduceMotion: boolean;
}) {
  const appear = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(appear, { toValue: 1, duration: 360, useNativeDriver: Platform.OS !== "web" }).start();
  }, [appear, reduceMotion]);

  const player = game.target;
  const club = player ? clubOf(game.data, player) : null;
  const country = player ? countryOf(game.data, player) : null;
  const photo = player ? photoOf(player) : null;

  return (
    <Animated.View
      style={[
        board.card,
        { opacity: appear, transform: [{ translateY: appear.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] },
      ]}
      accessibilityLiveRegion="polite"
    >
      <Text style={[board.kicker, !solved && { color: color.bad }]}>
        {caps(solved ? `Tapdın · ${tries}/${MAX_TRIES}` : "Tapa bilmədin")}
      </Text>

      <View style={s.photoWrap}>
        {photo ? (
          <Image source={{ uri: photo }} style={s.photo} accessibilityIgnoresInvertColors />
        ) : (
          <View style={[s.photo, s.photoEmpty]}>
            <Text style={s.photoLetter}>{initial(player?.name ?? game.word)}</Text>
          </View>
        )}
      </View>
      <Text style={s.name}>{player?.name ?? game.word.toUpperCase()}</Text>
      <View style={s.chips}>
        {club ? <Text style={s.chip}>{club.name}</Text> : null}
        {country ? <Text style={s.chip}>{`${country.flag} ${country.name}`.trim()}</Text> : null}
        {player?.position && POSITION_NAME[player.position] ? (
          <Text style={s.chip}>{POSITION_NAME[player.position]}</Text>
        ) : null}
      </View>

      <RatingNote
        practice={game.practice}
        result={result}
        sendError={sendError}
        guest={guest}
        unverified={unverified}
        solved={solved}
        onRetrySend={onRetrySend}
      />

      <ShareButton data={share} style={{ marginTop: 16, alignSelf: "stretch" }} />

      <Button
        title="Növbəti söz"
        kind="gold"
        icon={<RotateCcw size={18} color={color.onGold} />}
        onPress={onNext}
        style={{ marginTop: 10, alignSelf: "stretch" }}
      />
    </Animated.View>
  );
}

function RatingNote({
  practice,
  result,
  sendError,
  guest,
  unverified,
  solved,
  onRetrySend,
}: {
  practice: string | null;
  result: Finish | null;
  sendError: string | null;
  guest: boolean;
  unverified: boolean;
  solved: boolean;
  onRetrySend: () => void;
}) {
  if (practice) return <Note text="Məşq sözü: reytinqə yazılmadı." />;
  if (sendError) {
    return (
      <View style={s.note}>
        <Text style={s.noteText}>{sendError}</Text>
        <Button title="Yenidən göndər" kind="ghost" onPress={onRetrySend} style={{ marginTop: 10 }} />
      </View>
    );
  }
  if (guest) {
    return (
      <View style={s.note}>
        <Text style={s.noteText}>Qonaq kimi oynadın. Daxil ol, tapdığın sözlər reytinqinə yazılsın.</Text>
        <Button
          title="Daxil ol"
          kind="ghost"
          iconAfter={<ArrowRight size={16} color={color.soft} />}
          onPress={() => router.push("/auth")}
          style={{ marginTop: 10 }}
        />
      </View>
    );
  }
  if (result?.reason === "daily_limit") return <Note text="Bu gün Wordle üçün reytinq limiti doldu. Oynamağa davam edə bilərsən, sabah yenə qazanacaqsan." />;
  if (result?.reason === "flagged") return <Note text="Bu nəticə yoxlamaya düşdü və reytinqə yazılmadı." />;
  if (unverified) return <Note text="Reytinq qazanmaq üçün e-poçtunu təsdiqlə. Məktub poçt qutunda olmalıdır." />;
  const rating = result?.rating;
  if (!rating) return null;

  if (rating.delta > 0) {
    return (
      <View style={[s.note, s.noteWin]}>
        <Text style={s.plus}>+{rating.delta}</Text>
        <Text style={s.noteStrong}>{caps("Reytinq qazandın")}</Text>
        <Text style={s.noteText}>Ümumi reytinqin: {rating.overallAfter}</Text>
      </View>
    );
  }
  const left = Math.max(1, rating.need - rating.streak);
  return (
    <View style={s.note}>
      <View style={s.dots} accessible accessibilityLabel={`Seriya ${rating.streak} / ${rating.need}`}>
        {Array.from({ length: rating.need }, (_, i) => (
          <View key={i} style={[s.dot, i < rating.streak && s.dotOn]} />
        ))}
      </View>
      <Text style={s.noteText}>
        {solved
          ? `Daha ${left} söz ardıcıl tapsan reytinqin +1 artacaq.`
          : "Seriya sıfırlandı. Reytinq azalmır, yenidən başla."}
      </Text>
    </View>
  );
}

const Note = ({ text }: { text: string }) => (
  <View style={s.note}>
    <Text style={s.noteText}>{text}</Text>
  </View>
);

const s = StyleSheet.create({
  practice: {
    marginTop: 10,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: color.goldSoft,
    fontFamily: font.body,
    fontSize: 13,
    lineHeight: 18,
    color: color.goldHi,
    textAlign: "center",
  },
  hints: { flexDirection: "row", gap: 6, marginTop: 10 },
  hint: {
    flex: 1,
    minHeight: 56,
    paddingHorizontal: 8,
    paddingVertical: 7,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  hintOpen: { borderColor: "rgba(61,107,255,0.35)", backgroundColor: color.accentSoft },
  hintLabel: { fontFamily: font.display, fontSize: 11, letterSpacing: 0.8, color: color.muted },
  hintValue: { fontFamily: font.bodySemi, fontSize: 12.5, lineHeight: 16, color: color.ink, marginTop: 2 },
  photoWrap: { marginTop: 14 },
  photo: { width: 104, height: 104, borderRadius: 52, backgroundColor: color.deep },
  photoEmpty: { alignItems: "center", justifyContent: "center" },
  photoLetter: { fontFamily: font.displayHeavy, fontSize: 44, color: color.ink },
  name: { fontFamily: font.displayHeavy, fontSize: 26, color: color.ink, marginTop: 10, textAlign: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6, marginTop: 8 },
  chip: {
    fontFamily: font.bodyMedium,
    fontSize: 12.5,
    color: color.soft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.line,
    overflow: "hidden",
  },
  note: {
    marginTop: 16,
    alignSelf: "stretch",
    alignItems: "center",
    padding: 14,
    borderRadius: radius.md,
    backgroundColor: color.deep,
  },
  noteWin: { backgroundColor: color.goldSoft, borderWidth: 1, borderColor: "rgba(255,194,61,0.35)" },
  noteText: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.soft, textAlign: "center" },
  noteStrong: { fontFamily: font.display, fontSize: 14, letterSpacing: 1.2, color: color.gold, marginBottom: 4 },
  plus: { fontFamily: font.num, fontSize: 44, color: color.gold },
  dots: { flexDirection: "row", gap: 8, marginBottom: 10 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: color.lineStrong },
  dotOn: { backgroundColor: color.good, borderColor: color.good },
});
