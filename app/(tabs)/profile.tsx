import { ChevronRight, Globe, Mail, UserRound } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { caps } from "../../src/lib/text";
import { SOCIALS, openSite, openUrl, writeToUs } from "../../src/links";
import { color, font, radius } from "../../src/theme";
import { Body, Button, Screen, Title } from "../../src/ui/kit";

/** Account tab. Sign-in comes next (the backend already accepts Bearer tokens from the app). */
export default function Account() {
  const links = [
    { key: "site", label: "futgrid.az saytı", Icon: Globe, onPress: () => openSite("/") },
    { key: "mail", label: "Bizə yaz", Icon: Mail, onPress: writeToUs },
  ];
  return (
    <Screen scroll tabbed>
      <View style={{ paddingTop: 8 }}>
        <Title>{caps("Hesab")}</Title>
      </View>

      <View style={s.guest}>
        <View style={s.avatar}>
          <UserRound size={30} color={color.muted} />
        </View>
        <Text style={s.guestName}>Qonaq</Text>
        <Body style={{ textAlign: "center", marginTop: 4 }}>
          Tezliklə buradan daxil olacaqsan: reytinqin, dostların və oyun dəvətlərin burada görünəcək.
        </Body>
        <Button title="Saytda daxil ol" onPress={() => openSite("/")} style={{ marginTop: 16, alignSelf: "stretch" }} />
      </View>

      <View style={s.list}>
        {links.map(({ key, label, Icon, onPress }, i) => (
          <Pressable
            key={key}
            accessibilityRole="link"
            onPress={onPress}
            style={({ pressed }) => [s.item, i > 0 && s.itemLine, pressed && { backgroundColor: color.deep }]}
          >
            <Icon size={20} color={color.soft} />
            <Text style={s.itemText}>{label}</Text>
            <ChevronRight size={18} color={color.faint} />
          </Pressable>
        ))}
      </View>

      <View style={s.socials}>
        {SOCIALS.map((social) => (
          <Pressable
            key={social.key}
            accessibilityRole="link"
            onPress={() => openUrl(social.url)}
            style={({ pressed }) => [s.social, pressed && { opacity: 0.8 }]}
          >
            <Text style={s.socialText}>{social.label}</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  guest: {
    marginTop: 18,
    padding: 20,
    alignItems: "center",
    borderRadius: radius.xl,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: color.deep,
    alignItems: "center",
    justifyContent: "center",
  },
  guestName: { fontFamily: font.displayHeavy, fontSize: 24, color: color.ink, marginTop: 10 },
  list: {
    marginTop: 16,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    overflow: "hidden",
  },
  item: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, height: 56 },
  itemLine: { borderTopWidth: 1, borderTopColor: color.line },
  itemText: { flex: 1, fontFamily: font.bodySemi, fontSize: 15, color: color.ink },
  socials: { flexDirection: "row", gap: 8, marginTop: 16 },
  social: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: "center",
    justifyContent: "center",
  },
  socialText: { fontFamily: font.bodySemi, fontSize: 13, color: color.soft },
});
