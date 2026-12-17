import { CalendarDays, Eye, Flag as FlagIcon, Settings2, Shuffle, SkipForward, Target } from "lucide-react-native";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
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
import { buildPuzzle, seedFrom, seeded, type Category, type GameData, type RawPlayer } from "../../core";
import { freshGameData } from "../../data/gameData";
import { caps } from "../../lib/text";
import { color, font } from "../../theme";
import { buzz, tap } from "../../ui/kit";
import { photoOf } from "../playerInfo";
import { bakuDateKey } from "../wordle/logic";
import { catLabel, catSub, catText, countryEmoji, dayLabel } from "../shared/labels";
import {
  BarButton,
  CategoryMark,
  GameHeader,
  PlayerRow,
  RatingNote,
  ResultSheet,
  SearchBox,
  TimerBar,
  k,
  useCountdown,
  useKeyboardOpen,
  useRankedSession,
} from "../shared/kit";
import { playerMeta, searchPlayers } from "../shared/search";
import {
  GUESSES,
  cellCats,
  checkAnswer,
  dailyKey,
  emptyBoard,
  generateGrid,
  isFull,
  multipleChoice,
  rarityOf,
  sampleAnswers,
  stealPool,
  winnerOf,
  type Categories,
  type Cell,
  type Difficulty,
  type Mark,
  type Steals,
  type XoxGrid,
} from "./logic";
import { verdictFor } from "../../share/types";
import { cue, useCountdownTicks } from "../../lib/sound";

/**
 * Futbol X0X, as on the site (components/games/x0x): "Tək oyunçu" (X0XSolo.jsx) fills the grid
 * with 9 guesses — the day's grid is the same as on the site, a random one is ranked when the
 * server opens a session; "Eyni ekran" (X0XMatch.jsx) is X against O on one phone, with steals
 * and a turn clock, round after round.
 */

const MARK = {
  X: { solid: color.accent, text: color.accentHi, glow: "rgba(61,107,255,0.55)" },
  O: { solid: color.gold, text: color.goldHi, glow: "rgba(255,194,61,0.5)" },
  solo: { solid: color.good, text: color.good, glow: "rgba(52,211,153,0.5)" },
} as const;
const otherMark = (m: "X" | "O"): "X" | "O" => (m === "X" ? "O" : "X");

// ---- board ------------------------------------------------------------------------------------------------
function Header({ cat, data, size }: { cat: Category; data: GameData; size: number }) {
  const sub = catSub(cat);
  return (
    <View style={[b.header, { width: size, height: size }]}>
      <CategoryMark cat={cat} size={Math.round(size * 0.42)} emoji={cat.code ? countryEmoji(data, cat.code) : ""} />
      <Text style={b.headerText} numberOfLines={2}>
        {catLabel(data, cat).toUpperCase()}
      </Text>
      {sub ? (
        <Text style={b.headerSub} numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

function FilledCell({ cell, player, size, win }: { cell: NonNullable<Cell>; player: RawPlayer | undefined; size: number; win: boolean }) {
  const uri = player ? photoOf(player) : null;
  const [failed, setFailed] = useState(false);
  const pop = useRef(new Animated.Value(0.7)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
  }, [pop]);
  const m = MARK[cell.mark];
  return (
    <Animated.View style={[b.cell, { width: size, height: size, borderColor: m.solid, borderWidth: win ? 3 : 2, transform: [{ scale: pop }] }]}>
      {uri && !failed ? (
        <Image source={{ uri }} onError={() => setFailed(true)} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: m.glow }]} />
      )}
      <View style={b.shade} />
      {cell.mark !== "solo" ? (
        <View style={[b.markBadge, { backgroundColor: m.solid }]}>
          <Text style={[b.markText, cell.mark === "O" && { color: color.onGold }]}>{cell.mark === "O" ? "0" : "X"}</Text>
        </View>
      ) : null}
      <Text style={b.cellName} numberOfLines={2}>
        {cell.name.toUpperCase()}
      </Text>
    </Animated.View>
  );
}

function Board({
  data,
  grid,
  board,
  activeCell,
  winLine = [],
  locked,
  reveal,
  canPick,
  onPick,
  corner,
}: {
  data: GameData;
  grid: XoxGrid;
  board: Cell[];
  activeCell: number | null;
  winLine?: readonly number[];
  locked: boolean;
  reveal: boolean;
  canPick: (cell: number) => boolean;
  onPick: (cell: number) => void;
  corner: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const size = Math.floor((Math.min(width, 520) - 32 - 3 * 4) / 4);
  return (
    <View style={b.board}>
      <View style={b.row}>
        <View style={[b.corner, { width: size, height: size }]}>{corner}</View>
        {grid.cols.map((cat) => (
          <Header key={cat.key} cat={cat} data={data} size={size} />
        ))}
      </View>
      {grid.rows.map((rowCat, r) => (
        <View key={rowCat.key} style={b.row}>
          <Header cat={rowCat} data={data} size={size} />
          {[0, 1, 2].map((c) => {
            const cell = r * 3 + c;
            const filled = board[cell];
            const win = winLine.includes(cell);
            const active = activeCell === cell;
            const pickable = !locked && canPick(cell);
            const stealable = Boolean(filled) && pickable;
            if (filled && !stealable) {
              return <FilledCell key={cell} cell={filled} player={data.playersById.get(filled.playerId)} size={size} win={win} />;
            }
            return (
              <Pressable
                key={cell}
                accessibilityRole="button"
                accessibilityLabel={`Xana ${cell + 1}`}
                accessibilityState={{ selected: active, disabled: !pickable }}
                disabled={!pickable}
                onPress={() => {
                  tap();
                  onPick(cell);
                }}
              >
                {filled ? (
                  <View>
                    <FilledCell cell={filled} player={data.playersById.get(filled.playerId)} size={size} win={win} />
                    <View style={[b.stealRing, active && { borderColor: color.ink }]} />
                  </View>
                ) : (
                  <View style={[b.cell, b.empty, { width: size, height: size }, active && b.active, reveal && b.revealCell]}>
                    {reveal ? (
                      <>
                        <Text style={b.revealCount}>{grid.answers[cell]} cavab</Text>
                        {sampleAnswers(data, grid, cell, board, 2).map((p) => (
                          <Text key={p.id} style={b.revealName} numberOfLines={1}>
                            {p.name}
                          </Text>
                        ))}
                      </>
                    ) : (
                      <Text style={[b.plus, active && { color: color.accentHi }]}>{active ? "?" : "+"}</Text>
                    )}
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Choices({ options, onSelect }: { options: RawPlayer[]; onSelect: (p: RawPlayer) => void }) {
  return (
    <View style={{ gap: 6 }}>
      {options.map((p, i) => (
        <Pressable
          key={p.id}
          accessibilityRole="button"
          onPress={() => {
            tap();
            onSelect(p);
          }}
          style={({ pressed }) => [b.choice, pressed && { borderColor: color.accent, backgroundColor: "#101a33" }]}
        >
          <View style={b.choiceLetter}>
            <Text style={b.choiceLetterText}>{String.fromCharCode(65 + i)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={b.choiceName} numberOfLines={1}>
              {p.name.toUpperCase()}
            </Text>
            <Text style={b.choiceMeta}>{playerMeta(p)}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function Feedback({ feedback, fallback }: { feedback: { type: "ok" | "wrong" | "info"; text: string } | null; fallback: string }) {
  const tone = feedback?.type === "ok" ? b.fbOk : feedback?.type === "wrong" ? b.fbBad : null;
  return (
    <View style={[b.feedback, tone]} accessibilityLiveRegion="polite">
      <Text style={[b.fbText, feedback?.type === "ok" && { color: color.good }, feedback?.type === "wrong" && { color: "#fca5a5" }]}>
        {feedback?.text ?? fallback}
      </Text>
    </View>
  );
}

function Action({ icon, label, onPress, primary }: { icon: ReactNode; label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [b.action, primary && b.actionPrimary, pressed && k.pressed]}
    >
      {icon}
      <Text style={b.actionText}>{label}</Text>
    </Pressable>
  );
}

// ---- Tək oyunçu -----------------------------------------------------------------------------------------
type Settings = { difficulty: Difficulty; categories: Categories; multipleChoice: boolean };
type SoloSetup = { data: GameData; grid: XoxGrid | null; daily: boolean; sessionId: string | null; startedAt: number };

export function X0XSolo({ data, settings, onSettings }: { data: GameData; settings: Settings; onSettings: () => void }) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const ranked = useRankedSession("xox");
  const [setup, setSetup] = useState<SoloSetup | null>(null);
  const [board, setBoard] = useState<Cell[]>(emptyBoard);
  const [left, setLeft] = useState(GUESSES);
  const [activeCell, setActiveCell] = useState<number | null>(null);
  const [choices, setChoices] = useState<RawPlayer[]>([]);
  const [feedback, setFeedback] = useState<{ type: "ok" | "wrong" | "info"; text: string } | null>(null);
  const [over, setOver] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [reveal, setReveal] = useState(false);
  const answers = useRef<Record<string, unknown>[]>([]);
  const lastMove = useRef(0);
  const runId = useRef(0);
  const sentOnce = useRef(false);

  const start = useCallback(
    async (daily: boolean) => {
      const id = ++runId.current;
      setSetup(null);
      setBoard(emptyBoard());
      setLeft(GUESSES);
      setActiveCell(null);
      setChoices([]);
      setFeedback(null);
      setOver(false);
      setSheet(false);
      setReveal(false);
      answers.current = [];
      sentOnce.current = false;
      const params = { difficulty: settings.difficulty, categories: settings.categories };
      let next: SoloSetup | null = null;
      if (daily) {
        const random = seeded(seedFrom(dailyKey(bakuDateKey(), settings.difficulty, settings.categories)));
        next = { data, grid: generateGrid(data, { ...params, random }), daily: true, sessionId: null, startedAt: Date.now() };
      } else {
        const session = await ranked.begin(settings.difficulty, params);
        if (session) {
          try {
            const fresh = await freshGameData();
            const puzzle = buildPuzzle("xox", fresh, session.seed, params);
            next = { data: fresh, grid: puzzle.grid as XoxGrid, daily: false, sessionId: session.sessionId, startedAt: Date.now() };
          } catch {
            next = null;
          }
        }
        next ??= { data, grid: generateGrid(data, { ...params, random: Math.random }), daily: false, sessionId: null, startedAt: Date.now() };
      }
      if (id !== runId.current) return;
      lastMove.current = Date.now();
      setSetup(next);
    },
    [data, settings, ranked.begin],
  );

  useEffect(() => {
    void start(true);
    return () => {
      runId.current++;
    };
  }, [start]);

  const search = useCallback((q: string) => (setup ? searchPlayers(setup.data, q) : []), [setup]);

  if (!setup) {
    return (
      <View style={k.screen}>
        <GameHeader title="Futbol X0X" right={<SettingsButton onPress={onSettings} />} />
        <View style={k.center}>
          <ActivityIndicator color={color.accent} />
          <Text style={[k.note, { marginTop: 12 }]}>Cədvəl qurulur…</Text>
        </View>
      </View>
    );
  }
  const { grid, daily } = setup;
  const gameData = setup.data;
  if (!grid) {
    return (
      <View style={k.screen}>
        <GameHeader title="Futbol X0X" right={<SettingsButton onPress={onSettings} />} />
        <View style={k.center}>
          <Text style={k.note}>Bu parametrlərlə uyğun cədvəl tapılmadı. Çətinliyi və ya kateqoriyaları dəyiş.</Text>
        </View>
      </View>
    );
  }

  const score = board.filter(Boolean).length;
  const rarity = rarityOf(grid, board);

  const finish = (finalBoard = board) => {
    setOver(true);
    setActiveCell(null);
    setChoices([]);
    setSheet(true);
    buzz(finalBoard.filter(Boolean).length >= 5 ? "success" : "error");
    if (!daily && setup.sessionId && !sentOnce.current) {
      sentOnce.current = true;
      void ranked.send({ sessionId: setup.sessionId, answers: answers.current, startedAt: setup.startedAt });
    }
  };

  const pickCell = (cell: number) => {
    lastMove.current = Date.now();
    setActiveCell(cell);
    setFeedback(null);
    setChoices(settings.multipleChoice ? multipleChoice(gameData, grid, cell, board) : []);
  };

  const answer = (player: RawPlayer) => {
    const cell = activeCell;
    if (cell === null) return;
    const status = checkAnswer(grid, cell, player, board);
    const remaining = left - 1;
    setLeft(remaining);
    setActiveCell(null);
    setChoices([]);
    let next = board;
    if (status === "ok") {
      next = [...board];
      next[cell] = { mark: "solo", playerId: player.id, name: player.name };
      if (!daily) answers.current = [...answers.current, { round: cell, playerId: player.id, ms: Math.max(0, Date.now() - lastMove.current) }];
      setBoard(next);
      setFeedback(cue({ type: "ok", text: `${player.name} düzgündür!` }));
      buzz("success");
    } else {
      // A player already on the board only costs a try, it is not a wrong answer.
      if (!daily && status === "wrong") answers.current = [...answers.current, { round: cell, playerId: player.id, ms: Math.max(0, Date.now() - lastMove.current) }];
      setFeedback(cue({ type: "wrong", text: status === "used" ? `${player.name} artıq istifadə olunub.` : `${player.name} bu xanaya uyğun deyil.` }));
      buzz("error");
    }
    if (isFull(next) || remaining <= 0) finish(next);
  };

  const [rowCat, colCat] = activeCell !== null ? cellCats(grid, activeCell) : [null, null];
  const placeholder = activeCell !== null && rowCat && colCat ? `${catText(gameData, rowCat)} × ${catText(gameData, colCat)}` : over ? "Oyun bitdi" : "Əvvəlcə xana seç";

  return (
    <View style={k.screen}>
      <GameHeader title="Futbol X0X" right={<SettingsButton onPress={onSettings} />} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={b.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          <View style={b.stats}>
            <StatTile icon={daily ? <CalendarDays size={13} color={color.accentHi} /> : <Shuffle size={13} color={color.accentHi} />} label={daily ? "Günün" : "Təsadüfi"} value={daily ? dayLabel(bakuDateKey()) : setup.sessionId ? "Reytinqli" : "Məşq"} />
            <StatTile icon={<Target size={13} color={color.accentHi} />} label="Xal" value={`${score} / 9`} />
            <StatTile icon={<Eye size={13} color={color.accentHi} />} label="Nadirlik" value={String(rarity)} />
          </View>

          <Board
            data={gameData}
            grid={grid}
            board={board}
            activeCell={activeCell}
            locked={over}
            reveal={reveal && over}
            canPick={(cell) => !board[cell]}
            onPick={pickCell}
            corner={
              <View style={{ alignItems: "center" }}>
                <Text style={b.cornerNum}>{left}</Text>
                <Text style={b.cornerLabel}>CƏHD QALIB</Text>
              </View>
            }
          />

          <Feedback feedback={feedback} fallback="Xana seç və futbolçunu yaz. Hər cavab bir cəhd aparır, az adamın tapdığı xanalar çox nadirlik xalı verir." />

          <View style={b.actions}>
            {over ? <Action icon={<Eye size={16} color={color.ink} />} label={reveal ? "Gizlət" : "Cavablar"} onPress={() => setReveal((v) => !v)} /> : null}
            <Action icon={<Shuffle size={16} color={color.ink} />} label="Təsadüfi" primary={over} onPress={() => void start(false)} />
            {!daily ? <Action icon={<CalendarDays size={16} color={color.ink} />} label="Günün cədvəli" onPress={() => void start(true)} /> : null}
            {!over ? <Action icon={<FlagIcon size={16} color={color.ink} />} label="Təslim ol" onPress={() => finish()} /> : null}
          </View>
        </ScrollView>

        {!over ? (
          <View style={[b.bar, { paddingBottom: keyboardOpen ? 10 : insets.bottom + 12 }]}>
            {settings.multipleChoice && activeCell !== null ? (
              <Choices options={choices} onSelect={answer} />
            ) : (
              <SearchBox
                search={search}
                keyOf={(p) => p.id}
                render={(p) => <PlayerRow player={p} meta={playerMeta(p)} />}
                onSelect={answer}
                placeholder={placeholder}
                resetKey={`${activeCell}-${left}`}
                disabled={activeCell === null || settings.multipleChoice}
              />
            )}
          </View>
        ) : null}
      </KeyboardAvoidingView>

      {sheet ? (
        <ResultSheet
          eyebrow={daily ? "GÜNÜN CƏDVƏLİ" : "TƏSADÜFİ CƏDVƏL"}
          eyebrowColor={score === 9 ? color.goldHi : color.accentHi}
          title={score === 9 ? "Mükəmməl!" : `${score} / 9 xana`}
          subtitle={`Nadirlik xalı ${rarity} · Mümkün cavablar ${grid.answers.reduce((a, c) => a + c, 0)}`}
          note={
            daily ? (
              <Text style={k.note}>Günün cədvəli reytinqə yazılmır. Reytinq üçün “Təsadüfi” cədvəl oyna.</Text>
            ) : (
              <RatingNote game="Futbol X0X" ranked={Boolean(setup.sessionId)} finish={ranked.finish} sending={ranked.sending} sendError={ranked.sendError} onRetry={ranked.retry} />
            )
          }
          againLabel="CAVABLARA BAX"
          sound="finish"
          share={{
            kind: "solo",
            game: "x0x",
            chip: daily ? "GÜNÜN CƏDVƏLİ" : "TƏSADÜFİ CƏDVƏL",
            verdict: verdictFor(score, 9),
            score: String(score),
            tail: "/9",
            stats: [
              { value: String(rarity), label: "nadirlik xalı", tone: "gold" },
              { value: String(9 - score), label: "boş xana" },
            ],
          }}
          onAgain={() => {
            setSheet(false);
            setReveal(true);
          }}
          settingsLabel="TƏSADÜFİ"
          onSettings={() => void start(false)}
        />
      ) : null}
    </View>
  );
}

function SettingsButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Parametrlər" hitSlop={10} onPress={onPress} style={b.settings}>
      <Settings2 size={21} color={color.soft} />
    </Pressable>
  );
}

function StatTile({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <View style={b.stat}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        {icon}
        <Text style={b.statLabel} numberOfLines={1}>
          {caps(label)}
        </Text>
      </View>
      <Text style={b.statValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

// ---- Eyni ekran ------------------------------------------------------------------------------------------
type MatchSettings = Settings & { steals: Steals; timer: number; names: { X: string; O: string } };

export function X0XMatch({ data, settings, onSettings }: { data: GameData; settings: MatchSettings; onSettings: () => void }) {
  const insets = useSafeAreaInsets();
  const keyboardOpen = useKeyboardOpen();
  const [grid, setGrid] = useState<XoxGrid | null | undefined>(undefined);
  const [board, setBoard] = useState<Cell[]>(emptyBoard);
  const [turn, setTurn] = useState<"X" | "O">("X");
  const [starter, setStarter] = useState<"X" | "O">("X");
  const [turnId, setTurnId] = useState(0);
  const [activeCell, setActiveCell] = useState<number | null>(null);
  const [choices, setChoices] = useState<RawPlayer[]>([]);
  const [feedback, setFeedback] = useState<{ type: "ok" | "wrong" | "info"; text: string } | null>(null);
  const [round, setRound] = useState(1);
  const [result, setResult] = useState<{ type: "win" | "draw"; mark?: Mark; line?: readonly number[]; gaveUp?: "X" | "O" } | null>(null);
  const [sheet, setSheet] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [wins, setWins] = useState({ X: 0, O: 0 });
  const [steals, setSteals] = useState({ X: 0, O: 0 });

  const names = { X: settings.names.X.trim() || "Oyunçu 1", O: settings.names.O.trim() || "Oyunçu 2" };
  const roundOver = Boolean(result);
  const pool = stealPool(settings.steals);

  const startRound = useCallback(
    (first: "X" | "O") => {
      setGrid(generateGrid(data, { difficulty: settings.difficulty, categories: settings.categories, random: Math.random }));
      setBoard(emptyBoard());
      setTurn(first);
      setStarter(first);
      setTurnId((n) => n + 1);
      setActiveCell(null);
      setChoices([]);
      setFeedback(null);
      setResult(null);
      setSheet(false);
      setReveal(false);
      const p = stealPool(settings.steals);
      setSteals({ X: p ?? 0, O: p ?? 0 });
    },
    [data, settings],
  );

  useEffect(() => startRound("X"), [startRound]);

  const nextTurn = (text?: string, type: "ok" | "wrong" | "info" = "info") => {
    setActiveCell(null);
    setChoices([]);
    if (text) setFeedback(cue({ type, text }));
    setTurn((t) => otherMark(t));
    setTurnId((n) => n + 1);
  };

  const [timeLeft] = useCountdown(settings.timer, turnId, Boolean(grid) && !roundOver && settings.timer > 0, () => {
    buzz("error");
    nextTurn(`Vaxt bitdi. Növbə: ${names[otherMark(turn)]}.`, "wrong");
  });
  useCountdownTicks(timeLeft, Boolean(grid) && !roundOver && settings.timer > 0);

  const search = useCallback((q: string) => searchPlayers(data, q), [data]);

  if (grid === undefined) return null;
  if (grid === null) {
    return (
      <View style={k.screen}>
        <GameHeader title="Futbol X0X" right={<SettingsButton onPress={onSettings} />} />
        <View style={k.center}>
          <Text style={k.note}>Bu parametrlərlə uyğun cədvəl tapılmadı. Çətinliyi və ya kateqoriyaları dəyiş.</Text>
        </View>
      </View>
    );
  }

  const endRound = (r: NonNullable<typeof result>) => {
    setResult(r);
    setActiveCell(null);
    setChoices([]);
    if (r.type === "win" && r.mark && r.mark !== "solo") {
      const m = r.mark;
      setWins((w) => ({ ...w, [m]: w[m] + 1 }));
    }
    setSheet(true);
    buzz("success");
  };

  const canSteal = steals[turn] > 0;
  const canPick = (cell: number) => !board[cell] || (board[cell]!.mark !== turn && canSteal);

  const pickCell = (cell: number) => {
    setActiveCell(cell);
    setFeedback(board[cell] ? { type: "info", text: `${names[turn]}, oğurlama: ${board[cell]!.name} əvəzinə başqa düzgün oyunçu yaz.` } : null);
    setChoices(settings.multipleChoice ? multipleChoice(data, grid, cell, board) : []);
  };

  const answer = (player: RawPlayer) => {
    const cell = activeCell;
    if (cell === null) return;
    const stealing = Boolean(board[cell]);
    const status = checkAnswer(grid, cell, player, board);
    if (status !== "ok") {
      buzz("error");
      nextTurn(
        status === "used"
          ? `${player.name} artıq lövhədədir. Növbə: ${names[otherMark(turn)]}.`
          : `${player.name} bu xanaya uyğun deyil. Növbə: ${names[otherMark(turn)]}.`,
        "wrong",
      );
      return;
    }
    const next = [...board];
    next[cell] = { mark: turn, playerId: player.id, name: player.name };
    setBoard(next);
    if (stealing) setSteals((s) => ({ ...s, [turn]: s[turn] - 1 }));
    buzz("success");
    const win = winnerOf(next);
    if (win) return endRound({ type: "win", ...win });
    if (isFull(next)) return endRound({ type: "draw" });
    nextTurn(stealing ? `${names[turn]} xananı oğurladı: ${player.name}!` : `${player.name} düzgündür!`, "ok");
  };

  const giveUp = () => endRound({ type: "win", mark: otherMark(turn), line: [], gaveUp: turn });
  const nextRound = () => {
    setRound((r) => r + 1);
    startRound(otherMark(starter));
  };

  const [rowCat, colCat] = activeCell !== null ? cellCats(grid, activeCell) : [null, null];
  const placeholder =
    activeCell !== null && rowCat && colCat ? `${catText(data, rowCat)} × ${catText(data, colCat)}` : roundOver ? "Raund bitdi" : `${names[turn]}: xana seç`;
  const winnerName = result?.mark && result.mark !== "solo" ? names[result.mark] : "";

  return (
    <View style={k.screen}>
      <GameHeader title="Futbol X0X" right={<SettingsButton onPress={onSettings} />} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={b.body} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
          <View style={b.score}>
            {(["X", "O"] as const).map((m, i) => {
              const on = turn === m && !roundOver;
              return (
                <View key={m} style={[b.side, i === 1 && { alignItems: "flex-end" }, on && { borderColor: MARK[m].solid }]}>
                  <View style={[b.sideRow, i === 1 && { flexDirection: "row-reverse" }]}>
                    <View style={[b.markBadge, b.sideMark, { backgroundColor: MARK[m].solid }]}>
                      <Text style={[b.markText, m === "O" && { color: color.onGold }]}>{m === "O" ? "0" : "X"}</Text>
                    </View>
                    <Text style={b.sideName} numberOfLines={1}>
                      {names[m]}
                    </Text>
                  </View>
                  <Text style={[b.sideSub, on && { color: MARK[m].text }]}>
                    {on ? "növbə səndədir" : "gözləyir"}
                    {pool !== null ? ` · ${pool === Infinity ? "∞" : steals[m]} oğurlama` : ""}
                  </Text>
                </View>
              );
            })}
            <View style={b.scoreMid} pointerEvents="none">
              <Text style={b.scoreText}>
                <Text style={{ color: MARK.X.text }}>{wins.X}</Text>
                <Text style={{ color: color.faint }}> : </Text>
                <Text style={{ color: MARK.O.text }}>{wins.O}</Text>
              </Text>
            </View>
          </View>
          {settings.timer > 0 && !roundOver ? (
            <View style={{ marginBottom: 10 }}>
              <TimerBar left={timeLeft} total={settings.timer} danger={5} />
            </View>
          ) : null}

          <Board
            data={data}
            grid={grid}
            board={board}
            activeCell={activeCell}
            winLine={result?.line ?? []}
            locked={roundOver}
            reveal={reveal && roundOver}
            canPick={canPick}
            onPick={pickCell}
            corner={
              <View style={{ alignItems: "center" }}>
                <Text style={[b.cornerNum, { fontSize: 22 }]}>X0X</Text>
                <Text style={b.cornerLabel}>RAUND {round}</Text>
              </View>
            }
          />

          <Feedback feedback={feedback} fallback={`Raundu ${names[starter]} başlayır. Üç xananı bir xətdə tutan qalib gəlir.`} />

          <View style={b.actions}>
            {!roundOver ? (
              <>
                <Action icon={<SkipForward size={16} color={color.ink} />} label="Növbəni ötür" onPress={() => nextTurn(`${names[turn]} növbəni ötürdü.`)} />
                <Action icon={<FlagIcon size={16} color={color.ink} />} label="Təslim ol" onPress={giveUp} />
              </>
            ) : (
              <Action icon={<Eye size={16} color={color.ink} />} label={reveal ? "Gizlət" : "Cavablar"} onPress={() => setReveal((v) => !v)} />
            )}
          </View>
        </ScrollView>

        <View style={[b.bar, { paddingBottom: keyboardOpen ? 10 : insets.bottom + 12 }]}>
          {roundOver ? (
            <BarButton title="Növbəti raund" onPress={nextRound} />
          ) : settings.multipleChoice && activeCell !== null ? (
            <Choices options={choices} onSelect={answer} />
          ) : (
            <SearchBox
              search={search}
              keyOf={(p) => p.id}
              render={(p) => <PlayerRow player={p} meta={playerMeta(p)} />}
              onSelect={answer}
              placeholder={placeholder}
              resetKey={`${activeCell}-${turnId}`}
              disabled={activeCell === null || settings.multipleChoice}
            />
          )}
        </View>
      </KeyboardAvoidingView>

      {sheet && result ? (
        <ResultSheet
          eyebrow={`RAUND ${round} BİTDİ`}
          eyebrowColor={result.mark && result.mark !== "solo" ? MARK[result.mark].text : color.accentHi}
          title={result.type === "draw" ? "Heç-heçə" : result.gaveUp ? `${names[result.gaveUp]} təslim oldu` : `${winnerName} qazandı!`}
          subtitle={`Hesab: ${names.X} ${wins.X} – ${wins.O} ${names.O}`}
          note={null}
          againLabel="NÖVBƏTİ RAUND"
          sound="finish"
          share={{
            kind: "duel",
            game: "x0x",
            chip: "FUTBOL X0X · EYNİ EKRAN",
            players: [
              { name: names.X, score: wins.X },
              { name: names.O, score: wins.O },
            ],
            winner: wins.X === wins.O ? null : wins.X > wins.O ? 0 : 1,
          }}
          onAgain={nextRound}
          settingsLabel="CAVABLARA BAX"
          onSettings={() => {
            setSheet(false);
            setReveal(true);
          }}
        />
      ) : null}
    </View>
  );
}

const b = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 20 },
  settings: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  board: { gap: 4, marginTop: 4 },
  row: { flexDirection: "row", gap: 4 },
  corner: { borderRadius: 14, backgroundColor: color.accent, alignItems: "center", justifyContent: "center" },
  cornerNum: { fontFamily: font.displayBlack, fontSize: 30, lineHeight: 32, color: color.ink },
  cornerLabel: { fontFamily: font.bodySemi, fontSize: 8.5, letterSpacing: 0.8, color: "rgba(255,255,255,0.9)" },
  header: { alignItems: "center", justifyContent: "center", gap: 3, padding: 3, borderRadius: 14, backgroundColor: "#0a0e18" },
  headerText: { textAlign: "center", fontFamily: font.displayHeavy, fontSize: 9.5, lineHeight: 11, color: color.soft },
  headerSub: { textAlign: "center", fontFamily: font.body, fontSize: 8.5, color: color.faint },
  cell: { borderRadius: 14, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  empty: { borderWidth: 1.5, borderColor: "rgba(255,255,255,0.1)", backgroundColor: "#0e1320" },
  active: { borderColor: color.accent, borderWidth: 2.5, backgroundColor: "#101a33" },
  revealCell: { padding: 4, gap: 2, justifyContent: "flex-start", paddingTop: 8 },
  revealCount: { fontFamily: font.displayHeavy, fontSize: 11, color: color.goldHi },
  revealName: { maxWidth: "100%", fontFamily: font.body, fontSize: 9, color: color.soft },
  plus: { fontFamily: font.display, fontSize: 26, color: "#39425a" },
  shade: { position: "absolute", left: 0, right: 0, bottom: 0, height: "60%", backgroundColor: "rgba(0,0,0,0.55)" },
  cellName: { position: "absolute", left: 3, right: 3, bottom: 5, textAlign: "center", fontFamily: font.displayHeavy, fontSize: 9.5, lineHeight: 11, color: color.ink },
  markBadge: { position: "absolute", top: 4, left: 4, width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  markText: { fontFamily: font.displayBlack, fontSize: 11, color: color.ink },
  stealRing: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 14, borderWidth: 2, borderStyle: "dashed", borderColor: "rgba(255,255,255,0.6)" },

  stats: { flexDirection: "row", gap: 8, marginTop: 6, marginBottom: 10 },
  stat: { flex: 1, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: "rgba(255,255,255,0.08)", backgroundColor: "#0e1320" },
  statLabel: { flexShrink: 1, fontFamily: font.bodySemi, fontSize: 9.5, letterSpacing: 1, color: color.faint },
  statValue: { marginTop: 2, fontFamily: font.displayHeavy, fontSize: 17, color: color.ink },

  feedback: { marginTop: 12, minHeight: 44, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, borderLeftWidth: 3, borderLeftColor: "rgba(255,255,255,0.15)", backgroundColor: "rgba(255,255,255,0.03)", justifyContent: "center" },
  fbOk: { borderLeftColor: color.good, backgroundColor: "rgba(52,211,153,0.08)" },
  fbBad: { borderLeftColor: color.bad, backgroundColor: "rgba(248,113,113,0.08)" },
  fbText: { fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted },

  actions: { marginTop: 12, flexDirection: "row", flexWrap: "wrap", gap: 8 },
  action: { flexDirection: "row", alignItems: "center", gap: 6, height: 42, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: color.lineStrong },
  actionPrimary: { backgroundColor: color.accent, borderColor: color.accent },
  actionText: { fontFamily: font.display, fontSize: 15, color: color.ink },

  bar: { paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.06)", backgroundColor: color.page },
  choice: { flexDirection: "row", alignItems: "center", gap: 10, height: 52, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", backgroundColor: "#0e1320" },
  choiceLetter: { width: 32, height: 32, borderRadius: 9, backgroundColor: color.accent, alignItems: "center", justifyContent: "center" },
  choiceLetterText: { fontFamily: font.displayHeavy, fontSize: 15, color: color.ink },
  choiceName: { fontFamily: font.displayHeavy, fontSize: 16, color: color.ink },
  choiceMeta: { fontFamily: font.body, fontSize: 11, color: color.faint },

  score: { flexDirection: "row", gap: 8, marginTop: 6, marginBottom: 10 },
  side: { flex: 1, padding: 10, borderRadius: 14, borderWidth: 2, borderColor: "rgba(255,255,255,0.08)", backgroundColor: "#0e1320", gap: 3 },
  sideRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  sideMark: { position: "relative", top: 0, left: 0 },
  sideName: { flexShrink: 1, fontFamily: font.displayHeavy, fontSize: 16, color: color.ink },
  sideSub: { fontFamily: font.body, fontSize: 11, color: color.faint },
  scoreMid: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  scoreText: { fontFamily: font.num, fontSize: 24, backgroundColor: color.page, paddingHorizontal: 8, borderRadius: 10, overflow: "hidden" },
});
