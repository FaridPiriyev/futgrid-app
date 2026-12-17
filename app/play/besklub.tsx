import { useState } from "react";
import { ruleText } from "../../src/games/shared/soloRating";
import { useGameData } from "../../src/data/gameData";
import { FiveClubsGame, loadFiveBest } from "../../src/games/fiveClubs/Game";
import { DIFFICULTIES, TIMES, type Difficulty } from "../../src/games/fiveClubs/logic";
import { SetupScreen } from "../../src/games/shared/kit";
import { getPref, setPref } from "../../src/lib/prefs";

/** 5 klub: level and time, remembered like on the site (easy, 2 minutes by default). */

type Settings = { difficulty: Difficulty; seconds: number };
const KEY = "besklub:settings";
const DEFAULTS: Settings = { difficulty: "easy", seconds: 120 };

function loadSettings(): Settings {
  const saved = getPref<Partial<Settings>>(KEY, {});
  return {
    difficulty: DIFFICULTIES.some((d) => d.key === saved.difficulty) ? (saved.difficulty as Difficulty) : DEFAULTS.difficulty,
    seconds: TIMES.some((t) => t.key === saved.seconds) ? (saved.seconds as number) : DEFAULTS.seconds,
  };
}

export default function BesKlubScreen() {
  const gameData = useGameData();
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [playing, setPlaying] = useState(0);

  const change = (next: Partial<Settings>) => {
    const value = { ...settings, ...next };
    setSettings(value);
    setPref(KEY, value);
  };

  if (playing && gameData.status === "ready") {
    return (
      <FiveClubsGame
        key={playing}
        data={gameData.data}
        difficulty={settings.difficulty}
        seconds={settings.seconds}
        onSettings={() => setPlaying(0)}
      />
    );
  }

  return (
    <SetupScreen
      whistle
      title="5 klub"
      image={require("../../assets/images/game8.webp")}
      line="5 klub gəlir. Ortaq klubları seç və onların hamısında oynamış futbolçunu yaz: 2 klub 2 xal, 3 klub 3 xal."
      record={{ label: "Rekord", value: `${loadFiveBest(settings.difficulty, settings.seconds)} xal` }}
      sections={[
        { label: "Çətinlik", choices: DIFFICULTIES, value: settings.difficulty, onChange: (difficulty: Difficulty) => change({ difficulty }) },
        { label: "Vaxt", choices: TIMES, value: settings.seconds, onChange: (seconds: number) => change({ seconds }) },
      ]}
      hint={`Vaxt klublar dayananda başlayır · ${ruleText(settings.difficulty)}`}
      dataState={gameData}
      onStart={() => setPlaying((n) => n + 1)}
    />
  );
}
