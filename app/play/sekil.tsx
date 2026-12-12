import { Smartphone, User } from "lucide-react-native";
import { useState } from "react";
import { useGameData } from "../../src/data/gameData";
import { SIDE, SekilDuo, SekilSolo, loadSekilBest, type SekilSettings } from "../../src/games/sekil/Game";
import { ERAS, GRID_OPTIONS, LEVELS, ROUNDS, SPEEDS, TARGETS } from "../../src/games/sekil/logic";
import { ModeScreen, NameFields, SetupScreen } from "../../src/games/shared/kit";
import { getPref, setPref } from "../../src/lib/prefs";
import { color } from "../../src/theme";
import { useStartMode } from "../../src/games/shared/startMode";

/** Kimdir bu?: "Tək oyunçu" or "Eyni ekran", then the settings (the site's defaults). */

type Settings = SekilSettings & { names: { A: string; B: string } };
const KEY = "sekil:settings";
const DEFAULTS: Settings = { names: { A: "", B: "" }, grid: 16, difficulty: "normal", era: "all", speed: 3, rounds: 5, target: 3 };
const IMAGE = require("../../assets/images/game14.webp");

function loadSettings(): Settings {
  const saved = getPref<Partial<Settings>>(KEY, {});
  return { ...DEFAULTS, ...saved, names: { ...DEFAULTS.names, ...(saved.names ?? {}) } };
}

export default function SekilScreen() {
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
        title="Kimdir bu?"
        image={IMAGE}
        line="Futbolçunun şəkli xanalarla örtülüdür, xanalar bir-bir açılır. Nə qədər tez tanısan, o qədər çox xal."
        modes={[
          { key: "solo", title: "Tək oyunçu", text: "Şəkil xana-xana açılır, tez tap, çox xal al.", icon: <User size={24} color={color.accentHi} /> },
          { key: "same", title: "Eyni ekran", text: "Şəkil açılır, ilk tanıyan düyməsini basır və adı yazır.", icon: <Smartphone size={24} color={color.accentHi} /> },
        ]}
        onPick={setMode}
      />
    );
  }

  if (playing && gameData.status === "ready") {
    return mode === "solo" ? (
      <SekilSolo key={playing} data={gameData.data} settings={settings} onSettings={() => setPlaying(0)} />
    ) : (
      <SekilDuo key={playing} data={gameData.data} settings={settings} names={names} onSettings={() => setPlaying(0)} />
    );
  }

  const solo = mode === "solo";
  return (
    <SetupScreen
      whistle
      title={solo ? "Kimdir bu? · Tək" : "Kimdir bu? · Eyni ekran"}
      image={IMAGE}
      line={
        solo
          ? "Şəkil xanalarla örtülüdür və bir neçə saniyədən bir xana açılır. Səhv cavab bir xana da açır."
          : "Şəkil hər ikiniz üçün eyni vaxtda açılır. Tanıyan düyməsini basır və adı yazır. Səhv cavab verən 4 xana gözləyir."
      }
      record={solo ? { label: "Rekord", value: `${loadSekilBest(settings)} xal` } : null}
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
        { label: "Xana sayı", choices: GRID_OPTIONS, value: settings.grid, onChange: (grid: number) => change({ grid }) },
        { label: "Çətinlik", choices: LEVELS, value: settings.difficulty, onChange: (difficulty: Settings["difficulty"]) => change({ difficulty }) },
        { label: "Dövr", choices: ERAS, value: settings.era, onChange: (era: Settings["era"]) => change({ era }) },
        { label: "Açılma sürəti", choices: SPEEDS, value: settings.speed, onChange: (speed: number) => change({ speed }) },
        solo
          ? { label: "Raund sayı", choices: ROUNDS, value: settings.rounds, onChange: (rounds: number) => change({ rounds }) }
          : { label: "Qələbə üçün", choices: TARGETS, value: settings.target, onChange: (target: number) => change({ target }) },
      ]}
      hint={solo ? "İlk xanada tapsan 16 xal, hər açılan xana 1 xal azaldır" : "Səhv cavab verən 4 xana açılana qədər gözləyir"}
      dataState={gameData}
      onStart={() => setPlaying((n) => n + 1)}
      onBack={backFromSetup}
    />
  );
}
