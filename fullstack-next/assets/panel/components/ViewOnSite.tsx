import { useEffect, useState } from "react";
import { FaExternalLinkAlt } from "react-icons/fa";
import { useUserContext } from "../../context/user-context";
import api, { getAuthHeader } from "../../utils/api";

export interface SiteMeta {
  siteUrl: string;
  /** public-site design in use (SITE_TEMPLATE on the server) */
  template: "minimal" | "playful";
}

let cached: Promise<SiteMeta> | null = null;

/** Public website address + active template (from the API), fetched once per session. */
export function useSiteMeta() {
  const { token } = useUserContext();
  const [meta, setMeta] = useState<SiteMeta>({ siteUrl: "", template: "minimal" });
  useEffect(() => {
    cached ??= api
      .get<SiteMeta>("/admin/settings/meta", getAuthHeader(token))
      .then((res) => (!res.failed && res.data ? res.data : { siteUrl: "", template: "minimal" as const }));
    cached.then(setMeta);
  }, []);
  return meta;
}

/** "View on site ↗" — opens the public page for what is being edited, in a new tab. */
export function ViewOnSite({ path, label = "View on website" }: { path: string; label?: string }) {
  const { siteUrl } = useSiteMeta();
  if (!siteUrl || !path) return null;
  return (
    <a href={`${siteUrl}${path}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-md border border-zinc-200 px-3 py-1.5 text-sm text-[var(--primary)] hover:border-[var(--primary)]">
      {label} <FaExternalLinkAlt size={11} />
    </a>
  );
}
