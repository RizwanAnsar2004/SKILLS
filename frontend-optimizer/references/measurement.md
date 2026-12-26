# Measurement

All snippets are for a Playwright tool that runs code against a `page` (e.g. the Playwright MCP's `browser_run_code_unsafe`). Each run uses a **fresh browser context** (cold cache, no cookies) so runs are comparable. Long batches get moved to the background — wait for the completion notification rather than polling.

## Contents
- Page metrics benchmark
- Listing / infinite-scroll benchmark
- Deferred-call timing (when do non-critical calls fire)
- Layout-shift attribution (what moved)
- Hydration stress test (locale + timezone)
- Server-side checks with curl
- Plain-language thresholds
- Figures file

## Page metrics benchmark

```js
async (page) => {
  const browser = page.context().browser();
  const measure = async (url, lang, opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, ...opts });
    await ctx.addInitScript((lang) => {
      // Adapt: how the site stores the chosen language (here localStorage _langid = 2 for Arabic).
      if (lang === 'ar') { try { localStorage.setItem('_langid', '2'); } catch {} }
      window.__lcp = 0; window.__cls = 0;
      new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    }, lang);
    const p = await ctx.newPage();
    let errors = 0;
    p.on('pageerror', () => errors++);
    p.on('console', m => { if (m.type() === 'error' && /hydrat|Minified React|did not match/i.test(m.text())) errors++; });
    const reqs = [];
    p.on('requestfinished', async (r) => { try { const s = await r.sizes(); reqs.push({ url: r.url(), type: r.resourceType(), method: r.method(), bytes: s.responseBodySize + s.responseHeadersSize }); } catch {} });
    await p.goto(url, { waitUntil: 'load', timeout: 60000 });
    await p.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(1500);
    const m = await p.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0];
      const fcp = performance.getEntriesByType('paint').find(e => e.name === 'first-contentful-paint');
      return { ttfb: Math.round(n.responseStart), fcp: Math.round(fcp?.startTime || 0), lcp: Math.round(window.__lcp), cls: +window.__cls.toFixed(3) };
    });
    const kb = a => Math.round(a.reduce((s, r) => s + r.bytes, 0) / 1024);
    await ctx.close();
    const api = reqs.filter(r => r.url.includes('/v1/'));   // adapt: the API path prefix
    return `lcp ${m.lcp} fcp ${m.fcp} cls ${m.cls} ttfb ${m.ttfb} req ${reqs.length} KB ${kb(reqs)} font ${kb(reqs.filter(r => r.type === 'font'))} img ${kb(reqs.filter(r => r.type === 'image'))} js ${kb(reqs.filter(r => r.type === 'script'))} api ${api.filter(r => r.method === 'GET').length} preflight ${api.filter(r => r.method === 'OPTIONS').length}${errors ? ' ERR ' + errors : ''}`;
  };
  // Warm-up once per URL (fills server/optimizer caches like real traffic would), then interleave before/after.
  const pages = { home: '/', product: '/product/123' };
  const out = [];
  for (const [name, path] of Object.entries(pages)) for (const lang of ['en', 'ar']) {
    await measure('http://127.0.0.1:3100' + path, lang);
    out.push(`${name}/${lang}`);
    for (let i = 0; i < 2; i++) {
      out.push('  before ' + await measure('http://127.0.0.1:3101' + path, lang));
      out.push('  after  ' + await measure('http://127.0.0.1:3100' + path, lang));
    }
  }
  return out.join('\n');
}
```

Notes:
- `responseBodySize` counts cross-origin images correctly; `performance` resource entries report 0 for them without `Timing-Allow-Origin`.
- An LCP of 0 means Chrome emitted no LCP entry in that run — record it as "–", don't average it in. An LCP equal to FCP usually means the largest paint was text before images arrived, which flatters slow pages.
- Preflights don't always appear as `OPTIONS` in Playwright's request events; confirm with a CDP session (`Network.requestWillBeSent` with `request.method === 'OPTIONS'`).

## Listing / infinite-scroll benchmark

Measures how many products show on arrival, how long until everything is loaded when a shopper scrolls, and how many batch requests that took. **Don't wait for `networkidle`** here — background refreshes can keep the network busy and the 15 s timeout then pollutes the timing. Poll from the start instead.

```js
const run = async (url) => {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const p = await ctx.newPage();
  let batches = 0;
  p.on('request', r => { if (r.method() === 'GET' && /GetNormalProductListing|Designers\/GetDetail/.test(r.url())) batches++; }); // adapt
  const t0 = Date.now();
  await p.goto(url, { waitUntil: 'domcontentloaded' });
  const cards = () => p.evaluate(() => new Set([...document.querySelectorAll('a[href^="/product/"]')].map(a => a.getAttribute('href'))).size);
  await p.waitForTimeout(1500);
  const arrival = await cards();
  let last = arrival, stable = 0, doneAt = Date.now();
  for (let i = 0; i < 80 && stable < 6; i++) {
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(400);
    const n = await cards();
    if (n === last) stable++; else { stable = 0; last = n; doneAt = Date.now(); }
  }
  await ctx.close();
  return `arrival ${arrival} | all ${last} at ${((doneAt - t0) / 1000).toFixed(1)}s | ${batches} requests`;
};
```

## Deferred-call timing

For "load X on intent or idle" changes, record *when* the calls fire relative to page load, on desktop and on a phone context (`{ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }`), and how fast the UI is ready when the user reaches for it early (hover 1 s after load, pointer parked mid-page first) and late (4.5 s).

## Layout-shift attribution

When CLS is non-zero, find what moved before guessing:

```js
await ctx.addInitScript(() => {
  window.__shifts = [];
  new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput && e.value > 0.01) window.__shifts.push({
    v: +e.value.toFixed(3), t: Math.round(e.startTime),
    src: (e.sources || []).slice(0, 3).map(s => { const n = s.node; return (n && n.tagName ? n.tagName + '.' + String(n.className || '').slice(0, 40) : String(n && n.nodeName)) + ` [y${Math.round(s.previousRect.y)}→${Math.round(s.currentRect.y)} h${Math.round(s.previousRect.height)}→${Math.round(s.currentRect.height)}]`; }),
  }); }).observe({ type: 'layout-shift', buffered: true });
});
```

Reading it: `h0→N` with `y0` means the node was absent (or off-screen) and appeared; a container growing (`h500→719`) means content replaced a shorter placeholder; everything moving up means something above it disappeared (often a skeleton shown *alongside* content). To see intermediate states, delay one API route (`page.route(pattern, r => setTimeout(() => r.continue(), 2500))`) and snapshot the DOM at intervals.

## Hydration stress test

Server-rendered text must be identical in every browser. Load each server-rendered page with odd locale/timezone combinations and count hydration errors (React error #418/#425, "did not match"):

```js
for (const path of pages) {
  const a = await measure(base + path, 'en', { locale: 'ar-SA', timezoneId: 'America/New_York' });
  const b = await measure(base + path, 'ar', { locale: 'de-DE', timezoneId: 'Pacific/Auckland' });
  // expect no "ERR" in either
}
```

The default test browser (en-US, local timezone) hides these bugs — real users in other locales trigger them.

## Server-side checks with curl

```bash
# Is the content in the HTML? How fast, how big?
curl -s "$URL" -o page.html -w 'code=%{http_code} ttfb=%{time_starttransfer} size=%{size_download}\n'
python3 -I -c "import re;h=open('page.html').read();t=re.sub(r'<script.*?</script>','',h,flags=re.S);print(' '.join(re.sub(r'<[^>]+>',' ',t).split())[:800])"
# Caching / compression of static assets and images
curl -s -o /dev/null -D - -H 'Accept-Encoding: gzip, br' "$URL/_next/static/..." | grep -iE 'cache-control|content-encoding'
# Does an API response change without a custom header? (before removing it)
diff <(curl -s "$API/x?langId=1" -H 'LangID: 1' | python3 -m json.tool) <(curl -s "$API/x?langId=1" | python3 -m json.tool)
```

## Plain-language thresholds

| Measure | Words for the user |
|---|---|
| LCP ≤ 1 s / 1–2.5 s / > 2.5 s | fast / OK / slow |
| CLS < 0.05 | "none" |
| 0.05–0.1 | "slight" |
| 0.1–0.25 | "noticeable" |
| > 0.25 | "bad" |

Express gains as "N× faster" and "X% less data"; average runs, ignore "–" runs, and keep the raw runs in the figures file.

## Figures file

One markdown file in the session scratchpad, appended per round, never rewritten:

```
## <Letter>. <Round name> — <date>, <where: live / local + which API>
Method: <tool, viewport, cold cache, runs, interleaving, ports>
| page/lang | before run1 | before run2 | after run1 | after run2 |
<raw numbers, format stated once: lcp/fcp/cls/KB/imgKB/api>
Notes: flaky runs, what changed, bugs found.
```

Mirror the headline numbers into a memory entry so they survive the session.
