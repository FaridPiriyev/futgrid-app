import { Bot, Swords, UserPlus, type LucideIcon } from "lucide-react-native";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { caps } from "../../src/lib/text";
import { color, font, radius } from "../../src/theme";
import { Body, Screen, Title, tap } from "../../src/ui/kit";

/**
 * Online modes are not in the app yet; the cards show "Tezliklə".
 * Next step: matchmaking and rooms over the site's Socket.io server.
 */
const MODES: { key: string; title: string; text: string; Icon: LucideIcon; tint: string }[] = [
  {
    key: "online",
    title: "Onlayn rəqib",
    text: "Səviyyənə yaxın rəqiblə eyni anda oyna. Qələbə reytinq xalı gətirir.",
    Icon: Swords,
    tint: color.accentHi,
  },
  {
    key: "room",
    title: "Dostunu çağır",
    text: "Otaq yarat və 6 rəqəmli kodu göndər, ya da dostunun koduna qoşul.",
    Icon: UserPlus,
    tint: color.gold,
  },
  {
    key: "bot",
    title: "Bota qarşı",
    text: "Asan, normal və ya çətin bot. Ardıcıl düzgün cavablar reytinq xalı verir.",
    Icon: Bot,
    tint: color.good,
  },
];

export default function Duel() {
  return (
    <Screen scroll tabbed>
      <View style={{ paddingTop: 8 }}>
        <Title>{caps("Duel")}</Title>
        <Body style={{ marginTop: 4 }}>Rəqibini seç. Onlayn oyunlar tezliklə gəlir.</Body>
      </View>

      <View style={{ gap: 12, marginTop: 20 }}>
        {MODES.map(({ key, title, text, Icon, tint }) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={`${title}, tezliklə`}
            onPress={() => {
              tap();
              Alert.alert(title, "Bu rejim tezliklə tətbiqə əlavə olunacaq.");
            }}
            style={({ pressed }) => [s.card, pressed && { opacity: 0.85 }]}
          >
            <View style={[s.icon, { backgroundColor: `${tint}22` }]}>
              <Icon size={24} color={tint} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.title}>{title}</Text>
              <Text style={s.text}>{text}</Text>
            </View>
            <Text style={s.soon}>Tezliklə</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: radius.xl,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  icon: { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: font.displayHeavy, fontSize: 21, color: color.ink },
  soon: { fontFamily: font.bodySemi, fontSize: 12, color: color.faint },
  text: { fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted, marginTop: 2 },
});
