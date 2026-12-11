import { useState } from "react";
import { useGameData } from "../../src/data/gameData";
import { CareerGame, loadCareerBest } from "../../src/games/career/Game";
import { DIFFICULTIES, type Difficulty } from "../../src/games/career/logic";
import { SetupScreen } from "../../src/games/shared/kit";
import { RUN_FOR_POINT } from "../../src/games/higherLower/Game";
import { getPref, setPref } from "../../src/lib/prefs";

/** Karyera yolu: the level first (remembered like on the site), then 10 rounds. */

const KEY = "karyera:difficulty";

function loadLevel(): Difficulty {
  const saved = getPref<string>(KEY, "normal");
  return DIFFICULTIES.some((d) => d.key === saved) ? (saved as Difficulty) : "normal";
}

export default function KaryeraScreen() {
  const gameData = useGameData();
  const [difficulty, setDifficulty] = useState<Difficulty>(loadLevel);
  const [playing, setPlaying] = useState(0);

  if (playing && gameData.status === "ready") {
    return <CareerGame key={playing} data={gameData.data} difficulty={difficulty} onSettings={() => setPlaying(0)} />;
  }

  const best = loadCareerBest(difficulty);
  return (
    <SetupScreen
      title="Karyera yolu"
      image={require("../../assets/images/game6.webp")}
      line="Klubların ardıcıllığına bax və bu yolu keçən futbolçunu tap. 10 raund, hər raundda 3 cəhd."
      record={{ label: "Rekord", value: `${best} / 30` }}
      sections={[
        {
          label: "Çətinlik",
          choices: DIFFICULTIES,
          value: difficulty,
          onChange: (value: Difficulty) => {
            setDifficulty(value);
            setPref(KEY, value);
          },
        },
      ]}
      hint={`İpucusuz cavab 3 xal, hər ipucu 1 xal azaldır · Ardıcıl ${RUN_FOR_POINT[difficulty]} düzgün cavab +1 reytinq`}
      dataState={gameData}
      onStart={() => setPlaying((n) => n + 1)}
    />
  );
}
