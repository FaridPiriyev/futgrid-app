import { Smartphone, User } from "lucide-react-native";
import { useState } from "react";
import { useGameData } from "../../src/data/gameData";
import { ChipToggles, ModeScreen, NameFields, SetupScreen } from "../../src/games/shared/kit";
import { X0XMatch, X0XSolo } from "../../src/games/x0x/Game";
import { CATEGORY_TYPES, DIFFICULTIES, STEALS, TIMERS, type Categories, type Difficulty, type Steals } from "../../src/games/x0x/logic";
import { getPref, setPref } from "../../src/lib/prefs";
import { color } from "../../src/theme";
import { useStartMode } from "../../src/games/shared/startMode";

/** Futbol X0X: "Tək oyunçu" or "Eyni ekran", then the settings (the site's defaults). */

type Settings = {
  difficulty: Difficulty;
  categories: Categories;
  multipleChoice: boolean;
  steals: Steals;
  timer: number;
  names: { X: string; O: string };
};
const KEY = "x0x:settings";
const DEFAULTS: Settings = {
  difficulty: "normal",
  categories: { club: true, country: true, trophy: true, coach: true },
  multipleChoice: false,
  steals: "none",
  timer: 60,
  names: { X: "", O: "" },
};
const IMAGE = require("../../assets/images/game1.webp");

function loadSettings(): Settings {
  const saved = getPref<Partial<Settings>>(KEY, {});
  return {
    ...DEFAULTS,
    ...saved,
    categories: { ...DEFAULTS.categories, ...(saved.categories ?? {}), club: true },
    names: { ...DEFAULTS.names, ...(saved.names ?? {}) },
  };
}

export default function X0XScreen() {
  const gameData = useGameData();
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [mode, setMode, backFromSetup] = useStartMode();
  const [playing, setPlaying] = useState(0);
  const change = (next: Partial<Settings>) => {
    const value = { ...settings, ...next };
    setSettings(value);
    setPref(KEY, value);
  };

  if (!mode) {
    return (
      <ModeScreen
        title="Futbol X0X"
        image={IMAGE}
        line="Sətir və sütunun ikisinə də uyğun futbolçunu tap: klub, ölkə, kubok, məşqçi."
        modes={[
          { key: "solo", title: "Tək oyunçu", text: "Günün cədvəlini 9 cəhdlə doldur. Təsadüfi cədvəl reytinqə yazılır.", icon: <User size={24} color={color.accentHi} /> },
          { key: "same", title: "Eyni ekran", text: "Dostunla bir telefonda X və 0. Üç xananı bir xətdə tutan qalib.", icon: <Smartphone size={24} color={color.accentHi} /> },
        ]}
        onPick={setMode}
      />
    );
  }

  if (playing && gameData.status === "ready") {
    return mode === "solo" ? (
      <X0XSolo key={playing} data={gameData.data} settings={settings} onSettings={() => setPlaying(0)} />
    ) : (
      <X0XMatch key={playing} data={gameData.data} settings={settings} onSettings={() => setPlaying(0)} />
    );
  }

  const same = mode === "same";
  return (
    <SetupScreen
      title={same ? "X0X · Eyni ekran" : "X0X · Tək oyunçu"}
      image={IMAGE}
      line={same ? "İki oyunçu, bir telefon. Növbə ilə xana seçin və uyğun futbolçunu yazın." : "9 cəhdlə cədvəli doldur. Az adamın tapdığı xanalar daha çox nadirlik xalı verir."}
      top={
        same ? (
          <NameFields
            names={[settings.names.X, settings.names.O]}
            tints={[color.accent, color.gold]}
            onChange={(i, value) => change({ names: { ...settings.names, [i === 0 ? "X" : "O"]: value } })}
          />
        ) : null
      }
      sections={[
        { label: "Çətinlik", choices: DIFFICULTIES, value: settings.difficulty, onChange: (difficulty: Difficulty) => change({ difficulty }) },
        ...(same
          ? [
              { label: "Oğurlama", choices: STEALS, value: settings.steals, onChange: (steals: Steals) => change({ steals }) },
              { label: "Növbə vaxtı", choices: TIMERS, value: settings.timer, onChange: (timer: number) => change({ timer }) },
            ]
          : []),
      ]}
      bottom={
        <ChipToggles
          label="Kateqoriyalar"
          items={CATEGORY_TYPES}
          value={settings.categories}
          onToggle={(key) => change({ categories: { ...settings.categories, [key]: !settings.categories[key] } })}
        />
      }
      toggles={[
        { label: "Çoxseçimli", sub: "Cavabı 4 variantdan seç", value: settings.multipleChoice, onChange: (multipleChoice) => change({ multipleChoice }) },
      ]}
      hint={same ? "Oğurlama: rəqibin xanasına başqa düzgün futbolçu yazıb onu almaq" : "Günün cədvəli saytdakı ilə eynidir"}
      dataState={gameData}
      onStart={() => setPlaying((n) => n + 1)}
      onBack={backFromSetup}
    />
  );
}
