export interface PaginationQuery {
  pageNumber: number;
  pageSize: number;
  sortColumn: string | null;
  sortDirection: "asc" | "desc";
  searchTerm: string | null;
  skip: number;
}

export const PaginationQuery = {
  fromSearchParams(params: URLSearchParams): PaginationQuery {
    const page = Number(params.get("pageNumber") ?? params.get("page") ?? 1);
    const size = Number(params.get("pageSize") ?? 20);
    const safePage = Number.isInteger(page) && page >= 1 ? page : 1;
    const safeSize = Number.isInteger(size) && size >= 1 && size <= 100 ? size : 20;
    const direction = (params.get("sortDirection") ?? "desc").toLowerCase() === "asc" ? "asc" : "desc";
    const search = (params.get("searchTerm") ?? params.get("search"))?.trim() || null;
    return {
      pageNumber: safePage,
      pageSize: safeSize,
      sortColumn: params.get("sortColumn")?.trim() || null,
      sortDirection: direction,
      searchTerm: search ? search.slice(0, 100) : null,
      skip: (safePage - 1) * safeSize,
    };
  },

  optionalInt(params: URLSearchParams, name: string): number | null {
    const raw = params.get(name);
    if (raw === null || raw === "") return null;
    const num = Number(raw);
    return Number.isInteger(num) ? num : null;
  },

  optionalBool(params: URLSearchParams, name: string): boolean | null {
    const raw = params.get(name);
    if (raw === "true" || raw === "1") return true;
    if (raw === "false" || raw === "0") return false;
    return null;
  },
};

export function applySort<T extends string>(
  query: PaginationQuery,
  allowed: readonly T[],
  fallback: T,
): Record<string, "asc" | "desc"> {
  const match = allowed.find((c) => c.toLowerCase() === query.sortColumn?.toLowerCase());
  return { [match ?? fallback]: query.sortDirection };
}
