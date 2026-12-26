/** Search results show roughly 60 characters of a title and 155–160 of a description. */
export const SEO_TITLE_MAX = 65;
export const SEO_DESCRIPTION_MAX = 160;

/** Cuts at the last word boundary that fits and adds an ellipsis. */
export function clampText(text: string, max: number) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:—–-]+$/, "")}…`;
}

/**
 * Applies the CMS title template ("%s | Brand City"), falling back to a shorter
 * "%s | Site name" suffix and then the bare title so long record names still fit.
 */
export function fitTitle(title: string, template: string, siteName: string) {
  const candidates = [template.replace("%s", title), `${title} | ${siteName}`, title];
  return candidates.find((c) => c.length <= SEO_TITLE_MAX) ?? clampText(title, SEO_TITLE_MAX);
}
