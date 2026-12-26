# Video script — OpenCode unauthenticated local-server RCE (CVE-2026-22812)

- **Source scene file:** `scripts/opencode_rce_short.py`
- **Output:** `out/opencode_rce_short.mp4`
- **Tone:** Gen-Z lite (light sprinkle, no emoji — spoken) · **Framing:** defensive/educational
- **Render:** `PYTHONUNBUFFERED=1 .venv/bin/python scripts/opencode_rce_short.py --aspect 9:16 --engine chatterbox --out out/opencode_rce_short.mp4`

## Narration (9 scenes)

1. **Hook:** ok real quick. if you use OpenCode, the AI coding agent, heads up. a while back, any website you opened could run commands on your machine. yeah, really.
2. so here's the deal. OpenCode ran a little web server on your own computer. problem is, it had no authentication.
3. it's rated eight point eight. high. that means full command execution, as you, on your box.
4. so how? the local server had permissive CORS. so any website's JavaScript could talk to it, and tell the agent to run shell commands.
5. and that's the scary part. you just visit a page. no install, no click. it runs code as you.
6. this one hit every version before one point oh point two sixteen.
7. the fix is easy. update to one point oh point two sixteen or later. and honestly, just stay on the latest.
8. as a stopgap, close OpenCode when you're not using it, and firewall that local port. but updating is the real fix.
9. so do it now. update, restart, check your version. and heads up, there've been newer flaws too, so keep it current. follow for more.

## Facts (real)

- **CVE-2026-22812 (primary, this video):** OpenCode < **1.0.216** started an **unauthenticated local HTTP server** with permissive CORS → any local process or any website (via CORS) could execute arbitrary **shell commands as the user**. CVSS 3.1 **8.8 (High)**. Fixed in **1.0.216**. Stopgap: close OpenCode when idle, firewall the local server port.
- OpenCode = open-source AI coding agent by Anomaly (~71k★).
- **Newer issues (mention, "stay current"):**
  - **GHSA-632h-h47v-g4x4** (Datadog Security Labs) — RCE; vulnerable path from Apr 2026, fixed in **v1.18.22** (Aug 24, 2026); ~647k downloads of vulnerable versions.
  - **CVE-2026-22813** — XSS in the markdown/LLM-output renderer (no DOMPurify/CSP); fixed < 1.1.10; severity disputed (6.1–critical).
  - **Pillar Security (Oct 19, 2026)** — RCE via malicious MCP server during MCP OAuth (1.0.137–1.18.32, Windows/WSL); vendor calls malicious MCP servers "outside their threat model" — disputed, verify patch status.

## Sources

- https://securitylabs.datadoghq.com/articles/opencode-upgrade-remote-code-execution/
- https://www.sentinelone.com/vulnerability-database/cve-2026-22812/
- https://www.infosecurity-magazine.com/news/opencode-quietly-patched-critical/
- https://www.pointguardai.com/ai-security-incidents/opencode-ai-ui-turns-chat-output-into-code-cve-2026-22813
