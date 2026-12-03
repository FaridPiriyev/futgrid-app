import { Search as SearchIcon, X } from "lucide-react-native";
import { useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GAMES } from "../../src/catalog";
import { caps, matches } from "../../src/lib/text";
import { color, font, radius } from "../../src/theme";
import { GameRow } from "../../src/ui/GameCard";
import { TAB_BAR_SPACE, Title } from "../../src/ui/kit";

/** Search over the games for now; players and friends come with sign-in. */
export default function Search() {
  const [query, setQuery] = useState("");
  const results = GAMES.filter((g) => matches(query, [g.title, g.genre, g.description, ...g.tags]));

  return (
    <SafeAreaView edges={["top"]} style={s.screen}>
      <View style={s.head}>
        <Title>{caps("Ara")}</Title>
        <View style={s.field}>
          <SearchIcon size={19} color={color.faint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Oyun adı: Wordle, X0X, karyera…"
            placeholderTextColor={color.dim}
            style={s.input}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            accessibilityLabel="Oyun axtar"
          />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Təmizlə" hitSlop={10} onPress={() => setQuery("")}>
              <X size={18} color={color.muted} />
            </Pressable>
          ) : null}
        </View>
      </View>
      <FlatList
        data={results}
        keyExtractor={(g) => g.key}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: TAB_BAR_SPACE }}
        ListHeaderComponent={
          <Text style={s.count}>{query ? `${results.length} nəticə` : `Bütün oyunlar · ${GAMES.length}`}</Text>
        }
        ListEmptyComponent={<Text style={s.empty}>“{query}” üzrə oyun tapılmadı.</Text>}
        renderItem={({ item }) => <GameRow game={item} />}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.page },
  head: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 },
  field: {
    marginTop: 14,
    height: 50,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.lineStrong,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
  },
  input: { flex: 1, height: "100%", fontFamily: font.body, fontSize: 16, color: color.ink },
  count: { fontFamily: font.display, fontSize: 13, letterSpacing: 1, color: color.faint, paddingHorizontal: 8, paddingVertical: 8 },
  empty: { fontFamily: font.body, fontSize: 15, color: color.muted, textAlign: "center", marginTop: 30 },
});
