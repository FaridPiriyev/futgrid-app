import { router, useLocalSearchParams } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LEGAL } from "../../src/legal";
import { caps } from "../../src/lib/text";
import { color, font } from "../../src/theme";

/** Privacy policy, terms and about: all inside the app. */
export default function LegalPage() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const insets = useSafeAreaInsets();
  const page = LEGAL[doc as keyof typeof LEGAL] ?? LEGAL.about;
  const back = () => (router.canGoBack() ? router.back() : router.replace("/"));

  return (
    <View style={s.screen}>
      <View style={[s.top, { paddingTop: insets.top + 8 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Geri" hitSlop={10} onPress={back} style={s.back}>
          <ChevronLeft size={22} color={color.ink} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 40 }]} showsVerticalScrollIndicator={false}>
        <Text style={s.title}>{caps(page.title)}</Text>
        {page.updated ? <Text style={s.updated}>Son yenilənmə: {page.updated}</Text> : null}
        {page.sections.map((section) => (
          <View key={section.heading} style={{ marginTop: 22 }}>
            <Text style={s.heading}>{section.heading}</Text>
            <Text style={s.text}>{section.text}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.page },
  top: { paddingHorizontal: 16, paddingBottom: 8 },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  content: { paddingHorizontal: 20, paddingTop: 8 },
  title: { fontFamily: font.displayHeavy, fontSize: 38, lineHeight: 40, color: color.ink },
  updated: { fontFamily: font.body, fontSize: 13, color: color.faint, marginTop: 6 },
  heading: { fontFamily: font.displayHeavy, fontSize: 21, color: color.ink },
  text: { fontFamily: font.body, fontSize: 15, lineHeight: 23, color: color.soft, marginTop: 6 },
});
