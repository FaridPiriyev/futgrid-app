import { Asset } from "expo-asset";
import { File, Paths } from "expo-file-system";
import { gunzipSync, strFromU8 } from "fflate";
import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";
import { createGameData, norm, type GameData, type RawGameData } from "../core";
import { API_URL, markServerDown, markServerUp, serverDown } from "../api";

/**
 * The players, clubs and countries the games are built from: GET /v1/game-data, the same data
 * the server builds ranked puzzles from (so the app and the server pick the same word).
 *
 * Downloaded once (~1.4 MB), kept on the phone, and checked again with If-None-Match when the
 * app opens and before a new ranked game if the last check was a while ago. The browser preview
 * has no file system, so it keeps the data in memory only.
 *
 * A copy also ships inside the app (assets/data/game-data.json.gz, made with
 * `npm run game-data`). The first launch asks the server with that copy's version, so an
 * unchanged bundle is not downloaded at all, and with no server or no internet the games still
 * play from it (practice only: ranked games need the server).
 */

/** shipped: the app copy's asset hash when the file on the phone was unpacked from it. */
type Meta = { version: string; etag: string; checkedAt: number; shipped?: string };
type Local = { bundle: Bundle; meta: Meta; text?: string };
type Bundle = RawGameData & { version: string };

const CHECK_EVERY_MS = 15 * 60 * 1000;
const web = Platform.OS === "web";
const dataFile = () => new File(Paths.document, "game-data.json");
const metaFile = () => new File(Paths.document, "game-data.meta.json");

let current: { data: GameData; meta: Meta } | null = null;
let pending: Promise<GameData> | null = null;

/** Accented names must fold the same way as on the server (Müller → muller), or the words differ. */
export function normWorks(): boolean {
  return norm("Müller Ødegaard Çalhanoğlu Şəhriyar") === "muller odegaard calhanoglu sehriyar";
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const SHIPPED = require("../../assets/data/game-data.json.gz");

/** {"version":"…", …}: the version is the first key, so it is read without parsing everything. */
function versionOf(text: string): string {
  return /^\{"version":"([^"]*)"/.exec(text)?.[1] ?? "";
}

const shippedHash = (): string => {
  try {
    return Asset.fromModule(SHIPPED).hash ?? "";
  } catch {
    return "";
  }
};

/** The copy shipped inside the app. checkedAt 0: the server is asked about it at once. */
async function readShipped(): Promise<Local | null> {
  try {
    const asset = Asset.fromModule(SHIPPED);
    await asset.downloadAsync();
    const uri = asset.localUri ?? asset.uri;
    const buffer = web ? await (await fetch(uri)).arrayBuffer() : await new File(uri).arrayBuffer();
    const bytes = new Uint8Array(buffer);
    // A server that sends the file with Content-Encoding: gzip has it unpacked already.
    const text = strFromU8(bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes);
    const bundle = JSON.parse(text) as Bundle;
    if (!bundle?.players?.length) return null;
    const version = versionOf(text);
    return { bundle, text, meta: { version, etag: `"${version}"`, checkedAt: 0, shipped: shippedHash() } };
  } catch {
    return null;
  }
}

async function readLocal(): Promise<Local | null> {
  if (web) return null;
  try {
    const metaF = metaFile();
    const dataF = dataFile();
    if (!metaF.exists || !dataF.exists) return null;
    const meta = JSON.parse(await metaF.text()) as Meta;
    const bundle = JSON.parse(await dataF.text()) as Bundle;
    return bundle?.players?.length ? { bundle, meta } : null;
  } catch {
    return null;
  }
}

function save(file: File, content: string) {
  if (!file.exists) file.create();
  file.write(content);
}

function writeLocal(text: string | null, meta: Meta) {
  if (web) return;
  try {
    if (text !== null) save(dataFile(), text);
    save(metaFile(), JSON.stringify(meta));
  } catch {
    // Not saved: it is downloaded again next time.
  }
}

/** 304 → null (what we have is current); 200 → the new bundle. */
async function download(etag: string | null, timeoutMs = etag ? 15_000 : 60_000): Promise<{ text: string; meta: Meta } | null> {
  if (etag && serverDown()) throw new Error("SERVER_DOWN");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let res: Response;
    try {
      res = await fetch(`${API_URL}/game-data`, {
        headers: { Accept: "application/json", "X-Client": "mobile", ...(etag ? { "If-None-Match": etag } : {}) },
        signal: controller.signal,
      });
    } catch (error) {
      markServerDown();
      throw error;
    }
    markServerUp();
    if (res.status === 304) return null;
    if (!res.ok) throw new Error(`HTTP_${res.status}`);
    const text = await res.text();
    const version = versionOf(text);
    return { text, meta: { version, etag: res.headers.get("ETag") ?? `"${version}"`, checkedAt: Date.now() } };
  } finally {
    clearTimeout(timer);
  }
}

function accept(bundle: Bundle, meta: Meta): GameData {
  const data = createGameData(bundle);
  current = { data, meta };
  return data;
}

/**
 * Asks the server whether the data on the phone is current, without making anyone wait:
 * the games already play with what is on the phone. A newer bundle replaces it for the next game.
 */
async function refresh(local: Local): Promise<void> {
  try {
    const fresh = await download(local.meta.etag);
    if (fresh) {
      writeLocal(fresh.text, fresh.meta);
      accept(JSON.parse(fresh.text) as Bundle, fresh.meta);
      return;
    }
    const meta = { ...local.meta, checkedAt: Date.now() };
    // The shipped copy is current: keep it as a file so the next launch skips unpacking.
    writeLocal(local.text ?? null, meta);
    if (current) current.meta = meta;
  } catch {
    // Offline or the server is down: keep playing with what is on the phone.
  }
}

async function load(): Promise<GameData> {
  let local = await readLocal();
  // Unpacked from an older app copy: the new app's copy is newer.
  if (local?.meta.shipped && local.meta.shipped !== shippedHash()) local = null;
  if (!local) {
    local = await readShipped();
    // Keep it unpacked on the phone: unpacking 8 MB at every launch made the app slow.
    const unpacked = local;
    if (unpacked?.text) {
      setTimeout(() => {
        // Not if the server has sent newer data in the meantime.
        if (current?.meta.version === unpacked.meta.version) writeLocal(unpacked.text ?? null, current.meta);
      }, 4000);
    }
  }
  if (local) {
    const data = accept(local.bundle, local.meta);
    void refresh(local);
    return data;
  }
  // Nothing on the phone at all (the shipped copy could not be read): wait for the download.
  const fresh = await download(null);
  if (!fresh) throw new Error("NO_DATA");
  writeLocal(fresh.text, fresh.meta);
  return accept(JSON.parse(fresh.text) as Bundle, fresh.meta);
}

/** The data, downloading it the first time. One download at a time. */
export function loadGameData(): Promise<GameData> {
  if (current) return Promise.resolve(current.data);
  pending ??= load().finally(() => {
    pending = null;
  });
  return pending;
}

/**
 * Before a ranked game: if the last check was long ago, ask the server whether the data has
 * changed (a deploy can change it), so the puzzle built from the seed is the server's puzzle.
 */
export async function freshGameData(): Promise<GameData> {
  const data = await loadGameData();
  if (!current || Date.now() - current.meta.checkedAt < CHECK_EVERY_MS) return data;
  try {
    // Only after the server opened a session, so it is up: a short wait is enough.
    const fresh = await download(current.meta.etag, 5_000);
    if (!fresh) {
      current.meta = { ...current.meta, checkedAt: Date.now() };
      writeLocal(null, current.meta);
      return current.data;
    }
    writeLocal(fresh.text, fresh.meta);
    return accept(JSON.parse(fresh.text) as Bundle, fresh.meta);
  } catch {
    return data;
  }
}

export type GameDataState =
  | { status: "loading"; data: null; first: boolean }
  | { status: "ready"; data: GameData }
  | { status: "error"; data: null; retry: () => void };

/** For screens: the data, or "loading" (first: the very first download, it takes longer). */
export function useGameData(): GameDataState {
  const [state, setState] = useState<GameDataState>(() =>
    current ? { status: "ready", data: current.data } : { status: "loading", data: null, first: true },
  );
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (current && attempt === 0) return;
    let alive = true;
    setState({ status: "loading", data: null, first: !current });
    loadGameData()
      .then((data) => alive && setState({ status: "ready", data }))
      .catch(() => alive && setState({ status: "error", data: null, retry }));
    return () => {
      alive = false;
    };
  }, [attempt, retry]);

  return state;
}
