---
name: react-panel-builder
description: >-
  Build or extend a React admin panel, dashboard or CRUD back-office from one fixed template
  (Vite + TypeScript, Tailwind v4, axios api layer, useListingApi, DynamicTable, FormBuilder,
  FilterBuilder, react-router auth). Use when scaffolding a new panel, or adding a listing page, data
  table, create/edit form, filter, paginated API listing, sidebar link or protected route to an
  existing one.
---

# React Panel Builder

Every panel uses the same tested template: Vite, React 19, TypeScript, Tailwind v4, an axios wrapper,
Formik + Yup, react-router v7 with token auth, and react-toastify.

**Follow the template; don't redesign it.** Shared infrastructure ships verbatim in `assets/`. Feature
code is written from the recipes in `references/`. Don't add libraries the template doesn't use
(react-query, SWR, zustand, shadcn).

## Pick the mode first

Does the project already have `src/hooks/useListingApi.ts` **and** `src/utils/api.ts`?

- **No, new project → init mode.** Follow `references/init-project.md`: create the Vite app, install
  the exact dependency set, copy `assets/config/*` and `assets/src/*`, set `.env`, run it. The result
  is a working panel with auth, layout, dashboard and a sample `listing` CRUD.
- **Yes → add mode.** Never re-scaffold. Build the piece from its recipe below.
- **An existing panel with a different structure →** match what is there; don't fight it.

## What to read

| Building | Read |
|---|---|
| New project from zero | `references/init-project.md` |
| Full CRUD resource: list, create/edit, routes, nav (the usual request) | `references/crud-resource.md` |
| List with pagination | `references/listing-and-pagination.md` |
| Data table | `references/table.md` |
| Create/edit form | `references/form.md` |
| Filters or search | `references/filter.md` |
| Route, auth guard or nav link | `references/routing.md` |
| Any API call | `references/api-layer.md` |
| Where files go | `references/folder-structure.md` |

## Non-negotiable rules

- **API:** always `api.get/post/put/delete` from `utils/api` with `getAuthHeader(token)`, then
  `if (res.failed) { notify.error(res.message); return }`. Never call axios or fetch in a page.
- **Listings:** always `useListingApi(url, token, { transformData, idExtractor, extraParams })`. Never
  hand-roll pagination or search state.
  - `transformData` is required and throws if missing. It maps the response to `{ data, totalCount }`.
  - Without `idExtractor`, `add`, `update` and `remove` silently do nothing.
- **Tables:** always `DynamicTable` with a `tableStructure[]`. Never a raw `<table>`.
- **Forms:** always `FormBuilder` with `design: FormItem[]`, a Yup `validationSchema` and `FormButtons`.
- **Filters:** always `FilterBuilder`, feeding its values into the listing's `setExtraParams`.
- **Feedback:** every success and error goes through `notify`.
- **Auth:** read the token from `useUserContext()`, never from localStorage.
- **Routing:** each resource has `/res` (list) and `/res/:id` (create when `id === "create"`, otherwise
  edit), both inside `PrivateRoute`, plus a sidebar link in `DashboardLayout`.
- **Styling:** Tailwind utilities plus the CSS vars `--primary`, `--light-white`, `--light-text`. Merge
  classes with `cn()`.

## Before you say done

Run `npm run build` (type-check and build). For a CRUD resource, also go through the Verify list at the
end of `references/crud-resource.md`.

## Branding

`assets/` carries no brand images. The `Logo` component (`components/global/Logo.tsx`) prints
`VITE_APP_NAME`; set that variable, or edit the component to show a real logo.
