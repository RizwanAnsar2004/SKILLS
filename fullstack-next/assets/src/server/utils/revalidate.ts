import { swrCache } from "./swr-cache";

type InvalidationHook = (tags: string[]) => void;

const globalForHooks = globalThis as unknown as { appInvalidationHooks?: Set<InvalidationHook> };
const hooks = (globalForHooks.appInvalidationHooks ??= new Set());

export function onContentInvalidated(hook: InvalidationHook) {
  hooks.add(hook);
}

export function invalidateContent(...tags: string[]) {
  swrCache.invalidate(...tags);
  for (const hook of hooks) {
    try {
      hook(tags);
    } catch {
      continue;
    }
  }
}
