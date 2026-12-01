import { router } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { levelCount, type GameInfo } from "../levels";
import { caps } from "../lib/rules";
import { useProgress } from "../progress";
import { color, font, radius } from "../theme";
import { tap } from "./kit";

/** A game in a list: name, kind, how many levels are won, stars. */
export function GameRow({ game }: { game: GameInfo }) {
  const { stars, totalStars } = useProgress();
  const total = levelCount(game.key);
  const won = Object.values(stars[game.key] ?? {}).filter((n) => n > 0).length;
  const pct = total ? won / total : 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${game.title}, ${won} / ${total} səviyyə`}
      onPress={() => {
        tap();
        router.push(`/game/${game.key}`);
      }}
      style={({ pressed }) => [s.row, pressed && { backgroundColor: color.cellHi }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={s.tag}>{caps(game.tag)}</Text>
        <Text style={s.title} numberOfLines={1}>
          {game.title}
        </Text>
        <View style={s.meter}>
          <View style={[s.fill, { width: `${Math.round(pct * 100)}%` }]} />
        </View>
        <Text style={s.meta}>
          {won} / {total} səviyyə · {totalStars(game.key)} ★
        </Text>
      </View>
      <ChevronRight size={20} color={color.faint} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  tag: { fontFamily: font.displaySemi, fontSize: 12, letterSpacing: 1.4, color: color.accentHi },
  title: { marginTop: 2, fontFamily: font.display, fontSize: 22, color: color.ink },
  meter: { marginTop: 10, height: 4, borderRadius: 2, backgroundColor: color.deep, overflow: "hidden" },
  fill: { height: 4, backgroundColor: color.gold },
  meta: { marginTop: 6, fontFamily: font.body, fontSize: 13, color: color.faint },
});
