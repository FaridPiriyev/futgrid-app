import { router } from "expo-router";
import { Play, Search } from "lucide-react-native";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GAMES, PLAY_ROUTES, findGame, type Game } from "../../src/catalog";
import { color, font, radius } from "../../src/theme";
import { TAB_BAR_SPACE, tap } from "../../src/ui/kit";

/**
 * Games tab: a search field (opens the Ara tab), the games that already play inside the app,
 * then horizontal shelves by kind. Every game sits on at least one shelf.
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
            style={({ pressed }) => [s.ready, pressed && s.pressed]}
          >
            <Image source={game.image} style={s.readyImage} resizeMode="cover" accessibilityIgnoresInvertColors />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={s.readyLabel}>İNDİ OYNA</Text>
              <Text style={s.readyTitle} numberOfLines={1}>
                {game.title}
              </Text>
              <Text style={s.readyText} numberOfLines={2}>
                {game.key === "wordle" ? "Günün sözü və reytinqli rejim" : game.genre}
              </Text>
            </View>
            <View style={s.playButton}>
              <Play size={18} color={color.ink} fill={color.ink} />
            </View>
          </Pressable>
        ))}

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

  ready: {
    marginTop: 20,
    marginHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 12,
    borderRadius: 22,
    backgroundColor: "#0f1628",
    borderWidth: 1,
    borderColor: "rgba(61,107,255,0.25)",
  },
  readyImage: { width: 96, height: 96, borderRadius: 16 },
  readyLabel: { fontFamily: font.bodySemi, fontSize: 11, letterSpacing: 1, color: color.good },
  readyTitle: { fontFamily: font.displayHeavy, fontSize: 22, color: color.ink },
  readyText: { fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted },
  playButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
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
