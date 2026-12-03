import { useEffect, useState } from "react";

/**
 * The site's backend. Public endpoints only for now (no sign-in yet). The app sends
 * `X-Client: mobile` so later the same backend returns tokens in the body instead of cookies.
 *
 * In the browser preview (`w` in Expo) these calls are blocked by CORS because localhost is not
 * in the server's allowed origins; on the phone (Expo Go) they work. Screens show a fallback.
 */
export const API_URL = "https://api.futgrid.az";

async function get<T>(path: string, timeoutMs = 8000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      headers: { Accept: "application/json", "X-Client": "mobile" },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

// ---- live counter -----------------------------------------------------------------------------
export type Live = { online: number; visitors: number; playing: number };

/** People on the site right now, refreshed every 30 s. null until the first answer. */
export function useLive(): number | null {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      get<Live>("/stats/live")
        .then((live) => {
          if (alive) setCount(live.visitors ?? live.online ?? 0);
        })
        .catch(() => {});
    load();
    const id = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);
  return count;
}

// ---- leaderboard ------------------------------------------------------------------------------
/** "all" = current rating (everyone starts at 1000); week/month = rating gained in that period. */
export type Period = "all" | "week" | "month" | "lastweek";

export type LeaderEntry = {
  rank: number;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  rating: number;
  points: number;
  games: number;
  winRate: number;
};

type LeaderResponse = { period: Period; entries: LeaderEntry[] };

export type Board = { status: "loading" | "ready" | "error"; entries: LeaderEntry[] };

export function useLeaderboard(period: Period, limit = 5): Board {
  const [board, setBoard] = useState<Board>({ status: "loading", entries: [] });
  useEffect(() => {
    let alive = true;
    setBoard((b) => ({ status: "loading", entries: b.entries }));
    get<LeaderResponse>(`/ratings/leaderboard?period=${period}&limit=${limit}`)
      .then((data) => {
        if (alive) setBoard({ status: "ready", entries: data.entries ?? [] });
      })
      .catch(() => {
        if (alive) setBoard({ status: "error", entries: [] });
      });
    return () => {
      alive = false;
    };
  }, [period, limit]);
  return board;
}
