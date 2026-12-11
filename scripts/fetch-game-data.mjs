// Refreshes the game data shipped inside the app (assets/data/game-data.json.gz) from the
// server: npm run game-data. Run it before a store build so the shipped copy matches the
// server's and the first launch has nothing to download.
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const url = process.argv[2] ?? "https://api.futgrid.az/v1/game-data";
const out = new URL("../assets/data/game-data.json.gz", import.meta.url);

const res = await fetch(url, { headers: { Accept: "application/json", "X-Client": "mobile" } });
if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
const text = await res.text();
const version = /^\{"version":"([^"]*)"/.exec(text)?.[1];
if (!version) throw new Error("Unexpected answer: no version at the start");
const gz = gzipSync(Buffer.from(text, "utf8"), { level: 9 });
writeFileSync(out, gz);
console.log(`game data ${version}: ${(text.length / 1e6).toFixed(1)} MB → ${(gz.length / 1e6).toFixed(2)} MB`);
