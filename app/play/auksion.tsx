import { Bot, HelpCircle, Smartphone } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { useGameData } from "../../src/data/gameData";
import { AuctionGame, BOTS, FormationPicker, POOLS, Rules, SIDE, SwitchRow, TIMERS, type AuctionSettings } from "../../src/games/auction/Game";
import { DEFAULT_FORMATION, validFormation } from "../../src/games/auction/logic";
import { ModeScreen, NameFields, SetupScreen } from "../../src/games/shared/kit";
import { getPref, setPref } from "../../src/lib/prefs";
import { color } from "../../src/theme";
import { useStartMode } from "../../src/games/shared/startMode";

/** Açıq Artırma: "Bota qarşı" or "Eyni ekran", then the settings (the site's defaults). */

type Settings = AuctionSettings & { names: { A: string; B: string } };
const KEY = "auksion:settings";
const DEFAULTS: Settings = { pool: "stars", timer: 10, bot: "normal", names: { A: "", B: "" }, formation: DEFAULT_FORMATION, mystery: false };
const IMAGE = require("../../assets/images/game3.webp");

function loadSettings(): Settings {
  const saved = getPref<Partial<Settings>>(KEY, {});
  return {
    ...DEFAULTS,
    ...saved,
    names: { ...DEFAULTS.names, ...(saved.names ?? {}) },
    formation: validFormation(saved.formation) ? { ...DEFAULT_FORMATION, ...saved.formation } : DEFAULT_FORMATION,
  };
}

export default function AuksionScreen() {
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
        title="Açıq Artırma"
        image={IMAGE}
        line="20 ₼ büdcə ilə hərraca gir, 5 oyunçuluq komanda yığ. Ən güclü heyəti quran qalib olur."
        modes={[
          { key: "solo", title: "Bota qarşı", text: "Bota qarşı komanda yığ", icon: <Bot size={24} color={color.accentHi} /> },
          { key: "same", title: "Eyni ekran", text: "Dostunla eyni ekranda hərraca gir", icon: <Smartphone size={24} color={color.accentHi} /> },
        ]}
        onPick={setMode}
      />
    );
  }

  const solo = mode === "solo";
  const names = solo ? { A: "Sən", B: "Bot" } : { A: settings.names.A.trim() || "Oyunçu 1", B: settings.names.B.trim() || "Oyunçu 2" };

  if (playing && gameData.status === "ready") {
    return <AuctionGame key={playing} data={gameData.data} mode={mode} settings={settings} names={names} onSettings={() => setPlaying(0)} />;
  }

  const ready = validFormation(settings.formation);
  return (
    <SetupScreen
      title={solo ? "Açıq Artırma · Bota qarşı" : "Açıq Artırma · Eyni ekran"}
      image={IMAGE}
      line="Hərraca gir, büdcəni ağıllı xərclə və 5 oyunçuluq ən güclü heyəti qur."
      top={
        <View>
          <Rules formation={settings.formation} mystery={settings.mystery} />
          <SwitchRow
            title="Gizli oyunçu rejimi"
            text="Ad görünmür, yalnız ipucu: “FC Barcelona ilə Çempionlar Liqası qazanıb”. Messi də çıxa bilər, Mascherano da."
            value={settings.mystery}
            onChange={(mystery) => change({ mystery })}
            tint={color.gold}
            icon={<HelpCircle size={20} color={settings.mystery ? color.onGold : color.gold} />}
          />
          <View style={{ marginTop: 6 }}>
            <FormationPicker value={settings.formation} onChange={(formation) => change({ formation })} />
          </View>
          {solo ? null : (
            <NameFields
              names={[settings.names.A, settings.names.B]}
              tints={[SIDE.A.solid, SIDE.B.solid]}
              onChange={(i, value) => change({ names: { ...settings.names, [i === 0 ? "A" : "B"]: value } })}
            />
          )}
        </View>
      }
      sections={[
        ...(solo ? [{ label: "Botun səviyyəsi", choices: BOTS, value: settings.bot, onChange: (bot: Settings["bot"]) => change({ bot }) }] : []),
        { label: "Oyunçu hovuzu", choices: POOLS, value: settings.pool, onChange: (pool: Settings["pool"]) => change({ pool }) },
        { label: "Təklif vaxtı", choices: TIMERS, value: settings.timer, onChange: (timer: number) => change({ timer }) },
      ]}
      hint={ready ? "Hər təklifdən sonra vaxt yenidən başlayır" : "Cəm 5 oyunçu olmalıdır"}
      dataState={gameData}
      startDisabled={!ready}
      onStart={() => setPlaying((n) => n + 1)}
      onBack={backFromSetup}
    />
  );
}
