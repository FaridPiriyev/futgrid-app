// `npm test` runs the TypeScript sources on plain Node. The app's imports have no extension
// ("../../core/fame"), which Node does not resolve on its own: try ".ts" and "/index.ts".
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
}`;
register(`data:text/javascript,${encodeURIComponent(hook)}`);
