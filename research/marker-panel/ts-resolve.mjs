// Lets Node's built-in TypeScript stripping load the contract's sources, which import
// "./fields.js" for a file that is fields.ts. Research prototype only.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

export async function resolve(specifier, context, next) {
  if (specifier.endsWith(".js") && context.parentURL?.endsWith(".ts")) {
    const url = new URL(specifier, context.parentURL);
    if (url.protocol === "file:" && !existsSync(fileURLToPath(url))) {
      const ts = url.href.replace(/\.js$/, ".ts");
      if (existsSync(fileURLToPath(ts))) return next(ts, context);
    }
  }
  return next(specifier, context);
}
