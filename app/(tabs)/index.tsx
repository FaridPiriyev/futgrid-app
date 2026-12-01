import { router } from "expo-router";
import { ArrowRight, Globe, WifiOff } from "lucide-react-native";
import { Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { GAMES, gameInfo, levelCount } from "../../src/levels";
import { nextLevel } from "../../src/lib/rules";
import { useProgress } from "../../src/progress";
import { color, font, radius } from "../../src/theme";
import { GameRow } from "../../src/ui/GameRow";
import { Body, Button, Label, Screen, Title, tap } from "../../src/ui/kit";

export default function Home() {
  const { stars, lastPlayed, totalStars } = useProgress();
  const game = gameInfo(lastPlayed?.game ?? "wordle") ?? GAMES[0]!;
  const level = nextLevel(stars[game.key], levelCount(game.key));
  const fresh = !lastPlayed;

  return (
    <Screen scroll>
      <View style={s.brand}>
        <Image source={require("../../assets/splash-icon.png")} style={s.logo} />
        <Text style={s.word}>FUTGRID</Text>
        <View style={s.offline}>
          <WifiOff size={13} color={color.good} />
          <Text style={s.offlineText}>İnternetsiz işləyir</Text>
        </View>
      </View>

      <View style={s.hero}>
        <Label style={{ color: color.gold }}>{fresh ? "Başla" : "Davam et"}</Label>
        <Title style={{ marginTop: 6 }}>{game.title}</Title>
        <Body style={{ marginTop: 6 }}>
          Səviyyə {level} · {totalStars()} ★ toplamısan
        </Body>
        <Button
          title={fresh ? "İlk səviyyə" : `Səviyyə ${level}`}
          iconAfter={<ArrowRight size={18} color={color.ink} />}
          onPress={() => router.push(`/game/${game.key}/${level}`)}
          style={{ marginTop: 16, alignSelf: "flex-start" }}
        />
      </View>

      <Label style={{ marginTop: 28, marginBottom: 10 }}>5 oyun · 300 səviyyə</Label>
      <View style={{ gap: 10 }}>
        {GAMES.map((g) => (
          <GameRow key={g.key} game={g} />
        ))}
      </View>

      <Pressable
        accessibilityRole="link"
        onPress={() => {
          tap();
          void Linking.openURL("https://futgrid.az/oyunlar");
        }}
        style={({ pressed }) => [s.web, pressed && { opacity: 0.8 }]}
      >
        <Globe size={20} color={color.accentHi} />
        <View style={{ flex: 1 }}>
          <Text style={s.webTitle}>Onlayn duel və reytinq</Text>
          <Text style={s.webText}>Dostunla yarış və 15 oyunun hamısı futgrid.az-da</Text>
        </View>
        <ArrowRight size={18} color={color.faint} />
      </Pressable>
    </Screen>
  );
}

const s = StyleSheet.create({
  brand: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 8, paddingBottom: 18 },
  logo: { width: 34, height: 34 },
  word: { fontFamily: font.displayBlack, fontSize: 24, color: color.ink, letterSpacing: 1, fontStyle: "italic" },
  offline: {
    marginLeft: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: color.goodSoft,
  },
  offlineText: { fontFamily: font.bodySemi, fontSize: 12, color: color.good },
  hero: {
    padding: 18,
    borderRadius: radius.xl,
    backgroundColor: color.navy,
    borderWidth: 1,
    borderColor: "rgba(61,107,255,0.35)",
  },
  web: {
    marginTop: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.line,
  },
  webTitle: { fontFamily: font.display, fontSize: 18, color: color.ink },
  webText: { marginTop: 2, fontFamily: font.body, fontSize: 13, color: color.muted },
});
