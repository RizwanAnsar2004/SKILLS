export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}

export const PagedResult = {
  create<T>(items: T[], page: number, pageSize: number, total: number): PagedResult<T> {
    return { items, page, pageSize, total, hasMore: page * pageSize < total };
  },
};
