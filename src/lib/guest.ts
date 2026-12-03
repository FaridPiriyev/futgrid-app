import * as Crypto from "expo-crypto";
import { readSecret, writeSecret } from "./secure";

/**
 * Players without an account get a random id, like on the site (localStorage "futgrid:guest").
 * The server keys a guest's daily attempts and streak to it (header X-Guest-Id).
 */
const KEY = "futgrid.guestId";
let cached: Promise<string> | null = null;

export function getGuestId(): Promise<string> {
  cached ??= (async () => {
    const saved = await readSecret(KEY);
    if (saved) return saved;
    const id = Crypto.randomUUID();
    await writeSecret(KEY, id);
    return id;
  })();
  return cached;
}
