import { useState } from "react";
import { ruleText } from "../../src/games/shared/soloRating";
import { useGameData } from "../../src/data/gameData";
import { PyramidGame, loadPyramidBest } from "../../src/games/pyramid/Game";
import { DIFFICULTIES, TIMES, type Difficulty } from "../../src/games/pyramid/logic";
import { SetupScreen } from "../../src/games/shared/kit";
import { getPref, setPref } from "../../src/lib/prefs";

/** Piramida: level and time per level, remembered like on the site (easy, 30 s by default). */

type Settings = { difficulty: Difficulty; seconds: number };
const KEY = "piramida:settings";
const DEFAULTS: Settings = { difficulty: "easy", seconds: 30 };

function loadSettings(): Settings {
  const saved = getPref<Partial<Settings>>(KEY, {});
  return {
    difficulty: DIFFICULTIES.some((d) => d.key === saved.difficulty) ? (saved.difficulty as Difficulty) : DEFAULTS.difficulty,
    seconds: TIMES.some((t) => t.key === saved.seconds) ? (saved.seconds as number) : DEFAULTS.seconds,
  };
}

export default function PiramidaScreen() {
  const gameData = useGameData();
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [playing, setPlaying] = useState(0);
  const change = (next: Partial<Settings>) => {
    const value = { ...settings, ...next };
    setSettings(value);
    setPref(KEY, value);
  };

  if (playing && gameData.status === "ready") {
    return <PyramidGame key={playing} data={gameData.data} difficulty={settings.difficulty} seconds={settings.seconds} onSettings={() => setPlaying(0)} />;
  }

  return (
    <SetupScreen
      whistle
      title="Piramida"
      image={require("../../assets/images/game10.webp")}
      line="Piramida aşağıdan yuxarı qurulur: 5, 4, 3, 2, 1 futbolçu. Hər səviyyədə iki şərt var, məsələn Liverpool × İngiltərə."
      record={{ label: "Rekord", value: `${loadPyramidBest(settings.difficulty, settings.seconds)} / 15` }}
      sections={[
        { label: "Çətinlik", choices: DIFFICULTIES, value: settings.difficulty, onChange: (difficulty: Difficulty) => change({ difficulty }) },
        { label: "Səviyyə vaxtı", choices: TIMES, value: settings.seconds, onChange: (seconds: number) => change({ seconds }) },
      ]}
      hint={`Səhv cavab vaxtdan 3 saniyə aparır · ${ruleText(settings.difficulty)}`}
      dataState={gameData}
      onStart={() => setPlaying((n) => n + 1)}
    />
  );
}
