// `npm test` runs the TypeScript sources on plain Node. The app's imports have no extension
// ("../../core/fame"), which Node does not resolve on its own: try ".ts" and "/index.ts".
// A JSON import (data the bundler inlines) is read as a module with a default export.
import { register } from "node:module";

const hook = `
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (error) {
    if (!specifier.startsWith(".") || /\\.[cm]?[jt]sx?$/.test(specifier)) throw error;
    for (const ending of [".ts", "/index.ts"]) {
      try {
        return await next(specifier + ending, context);
      } catch {}
    }
    throw error;
  }
}
export async function load(url, context, next) {
  if (!url.endsWith(".json")) return next(url, context);
  const { readFileSync } = await import("node:fs");
  const { fileURLToPath } = await import("node:url");
  return { format: "module", shortCircuit: true, source: "export default " + readFileSync(fileURLToPath(url), "utf8") + ";" };
}`;
register(`data:text/javascript,${encodeURIComponent(hook)}`);
