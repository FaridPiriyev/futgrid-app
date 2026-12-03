import { router } from "expo-router";
import { Image, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import type { Game } from "../catalog";
import { color, font, radius } from "../theme";
import { tap } from "./kit";

/** Cover picture from the site with the title under it. Opens the game page. */
export function GameCard({ game, width, style }: { game: Game; width?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${game.title}, ${game.genre}`}
      onPress={() => {
        tap();
        router.push({ pathname: "/game/[key]", params: { key: game.key } });
      }}
      style={({ pressed }) => [styles.card, width ? { width } : null, style, pressed && { transform: [{ scale: 0.98 }] }]}
    >
      <Image source={game.image} style={styles.cover} resizeMode="cover" accessibilityIgnoresInvertColors />
      <View style={styles.meta}>
        <Text style={styles.title} numberOfLines={1}>
          {game.title}
        </Text>
        <Text style={styles.genre} numberOfLines={1}>
          {game.genre}
        </Text>
      </View>
    </Pressable>
  );
}

/** One line in a list (search results): small cover, title, genre. */
export function GameRow({ game }: { game: Game }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${game.title}, ${game.genre}`}
      onPress={() => {
        tap();
        router.push({ pathname: "/game/[key]", params: { key: game.key } });
      }}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: color.deep }]}
    >
      <Image source={game.image} style={styles.thumb} resizeMode="cover" accessibilityIgnoresInvertColors />
      <View style={{ flex: 1 }}>
        <Text style={styles.title} numberOfLines={1}>
          {game.title}
        </Text>
        <Text style={styles.genre} numberOfLines={1}>
          {game.genre}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
    overflow: "hidden",
  },
  cover: { width: "100%", aspectRatio: 16 / 9, backgroundColor: color.deep },
  meta: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12, gap: 2 },
  title: { fontFamily: font.display, fontSize: 18, lineHeight: 21, color: color.ink },
  genre: { fontFamily: font.body, fontSize: 12, color: color.muted },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 8, borderRadius: radius.md },
  thumb: { width: 84, height: 48, borderRadius: 10, backgroundColor: color.deep },
});
