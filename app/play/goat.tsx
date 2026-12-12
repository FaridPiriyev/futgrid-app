import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useGameData } from "../../src/data/gameData";
import { GoatGame } from "../../src/games/goat/Game";
import { SIZES, roundName } from "../../src/games/goat/logic";
import { SetupScreen } from "../../src/games/shared/kit";
import { getPref, setPref } from "../../src/lib/prefs";
import { caps } from "../../src/lib/text";
import { color, font } from "../../src/theme";

/** Tarixin ən yaxşısı: how many legends (the site's default is 128), then the knock-out. */

const KEY = "goat:size";
const IMAGE = require("../../assets/images/game11.webp");
const OPTIONS = SIZES.map((n) => ({ key: n, label: `${n} oyunçu`, sub: `${n - 1} seçim` }));

function readSize() {
  const n = Number(getPref<number>(KEY, 128));
  return SIZES.includes(n) ? n : 128;
}

export default function GoatScreen() {
  const gameData = useGameData();
  const [size, setSize] = useState(readSize);
  const [game, setGame] = useState(0);

  if (game && gameData.status === "ready") return <GoatGame key={`${game}-${size}`} data={gameData.data} size={size} onSettings={() => setGame(0)} />;

  const steps: string[] = [];
  for (let n = size; n >= 2; n /= 2) steps.push(roundName(n));
  return (
    <SetupScreen
      whistle
      title="Tarixin ən yaxşısı"
      image={IMAGE}
      line="Hər dəfə iki əfsanə qarşılaşır, daha yaxşı hesab etdiyini seç. Qalib növbəti tura keçir, sonda tarixin ən yaxşısı qalır."
      sections={[
        {
          label: "Oyunçu sayı",
          choices: OPTIONS,
          value: size,
          onChange: (n: number) => {
            setSize(n);
            setPref(KEY, n);
          },
        },
      ]}
      bottom={
        <View style={s.steps}>
          {steps.map((step, i) => (
            <View key={step} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              {i > 0 ? <View style={s.dash} /> : null}
              <View style={[s.step, i === steps.length - 1 && { backgroundColor: "#ffd600" }]}>
                <Text style={[s.stepText, i === steps.length - 1 && { color: "#1a1400" }]}>{caps(step)}</Text>
              </View>
            </View>
          ))}
        </View>
      }
      hint="128 ikonik futbolçu, hər turda ikisindən biri"
      dataState={gameData}
      onStart={() => setGame((g) => g + 1)}
    />
  );
}

const s = StyleSheet.create({
  steps: { marginTop: 14, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  dash: { width: 10, height: 1, backgroundColor: color.lineStrong },
  step: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: color.page2 },
  stepText: { fontFamily: font.displayHeavy, fontSize: 12, letterSpacing: 0.6, color: color.muted },
});
