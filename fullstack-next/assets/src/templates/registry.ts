/**
 * Public-site designs. The live one is picked in the CMS (Website settings → Design, stored as settings.theme.template);
 * SITE_TEMPLATE in .env is only the default until someone picks one. Both designs ship in every build and are chosen per
 * request — no rebuild needed to switch. Pure module (no React): safe for services, pages and the API.
 * (Names, descriptions and palettes below are examples — replace with the project's designs.)
 */
export const TEMPLATE_NAMES = ["minimal", "playful"] as const;
export type TemplateName = (typeof TEMPLATE_NAMES)[number];

export const isTemplate = (value: unknown): value is TemplateName => TEMPLATE_NAMES.includes(value as TemplateName);

/** .env SITE_TEMPLATE — used until a design is chosen in the CMS. */
export const DEFAULT_TEMPLATE: TemplateName = isTemplate(process.env.SITE_TEMPLATE) ? process.env.SITE_TEMPLATE : "minimal";

/** The design to render: the CMS choice when valid, otherwise the .env default. */
export const resolveTemplate = (chosen: unknown): TemplateName => (isTemplate(chosen) ? chosen : DEFAULT_TEMPLATE);

/** What the CMS shows on the Design tab. Colours are each design's starting palette (applied when switching). */
export const TEMPLATE_INFO: Record<TemplateName, { name: string; description: string; fonts: string; colors: Record<"primary" | "primaryInk" | "accent" | "surface" | "ink", string> }> = {
  minimal: {
    name: "Minimal",
    description: "Calm and photo-led: off-white background, sage accents, elegant serif headings and lots of space.",
    fonts: "DM Sans + Instrument Serif",
    colors: { primary: "#5f7052", primaryInk: "#ffffff", accent: "#e6ebdf", surface: "#fafaf7", ink: "#1c1c1a" },
  },
  playful: {
    name: "Playful",
    description: "Bright and fun: pastel colour blocks, sticker-style cards, hand-drawn illustrations and rounded type.",
    fonts: "Fredoka",
    colors: { primary: "#c2255c", primaryInk: "#ffffff", accent: "#ffd43b", surface: "#fff7ea", ink: "#2b1b14" },
  },
};
