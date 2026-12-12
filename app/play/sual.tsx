import { Bot, Smartphone } from "lucide-react-native";
import { useState } from "react";
import { useGameData } from "../../src/data/gameData";
import { ModeScreen, NameFields, SetupScreen } from "../../src/games/shared/kit";
import { SIDE, SualDuo, SualSolo, loadSualBest, type SualSettings } from "../../src/games/sual/Game";
import { ERAS, LEVELS, LIMITS } from "../../src/games/sual/logic";
import { getPref, setPref } from "../../src/lib/prefs";
import { color } from "../../src/theme";
import { useStartMode } from "../../src/games/shared/startMode";

/** 20 sual: "Botla" or "Eyni ekran", then the settings (the site's defaults). */

type Settings = SualSettings & { names: { A: string; B: string } };
const KEY = "sual:settings";
const DEFAULTS: Settings = { names: { A: "", B: "" }, difficulty: "normal", era: "all", maxQuestions: 20 };
const IMAGE = require("../../assets/images/game13.webp");

function loadSettings(): Settings {
  const saved = getPref<Partial<Settings>>(KEY, {});
  return { ...DEFAULTS, ...saved, names: { ...DEFAULTS.names, ...(saved.names ?? {}) } };
}

export default function SualScreen() {
  const gameData = useGameData();
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [mode, setMode, backFromSetup] = useStartMode();
  const [playing, setPlaying] = useState(0);
  const change = (next: Partial<Settings>) => {
    const value = { ...settings, ...next };
    setSettings(value);
    setPref(KEY, value);
  };
  const names = { A: settings.names.A.trim() || "Oyunçu 1", B: settings.names.B.trim() || "Oyunçu 2" };

  if (!mode) {
    return (
      <ModeScreen
        title="20 sual"
        image={IMAGE}
        line="Gizli futbolçunu bəli/xeyr sualları ilə tap: “Hücumçudur?”, “Premyer Liqada oynayıb?”"
        modes={[
          { key: "solo", title: "Botla", text: "Bot futbolçu tutur, sən suallarla tapırsan.", icon: <Bot size={24} color={color.accentHi} /> },
          { key: "same", title: "Eyni ekran", text: "Hərə bir futbolçu tutur, daha az sualla tapan qalibdir.", icon: <Smartphone size={24} color={color.accentHi} /> },
        ]}
        onPick={setMode}
      />
    );
  }

  if (playing && gameData.status === "ready") {
    return mode === "solo" ? (
      <SualSolo key={playing} data={gameData.data} settings={settings} onSettings={() => setPlaying(0)} />
    ) : (
      <SualDuo key={playing} data={gameData.data} settings={settings} names={names} onSettings={() => setPlaying(0)} />
    );
  }

  const solo = mode === "solo";
  return (
    <SetupScreen
      whistle
      title={solo ? "20 sual · Botla" : "20 sual · Eyni ekran"}
      image={IMAGE}
      line={
        solo
          ? "Bot gizli bir futbolçu tutur. Suallar ver, cavabı dərhal gəlsin. Futbolçunu ən az sualla tap."
          : "Hər oyunçu rəqibi üçün gizli futbolçu seçir. Növbə ilə sual verirsiniz, cavabları sistem verir."
      }
      record={solo ? { label: "Rekord", value: loadSualBest(settings) ? `${loadSualBest(settings)} sual` : "—" } : null}
      top={
        solo ? null : (
          <NameFields
            names={[settings.names.A, settings.names.B]}
            tints={[SIDE.A.solid, SIDE.B.solid]}
            onChange={(i, value) => change({ names: { ...settings.names, [i === 0 ? "A" : "B"]: value } })}
          />
        )
      }
      sections={[
        { label: "Çətinlik", choices: LEVELS, value: settings.difficulty, onChange: (difficulty: Settings["difficulty"]) => change({ difficulty }) },
        { label: "Dövr", choices: ERAS, value: settings.era, onChange: (era: Settings["era"]) => change({ era }) },
        { label: "Sual limiti", choices: LIMITS, value: settings.maxQuestions, onChange: (maxQuestions: number) => change({ maxQuestions }) },
      ]}
      hint="Səhv təxmin də 1 sual sayılır · Məlumatı olmayan sual sayılmır"
      dataState={gameData}
      onStart={() => setPlaying((n) => n + 1)}
      onBack={backFromSetup}
    />
  );
}
