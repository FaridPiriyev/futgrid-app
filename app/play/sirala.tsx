import { useState } from "react";
import { ruleText } from "../../src/games/shared/soloRating";
import { useGameData } from "../../src/data/gameData";
import { ClubOrderGame, loadOrderBest } from "../../src/games/clubOrder/Game";
import { DIFFICULTIES, LIVES, type Difficulty } from "../../src/games/career/logic";
import { SetupScreen } from "../../src/games/shared/kit";
import { getPref, setPref } from "../../src/lib/prefs";

/** Klubları sırala: level, mistakes allowed and years under the boxes, as on the site. */

type Settings = { difficulty: Difficulty; lives: number; showYears: boolean };
const KEY = "sirala:settings";
const DEFAULTS: Settings = { difficulty: "easy", lives: 3, showYears: true };

function loadSettings(): Settings {
  const saved = getPref<Partial<Settings>>(KEY, {});
  return {
    difficulty: DIFFICULTIES.some((d) => d.key === saved.difficulty) ? (saved.difficulty as Difficulty) : DEFAULTS.difficulty,
    lives: LIVES.some((l) => l.key === saved.lives) ? (saved.lives as number) : DEFAULTS.lives,
    showYears: typeof saved.showYears === "boolean" ? saved.showYears : DEFAULTS.showYears,
  };
}

export default function SiralaScreen() {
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
      <ClubOrderGame
        key={playing}
        data={gameData.data}
        difficulty={settings.difficulty}
        lives={settings.lives}
        showYears={settings.showYears}
        onSettings={() => setPlaying(0)}
      />
    );
  }

  return (
    <SetupScreen
      whistle
      title="Klubları sırala"
      image={require("../../assets/images/game9.webp")}
      line="Futbolçu gəlir, qutular onun klublarının sayı qədərdir. Qutuya toxun və o sıradakı klubu yaz."
      record={{ label: "Rekord", value: String(loadOrderBest(settings.difficulty)) }}
      sections={[
        { label: "Çətinlik", choices: DIFFICULTIES, value: settings.difficulty, onChange: (difficulty: Difficulty) => change({ difficulty }) },
        { label: "Səhv haqqı", choices: LIVES, value: settings.lives, onChange: (lives: number) => change({ lives }) },
      ]}
      toggle={{
        label: "İllər görünsün",
        sub: "Hər qutunun altında klubda oynadığı illər",
        value: settings.showYears,
        onChange: (showYears) => change({ showYears }),
      }}
      hint={`10 futbolçu, hər düzgün klub 1 xal · ${ruleText(settings.difficulty)}`}
      dataState={gameData}
      onStart={() => setPlaying((n) => n + 1)}
    />
  );
}
