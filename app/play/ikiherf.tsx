import { Bot, Smartphone } from "lucide-react-native";
import { useState } from "react";
import { useGameData } from "../../src/data/gameData";
import { BotLettersGame, DuelLettersGame, SIDE, loadLettersBest } from "../../src/games/twoLetters/Game";
import { DIFFICULTIES, ROUNDS, SOLO_TIMES, TARGETS, TURN_TIMES, type Difficulty } from "../../src/games/twoLetters/logic";
import { ModeScreen, NameFields, SetupScreen } from "../../src/games/shared/kit";
import { getPref, setPref } from "../../src/lib/prefs";
import { color } from "../../src/theme";
import { useStartMode } from "../../src/games/shared/startMode";

/** İki hərf: "Botla" or "Eyni ekran", then the settings (the site's defaults), then the game. */

type Settings = { names: { A: string; B: string }; seconds: number; target: number; difficulty: Difficulty; soloSeconds: number; rounds: number };
const KEY = "ikiherf:settings";
const DEFAULTS: Settings = { names: { A: "", B: "" }, seconds: 15, target: 5, difficulty: "normal", soloSeconds: 45, rounds: 5 };
const IMAGE = require("../../assets/images/game12.webp");

function loadSettings(): Settings {
  const saved = getPref<Partial<Settings>>(KEY, {});
  return { ...DEFAULTS, ...saved, names: { ...DEFAULTS.names, ...(saved.names ?? {}) } };
}

export default function IkiHerfScreen() {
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
        title="İki hərf"
        image={IMAGE}
        line="İki hərf seçilir. Adında hər iki hərf olan futbolçuları tap, vaxt bitməmiş."
        modes={[
          { key: "solo", title: "Botla", text: "Bir hərfi sən, birini bot seçir. Vaxt bitənə qədər bacardığın qədər futbolçu yaz.", icon: <Bot size={24} color={color.accentHi} /> },
          { key: "same", title: "Eyni ekran", text: "İki nəfər, bir telefon. Növbə ilə futbolçu yazın, vaxtı bitən raundu uduzur.", icon: <Smartphone size={24} color={color.accentHi} /> },
        ]}
        onPick={setMode}
      />
    );
  }

  if (playing && gameData.status === "ready") {
    return mode === "solo" ? (
      <BotLettersGame
        key={playing}
        data={gameData.data}
        difficulty={settings.difficulty}
        seconds={settings.soloSeconds}
        rounds={settings.rounds}
        name={names.A}
        onSettings={() => setPlaying(0)}
      />
    ) : (
      <DuelLettersGame
        key={playing}
        data={gameData.data}
        difficulty={settings.difficulty}
        seconds={settings.seconds}
        target={settings.target}
        names={names}
        onSettings={() => setPlaying(0)}
      />
    );
  }

  const solo = mode === "solo";
  return (
    <SetupScreen
      whistle
      title={solo ? "İki hərf · Botla" : "İki hərf · Eyni ekran"}
      image={IMAGE}
      line={
        solo
          ? "Hər raundda bir hərfi sən seçirsən, digərini bot təsadüfi verir. Soyadı yazmaq kifayətdir, təklif çıxmayacaq."
          : "Hər oyunçu bir hərf seçir. Sonra növbə ilə adında hər iki hərf olan futbolçu yazırsınız."
      }
      record={solo ? { label: "Rekord", value: String(loadLettersBest(settings.difficulty, settings.soloSeconds, settings.rounds)) } : null}
      top={
        <NameFields
          names={solo ? [settings.names.A] : [settings.names.A, settings.names.B]}
          tints={[SIDE.A.solid, SIDE.B.solid]}
          onChange={(i, value) => change({ names: { ...settings.names, [i === 0 ? "A" : "B"]: value } })}
        />
      }
      sections={[
        { label: "Çətinlik", choices: DIFFICULTIES, value: settings.difficulty, onChange: (difficulty: Difficulty) => change({ difficulty }) },
        ...(solo
          ? [
              { label: "Raund vaxtı", choices: SOLO_TIMES, value: settings.soloSeconds, onChange: (soloSeconds: number) => change({ soloSeconds }) },
              { label: "Raund sayı", choices: ROUNDS, value: settings.rounds, onChange: (rounds: number) => change({ rounds }) },
            ]
          : [
              { label: "Növbə vaxtı", choices: TURN_TIMES, value: settings.seconds, onChange: (seconds: number) => change({ seconds }) },
              { label: "Qələbə xalı", choices: TARGETS, value: settings.target, onChange: (target: number) => change({ target }) },
            ]),
      ]}
      hint="Səhv cavab vaxtdan 3 saniyə aparır"
      dataState={gameData}
      onStart={() => setPlaying((n) => n + 1)}
      onBack={backFromSetup}
    />
  );
}
