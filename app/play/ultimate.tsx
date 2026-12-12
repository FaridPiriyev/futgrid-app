import { useState } from "react";
import { useGameData } from "../../src/data/gameData";
import { SetupScreen } from "../../src/games/shared/kit";
import { UltimateGame } from "../../src/games/ultimate/Game";
import { getPref, setPref } from "../../src/lib/prefs";

/** Ultimate 11: formation and level (the site's defaults: 4-3-3, Normal), then 11 rounds. */

type Settings = { formation: "4-3-3" | "4-4-2" | "3-5-2"; difficulty: "easy" | "normal" | "hard" };
const KEY = "ultimate:settings";
const DEFAULTS: Settings = { formation: "4-3-3", difficulty: "normal" };
const FORMATIONS = (["4-3-3", "4-4-2", "3-5-2"] as const).map((v) => ({ key: v, label: v }));
const LEVELS = [
  { key: "easy" as const, label: "Asan", sub: "dünya nəhəngləri" },
  { key: "normal" as const, label: "Normal", sub: "tanınmış klublar" },
  { key: "hard" as const, label: "Çətin", sub: "bütün klublar" },
];

function load(): Settings {
  const { formation, difficulty } = getPref<Partial<Settings>>(KEY, {});
  return {
    formation: formation && ["4-3-3", "4-4-2", "3-5-2"].includes(formation) ? formation : DEFAULTS.formation,
    difficulty: difficulty && ["easy", "normal", "hard"].includes(difficulty) ? difficulty : DEFAULTS.difficulty,
  };
}

export default function UltimateScreen() {
  const gameData = useGameData();
  const [settings, setSettings] = useState<Settings>(load);
  const [game, setGame] = useState(0);
  const change = (next: Partial<Settings>) => {
    const value = { ...settings, ...next };
    setSettings(value);
    setPref(KEY, value);
  };

  if (game && gameData.status === "ready") {
    return (
      <UltimateGame
        key={game}
        data={gameData.data}
        formation={settings.formation}
        difficulty={settings.difficulty}
        onAgain={() => setGame((g) => g + 1)}
        onSettings={() => setGame(0)}
      />
    );
  }

  return (
    <SetupScreen
      whistle
      title="Ultimate 11"
      image={require("../../assets/images/game15.webp")}
      line="11 raund. Hər raundda KOMANDA və DÖVR barabanı fırlanır, o komandada o illərdə oynamış futbolçulardan birini heyətinə götürürsən."
      sections={[
        { label: "Sxem", choices: FORMATIONS, value: settings.formation, onChange: (formation: Settings["formation"]) => change({ formation }) },
        { label: "Çətinlik", choices: LEVELS, value: settings.difficulty, onChange: (difficulty: Settings["difficulty"]) => change({ difficulty }) },
      ]}
      hint="Reytinqlər gizlidir — yalnız sonda açılır. Əfsanəvi komandalar da düşür: 2005 Milan, 2002 Braziliya, 2009 Barselona..."
      dataState={gameData}
      onStart={() => setGame((g) => g + 1)}
    />
  );
}
