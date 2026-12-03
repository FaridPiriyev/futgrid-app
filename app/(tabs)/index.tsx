import { router } from "expo-router";
import { Bell, Bot, Crown, Swords, UserPlus } from "lucide-react-native";
import { useMemo, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLeaderboard, useLive, type LeaderEntry, type Period } from "../../src/api";
import { GAMES, popularGames } from "../../src/catalog";
import { caps, dayNumber, groupDigits, initial } from "../../src/lib/text";
import { SOCIALS, openUrl, writeToUs } from "../../src/links";
import { color, font, radius } from "../../src/theme";
import { GameCard } from "../../src/ui/GameCard";
import { HeroSlider, type Slide } from "../../src/ui/HeroSlider";
import { SectionHeader, TAB_BAR_SPACE, tap } from "../../src/ui/kit";

const PERIODS: { key: Period; label: string }[] = [
  { key: "all", label: "Ümumi" },
  { key: "week", label: "Həftə" },
  { key: "month", label: "Ay" },
];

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
        title: "Bu gün kim gizlənib?",
        text: "6 ipucu, bir futbolçu. Hamı eyni tapmacanı həll edir.",
        cta: "Tapmacanı həll et",
        image: require("../../assets/images/game6.webp"),
        onPress: () => router.push({ pathname: "/game/[key]", params: { key: "karyera" } }),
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

  return (
    <View style={s.screen}>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + insets.bottom }}
      >
        <HeroSlider
          slides={slides}
          height={heroHeight}
          overlay={<TopBar top={insets.top} online={online} />}
        />

        <View style={s.body}>
          <QuickStart />

          <View style={s.block}>
            <SectionHeader title="Populyar oyunlar" action="Hamısı" onAction={() => router.push("/games")} />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}
              style={{ marginHorizontal: -16 }}
              decelerationRate="fast"
              snapToInterval={232}
              snapToAlignment="start"
            >
              {popularGames().map((game) => (
                <GameCard key={game.key} game={game} width={220} />
              ))}
            </ScrollView>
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
      <Image source={require("../../assets/splash-icon.png")} style={s.logo} accessibilityIgnoresInvertColors />
      <Text style={s.word}>FUTGRID</Text>
      <View style={{ flex: 1 }} />
      {online !== null ? (
        <View style={s.online} accessibilityLabel={`${online} nəfər onlayn`}>
          <View style={s.onlineDot} />
          <Text style={s.onlineNum}>{groupDigits(online)}</Text>
          <Text style={s.onlineText}>onlayn</Text>
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Bildirişlər"
        hitSlop={8}
        onPress={() => {
          tap();
          router.push("/profile");
        }}
        style={s.bell}
      >
        <Bell size={19} color={color.ink} />
      </Pressable>
    </View>
  );
}

// ---- quick start ------------------------------------------------------------------------------
function QuickStart() {
  const go = () => {
    tap();
    router.push("/duel");
  };
  return (
    <View style={s.quick}>
      <Pressable accessibilityRole="button" onPress={go} style={({ pressed }) => [s.quickMain, pressed && s.pressed]}>
        <View style={s.quickIconMain}>
          <Swords size={22} color={color.ink} />
        </View>
        <View>
          <Text style={s.quickTitle}>Onlayn rəqib</Text>
          <Text style={[s.quickText, { color: "rgba(255,255,255,0.8)" }]}>Səviyyənə yaxın rəqib tap</Text>
        </View>
      </Pressable>
      <View style={{ flex: 1, gap: 10 }}>
        <Pressable accessibilityRole="button" onPress={go} style={({ pressed }) => [s.quickSmall, pressed && s.pressed]}>
          <UserPlus size={20} color={color.gold} />
          <Text style={s.quickSmallTitle}>Dostunu çağır</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={go} style={({ pressed }) => [s.quickSmall, pressed && s.pressed]}>
          <Bot size={20} color={color.accentHi} />
          <Text style={s.quickSmallTitle}>Botla X0X</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ---- invite a friend --------------------------------------------------------------------------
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
function Leaderboard() {
  const [period, setPeriod] = useState<Period>("all");
  const board = useLeaderboard(period, 5);
  const champion = useLeaderboard("lastweek", 1).entries[0];

  return (
    <View>
      <SectionHeader title="Reytinq" />

      {champion ? (
        <View style={s.champion}>
          <View style={s.championIcon}>
            <Crown size={20} color={color.onGold} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.championLabel}>{caps("Keçən həftənin çempionu")}</Text>
            <Text style={s.championName} numberOfLines={1}>
              {champion.displayName}
            </Text>
          </View>
          <Text style={s.championPoints}>+{groupDigits(champion.points)}</Text>
        </View>
      ) : null}

      <View style={s.tabs} accessibilityRole="tablist">
        {PERIODS.map((p) => {
          const on = p.key === period;
          return (
            <Pressable
              key={p.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => {
                tap();
                setPeriod(p.key);
              }}
              style={[s.tab, on && s.tabOn]}
            >
              <Text style={[s.tabText, on && { color: color.ink }]}>{caps(p.label)}</Text>
            </Pressable>
          );
        })}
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
          board.entries.map((entry, i) => <LeaderRow key={entry.userId} entry={entry} period={period} last={i === board.entries.length - 1} />)
        )}
      </View>
    </View>
  );
}

const RANK_COLOR = [color.gold, color.soft, "#e0a21a"];

function LeaderRow({ entry, period, last }: { entry: LeaderEntry; period: Period; last: boolean }) {
  const value = period === "all" ? groupDigits(entry.rating) : `+${groupDigits(entry.points)}`;
  return (
    <View style={[s.row, !last && s.rowLine]}>
      <Text style={[s.rank, { color: RANK_COLOR[entry.rank - 1] ?? color.faint }]}>{entry.rank}</Text>
      <View style={[s.avatar, entry.rank === 1 && { backgroundColor: color.gold }]}>
        <Text style={[s.avatarText, entry.rank === 1 && { color: color.onGold }]}>{initial(entry.displayName)}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={s.name} numberOfLines={1}>
          {entry.displayName}
        </Text>
        <Text style={s.games}>{entry.games} oyun</Text>
      </View>
      <Text style={s.value}>{value}</Text>
    </View>
  );
}

// ---- footer -----------------------------------------------------------------------------------
function Footer() {
  return (
    <View style={s.footer}>
      <Pressable accessibilityRole="link" onPress={writeToUs} hitSlop={8}>
        <Text style={s.footerLink}>Bizə yaz</Text>
      </Pressable>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {SOCIALS.map((social) => (
          <Pressable
            key={social.key}
            accessibilityRole="link"
            onPress={() => openUrl(social.url)}
            style={({ pressed }) => [s.social, pressed && s.pressed]}
          >
            <Text style={s.socialText}>{social.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.page },
  body: { paddingHorizontal: 16, marginTop: -6 },
  block: { marginTop: 30 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },

  top: { position: "absolute", left: 16, right: 16, flexDirection: "row", alignItems: "center", gap: 8 },
  logo: { width: 30, height: 30 },
  word: { fontFamily: font.displayHeavy, fontStyle: "italic", fontSize: 24, color: color.ink, letterSpacing: 0.6 },
  online: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 32,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    backgroundColor: "rgba(5,6,10,0.55)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  onlineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: color.good },
  onlineNum: { fontFamily: font.num, fontSize: 13, color: color.ink },
  onlineText: { fontFamily: font.bodyMedium, fontSize: 12, color: color.soft },
  bell: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(5,6,10,0.55)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },

  quick: { flexDirection: "row", gap: 10 },
  quickMain: {
    flex: 1.15,
    minHeight: 150,
    borderRadius: radius.xl,
    padding: 16,
    backgroundColor: color.accent,
    justifyContent: "space-between",
  },
  quickIconMain: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  quickTitle: { fontFamily: font.displayHeavy, fontSize: 22, lineHeight: 24, color: color.ink },
  quickText: { fontFamily: font.body, fontSize: 13, marginTop: 2 },
  quickSmall: {
    flex: 1,
    borderRadius: radius.lg,
    paddingHorizontal: 14,
    backgroundColor: color.deep,
    borderWidth: 1,
    borderColor: color.line,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  quickSmallTitle: { fontFamily: font.display, fontSize: 17, color: color.ink, flexShrink: 1 },

  invite: {
    padding: 18,
    borderRadius: radius.xl,
    backgroundColor: color.navy,
    borderWidth: 1,
    borderColor: "rgba(115,150,255,0.22)",
  },
  inviteTitle: { fontFamily: font.displayHeavy, fontSize: 22, color: color.ink, letterSpacing: 0.4 },
  inviteText: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted, marginTop: 4 },
  codeRow: { flexDirection: "row", gap: 6, marginVertical: 16 },
  codeCell: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: color.page,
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

  champion: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    marginBottom: 12,
    borderRadius: radius.lg,
    backgroundColor: color.goldSoft,
    borderWidth: 1,
    borderColor: "rgba(255,194,61,0.35)",
  },
  championIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: color.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  championLabel: { fontFamily: font.display, fontSize: 11, letterSpacing: 1, color: color.gold },
  championName: { fontFamily: font.displayHeavy, fontSize: 20, color: color.ink },
  championPoints: { fontFamily: font.num, fontSize: 18, color: color.good },

  tabs: {
    flexDirection: "row",
    padding: 4,
    gap: 4,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    marginBottom: 10,
  },
  tab: { flex: 1, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  tabOn: { backgroundColor: color.deep },
  tabText: { fontFamily: font.display, fontSize: 14, letterSpacing: 0.8, color: color.faint },

  table: {
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    overflow: "hidden",
  },
  tableNote: { minHeight: 120, padding: 20, textAlign: "center", alignItems: "center", justifyContent: "center", textAlignVertical: "center" },
  noteText: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: color.line },
  rank: { width: 22, fontFamily: font.num, fontSize: 16 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: color.deep,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontFamily: font.displayHeavy, fontSize: 16, color: color.ink },
  name: { fontFamily: font.bodySemi, fontSize: 15, color: color.ink },
  games: { fontFamily: font.body, fontSize: 12, color: color.faint, marginTop: 1 },
  value: { fontFamily: font.num, fontSize: 16, color: color.ink },

  footer: {
    marginTop: 34,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: color.line,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
  },
  footerLink: { fontFamily: font.display, fontSize: 17, color: color.accentHi },
  social: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.line,
    justifyContent: "center",
  },
  socialText: { fontFamily: font.bodyMedium, fontSize: 12, color: color.soft },
});
