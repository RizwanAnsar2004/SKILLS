import { Head, Html, Main } from "next/document";
import { isTemplate, resolveTemplate } from "@/templates/registry";
import { preloadsFor } from "@/templates/font-preloads";

/**
 * Public pages are zero-JS: no Next runtime or React reaches the browser — in dev as well as prod
 * (pages also set `unstable_runtimeJS: false`, which Next only honours in production builds).
 * All interactivity comes from the small vanilla bundle in src/client, loaded by components/site/shell.tsx.
 */
class HeadWithoutFrameworkJs extends Head {
  getPreloadDynamicChunks() {
    return [];
  }

  getPreloadMainLinks() {
    return [];
  }

  getPolyfillScripts() {
    return [];
  }

  getPreNextScripts() {
    return <></>;
  }

  getDynamicChunks() {
    return [];
  }

  getScripts() {
    return [];
  }

  /** Preload only the live design's fonts (Next would preload both designs' — everything _app imports). Same choice as pages/_app. */
  render() {
    const { __NEXT_DATA__, nextFontManifest } = this.context;
    const pageProps = __NEXT_DATA__?.props?.pageProps;
    const preview = __NEXT_DATA__?.query?.template;
    const template = isTemplate(preview) ? preview : resolveTemplate(pageProps?.shell?.site?.template ?? pageProps?.template);
    const appFonts = nextFontManifest?.pages?.["/_app"];
    if (nextFontManifest && appFonts) {
      this.context = { ...this.context, nextFontManifest: { ...nextFontManifest, pages: { ...nextFontManifest.pages, "/_app": preloadsFor(template, appFonts) } } };
    }
    return super.render();
  }
}

export default function Document() {
  return (
    <Html lang="en">
      <HeadWithoutFrameworkJs>
        {process.env.NODE_ENV !== "production" ? <style>{"body{display:block!important}"}</style> : null}
      </HeadWithoutFrameworkJs>
      <body id="top">
        <Main />
      </body>
    </Html>
  );
}
