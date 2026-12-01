import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { GameKey } from "./levels";

/**
 * Level progress, kept on the phone so everything works without internet.
 *
 * `pending` collects every finished level in order. When the account sync is added
 * (next step: sign-in + an API endpoint on the backend), the app sends this list once it
 * is online and clears it; nothing here has to change for that.
 */
const KEY = "futgrid.progress.v1";

export interface FinishedLevel {
  game: GameKey;
  level: number;
  stars: number;
  at: number;
}

interface Stored {
  stars: Partial<Record<GameKey, Record<string, number>>>;
  pending: FinishedLevel[];
  lastPlayed?: { game: GameKey; level: number };
}

interface ProgressValue {
  ready: boolean;
  stars: Stored["stars"];
  lastPlayed?: Stored["lastPlayed"];
  pendingCount: number;
  starsOf: (game: GameKey, level: number) => number;
  totalStars: (game?: GameKey) => number;
  finish: (game: GameKey, level: number, stars: number) => void;
  reset: () => void;
}

const empty: Stored = { stars: {}, pending: [] };
const ProgressContext = createContext<ProgressValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Stored>(empty);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setState({ ...empty, ...(JSON.parse(raw) as Stored) });
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [state, ready]);

  const finish = useCallback((game: GameKey, level: number, stars: number) => {
    setState((prev) => {
      const best = Math.max(prev.stars[game]?.[String(level)] ?? 0, stars);
      return {
        stars: { ...prev.stars, [game]: { ...prev.stars[game], [String(level)]: best } },
        pending: stars > 0 ? [...prev.pending, { game, level, stars, at: Date.now() }].slice(-500) : prev.pending,
        lastPlayed: { game, level },
      };
    });
  }, []);

  const value = useMemo<ProgressValue>(
    () => ({
      ready,
      stars: state.stars,
      lastPlayed: state.lastPlayed,
      pendingCount: state.pending.length,
      starsOf: (game, level) => state.stars[game]?.[String(level)] ?? 0,
      totalStars: (game) =>
        Object.entries(state.stars)
          .filter(([key]) => !game || key === game)
          .reduce((sum, [, levels]) => sum + Object.values(levels ?? {}).reduce((a, b) => a + b, 0), 0),
      finish,
      reset: () => setState(empty),
    }),
    [ready, state, finish],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressValue {
  const value = useContext(ProgressContext);
  if (!value) throw new Error("useProgress outside ProgressProvider");
  return value;
}
