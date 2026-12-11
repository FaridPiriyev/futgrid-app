import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";

/**
 * Small values kept on the phone (records, last chosen settings), like the site's localStorage.
 * One JSON file, read once. The browser preview keeps them in memory.
 */

type Values = Record<string, unknown>;

const web = Platform.OS === "web";
let cache: Values | null = null;

function file() {
  return new File(Paths.document, "prefs.json");
}

function all(): Values {
  if (cache) return cache;
  cache = {};
  if (web) return cache;
  try {
    const f = file();
    if (f.exists) cache = (JSON.parse(f.textSync()) as Values) ?? {};
  } catch {
    cache = {};
  }
  return cache;
}

export function getPref<T>(key: string, fallback: T): T {
  const value = all()[key];
  return value === undefined ? fallback : (value as T);
}

export function setPref(key: string, value: unknown) {
  const values = all();
  values[key] = value;
  if (web) return;
  try {
    const f = file();
    if (!f.exists) f.create();
    f.write(JSON.stringify(values));
  } catch {
    // Not saved: the value still holds until the app closes.
  }
}
