import { Redirect, router, useLocalSearchParams } from "expo-router";
import { Lock } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { CHAPTERS, gameInfo, type GameKey } from "../../../src/levels";
import { isUnlocked, nextLevel } from "../../../src/lib/rules";
import { useProgress } from "../../../src/progress";
import { color, font, radius } from "../../../src/theme";
import { BackHeader, Body, Button, Label, Screen, Stars, tap } from "../../../src/ui/kit";

/** The level map: three chapters of 20, won levels show their stars, the next one is open. */
export default function LevelMap() {
  const { game: key } = useLocalSearchParams<{ game: string }>();
  const game = gameInfo(String(key));
  const { stars } = useProgress();
  if (!game) return <Redirect href="/" />;

  const own = stars[game.key as GameKey];
  const next = nextLevel(own, 60);

  return (
    <Screen scroll>
      <BackHeader title={game.title} />
      <Body>{game.rule}</Body>
      <Button title={`Səviyyə ${next}`} onPress={() => router.push(`/game/${game.key}/${next}`)} style={{ marginTop: 16 }} />

      {CHAPTERS.map((chapter) => {
        const open = isUnlocked(own, chapter.from);
        return (
          <View key={chapter.key} style={{ marginTop: 26 }}>
            <View style={s.chapterHead}>
              <Label style={{ color: open ? color.soft : color.dim }}>{chapter.title}</Label>
              <Text style={s.range}>
                {chapter.from}–{chapter.to}
              </Text>
            </View>
            <View style={s.grid}>
              {/* Rows of five: equal squares on any screen width. */}
              {Array.from({ length: (chapter.to - chapter.from + 1) / 5 }, (_, row) => (
                <View key={row} style={s.gridRow}>
                  {Array.from({ length: 5 }, (_, col) => {
                    const n = chapter.from + row * 5 + col;
                    const got = own?.[String(n)] ?? 0;
                    const unlocked = isUnlocked(own, n);
                    const current = n === next;
                    return (
                      <Pressable
                        key={n}
                        disabled={!unlocked}
                        accessibilityRole="button"
                        accessibilityLabel={unlocked ? `Səviyyə ${n}, ${got} ulduz` : `Səviyyə ${n}, bağlıdır`}
                        onPress={() => {
                          tap();
                          router.push(`/game/${game.key}/${n}`);
                        }}
                        style={({ pressed }) => [
                          s.node,
                          got > 0 && s.won,
                          current && s.current,
                          !unlocked && s.locked,
                          pressed && { opacity: 0.8 },
                        ]}
                      >
                        {unlocked ? (
                          <>
                            <Text style={[s.n, current && { color: color.ink }]}>{n}</Text>
                            <Stars count={got} size={10} gap={1} />
                          </>
                        ) : (
                          <Lock size={16} color={color.dim} />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </Screen>
  );
}

const s = StyleSheet.create({
  chapterHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 10 },
  range: { fontFamily: font.numSemi, fontSize: 13, color: color.faint },
  grid: { gap: 8 },
  gridRow: { flexDirection: "row", gap: 8 },
  node: {
    flex: 1,
    aspectRatio: 1,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  won: { backgroundColor: color.cell, borderColor: "rgba(255,194,61,0.35)" },
  current: { backgroundColor: color.accent, borderColor: color.accent },
  locked: { backgroundColor: "transparent", borderStyle: "dashed", borderColor: color.line },
  n: { fontFamily: font.num, fontSize: 18, color: color.soft },
});
