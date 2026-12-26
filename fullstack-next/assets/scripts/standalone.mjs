/**
 * After `next build` (output: "standalone"): copy what the minimal server needs but Next leaves out —
 * public/ (CMS panel at /admin, site script /js, icons) and the build's static/ (CSS, fonts, chunks).
 * The result, <distDir>/standalone, is the whole deployable app: `node server.js` inside it.
 */
import { cpSync, existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const distDir = process.env.NEXT_DIST_DIR || ".next";
const out = path.join(root, distDir, "standalone");
if (!existsSync(path.join(out, "server.js"))) {
  console.error(`standalone: ${path.relative(root, out)}/server.js not found — is output: "standalone" set and did next build run?`);
  process.exit(1);
}
for (const [from, to] of [
  ["public", "public"],
  [path.join(distDir, "static"), path.join(distDir, "static")],
]) {
  rmSync(path.join(out, to), { recursive: true, force: true });
  cpSync(path.join(root, from), path.join(out, to), { recursive: true });
}
// Next copies the project's .env* files into the output — remove them: settings (and secrets) are given to the
// server at runtime (Docker env_file / systemd EnvironmentFile / `node --env-file`), never shipped inside a build.
const envFiles = readdirSync(out).filter((f) => f.startsWith(".env"));
for (const f of envFiles) rmSync(path.join(out, f));
if (envFiles.length) console.log(`standalone: removed ${envFiles.join(", ")} from the output (env is passed at runtime)`);
console.log(`standalone → ${path.relative(root, out)} (run: node --env-file=.env ${path.relative(root, out)}/server.js)`);
