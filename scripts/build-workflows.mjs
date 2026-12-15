// Builds dist/workflows/index.mjs: the background jobs Render Workflows runs, each on a machine of its
// own. A bundle of the app's own code only; packages are loaded from node_modules.
import { build } from "esbuild";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

await build({
  entryPoints: [path.join(rootDir, "src/workflows/index.ts")],
  outfile: path.join(rootDir, "dist/workflows/index.mjs"),
  tsconfig: path.join(rootDir, "tsconfig.json"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  packages: "external",
  sourcemap: true,
  logLevel: "info",
});
