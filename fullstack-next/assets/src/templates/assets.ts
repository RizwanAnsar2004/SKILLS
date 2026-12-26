/** Per-design fonts and stylesheet — no React context, so the App Router layout (a server component) can use it too. */
import { fontClassName as minimalFonts } from "./minimal/fonts";
import { fontClassName as playfulFonts } from "./playful/fonts";
import type { TemplateName } from "./registry";
import { templateCss } from "@/generated/template-css";

const FONTS: Record<TemplateName, string> = { minimal: minimalFonts, playful: playfulFonts };

/** Class names that switch on the design's fonts (put on the page root). */
export const fontClassFor = (template: TemplateName) => FONTS[template];

/** The design's whole stylesheet (built per design by scripts/build-client.mjs), inlined into each page's <head>. */
export const stylesFor = (template: TemplateName) => templateCss[template];
