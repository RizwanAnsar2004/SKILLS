import { db } from "../utils/db";
import { swrCache } from "../utils/swr-cache";
import { audit } from "../utils/audit";
import { invalidateContent } from "../utils/revalidate";
import { CacheTags } from "../utils/constants";
import { ApiException } from "../middlewares/api-exception";
import type { AuthClaims } from "../utils/jwt";
import {
  DefaultSiteSettings,
  SettingsGroups,
  type SettingsGroup,
  type SiteSettings,
} from "../models/entities/site-settings";

/**
 * Lists are shaped like their default: strings stay strings, objects keep only the default item's keys (as trimmed text),
 * and empty rows are dropped — so a CMS edit can never smuggle odd data into the public site.
 */
function cleanList(value: unknown[], fallback: unknown[]): unknown[] {
  const sample = fallback[0];
  if (sample && typeof sample === "object") {
    const keys = Object.keys(sample);
    return value
      .filter((v): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v))
      .map((v) => Object.fromEntries(keys.map((k) => [k, String(v[k] ?? "").trim()])))
      .filter((v) => Object.values(v).some(Boolean))
      .slice(0, 50);
  }
  return value.map((v) => String(v ?? "").trim()).filter(Boolean).slice(0, 50);
}

function mergeGroup<G extends SettingsGroup>(group: G, raw: unknown): SiteSettings[G] {
  const defaults = DefaultSiteSettings[group];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return defaults;
  const out = { ...defaults } as Record<string, unknown>;
  for (const [key, fallback] of Object.entries(defaults)) {
    const value = (raw as Record<string, unknown>)[key];
    if (value === undefined || value === null) continue;
    if (Array.isArray(fallback)) out[key] = Array.isArray(value) ? cleanList(value, fallback) : fallback;
    else if (typeof fallback === "number") out[key] = Number.isFinite(Number(value)) ? Number(value) : fallback;
    else if (typeof fallback === "boolean") out[key] = value === true || value === "true" || value === 1;
    else out[key] = String(value);
  }
  return out as unknown as SiteSettings[G];
}

export const SettingsService = {
  async getAllAsync(): Promise<SiteSettings> {
    return swrCache.get(
      "settings:all",
      async () => {
        const rows = await db.setting.findMany();
        const map = new Map(rows.map((r) => [r.key, r.value]));
        const result = {} as SiteSettings;
        for (const group of SettingsGroups) {
          let parsed: unknown = null;
          try {
            parsed = JSON.parse(map.get(group) ?? "null");
          } catch {
            parsed = null;
          }
          (result as unknown as Record<string, unknown>)[group] = mergeGroup(group, parsed);
        }
        return result;
      },
      { ttlMs: 60_000, tags: [CacheTags.Site] },
    );
  },

  async updateGroupAsync(group: string, value: unknown, user: AuthClaims): Promise<SiteSettings> {
    if (!SettingsGroups.includes(group as SettingsGroup)) throw ApiException.create(400, `Unknown settings group '${group}'.`);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw ApiException.create(400, "Settings value must be an object.");
    const merged = mergeGroup(group as SettingsGroup, value);
    const stamp = audit.update(user);
    await db.setting.upsert({
      where: { key: group },
      update: { value: JSON.stringify(merged), ...stamp },
      create: { key: group, value: JSON.stringify(merged), ...stamp },
    });
    invalidateContent(CacheTags.Site);
    return this.getAllAsync();
  },
};
