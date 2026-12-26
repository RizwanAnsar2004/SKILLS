# Video script — Node.js Brotli RCE (CVE-2026-111497)

- **Source scene file:** `scripts/node_security_short.py`
- **Output:** `out/node_security_short.mp4`
- **Tone:** Gen-Z lite (light sprinkle, no emoji — spoken) · **Framing:** defensive/educational only
- **Render:** `PYTHONUNBUFFERED=1 .venv/bin/python scripts/node_security_short.py --aspect 9:16 --engine chatterbox --out out/node_security_short.mp4`

## Narration (9 scenes)

1. **Hook:** ok real quick. if you run Node.js, you'll wanna see this. one compressed response can let an attacker run code on your server. no login needed.
2. so it's a critical bug buried deep in Node's Brotli decoder. that's the bit that unpacks compressed data.
3. it's rated around nine point two. critical. we're talking remote code execution, and leaking memory. tokens, secrets, whatever's in there.
4. so how? when Node decompresses Brotli data it doesn't control, the decoder writes past the end of a buffer. that corrupts memory, and that's the opening.
5. and here's the catch. Node's built-in fetch asks for Brotli by default. Express 5 auto-decompresses it too. so if your app pulls untrusted URLs or bodies, you're exposed, ngl.
6. rough part. it hits every supported release line. and Node twenty and twenty-five don't get a fix at all.
7. good news, the fix is easy. just update to twenty-two point twenty-three point four, twenty-four point twenty-two point one, or twenty-six point twelve point one.
8. there's no real workaround on this one. best you can do as a stopgap is not decompress untrusted Brotli. but honestly, just upgrade and restart.
9. so do it now. update, restart, and check your version with node dash v. follow for more breakdowns like this.

## Facts (real — Node.js Oct 21, 2026 security release)

- **Headline CVE:** CVE-2026-111497 — out-of-bounds write in Node's bundled **Brotli decoder** → remote code execution + memory disclosure. Nicknamed "Node2Shell".
- **Severity:** Node rates it High; Google (CNA) assigned CVSS 4.0 **9.2 (Critical)**; Singapore CSA listed CVSS v3.1 9.8.
- **Trigger:** app decompresses attacker-controlled Brotli data. Node's built-in `fetch` requests Brotli by default; **Express 5** auto-decompresses — so apps fetching untrusted URLs or decompressing untrusted bodies are the priority.
- **Affected:** all active lines (22.x, 24.x, 26.x). **Node 20 & 25 get no fix.**
- **Patched:** **22.23.4 / 24.22.1 / 26.12.1**. No upstream workaround — upgrade + restart.
- Part of a 10-CVE coordinated release (also High-sev TLS/DNS hostname-bypass issues: CVE-2026-105482/105483/106069).

## Sources

- https://nodejs.org/en/blog/vulnerability/october-2026-security-releases
- https://socprime.com/blog/cve-2026-111497-node-js-brotli-decoder-flaw-enables-remote-code-execution/
- https://www.rescana.com/post/nodejs-cve-2026-111497-node2shell-brotli-rce-october-2026
- https://blog.qualys.com/product-tech/2026/10/23/node-js-patches-brotli-remote-code-execution-flaw-find-vulnerable-runtimes-before-attackers-do
- https://www.csa.gov.sg/alerts-and-advisories/alerts/al-2026-154/
