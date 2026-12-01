import { Search, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { playerSearch } from "../levels";
import { searchPlayers, type SearchEntry } from "../lib/rules";
import { color, font, radius } from "../theme";
import { tap } from "./kit";

/**
 * Type a few letters, pick the player. Works offline on the name index in the app.
 * The suggestions open above the field (best match nearest to it), so the keyboard
 * never hides them.
 */
export function NameSearch({
  onPick,
  placeholder = "Futbolçunun adı",
  autoFocus = false,
  exclude,
}: {
  onPick: (entry: SearchEntry) => void;
  placeholder?: string;
  autoFocus?: boolean;
  exclude?: Set<number>;
}) {
  const [query, setQuery] = useState("");
  const results = useMemo(
    () => searchPlayers(playerSearch(), query, 8).filter((entry) => !exclude?.has(entry.id)).slice(0, 4),
    [query, exclude],
  );

  const field = (
    <View style={s.field}>
      <Search size={18} color={color.faint} />
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={placeholder}
        placeholderTextColor={color.faint}
        autoFocus={autoFocus}
        autoCorrect={false}
        autoCapitalize="words"
        returnKeyType="search"
        onSubmitEditing={() => {
          const best = results[0];
          if (best) {
            setQuery("");
            onPick(best);
          }
        }}
        style={s.input}
      />
      {query ? (
        <Pressable accessibilityLabel="Təmizlə" hitSlop={10} onPress={() => setQuery("")}>
          <X size={18} color={color.faint} />
        </Pressable>
      ) : null}
    </View>
  );

  return (
    <View>
      {results.length ? (
        <View style={s.list}>
          {[...results].reverse().map((entry, index) => (
            <Pressable
              key={entry.id}
              accessibilityRole="button"
              onPress={() => {
                tap();
                setQuery("");
                onPick(entry);
              }}
              style={({ pressed }) => [s.row, index > 0 && s.rowLine, pressed && { backgroundColor: color.cellHi }]}
            >
              <Text style={s.name} numberOfLines={1}>
                {entry.name}
              </Text>
              {entry.country ? <Text style={s.country}>{entry.country}</Text> : null}
            </Pressable>
          ))}
        </View>
      ) : query.trim().length >= 2 ? (
        <Text style={s.empty}>Bu adda futbolçu tapılmadı</Text>
      ) : null}
      {field}
    </View>
  );
}

const s = StyleSheet.create({
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 52,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: color.cell,
    borderWidth: 1,
    borderColor: color.lineStrong,
  },
  input: { flex: 1, height: "100%", color: color.ink, fontFamily: font.bodyMedium, fontSize: 16 },
  list: {
    marginBottom: 6,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    overflow: "hidden",
  },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, minHeight: 48 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  name: { flex: 1, color: color.ink, fontFamily: font.bodySemi, fontSize: 16 },
  country: { color: color.faint, fontFamily: font.displaySemi, fontSize: 13, letterSpacing: 1 },
  empty: { marginBottom: 8, color: color.faint, fontFamily: font.body, fontSize: 14 },
});
