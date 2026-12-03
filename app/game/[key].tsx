import { router, useLocalSearchParams } from "expo-router";
import { ChevronLeft, Play, User, Users } from "lucide-react-native";
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { PLAY_ROUTES, findGame } from "../../src/catalog";
import { caps } from "../../src/lib/text";
import { color, font, radius } from "../../src/theme";
import { Body, Button, Screen, Title } from "../../src/ui/kit";

export default function GamePage() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const game = findGame(key);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  if (!game) {
    return (
      <Screen>
        <Title style={{ marginTop: 40 }}>Oyun tapılmadı</Title>
        <Button title="Oyunlara qayıt" onPress={() => router.replace("/games")} style={{ marginTop: 16 }} />
      </Screen>
    );
  }

  const playRoute = PLAY_ROUTES[game.key];
  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const coverHeight = Math.round((width * 9) / 16) + insets.top;

  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 120 }} showsVerticalScrollIndicator={false}>
        <View style={{ height: coverHeight }}>
          <Image source={game.image} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="cover" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color.page} stopOpacity="0.6" />
                <Stop offset="0.35" stopColor={color.page} stopOpacity="0" />
                <Stop offset="1" stopColor={color.page} stopOpacity="1" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#cover)" />
          </Svg>
        </View>

        <View style={s.body}>
          <Text style={s.genre}>{caps(game.genre)}</Text>
          <Title style={{ fontSize: 36, lineHeight: 38, marginTop: 4 }}>{caps(game.title)}</Title>

          <View style={s.tags}>
            {game.tags.map((tag) => (
              <View key={tag} style={s.tag}>
                <Text style={s.tagText}>{tag}</Text>
              </View>
            ))}
          </View>

          <Body style={{ marginTop: 16, fontSize: 16, lineHeight: 24, color: color.soft }}>{game.description}</Body>

          <View style={s.modes}>
            <View style={s.mode}>
              <User size={18} color={color.accentHi} />
              <Text style={s.modeText}>Tək oyunçu</Text>
            </View>
            {game.modes.includes("duo") ? (
              <View style={s.mode}>
                <Users size={18} color={color.gold} />
                <Text style={s.modeText}>2 oyunçu</Text>
              </View>
            ) : null}
          </View>

          {playRoute ? null : (
            <Body style={{ marginTop: 18, fontSize: 13 }}>Bu oyun tətbiqə tezliklə gəlir.</Body>
          )}
        </View>
      </ScrollView>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Geri"
        hitSlop={10}
        onPress={back}
        style={[s.back, { top: insets.top + 8 }]}
      >
        <ChevronLeft size={22} color={color.ink} />
      </Pressable>

      <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {playRoute ? (
          <Button title="Oyna" kind="gold" icon={<Play size={18} color={color.onGold} />} onPress={() => router.push(playRoute)} />
        ) : (
          <Button title="Tezliklə" disabled onPress={() => {}} />
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.page },
  body: { paddingHorizontal: 16, marginTop: -28 },
  genre: { fontFamily: font.display, fontSize: 13, letterSpacing: 1.2, color: color.gold },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 },
  tag: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    justifyContent: "center",
  },
  tagText: { fontFamily: font.bodyMedium, fontSize: 12, color: color.soft },
  modes: { flexDirection: "row", gap: 10, marginTop: 18 },
  mode: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: color.deep,
  },
  modeText: { fontFamily: font.bodySemi, fontSize: 14, color: color.ink },
  back: {
    position: "absolute",
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(5,6,10,0.6)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: "rgba(5,6,10,0.94)",
    borderTopWidth: 1,
    borderTopColor: color.line,
  },
});
