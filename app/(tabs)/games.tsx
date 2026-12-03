import { useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GAMES, type Game, type GameMode } from "../../src/catalog";
import { caps } from "../../src/lib/text";
import { color, font, radius } from "../../src/theme";
import { GameCard } from "../../src/ui/GameCard";
import { Body, TAB_BAR_SPACE, Title, tap } from "../../src/ui/kit";

const FILTERS: { key: "all" | GameMode; label: string }[] = [
  { key: "all", label: "Hamısı" },
  { key: "solo", label: "Tək" },
  { key: "duo", label: "2 oyunçu" },
];

export default function Games() {
  const [filter, setFilter] = useState<"all" | GameMode>("all");
  const list: (Game | null)[] = filter === "all" ? GAMES : GAMES.filter((g) => g.modes.includes(filter));
  // Two columns: an odd count gets an empty cell so the last card keeps its width.
  const cells = list.length % 2 ? [...list, null] : list;

  return (
    <SafeAreaView edges={["top"]} style={s.screen}>
      <FlatList
        data={cells}
        keyExtractor={(g, i) => g?.key ?? `empty-${i}`}
        numColumns={2}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: TAB_BAR_SPACE, gap: 12 }}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={{ paddingTop: 8, paddingBottom: 6 }}>
            <Title>{caps("Oyunlar")}</Title>
            <Body style={{ marginTop: 4 }}>{GAMES.length} futbol oyunu. Birini seç.</Body>
            <View style={s.filters} accessibilityRole="tablist">
              {FILTERS.map((f) => {
                const on = f.key === filter;
                return (
                  <Pressable
                    key={f.key}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      tap();
                      setFilter(f.key);
                    }}
                    style={[s.chip, on && s.chipOn]}
                  >
                    <Text style={[s.chipText, on && { color: color.ink }]}>{f.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        }
        renderItem={({ item }) => (item ? <GameCard game={item} style={{ flex: 1 }} /> : <View style={{ flex: 1 }} />)}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.page },
  filters: { flexDirection: "row", gap: 8, marginTop: 16 },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.surface,
    justifyContent: "center",
  },
  chipOn: { backgroundColor: color.accent, borderColor: color.accent },
  chipText: { fontFamily: font.bodySemi, fontSize: 13, color: color.muted },
});
