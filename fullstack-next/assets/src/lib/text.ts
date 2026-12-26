/**
 * Fills {placeholders} in CMS texts, e.g. "{count} items" → "56 items". Unknown placeholders are left as typed
 * so an editor sees the mistake on the page instead of silently losing text.
 */
export function fill(text: string, vars: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}

/** Placeholders every page text can use (the CMS lists them under each field). */
export function siteVars(site: { settings: { general: { siteName: string; city: string; phone: string } }; branches: { name: string }[] }) {
  return {
    siteName: site.settings.general.siteName,
    city: site.settings.general.city,
    phone: site.settings.general.phone,
    branchCount: site.branches.length,
    branchNames: site.branches.map((b) => b.name).join(", "),
    year: new Date().getFullYear(),
  };
}
