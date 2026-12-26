import { useState } from "react";
import { Link } from "react-router";
import { FaExternalLinkAlt, FaPen, FaTimes } from "react-icons/fa";
import CenterModal from "./CenterModal";
import LoaderIcon from "./LoaderIcon";
import { useUserContext } from "../../context/user-context";
import api, { getAuthHeader } from "../../utils/api";
import notify from "../../utils/notify";
import { money } from "../../constants/options"; // project formatter, e.g. (n) => `Rs. ${n.toLocaleString()}`

/** Never shown in the details popup (internal / technical). */
const HIDDEN = new Set(["id", "passwordHash", "createdBy", "updatedBy", "optionsJson", "path", "url"]);

/** Plain-language names for common fields; others are turned from camelCase into words. */
const LABELS: Record<string, string> = {
  name: "Name",
  title: "Title",
  description: "Description",
  price: "Price",
  isActive: "Shown on website",
  isFeatured: "Featured on home page",
  isPublished: "Published",
  sortOrder: "Position",
  seoTitle: "Title in Google",
  seoDescription: "Description in Google",
  createdAt: "Created",
  updatedAt: "Last changed",
  publishedAt: "Published on",
  image: "Photo",
  coverImage: "Cover photo",
  lastLoginAt: "Last login",
  // add the project's own fields here (plain words an editor understands)
};

const PRICE_KEYS = new Set(["price", "compareAtPrice", "deliveryFee", "subtotal", "tax", "total"]);
export const fieldLabel = (k: string) => LABELS[k] ?? k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
const isImage = (k: string, v: unknown) => typeof v === "string" && /^\/media\//.test(v) && /image|photo|logo|cover/i.test(k);

export function formatValue(key: string, value: unknown): React.ReactNode {
  if (value === null || value === undefined || value === "") return <span className="text-zinc-400">—</span>;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (isImage(key, value)) return <img src={String(value)} alt="" className="h-24 w-24 rounded-md object-cover border border-zinc-200" />;
  if (PRICE_KEYS.has(key) && typeof value === "number") return money(value);
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) return new Date(value).toLocaleString();
  if (key === "options" && Array.isArray(value)) {
    return value.length ? (
      <ul className="space-y-1">
        {value.map((g: any) => (
          <li key={g.name}>
            <strong className="font-medium">{g.name}</strong>
            {g.required ? " (must choose)" : ""}: {(g.choices ?? []).map((c: any) => (c.price ? `${c.label} +${c.price}` : c.label)).join(", ")}
          </li>
        ))}
      </ul>
    ) : (
      "No choices"
    );
  }
  if (Array.isArray(value)) return value.length ? `${value.length} item${value.length === 1 ? "" : "s"}` : "None";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/**
 * Read-only "View details" popup for any CMS list. Loads /admin/{resource}/detail?id= and lists every field
 * in plain words (photos as thumbnails, yes/no for switches, prices in Rs.).
 */
export function useDetailModal(resource: string, opts: { title?: (row: any) => string; sitePath?: (row: any) => string | null | undefined; siteUrl?: string; canEdit?: boolean } = {}) {
  const { token } = useUserContext();
  const [row, setRow] = useState<Record<string, any> | null>(null);
  const [loadingId, setLoadingId] = useState<number | null>(null);

  const open = async (id: number) => {
    setLoadingId(id);
    const res = await api.get<Record<string, any>>(`/admin/${resource}/detail?id=${id}`, getAuthHeader(token));
    setLoadingId(null);
    if (res.failed || !res.data) return notify.error(res.message);
    setRow(res.data);
  };

  const title = row ? (opts.title?.(row) ?? row.name ?? row.title ?? row.question ?? row.email ?? `#${row.id}`) : "";
  const sitePath = row ? opts.sitePath?.(row) : null;

  const modal = (
    <CenterModal isOpen={!!row} setOpen={(v) => !v && setRow(null)}>
      {row ? (
        <div className="w-[min(640px,92vw)] rounded-xl bg-white shadow-xl" role="dialog" aria-label={`Details of ${title}`}>
          <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-5 py-4">
            <h2 className="text-lg font-semibold">{title}</h2>
            <button type="button" onClick={() => setRow(null)} aria-label="Close" className="rounded-md p-2 text-zinc-500 hover:bg-zinc-100 cursor-pointer">
              <FaTimes />
            </button>
          </div>
          <dl className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-x-4 gap-y-3 px-5 py-4 text-sm">
            {Object.entries(row)
              .filter(([k, v]) => !HIDDEN.has(k) && !/[a-z]Id$/.test(k) && !(Array.isArray(v) && k !== "options" && v.length > 20))
              .map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-zinc-500">{fieldLabel(k)}</dt>
                  <dd className="text-zinc-900 break-words whitespace-pre-line">{formatValue(k, v)}</dd>
                </div>
              ))}
          </dl>
          <div className="flex flex-wrap justify-end gap-2 border-t border-zinc-200 px-5 py-3">
            {sitePath && opts.siteUrl ? (
              <a href={`${opts.siteUrl}${sitePath}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-md border border-zinc-200 px-4 py-2 text-sm hover:border-[var(--primary)] hover:text-[var(--primary)]">
                <FaExternalLinkAlt size={11} /> View on website
              </a>
            ) : null}
            {opts.canEdit !== false ? (
              <Link to={`/${resource}/${row.id}`} className="inline-flex items-center gap-2 rounded-md bg-[var(--primary)] px-4 py-2 text-sm text-white">
                <FaPen size={11} /> Edit
              </Link>
            ) : null}
          </div>
        </div>
      ) : (
        <LoaderIcon />
      )}
    </CenterModal>
  );

  /** show a row already in hand (resources without a /detail endpoint) */
  const show = (r: Record<string, any>) => setRow(r);

  return { open, show, modal, loadingId };
}
