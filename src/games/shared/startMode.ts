import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";

export type PlayMode = "solo" | "same";

/**
 * The "Tək / Eyni ekran" choice of a game screen. A link can open the game straight in one mode
 * (Duel tab: /play/x0x?mode=same); then "Geri" from the settings returns to where the link was.
 */
export function useStartMode() {
  const { mode: param } = useLocalSearchParams<{ mode?: string }>();
  const start: PlayMode | null = param === "solo" || param === "same" ? param : null;
  const [mode, setMode] = useState<PlayMode | null>(start);
  const back = () => {
    if (start && router.canGoBack()) router.back();
    else setMode(null);
  };
  return [mode, setMode, back] as const;
}
