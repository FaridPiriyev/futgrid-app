import { useEffect, useState } from "react";

/**
 * The FutGrid backend (same one the site uses, so accounts and ratings are shared).
 * The app sends `X-Client: mobile`, so the server returns tokens in the body instead of cookies.
 *
 * In the browser preview (`w` in Expo) calls are blocked by CORS because localhost is not in
 * the server's allowed origins; on the phone (Expo Go) they work. Screens show a fallback.
 */
export const API_ORIGIN = "https://api.futgrid.az";
export const API_URL = `${API_ORIGIN}/v1`;

/** Error from the server ({ error: { code, message } }) or from the network. */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 0,
    readonly details: { field?: string; rule?: string }[] = [],
  ) {
    super(message);
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  token?: string | null;
  /** Players without an account: a random id kept on the phone (the site does the same). */
  guestId?: string | null;
  timeoutMs?: number;
};

// ---- server down: fail fast ---------------------------------------------------------------------
/**
 * When the server does not answer (down, or no network), every call would wait for its timeout
 * and the screens would hang. After one such failure, calls fail at once for 20 seconds and the
 * games play offline; the first answer from the server lifts it.
 */
const DOWN_FOR_MS = 20_000;
let downUntil = 0;
export const serverDown = () => Date.now() < downUntil;
export const markServerDown = () => {
  downUntil = Date.now() + DOWN_FOR_MS;
};
export const markServerUp = () => {
  downUntil = 0;
};
export const OFFLINE_MESSAGE = "Serverlə əlaqə yoxdur. Bir az sonra yenidən cəhd et.";

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, token, guestId, timeoutMs = 8_000 } = options;
  if (serverDown()) throw new ApiError("NETWORK", OFFLINE_MESSAGE);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        Accept: "application/json",
        "Accept-Language": "az",
        "X-Client": "mobile",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : guestId ? { "X-Guest-Id": guestId } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    markServerDown();
    throw new ApiError("NETWORK", OFFLINE_MESSAGE);
  } finally {
    clearTimeout(timer);
  }
  markServerUp();
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string; details?: [] } } | null)?.error;
    throw new ApiError(
      err?.code ?? `HTTP_${res.status}`,
      err?.message ?? "Xəta baş verdi. Bir az sonra yenidən cəhd et.",
      res.status,
      err?.details ?? [],
    );
  }
  return data as T;
}

/** Player photos, club logos and flags in the game data are paths on the site's image host. */
export const IMAGE_ORIGIN = "https://futgrid.az";
export function imageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return path.startsWith("/") ? `${IMAGE_ORIGIN}${path}` : path;
}

/** Avatars may come as "/media/…" from the server. */
export function mediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return url.startsWith("/") ? `${API_ORIGIN}${url}` : url;
}

// ---- live counter -----------------------------------------------------------------------------
export type Live = { online: number; visitors: number; playing: number };

/** People on the site right now, refreshed every 30 s. null until the first answer. */
export function useLive(): number | null {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      request<Live>("/stats/live")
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
    request<LeaderResponse>(`/ratings/leaderboard?period=${period}&limit=${limit}`)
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
