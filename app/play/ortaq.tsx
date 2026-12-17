import { Smartphone, User } from "lucide-react-native";
import { ruleText } from "../../src/games/shared/soloRating";
import { useState } from "react";
import { useGameData } from "../../src/data/gameData";
import { OrtaqSolo, OrtaqVersus, SIDE, type OrtaqSettings } from "../../src/games/ortaq/Game";
import { ERAS, LEVELS, ROUNDS, TARGETS } from "../../src/games/ortaq/logic";
import { ModeScreen, NameFields, SetupScreen } from "../../src/games/shared/kit";
import { getPref, setPref } from "../../src/lib/prefs";
import { color } from "../../src/theme";
import { useStartMode } from "../../src/games/shared/startMode";

/** Ortaq oyunçu: "Tək oyunçu" or "Eyni ekran", then the settings (the site's defaults). */

type Settings = OrtaqSettings & { names: { A: string; B: string } };
const KEY = "ortaq:settings";
const DEFAULTS: Settings = { era: "active", difficulty: "normal", target: 5, rounds: 10, names: { A: "", B: "" } };
const IMAGE = require("../../assets/images/game2.webp");

function loadSettings(): Settings {
  const saved = getPref<Partial<Settings>>(KEY, {});
  const target = saved.target === "unlimited" || (Number.isInteger(saved.target) && Number(saved.target) > 0) ? saved.target! : DEFAULTS.target;
  return { ...DEFAULTS, ...saved, target, names: { ...DEFAULTS.names, ...(saved.names ?? {}) } };
}

export default function OrtaqScreen() {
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
        title="Ortaq oyunçu"
        image={IMAGE}
        line="İki klubda və ya klub və ölkədə ortaq olan oyunçunu tap."
        modes={[
          { key: "solo", title: "Tək oyunçu", text: "Sistemin verdiyi cütün ortaq oyunçusunu tap", icon: <User size={24} color={color.accentHi} /> },
          { key: "same", title: "Eyni ekran", text: "Klubunu gizli seç, kartlar birlikdə açılsın", icon: <Smartphone size={24} color={color.accentHi} /> },
        ]}
        onPick={setMode}
      />
    );
  }

  if (playing && gameData.status === "ready") {
    return mode === "solo" ? (
      <OrtaqSolo key={playing} data={gameData.data} settings={settings} onSettings={() => setPlaying(0)} />
    ) : (
      <OrtaqVersus key={playing} data={gameData.data} settings={settings} names={names} onSettings={() => setPlaying(0)} />
    );
  }

  const solo = mode === "solo";
  return (
    <SetupScreen
      title={solo ? "Ortaq oyunçu · Tək" : "Ortaq oyunçu · Eyni ekran"}
      image={IMAGE}
      line={
        solo
          ? "Sistem bir klub və bir klub və ya ölkə verir. Hər ikisində oynamış oyunçunu tap."
          : "Hər oyunçu gizli olaraq klub və ya ölkə seçir. Kartlar birlikdə açılır, ortaq oyunçunu birinci tapan +1 xal alır, hər 2 səhvə −1."
      }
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
        { label: "Oyunçular", choices: ERAS, value: settings.era, onChange: (era: Settings["era"]) => change({ era }) },
        ...(solo
          ? [
              { label: "Çətinlik", choices: LEVELS, value: settings.difficulty, onChange: (difficulty: Settings["difficulty"]) => change({ difficulty }) },
              { label: "Sual sayı", choices: ROUNDS, value: settings.rounds, onChange: (rounds: number) => change({ rounds }) },
            ]
          : [{ label: "Neçə xala qədər", choices: TARGETS, value: TARGETS.some((t) => t.key === settings.target) ? settings.target : 5, onChange: (target: Settings["target"]) => change({ target }) }]),
      ]}
      hint={solo ? ruleText(settings.difficulty) : "Ortaq oyunçunu birinci tapan +1 xal alır"}
      dataState={gameData}
      onStart={() => setPlaying((n) => n + 1)}
      onBack={backFromSetup}
    />
  );
}
