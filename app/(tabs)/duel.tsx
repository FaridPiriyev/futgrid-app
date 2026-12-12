import { router } from "expo-router";
import { Bot, ChevronRight, Smartphone, Swords, UserPlus, type LucideIcon } from "lucide-react-native";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { GAMES, PLAY_ROUTES, type PlayRoute } from "../../src/catalog";
import { caps } from "../../src/lib/text";
import { color, font, radius } from "../../src/theme";
import { Body, Screen, Title, tap } from "../../src/ui/kit";

/**
 * Duel: what can be played against someone right now, and what is coming.
 * "Eyni ekran" = two people, one phone. Bot games play alone against the computer.
 * Online rooms and matchmaking come later, over the site's Socket.io server.
 */

/** Games with an "Eyni ekran" mode, and games with a bot opponent (their "solo" mode). */
const SAME_SCREEN = ["x0x", "ortaq", "auksion", "ikiherf", "sual", "sekil"];
const VS_BOT = ["auksion", "ikiherf", "sual"];

/** What the row says under the title: the mode, in the game's own words. */
const SAME_NOTE: Record<string, string> = {
  x0x: "X və 0, üç xana bir xətdə",
  ortaq: "Klubunu gizli seç, kartlar birlikdə açılır",
  auksion: "5 oyunçuluq komanda, 20 ₼ büdcə",
  ikiherf: "Növbə ilə futbolçu yazın",
  sual: "Hərə bir futbolçu tutur",
  sekil: "İlk tanıyan düyməni basır",
};
const BOT_NOTE: Record<string, string> = {
  auksion: "Asan, normal və ya çətin bot",
  ikiherf: "Bir hərfi sən, birini bot seçir",
  sual: "Bot futbolçu tutur, sən tapırsan",
};

const SOON: { key: string; title: string; text: string; Icon: LucideIcon; tint: string }[] = [
  {
    key: "online",
    title: "Onlayn rəqib",
    text: "Səviyyənə yaxın rəqiblə eyni anda oyna. Qələbə reytinq xalı gətirir.",
    Icon: Swords,
    tint: color.accentHi,
  },
  {
    key: "room",
    title: "Dostunu çağır",
    text: "Otaq yarat və 6 rəqəmli kodu göndər, ya da dostunun koduna qoşul.",
    Icon: UserPlus,
    tint: color.gold,
  },
];

function pick(keys: string[]) {
  return keys
    .map((key) => GAMES.find((g) => g.key === key))
    .filter((g): g is (typeof GAMES)[number] => Boolean(g) && Boolean(PLAY_ROUTES[g!.key]));
}

export default function Duel() {
  return (
    <Screen scroll tabbed>
      <View style={{ paddingTop: 8 }}>
        <Title>{caps("Duel")}</Title>
        <Body style={{ marginTop: 4 }}>Dostunla eyni telefonda və ya bota qarşı oyna.</Body>
      </View>

      <Section Icon={Smartphone} tint={color.accentHi} title="Dostla eyni ekranda" note="2 nəfər, 1 telefon" />
      <View style={s.list}>
        {pick(SAME_SCREEN).map((g, i, all) => (
          <GameRow key={g.key} game={g} mode="same" note={SAME_NOTE[g.key]} last={i === all.length - 1} />
        ))}
      </View>

      <Section Icon={Bot} tint={color.good} title="Bota qarşı" note="Kompüter rəqibindir" />
      <View style={s.list}>
        {pick(VS_BOT).map((g, i, all) => (
          <GameRow key={g.key} game={g} mode="solo" note={BOT_NOTE[g.key]} last={i === all.length - 1} />
        ))}
      </View>

      <Section Icon={Swords} tint={color.gold} title="Tezliklə" note="Server qoşulanda açılacaq" />
      <View style={{ gap: 10 }}>
        {SOON.map(({ key, title, text, Icon, tint }) => (
          <View key={key} style={s.soonCard} accessibilityLabel={`${title}, tezliklə`}>
            <View style={[s.soonIcon, { backgroundColor: `${tint}1f` }]}>
              <Icon size={22} color={tint} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.soonTitle}>{title}</Text>
              <Text style={s.soonText}>{text}</Text>
            </View>
            <Text style={s.badge}>Tezliklə</Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}

function Section({ Icon, tint, title, note }: { Icon: LucideIcon; tint: string; title: string; note: string }) {
  return (
    <View style={s.section}>
      <Icon size={18} color={tint} />
      <Text style={s.sectionTitle}>{caps(title)}</Text>
      <Text style={s.sectionNote} numberOfLines={1}>
        {note}
      </Text>
    </View>
  );
}

function GameRow({ game, mode, note, last }: { game: (typeof GAMES)[number]; mode: "solo" | "same"; note?: string; last: boolean }) {
  const route = PLAY_ROUTES[game.key] as PlayRoute;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={game.title}
      onPress={() => {
        tap();
        router.push({ pathname: route, params: { mode } });
      }}
      style={({ pressed }) => [s.row, !last && s.rowLine, pressed && { backgroundColor: color.deep }]}
    >
      <Image source={game.image} style={s.thumb} accessibilityIgnoresInvertColors />
      <View style={{ flex: 1 }}>
        <Text style={s.rowTitle} numberOfLines={1}>
          {game.title}
        </Text>
        <Text style={s.rowGenre} numberOfLines={1}>
          {note ?? game.genre}
        </Text>
      </View>
      <ChevronRight size={18} color={color.faint} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  section: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 24, marginBottom: 10 },
  sectionTitle: { fontFamily: font.displayHeavy, fontSize: 18, letterSpacing: 0.8, color: color.ink },
  sectionNote: { flex: 1, textAlign: "right", fontFamily: font.body, fontSize: 12, color: color.faint },
  list: {
    borderRadius: radius.xl,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    overflow: "hidden",
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12 },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.line },
  thumb: { width: 56, height: 56, borderRadius: 14, backgroundColor: color.deep },
  rowTitle: { fontFamily: font.displayHeavy, fontSize: 19, color: color.ink },
  rowGenre: { fontFamily: font.body, fontSize: 12, color: color.muted, marginTop: 1 },
  soonCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: color.lineStrong,
    opacity: 0.85,
  },
  soonIcon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  soonTitle: { fontFamily: font.displayHeavy, fontSize: 18, color: color.soft },
  soonText: { fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted, marginTop: 2 },
  badge: { fontFamily: font.bodySemi, fontSize: 11, color: color.gold },
});
