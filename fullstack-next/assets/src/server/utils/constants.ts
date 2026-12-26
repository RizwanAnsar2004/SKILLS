export enum UserRoles {
  SuperAdmin = 0,
  Admin = 1,
  Editor = 2,
}

export const AdminRoles = [UserRoles.SuperAdmin, UserRoles.Admin];
export const ContentRoles = [UserRoles.SuperAdmin, UserRoles.Admin, UserRoles.Editor];

/** swr-cache tags: services cache under a tag, writes call invalidateContent(tag). */
export const CacheTags = {
  Site: "site",
  Catalog: "catalog",
  Content: "content",
} as const;

// project enums (order status, order type …) go below as TS enums with numeric values stored as TINYINT
