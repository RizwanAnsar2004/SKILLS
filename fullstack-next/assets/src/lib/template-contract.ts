/**
 * Compile-time check that every template exports the same surface, so switching SITE_TEMPLATE can never break a page.
 * (tsconfig maps `@template` to one template for type-checking; this file checks each template against the other.)
 * A mismatch shows up as a type error naming the offending export.
 */
import type * as Minimal from "./minimal";
import type * as Playful from "./playful";

/** Export names of `B` that `A` is missing or exports with an incompatible type. */
type Mismatch<A, B> = { [K in keyof B]: K extends keyof A ? (A[K] extends B[K] ? never : K) : K }[keyof B];
type Ok<M> = [M] extends [never] ? true : M;

export const playfulCoversMinimal: Ok<Mismatch<typeof Playful, typeof Minimal>> = true;
export const minimalCoversPlayful: Ok<Mismatch<typeof Minimal, typeof Playful>> = true;
