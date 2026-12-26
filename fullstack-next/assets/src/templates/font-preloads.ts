/**
 * Server-only: which built font files belong to which design, so a page preloads only the live design's fonts.
 * Next preloads every font imported by _app (both designs' — ~4 extra downloads per page); pages/_document trims
 * that list with this. The mapping comes from the @font-face rules in the built CSS (family name → file), read once.
 * If the build CSS can't be read (e.g. dev), nothing is filtered and Next's default preloads stay.
 */
import fs from "node:fs";
import path from "node:path";
import { preloadFamilies as minimalFamilies } from "./minimal/fonts";
import { preloadFamilies as playfulFamilies } from "./playful/fonts";
import type { TemplateName } from "./registry";

/** "'DM Sans', 'DM Sans Fallback'" → "DM Sans" */
const familyName = (cssFamily: string) => cssFamily.split(",")[0].trim().replace(/^['"]|['"]$/g, "");
const FAMILIES: Record<TemplateName, string[]> = { minimal: minimalFamilies.map(familyName), playful: playfulFamilies.map(familyName) };

let fileFamilies: Map<string, string> | null = null;

function cssFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? cssFiles(full) : e.name.endsWith(".css") ? [full] : [];
  });
}

/** font file name → family, from the built CSS (cached for the life of the server). */
function fontFileFamilies() {
  if (fileFamilies) return fileFamilies;
  const map = new Map<string, string>();
  // next start (repo root) and the standalone server (its own folder) both keep the build at <cwd>/<distDir>/static
  const dirs = [process.env.NEXT_DIST_DIR, ".next", ".next-prod"].filter((d): d is string => Boolean(d));
  const staticDir = dirs.map((d) => path.join(/*turbopackIgnore: true*/ process.cwd(), d, "static")).find((d) => fs.existsSync(d)) ?? "";
  for (const file of cssFiles(staticDir)) {
    const css = fs.readFileSync(file, "utf8");
    for (const [, body] of css.matchAll(/@font-face\s*{([^}]*)}/g)) {
      const family = /font-family:\s*([^;]+)/.exec(body)?.[1];
      const url = /url\(([^)]+\.woff2?)\)/.exec(body)?.[1];
      if (family && url) map.set(path.basename(url.replace(/["']/g, "")), familyName(family));
    }
  }
  fileFamilies = map;
  return map;
}

/** Keep only the preload files of `template`'s fonts; unknown files (no mapping) are kept. */
export function preloadsFor(template: TemplateName, files: readonly string[]): string[] {
  const families = fontFileFamilies();
  if (!families.size) return [...files];
  return files.filter((f) => {
    const family = families.get(path.basename(f));
    return !family || FAMILIES[template].includes(family);
  });
}
