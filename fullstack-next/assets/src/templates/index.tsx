/**
 * `@template` — what pages import. Every export renders the active design's version of that piece, so pages never
 * know which design is live. The design comes from TemplateContext, set once per request by pages/_app from the
 * CMS choice (settings.theme.template, else SITE_TEMPLATE). Both designs export the same names (contract.ts).
 */
import { createContext, useContext, type ComponentType } from "react";
import * as minimal from "./minimal";
import * as playful from "./playful";
import { DEFAULT_TEMPLATE, type TemplateName } from "./registry";

export { fontClassFor, stylesFor } from "./assets";

const DESIGNS = { minimal, playful } as const;
type Design = typeof minimal;
type ComponentName = { [K in keyof Design]: Design[K] extends ComponentType<never> ? K : never }[keyof Design];

export const TemplateContext = createContext<TemplateName>(DEFAULT_TEMPLATE);

function pick<K extends ComponentName>(name: K): Design[K] {
  function Picked(props: object) {
    const Component = DESIGNS[useContext(TemplateContext)][name] as ComponentType<object>;
    return <Component {...props} />;
  }
  Picked.displayName = `Template(${name})`;
  return Picked as unknown as Design[K];
}

export const Art = pick("Art");
export const Header = pick("Header");
export const Footer = pick("Footer");
export const FloatingButtons = pick("FloatingButtons");
export const ProductCard = pick("ProductCard");
export const PageHero = pick("PageHero");
export const NotFoundView = pick("NotFoundView");
export const HomeView = pick("HomeView");
