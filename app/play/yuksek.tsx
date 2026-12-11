import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useGameData } from "../../src/data/gameData";
import { CompareGame, LineGame, RUN_FOR_POINT, loadBest } from "../../src/games/higherLower/Game";
import { DIFFICULTIES, MODES, type Difficulty, type Mode } from "../../src/games/higherLower/logic";
import { getPref, setPref } from "../../src/lib/prefs";
import { color, font } from "../../src/theme";
import { Button, tap } from "../../src/ui/kit";

/**
 * Yüksək yoxsa Aşağı?: settings first (mode and difficulty, remembered like on the site), then the
 * game. "İki oyunçu" is ranked when the server answers; "Rəqəmlə" is practice, as on the site.
 */

type Settings = { mode: Mode; difficulty: Difficulty };
const KEY = "yuksek:settings";
const DEFAULTS: Settings = { mode: "compare", difficulty: "normal" };

function loadSettings(): Settings {
  const saved = getPref<Partial<Settings>>(KEY, {});
  return {
    mode: MODES.some((m) => m.key === saved.mode) ? (saved.mode as Mode) : DEFAULTS.mode,
    difficulty: DIFFICULTIES.some((d) => d.key === saved.difficulty) ? (saved.difficulty as Difficulty) : DEFAULTS.difficulty,
  };
}

export default function YuksekScreen() {
  const insets = useSafeAreaInsets();
  const gameData = useGameData();
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [playing, setPlaying] = useState(0);

  const change = (next: Partial<Settings>) => {
    tap();
    const value = { ...settings, ...next };
    setSettings(value);
    setPref(KEY, value);
  };

  if (playing && gameData.status === "ready") {
    const Game = settings.mode === "line" ? LineGame : CompareGame;
    return <Game key={playing} data={gameData.data} difficulty={settings.difficulty} onSettings={() => setPlaying(0)} />;
  }

  const best = loadBest(settings.difficulty, settings.mode === "line");

  return (
    <View style={s.screen}>
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Geri"
          hitSlop={10}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          style={s.back}
        >
          <ChevronLeft size={24} color={color.ink} />
        </Pressable>
        <Text style={s.title} accessibilityRole="header">
          Yüksək yoxsa Aşağı?
        </Text>
      </View>

      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <View style={s.hero}>
          <Image source={require("../../assets/images/game4.webp")} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
          <View style={s.heroShade} />
          <View style={s.heroText}>
            <Text style={s.heroLine}>İki futbolçudan kimin bazar dəyəri yüksəkdir? Seriyanı uzat.</Text>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={s.heroSmall}>Rekord</Text>
              <Text style={s.heroBest}>{best}</Text>
            </View>
          </View>
        </View>

        <Text style={s.label}>REJİM</Text>
        <View style={{ gap: 8 }} accessibilityRole="radiogroup">
          {MODES.map((m) => {
            const on = m.key === settings.mode;
            return (
              <Pressable
                key={m.key}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => change({ mode: m.key })}
                style={[s.option, on && s.optionOn]}
              >
                <View style={[s.radio, on && { borderColor: color.accentHi }]}>{on ? <View style={s.radioDot} /> : null}</View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={s.optionTitle}>{m.label}</Text>
                  <Text style={s.optionSub}>{m.sub}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <Text style={[s.label, { marginTop: 18 }]}>ÇƏTİNLİK</Text>
        <View style={s.levels} accessibilityRole="radiogroup">
          {DIFFICULTIES.map((d) => {
            const on = d.key === settings.difficulty;
            return (
              <Pressable
                key={d.key}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => change({ difficulty: d.key })}
                style={[s.level, on && s.optionOn]}
              >
                <Text style={s.levelTitle}>{d.label}</Text>
                <Text style={s.optionSub}>{d.sub}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View style={[s.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Text style={s.hint}>
          {settings.mode === "compare"
            ? `Ardıcıl ${RUN_FOR_POINT[settings.difficulty]} düzgün cavab +1 reytinq verir`
            : "Məşq rejimi: reytinqə yazılmır, rekordun saxlanır"}
        </Text>
        {gameData.status === "error" ? (
          <Button title="Oyunçular yüklənmədi. Yenidən cəhd et" kind="ghost" onPress={gameData.retry} />
        ) : (
          <Pressable
            accessibilityRole="button"
            disabled={gameData.status !== "ready"}
            onPress={() => {
              tap();
              setPlaying((n) => n + 1);
            }}
            style={({ pressed }) => [s.start, pressed && { opacity: 0.85 }, gameData.status !== "ready" && { opacity: 0.6 }]}
          >
            {gameData.status === "ready" ? <Text style={s.startText}>BAŞLA</Text> : <ActivityIndicator color={color.ink} />}
          </Pressable>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.page },
  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingBottom: 4 },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, fontFamily: font.displayHeavy, fontSize: 22, color: color.ink },
  body: { paddingHorizontal: 16, paddingBottom: 24 },

  hero: { marginTop: 10, height: 150, borderRadius: 22, overflow: "hidden", backgroundColor: color.deep },
  heroShade: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(5,6,10,0.45)" },
  heroText: { position: "absolute", left: 16, right: 16, bottom: 12, flexDirection: "row", alignItems: "flex-end", gap: 12 },
  heroLine: { flex: 1, fontFamily: font.body, fontSize: 13, lineHeight: 18, color: "#d6dcec" },
  heroSmall: { fontFamily: font.body, fontSize: 11, color: color.muted },
  heroBest: { fontFamily: font.num, fontSize: 22, color: color.goldHi },

  label: { marginTop: 20, marginBottom: 10, fontFamily: font.bodySemi, fontSize: 12, letterSpacing: 1.5, color: color.faint },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    backgroundColor: "#0e1320",
  },
  optionOn: { borderColor: "rgba(61,107,255,0.6)", backgroundColor: "#101a33" },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: "#39425a", alignItems: "center", justifyContent: "center" },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: color.accentHi },
  optionTitle: { fontFamily: font.display, fontSize: 18, color: color.ink },
  optionSub: { fontFamily: font.body, fontSize: 12, color: "#8f9ab8" },
  levels: { flexDirection: "row", gap: 8 },
  level: {
    flex: 1,
    height: 64,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    backgroundColor: "#0e1320",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  levelTitle: { fontFamily: font.display, fontSize: 17, color: color.ink },

  footer: { paddingHorizontal: 16, paddingTop: 10, gap: 10 },
  hint: { textAlign: "center", fontFamily: font.body, fontSize: 12, color: "#8f9ab8" },
  start: { height: 56, borderRadius: 16, backgroundColor: color.accent, alignItems: "center", justifyContent: "center" },
  startText: { fontFamily: font.displayHeavy, fontSize: 19, letterSpacing: 0.5, color: color.ink },
});
