# CMS: settings model + admin panel

The panel is a Vite + React + react-router SPA in `panel/` built into `public/admin` (base `/admin/`).
**Start from the `react-panel-builder` skill** for the template (auth context, `api` helper with the envelope,
`CrudList`, `DynamicTable`, `FormBuilder`, sidebar, notify). This file adds the rules and extras on top.
Copy `assets/panel/components/**` over the template's versions.

## Everything is CMS-managed

If a site owner could ever want to change it, it is data: texts, headings, button labels, images, colours, links,
navigation, footer columns, SEO defaults, opening hours, social links, 404 copy, empty-state messages.

**Settings** = one `settings` row per group (`key`, JSON `value`, audit columns). Groups (adjust per project):
`general` (name, contact, address), `commerce` (currency, tax, fees, minimum order), `theme` (colours),
`social`, `seo` (title template, defaults, OG image, verification, geo), `home` (hero, sections, ticker),
`pages` (per-page headings/intros, 404 text), `navigation` (header/footer links as lists).

- Types + defaults in `server/models/entities/site-settings.ts`: `SettingsGroups`, `SiteSettings`,
  `DefaultSiteSettings` (theme group = `{template, ...colours}`; starting palettes come from `TEMPLATE_INFO` in templates/registry.ts).
- `settings-service.ts` (asset): `mergeGroup` shapes stored JSON like the defaults (unknown keys dropped,
  numbers/booleans coerced) and `cleanList` sanitises list items to the default item's keys, trims, drops empty rows,
  caps at 50 — so a CMS edit can't smuggle odd data to the site. Cached under `CacheTags.Site`; save invalidates.
- `GET /v1/api/site` (public, cached) returns what the public site needs; `PUT /v1/api/admin/settings?group=home`.
- `GET /v1/api/admin/settings/meta` → `{ template (live), defaultTemplate, templates[{id,name,description,fonts,colors}], siteUrl }`
  for the panel (`useSiteMeta`, `ViewOnSite`, Design tab).
- **Design tab** (Website settings): one card per design with a mini drawing in its palette, "On your website now" badge,
  Preview (opens `/?template=<id>` in a new tab) and "Use this design" (confirm → PUT theme `{...theme, ...palette, template}`),
  then the forms re-render with the fields of the new design. Admins only (settings PUT is admin-only).
- Texts support placeholders: `fill("{count} items", vars)` with `siteVars(site)` (`{siteName}`, `{city}`,
  `{phone}`, `{year}` …). Unknown placeholders are left visible so editors notice typos. List the available
  placeholders under each text field's `help`.
- Rich text (pages, posts) is Markdown rendered by one shared `lib/markdown.ts` (escape HTML, no raw HTML) — the
  CMS preview imports the same renderer so preview = site.

## Form rules (user's standing requirements)

1. **Visible inputs**: white background, `border border-zinc-300`, rounded, `focus:ring-2 ring-[var(--primary)]`.
   No borderless grey boxes.
2. **Required marker from the schema**: FormBuilder derives `requiredFields` from `schema.describe()` (fields with
   `optional === false` or a `required` test) and passes `required` to inputs → red `*`. Never hand-maintain it.
3. **Submit is never disabled for invalid input** — only while saving. `FormButtons` shows "Fields marked * must
   be filled in. Press Save to see what's missing." Pressing submit touches all fields and shows errors.
4. **Plain-language labels + `help`**: "Shown on website" not "isActive"; "Title in Google" not "seoTitle";
   `help` says what it changes and where it appears. Switches render **On/Off** text.
5. **"Advanced (optional)"** section (a `view` heading + collapsed group) for sort order, SEO overrides, technical
   ids. The first screen shows only what a shop owner needs.
6. **Null-safe Yup**: Formik converts `""` to `undefined` before validation. Write
   `Yup.string().test("hex", "Pick a colour", (v) => !v || HEX.test(v))`, never `v.startsWith(...)` on a maybe-undefined.
7. Template-aware: `hidden: (values) => meta.template !== "playful"` for fields only one design uses.
8. Show where it appears: `ViewOnSite path={dto.path}` in edit page headers.

### FormBuilder extra input types (assets)

| `inputType` | Component | Use |
| --- | --- | --- |
| `list` | `ListInput` | repeatable rows; `listColumns: [{key,label,placeholder}]` or plain strings; add/move/remove |
| `color` | `ColorInput` | swatch picker + hex box |
| `markdown` | `MarkdownInput` | toolbar (bold, italic, heading, lists, link) + Preview tab using the site's renderer |
| `options` | `OptionsInput` | product choice groups (name, must choose, can pick several, choices with price) + one-click `presets` |
| `view` | `customView(values, setValues)` | headings, palettes, computed previews, buttons that fill fields |
| `gap` | — | empty grid cell |

## Lists

- Every list row uses `RowActions`: 👁 **View details** (`useDetailModal(resource)` → `/admin/<resource>/detail?id=`,
  read-only popup listing every field in plain words, thumbnails for images, Yes/No, money, dates; footer has View
  on website + Edit) or `viewPath` for records with their own page (orders, messages) · ↗ **View on website** (when
  the record has a public `path`) · ✏️ **Edit** · 🗑 **Delete** (`confirm('Delete “<name>”? This can't be undone.')`).
  Each icon has a hover/focus tooltip and an `aria-label` naming the item.
- Workflow records (orders): an inline status `<select>` in the row offering only legal next states
  (`ALLOWED_TRANSITIONS[current]`), calling `PUT /admin/orders/status?id=`; the server enforces the same table.
  Show status as coloured pills elsewhere.
- Search box, filters (`FilterBuilder`, date range), sortable whitelisted columns, pagination 20, empty state text.

## Layout

- Grouped sidebar: Dashboard · Content (pages, posts, banners, FAQs) · Catalog · Orders/Inbox · Site settings
  (one entry per settings group) · People (users) · Activity log.
- Dashboard: KPI cards + **quick actions** ("Add a product", "Write a post", "Edit home page", "View website").
- Activity log page + per-record History (see `audit-trail.md`).
- Roles: hide menu entries the role can't use; the server is still the gate.
- Media picker: upload or pick from the library; image fields store `/media/<file>` paths.


## Ordering UX: delivery/pickup + branch asked once

- First visit: the delivery/pickup + branch (+ area) picker opens by itself after load (requestIdleCallback, then a
  separate task for showModal + scroll lock, so it never blocks first paint). The choice is saved in localStorage; closing
  it without choosing sets an "asked" flag — it never pops up again. Header pill and cart change it any time.
- Checkout without a choice: no guessed delivery fee, no address field, the main button reads "Choose delivery or pickup"
  and opens the picker (no form errors first); the picker also opens on arrival. Order tracking never prompts.
- A single branch offering the chosen type is preselected.


## Form keyboard & accessibility rules (found in a Playwright walkthrough)

- Every `<button>` gets an explicit `type`. An untyped button inside a form is a submit button, and Enter in any field
  "clicks" the FIRST one — with Cancel first, Enter silently threw the form away. Cancel/others `type="button"`; the save
  button `type="submit"` with `onClick={(e) => { e.preventDefault(); save(); }}`, and `<form onSubmit>` preventDefaults and
  runs the same save (validation + reveal first error) — Enter saves exactly once.
- Inputs: link the floating label (`<label htmlFor={useId()}>`), `aria-invalid` + `aria-describedby` → error text, and only
  attach a `<datalist>` (unique id) when there are suggestions — a shared empty datalist makes every box a "combobox".
- `autoComplete` per field: login `username` / `current-password`; user-create & change-password `new-password` (otherwise
  browsers autofill the admin's own saved password into someone else's account form).
- Typeahead selects: filter by the typed text locally, ↓/↑ move, Enter picks (preventDefault so it never submits), Esc
  closes; `role=combobox` + `aria-expanded/controls/activedescendant`, list `role=listbox`, items `role=option`
  (`onMouseDown` + preventDefault so the pick lands before blur closes the list).
- List "Items" columns count units (sum of quantities), not order lines.
- Seed data must use id-based links (compute paths after seeding the menu) — never slug URLs in banners/CTAs.
- After every test run, delete test records (FAQs, products…) — one leftover test FAQ ended up on the live home page.
