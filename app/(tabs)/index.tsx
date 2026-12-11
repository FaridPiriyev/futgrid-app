import { router, useFocusEffect } from "expo-router";
import { Flame, Mail, Swords } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { useLeaderboard, useLive, type LeaderEntry, type Period } from "../../src/api";
import { useAuth } from "../../src/auth";
import { GAMES, popularGames, type Game } from "../../src/catalog";
import { MAX_TRIES, clock, formatDay, msUntilNextBakuDay, type Mark, type Row } from "../../src/games/wordle/logic";
import { caps, dayNumber, groupDigits, initial } from "../../src/lib/text";
import { SOCIALS, openUrl, writeToUs } from "../../src/links";
import { color, font, radius } from "../../src/theme";
import { AccountButton } from "../../src/ui/Avatar";
import { HeroSlider, type Slide } from "../../src/ui/HeroSlider";
import { TAB_BAR_SPACE, tap } from "../../src/ui/kit";

/** Tile colours of the "Sənin günün" block. */
const tile = {
  base: "#0f1628",
  duel: "#16244a",
  duelText: "#b4c3ec",
  streak: "#2a2210",
  streakText: "#d9c79a",
  card: "#0e1320",
  chip: "#1b2336",
} as const;

const LETTER: Record<Mark | "empty", { bg: string; fg: string }> = {
  hit: { bg: "#1f7a52", fg: color.ink },
  near: { bg: "#a97c12", fg: color.ink },
  miss: { bg: tile.chip, fg: "#8f9ab8" },
  empty: { bg: "#111827", fg: "#3a4360" },
};

const PERIODS: { key: Period; label: string }[] = [
  { key: "all", label: "Ümumi" },
  { key: "week", label: "Həftə" },
  { key: "month", label: "Ay" },
];

const GAP = 12;
const SIDE = 16;

export default function Home() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const scrollRef = useRef<ScrollView>(null);
  const boardY = useRef(0);
  const online = useLive();

  const slides = useMemo<Slide[]>(
    () => [
      {
        key: "daily",
        badge: `Günün oyunçusu · #${dayNumber()}`,
        title: "Bu günün soyadını tap",
        text: "Futbol Wordle: 6 cəhd, bir futbolçu. Hamı eyni sözü axtarır.",
        cta: "Wordle oyna",
        image: require("../../assets/images/game5.webp"),
        onPress: () => router.push("/play/wordle"),
      },
      {
        key: "duel",
        badge: "Onlayn duel",
        title: "Rəqib tap, reytinqə qalx",
        text: "Səviyyənə yaxın rəqiblə eyni anda oyna. Hər qələbə reytinq xalı gətirir.",
        cta: "Rəqib tap",
        image: require("../../assets/images/card1.webp"),
        onPress: () => router.push("/duel"),
      },
      {
        key: "games",
        badge: `${GAMES.length} oyun`,
        title: "Oyununu seç",
        text: "X0X, Wordle, Karyera yolu, Açıq artırma və daha çoxu. Hər birinin öz qaydası var.",
        cta: "Oyunlara bax",
        image: require("../../assets/images/card2.webp"),
        onPress: () => router.push("/games"),
      },
      {
        key: "rating",
        badge: "Reytinq",
        title: "Həftənin çempionu sən ol",
        text: "Hər oyun xal gətirir. Həftəlik, aylıq və ümumi cədvəldə yerini tut.",
        cta: "Cədvələ bax",
        image: require("../../assets/images/card3.webp"),
        onPress: () => scrollRef.current?.scrollTo({ y: Math.max(0, boardY.current - insets.top - 8), animated: true }),
      },
    ],
    [insets.top],
  );

  const heroHeight = Math.round(Math.min(Math.max(width * 1.18, 440), 560)) + insets.top;
  const half = (width - SIDE * 2 - GAP) / 2;

  return (
    <View style={s.screen}>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + insets.bottom }}
      >
        <HeroSlider slides={slides} height={heroHeight} overlay={<TopBar top={insets.top} online={online} />} />

        <View style={s.body}>
          <YourDay half={half} />

          <View style={s.block}>
            <Head title="Populyar oyunlar" action={`Hamısı (${GAMES.length})`} onAction={() => router.push("/games")} />
            <View style={s.grid}>
              {popularGames()
                .slice(0, 4)
                .map((game) => (
                  <GameTile key={game.key} game={game} width={half} />
                ))}
            </View>
          </View>

          <InviteFriend />

          <View style={s.block} onLayout={(e) => (boardY.current = e.nativeEvent.layout.y + heroHeight)}>
            <Leaderboard />
          </View>

          <Footer />
        </View>
      </ScrollView>
    </View>
  );
}

// ---- header over the slider -------------------------------------------------------------------
function TopBar({ top, online }: { top: number; online: number | null }) {
  return (
    <View pointerEvents="box-none" style={[s.top, { top: top + 8 }]}>
      <Text style={s.pageTitle} accessibilityRole="header">
        Əsas
      </Text>
      <View style={{ flex: 1 }} />
      {online !== null ? (
        <View style={s.online} accessibilityLabel={`${online} nəfər onlayn`}>
          <View style={s.onlineDot} />
          <Text style={s.onlineNum}>{groupDigits(online)}</Text>
          <Text style={s.onlineText}>onlayn</Text>
        </View>
      ) : null}
      <AccountButton size={48} />
    </View>
  );
}

function Head({ title, right, action, onAction }: { title: string; right?: string; action?: string; onAction?: () => void }) {
  return (
    <View style={s.head}>
      <Text style={s.headTitle} accessibilityRole="header">
        {title}
      </Text>
      {action && onAction ? (
        <Pressable accessibilityRole="link" hitSlop={10} onPress={onAction}>
          <Text style={s.headAction}>{action}</Text>
        </Pressable>
      ) : right ? (
        <Text style={s.headRight}>{right}</Text>
      ) : null}
    </View>
  );
}

// ---- "Sənin günün": daily word, duel, streak, rank, bot --------------------------------------
type DailyPeek = {
  date: string;
  length: number;
  attempt: { status: "active" | "finished"; solved: boolean | null; guesses: Row[]; attemptsLeft: number };
  /** Days in a row the daily word was found. Newer servers only. */
  streak?: { current: number; best: number };
};
type MyRating = { rank: number | null; rating: number; games: number };

/** Baku date as "2026-12-11", for the header before the server answers. */
const bakuToday = () => new Date(Date.now() + 4 * 3600 * 1000).toISOString().slice(0, 10);

function useYourDay() {
  const { status, playerRequest } = useAuth();
  const [daily, setDaily] = useState<DailyPeek | null>(null);
  const [dailyFailed, setDailyFailed] = useState(false);
  const [mine, setMine] = useState<MyRating | null>(null);

  // Reload every time the tab comes back, so a word solved a minute ago shows here.
  useFocusEffect(
    useCallback(() => {
      if (status === "loading") return;
      let alive = true;
      playerRequest<DailyPeek>("/daily/wordle?difficulty=normal")
        .then((data) => {
          if (!alive) return;
          setDaily(data);
          setDailyFailed(false);
        })
        .catch(() => alive && setDailyFailed(true));
      if (status === "signed") {
        playerRequest<MyRating>("/ratings/me")
          .then((data) => alive && setMine(data))
          .catch(() => {});
      } else {
        setMine(null);
      }
      return () => {
        alive = false;
      };
    }, [status, playerRequest]),
  );

  return { daily, dailyFailed, mine, signed: status === "signed" };
}

/** Minutes left until the new word, refreshed every 30 s. */
function useNextWord(): string {
  const [left, setLeft] = useState(msUntilNextBakuDay());
  useEffect(() => {
    const id = setInterval(() => setLeft(msUntilNextBakuDay()), 30_000);
    return () => clearInterval(id);
  }, []);
  return clock(left).slice(0, 5);
}

function YourDay({ half }: { half: number }) {
  const { daily, dailyFailed, mine, signed } = useYourDay();
  const next = useNextWord();
  const go = (to: () => void) => () => {
    tap();
    to();
  };

  const guesses = daily?.attempt.guesses ?? [];
  const last = guesses[guesses.length - 1];
  const length = last?.word.length ?? daily?.length ?? 5;
  const cells = Array.from({ length }, (_, i) => ({
    ch: last ? caps(last.word.charAt(i)) : "",
    look: LETTER[last?.marks[i] ?? "empty"],
  }));
  const finished = daily?.attempt.status === "finished";
  const solved = !!daily?.attempt.solved;
  const tries = finished && solved ? `Tapdın · ${guesses.length}/${MAX_TRIES}` : `${guesses.length} / ${MAX_TRIES} cəhd`;
  const note = dailyFailed
    ? "Yüklənmədi. Toxun və oyna"
    : !daily
      ? " "
      : finished
        ? `${solved ? "Bu gün tapıldı" : "Bu gün tapılmadı"} · yeni söz ${next} sonra`
        : guesses.length
          ? `Davam et · yeni söz ${next} sonra`
          : `Bu günün soyadını tap · ${next} qalıb`;
  const cellFont = length > 9 ? 15 : length > 7 ? 18 : 22;

  const streak = daily?.streak?.current;
  const rank = mine?.rank;

  return (
    <View>
      <Head title="Sənin günün" right={formatDay(daily?.date ?? bakuToday())} />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Günün sözü, ${tries}`}
        onPress={go(() => router.push("/play/wordle"))}
        style={({ pressed }) => [s.tile, s.daily, pressed && s.pressed]}
      >
        <View style={s.rowBetween}>
          <Text style={s.dailyTitle}>Günün sözü #{dayNumber()}</Text>
          {daily ? <Text style={[s.small, solved && { color: color.good }]}>{tries}</Text> : dailyFailed ? null : <ActivityIndicator size="small" color={color.faint} />}
        </View>
        <View style={s.letters}>
          {cells.map((c, i) => (
            <View key={i} style={[s.letter, { backgroundColor: c.look.bg }]}>
              <Text style={[s.letterText, { color: c.look.fg, fontSize: cellFont }]}>{c.ch}</Text>
            </View>
          ))}
        </View>
        <Text style={s.dailyNote}>{note}</Text>
      </Pressable>

      <View style={s.pair}>
        <Pressable
          accessibilityRole="button"
          onPress={go(() => router.push("/duel"))}
          style={({ pressed }) => [s.tile, s.tall, { width: half, backgroundColor: tile.duel, borderWidth: 0 }, pressed && s.pressed]}
        >
          <Swords size={26} color={color.accentHi} />
          <View>
            <Text style={s.tileTitle}>Onlayn duel</Text>
            <Text style={[s.small, { color: tile.duelText }]}>Səviyyənə yaxın rəqib</Text>
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={streak ? `Seriya: ${streak} gün` : "Seriya"}
          onPress={go(() => router.push("/play/wordle"))}
          style={({ pressed }) => [s.tile, s.tall, { width: half, backgroundColor: tile.streak, borderWidth: 0 }, pressed && s.pressed]}
        >
          <Flame size={26} color={color.gold} />
          <View>
            <Text style={s.streakNum}>{streak ? `${streak} gün` : "0 gün"}</Text>
            <Text style={[s.small, { color: tile.streakText }]}>{streak ? "Seriyanı qırma" : "Günün sözünü tap, seriya başlasın"}</Text>
          </View>
        </Pressable>
      </View>

      <View style={s.pair}>
        <Pressable
          accessibilityRole="button"
          onPress={go(() => router.push(signed ? "/profile" : "/auth"))}
          style={({ pressed }) => [s.tile, { width: half }, pressed && s.pressed]}
        >
          <Text style={s.small}>Reytinqdə yerin</Text>
          {signed ? (
            <>
              <Text style={s.rankNum}>{rank ? `#${groupDigits(rank)}` : "—"}</Text>
              <Text style={[s.small, { color: rank ? color.good : color.faint }]}>
                {mine ? (rank ? `${groupDigits(mine.rating)} xal` : "Hələ reytinqli oyun yoxdur") : " "}
              </Text>
            </>
          ) : (
            <>
              <Text style={s.tileTitle}>Daxil ol</Text>
              <Text style={[s.small, { color: color.accentHi }]}>Yerini gör →</Text>
            </>
          )}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={go(() => router.push({ pathname: "/game/[key]", params: { key: "x0x" } }))}
          style={({ pressed }) => [s.tile, { width: half }, pressed && s.pressed]}
        >
          <Text style={s.small}>Süni intellektlə</Text>
          <Text style={s.tileTitle}>Botla X0X</Text>
          <Text style={[s.small, { color: color.accentHi }]}>İndi başla →</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ---- popular games: 2 columns -----------------------------------------------------------------
function GameTile({ game, width }: { game: Game; width: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${game.title}, ${game.genre}`}
      onPress={() => {
        tap();
        router.push({ pathname: "/game/[key]", params: { key: game.key } });
      }}
      style={({ pressed }) => [s.game, { width }, pressed && s.pressed]}
    >
      <Image source={game.image} style={s.gameCover} resizeMode="cover" accessibilityIgnoresInvertColors />
      <View style={s.gameMeta}>
        <Text style={s.gameTitle} numberOfLines={1}>
          {game.title}
        </Text>
        <Text style={s.gameGenre} numberOfLines={1}>
          {game.genre}
        </Text>
      </View>
    </Pressable>
  );
}

// ---- invite a friend (unchanged) --------------------------------------------------------------
function InviteFriend() {
  const go = () => {
    tap();
    router.push("/duel");
  };
  return (
    <View style={[s.block, s.invite]}>
      <Text style={s.inviteTitle}>{caps("Dostunu çağır")}</Text>
      <Text style={s.inviteText}>Otaq yarat, 6 rəqəmli kodu dostuna göndər, eyni anda oynayın.</Text>
      <View style={s.codeRow} accessible accessibilityLabel="6 rəqəmli otaq kodu">
        {Array.from({ length: 6 }, (_, i) => (
          <View key={i} style={s.codeCell}>
            <View style={s.codeDash} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Pressable accessibilityRole="button" onPress={go} style={({ pressed }) => [s.btn, s.btnGold, pressed && s.pressed]}>
          <Text style={[s.btnText, { color: color.onGold }]}>{caps("Otaq yarat")}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={go} style={({ pressed }) => [s.btn, s.btnGhost, pressed && s.pressed]}>
          <Text style={s.btnText}>{caps("Koda qoşul")}</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ---- leaderboard ------------------------------------------------------------------------------
const RANK_COLOR = [color.gold, color.soft, "#e0a21a"];

function Leaderboard() {
  const [period, setPeriod] = useState<Period>("all");
  const board = useLeaderboard(period, 5);

  return (
    <View>
      <View style={s.head}>
        <Text style={s.headTitle} accessibilityRole="header">
          Reytinq
        </Text>
        <View style={s.segment} accessibilityRole="tablist">
          {PERIODS.map((p) => {
            const on = p.key === period;
            return (
              <Pressable
                key={p.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                hitSlop={6}
                onPress={() => {
                  tap();
                  setPeriod(p.key);
                }}
                style={[s.segmentItem, on && { backgroundColor: tile.chip }]}
              >
                <Text style={[s.segmentText, on && { color: color.ink }]}>{p.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={s.table}>
        {board.status === "loading" && board.entries.length === 0 ? (
          <View style={s.tableNote}>
            <ActivityIndicator color={color.accent} />
          </View>
        ) : board.status === "error" ? (
          <Text style={[s.tableNote, s.noteText]}>Cədvəl yüklənmədi. İnternet bağlantısını yoxla.</Text>
        ) : board.entries.length === 0 ? (
          <Text style={[s.tableNote, s.noteText]}>Bu dövrdə hələ xal toplayan yoxdur. İlk sən ol.</Text>
        ) : (
          board.entries.map((entry, i) => <LeaderRow key={entry.userId} entry={entry} period={period} first={i === 0} />)
        )}
      </View>
    </View>
  );
}

function LeaderRow({ entry, period, first }: { entry: LeaderEntry; period: Period; first: boolean }) {
  const value = period === "all" ? groupDigits(entry.rating) : `+${groupDigits(entry.points)}`;
  return (
    <View style={[s.row, !first && s.rowLine]}>
      <Text style={[s.rank, { color: RANK_COLOR[entry.rank - 1] ?? color.faint }]}>{entry.rank}</Text>
      <View style={s.avatar}>
        <Text style={s.avatarText}>{initial(entry.displayName)}</Text>
      </View>
      <Text style={s.name} numberOfLines={1}>
        {entry.displayName}
      </Text>
      <Text style={s.value}>{value}</Text>
    </View>
  );
}

// ---- footer: icon buttons ---------------------------------------------------------------------
function SocialIcon({ name }: { name: string }) {
  const stroke = color.muted;
  const common = { fill: "none", stroke, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      {name === "instagram" ? (
        <>
          <Rect x={3} y={3} width={18} height={18} rx={5} {...common} />
          <Circle cx={12} cy={12} r={4} {...common} />
        </>
      ) : name === "tiktok" ? (
        <Path d="M14 3v11a4 4 0 1 1-4-4M14 3c.5 3 2.5 5 5 5" {...common} />
      ) : (
        <>
          <Rect x={2} y={5} width={20} height={14} rx={4} {...common} />
          <Path d="m10 9 5 3-5 3z" {...common} />
        </>
      )}
    </Svg>
  );
}

function Footer() {
  return (
    <View style={s.footer}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {SOCIALS.map((social) => (
          <Pressable
            key={social.key}
            accessibilityRole="link"
            accessibilityLabel={social.label}
            onPress={() => openUrl(social.url)}
            style={({ pressed }) => [s.social, pressed && s.pressed]}
          >
            <SocialIcon name={social.key} />
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Bizə yaz"
          onPress={writeToUs}
          style={({ pressed }) => [s.social, pressed && s.pressed]}
        >
          <Mail size={18} color={color.muted} />
        </Pressable>
      </View>
      <Text style={s.footerText}>FutGrid · futbol bilik oyunları</Text>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.page },
  body: { paddingHorizontal: SIDE, paddingTop: 24 },
  block: { marginTop: 30 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  small: { fontFamily: font.body, fontSize: 12, color: "#8f9ab8" },

  top: { position: "absolute", left: SIDE, right: SIDE, flexDirection: "row", alignItems: "center", gap: 10 },
  pageTitle: { fontFamily: font.displayHeavy, fontSize: 30, color: color.ink },
  online: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: "rgba(5,6,10,0.55)",
    borderWidth: 1,
    borderColor: "rgba(52,211,153,0.25)",
  },
  onlineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: color.good },
  onlineNum: { fontFamily: font.numSemi, fontSize: 13, color: "#b9f3dc" },
  onlineText: { fontFamily: font.body, fontSize: 12, color: color.muted },

  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  headTitle: { fontFamily: font.displayHeavy, fontSize: 22, color: color.ink },
  headAction: { fontFamily: font.bodyMedium, fontSize: 13, color: "#9fb6ff" },
  headRight: { fontFamily: font.body, fontSize: 13, color: color.faint },

  tile: {
    padding: 16,
    borderRadius: 22,
    backgroundColor: tile.base,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    gap: 4,
  },
  tall: { height: 150, justifyContent: "space-between" },
  pair: { flexDirection: "row", gap: GAP, marginTop: GAP },
  tileTitle: { fontFamily: font.displayHeavy, fontSize: 21, color: color.ink },
  streakNum: { fontFamily: font.num, fontSize: 26, color: color.goldHi },
  rankNum: { fontFamily: font.num, fontSize: 26, color: color.ink },

  daily: { padding: 18, gap: 14 },
  dailyTitle: { fontFamily: font.display, fontSize: 20, color: color.ink },
  dailyNote: { fontFamily: font.body, fontSize: 13, color: "#c3cbe0" },
  letters: { flexDirection: "row", gap: 6 },
  letter: { flex: 1, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  letterText: { fontFamily: font.displayHeavy },

  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
  game: {
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: tile.card,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  gameCover: { width: "100%", height: 96 },
  gameMeta: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12, gap: 2 },
  gameTitle: { fontFamily: font.display, fontSize: 17, color: color.ink },
  gameGenre: { fontFamily: font.body, fontSize: 12, color: "#8f9ab8" },

  invite: {
    padding: 18,
    borderRadius: radius.xl,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  inviteTitle: { fontFamily: font.displayHeavy, fontSize: 22, color: color.ink, letterSpacing: 0.4 },
  inviteText: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted, marginTop: 4 },
  codeRow: { flexDirection: "row", gap: 6, marginVertical: 16 },
  codeCell: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: color.cell,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: "center",
    justifyContent: "center",
  },
  codeDash: { width: 12, height: 3, borderRadius: 2, backgroundColor: color.dim },
  btn: { flex: 1, height: 48, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  btnGold: { backgroundColor: color.gold },
  btnGhost: { borderWidth: 1, borderColor: color.lineStrong },
  btnText: { fontFamily: font.displayHeavy, fontSize: 16, letterSpacing: 0.5, color: color.ink },

  segment: { flexDirection: "row", gap: 4, padding: 3, borderRadius: 12, backgroundColor: tile.card },
  segmentItem: { height: 30, paddingHorizontal: 12, borderRadius: 9, justifyContent: "center" },
  segmentText: { fontFamily: font.bodySemi, fontSize: 12, color: "#8f9ab8" },
  table: {
    borderRadius: radius.lg,
    backgroundColor: tile.card,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    overflow: "hidden",
  },
  tableNote: { padding: 24, alignItems: "center" },
  noteText: { fontFamily: font.body, fontSize: 14, color: color.muted, textAlign: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  rowLine: { borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.05)" },
  rank: { width: 20, fontFamily: font.num, fontSize: 14 },
  avatar: { width: 32, height: 32, borderRadius: 10, backgroundColor: tile.chip, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: font.display, fontSize: 15, color: "#c3cbe0" },
  name: { flex: 1, fontFamily: font.bodyMedium, fontSize: 14, color: color.inkSoft },
  value: { fontFamily: font.numSemi, fontSize: 14, color: color.ink },

  footer: { marginTop: 34, alignItems: "center", gap: 14 },
  social: { width: 44, height: 44, borderRadius: 14, backgroundColor: tile.card, alignItems: "center", justifyContent: "center" },
  footerText: { fontFamily: font.body, fontSize: 12, color: color.faint },
});
