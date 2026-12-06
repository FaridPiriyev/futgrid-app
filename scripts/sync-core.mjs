// Copies the game rules (packages/game-core/src of the futgrid repo) into src/core.
// The server builds and checks every ranked puzzle with this code, so the app must run the
// same version: run this after game-core changes on the site, then commit src/core.
//
//   node scripts/sync-core.mjs ../futgrid
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const repo = resolve(process.argv[2] ?? "../futgrid");
const from = join(repo, "packages/game-core/src");
const to = resolve("src/core");

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name.endsWith(".ts") && !name.endsWith(".test.ts")) files.push(path);
  }
};
walk(from);

rmSync(to, { recursive: true, force: true });
for (const file of files) {
  const out = join(to, relative(from, file));
  mkdirSync(join(out, ".."), { recursive: true });
  // Metro resolves "./data", not "./data.js".
  const code = readFileSync(file, "utf8").replace(/(from\s+["']\.{1,2}\/[^"']+)\.js(["'])/g, "$1$2");
  writeFileSync(out, `// Copied from futgrid/packages/game-core by scripts/sync-core.mjs. Do not edit here.\n${code}`);
}
console.log(`${files.length} files → src/core`);
