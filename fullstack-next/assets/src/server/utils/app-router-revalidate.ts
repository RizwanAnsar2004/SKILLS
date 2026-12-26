import { revalidatePath } from "next/cache";
import { onContentInvalidated } from "./revalidate";

const globalForFlag = globalThis as unknown as { appRevalidateRegistered?: boolean };

if (!globalForFlag.appRevalidateRegistered) {
  globalForFlag.appRevalidateRegistered = true;
  onContentInvalidated(() => revalidatePath("/", "layout"));
}
