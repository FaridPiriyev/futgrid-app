import { router } from "expo-router";
import { Play, Search } from "lucide-react-native";
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GAMES, PLAY_NOTES, PLAY_ROUTES, findGame, type Game } from "../../src/catalog";
import { color, font, radius } from "../../src/theme";
import { TAB_BAR_SPACE, tap } from "../../src/ui/kit";

/**
 * Games tab: a search field (opens the Ara tab), the games that already play inside the app
 * (a two-column grid, so it stays short as games are added), then horizontal shelves by kind. Every game sits on at least one shelf.
 */

const CARD = 150;
const CARD_GAP = 12;

const pick = (keys: string[]) => keys.map(findGame).filter((g): g is Game => !!g);

const SHELVES: { title: string; games: Game[] }[] = [
  { title: "Dostla oyna", games: GAMES.filter((g) => g.modes.includes("duo")) },
  { title: "Bilik", games: pick(["karyera", "sirala", "x0x"]) },
  { title: "Sürət və yaddaş", games: pick(["besklub", "piramida", "heyet"]) },
  { title: "Komanda qur", games: pick(["ultimate", "auksion", "goat"]) },
];

const READY = GAMES.filter((g) => PLAY_ROUTES[g.key]);

const modeLabel = (game: Game) => (game.modes.includes("duo") ? "Tək · 2 oyunçu" : "Tək oyunçu");

function openGame(game: Game) {
  tap();
  router.push({ pathname: "/game/[key]", params: { key: game.key } });
}

export default function Games() {
  const { width } = useWindowDimensions();
  const tile = Math.floor((width - 32 - 10) / 2);
  return (
    <SafeAreaView edges={["top"]} style={s.screen}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }}>
        <View style={s.top}>
          <Text style={s.title} accessibilityRole="header">
            Oyunlar
          </Text>
          <Pressable
            accessibilityRole="search"
            accessibilityLabel={`${GAMES.length} oyun arasında axtar`}
            onPress={() => {
              tap();
              router.push("/search");
            }}
            style={({ pressed }) => [s.search, pressed && { opacity: 0.8 }]}
          >
            <Search size={20} color={color.faint} />
            <Text style={s.searchText}>{GAMES.length} oyun arasında axtar</Text>
          </Pressable>
        </View>

        <View style={s.readyHead}>
          <View style={s.liveDot} />
          <Text style={s.shelfTitle} accessibilityRole="header">
            İndi oyna
          </Text>
          <Text style={[s.shelfCount, { flex: 1, textAlign: "right" }]}>{READY.length} oyun</Text>
        </View>
        <View style={s.grid}>
          {READY.map((game) => (
            <Pressable
              key={game.key}
              accessibilityRole="button"
              accessibilityLabel={`İndi oyna: ${game.title}`}
              onPress={() => {
                tap();
                const route = PLAY_ROUTES[game.key];
                if (route) router.push(route);
              }}
              style={({ pressed }) => [s.ready, { width: tile }, pressed && s.pressed]}
            >
              <View>
                <Image
                  source={game.image}
                  style={[s.readyImage, { width: tile - 16, height: Math.round((tile - 16) / 1.6) }]}
                  resizeMode="cover"
                  accessibilityIgnoresInvertColors
                />
                <View style={s.playButton}>
                  <Play size={13} color={color.ink} fill={color.ink} />
                </View>
              </View>
              <Text style={s.readyTitle} numberOfLines={1}>
                {game.title}
              </Text>
              <Text style={s.readyText} numberOfLines={2}>
                {PLAY_NOTES[game.key] ?? game.genre}
              </Text>
            </Pressable>
          ))}
        </View>

        {SHELVES.map((shelf) => (
          <View key={shelf.title} style={s.shelf}>
            <View style={s.shelfHead}>
              <Text style={s.shelfTitle} accessibilityRole="header">
                {shelf.title}
              </Text>
              <Text style={s.shelfCount}>{shelf.games.length} oyun</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              snapToInterval={CARD + CARD_GAP}
              snapToAlignment="start"
              contentContainerStyle={{ paddingHorizontal: 16, gap: CARD_GAP }}
            >
              {shelf.games.map((game) => (
                <Pressable
                  key={game.key}
                  accessibilityRole="button"
                  accessibilityLabel={`${game.title}, ${modeLabel(game)}`}
                  onPress={() => openGame(game)}
                  style={({ pressed }) => [s.card, pressed && s.pressed]}
                >
                  <Image source={game.image} style={s.cardImage} resizeMode="cover" accessibilityIgnoresInvertColors />
                  <Text style={s.cardTitle} numberOfLines={1}>
                    {game.title}
                  </Text>
                  <Text style={s.cardSub} numberOfLines={1}>
                    {modeLabel(game)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.page },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },

  top: { paddingHorizontal: 16, paddingTop: 8, gap: 14 },
  title: { fontFamily: font.displayHeavy, fontSize: 30, color: color.ink },
  search: {
    height: 48,
    borderRadius: 16,
    backgroundColor: "#0e1320",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
  },
  searchText: { fontFamily: font.body, fontSize: 14, color: color.faint },

  readyHead: { marginTop: 24, marginBottom: 12, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 8 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.good },
  grid: { paddingHorizontal: 16, flexDirection: "row", flexWrap: "wrap", gap: 10 },
  ready: {
    padding: 8,
    paddingBottom: 12,
    borderRadius: 20,
    backgroundColor: "#0f1628",
    borderWidth: 1,
    borderColor: "rgba(61,107,255,0.22)",
  },
  readyImage: { borderRadius: 14, backgroundColor: color.deep },
  readyTitle: { marginTop: 9, paddingHorizontal: 4, fontFamily: font.displayHeavy, fontSize: 17, color: color.ink },
  readyText: { marginTop: 2, paddingHorizontal: 4, fontFamily: font.body, fontSize: 11.5, lineHeight: 15, color: color.muted },
  playButton: {
    position: "absolute",
    right: 8,
    bottom: 8,
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: color.accent,
    alignItems: "center",
    justifyContent: "center",
  },

  shelf: { marginTop: 28 },
  shelfHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  shelfTitle: { fontFamily: font.displayHeavy, fontSize: 22, color: color.ink },
  shelfCount: { fontFamily: font.body, fontSize: 13, color: color.faint },

  card: { width: CARD },
  cardImage: { width: CARD, height: 112, borderRadius: radius.lg, marginBottom: 8, backgroundColor: color.deep },
  cardTitle: { fontFamily: font.display, fontSize: 16, color: color.ink },
  cardSub: { fontFamily: font.body, fontSize: 12, color: "#8f9ab8", marginTop: 1 },
});
