# Video script — OpenCode Console breach, stolen AI provider keys (October 2026)

- **Source scene file:** `scripts/opencode_keytheft_short.py`
- **Output (when rendered):** `out/opencode_keytheft_short.mp4`  ·  **Status: NOT rendered (stored only)**
- **Tone:** Gen-Z lite (light sprinkle, no emoji — spoken) · **Framing:** defensive/actionable
- **Note:** **Vendor breach, not a code CVE.** Distinct from the OpenCode local-server RCE
  (CVE-2026-22812) — different video (`opencode-local-rce.md`). Keep measured ("may have",
  "~1.4%", "reports say").
- **Render (only if asked):** `PYTHONUNBUFFERED=1 .venv/bin/python scripts/opencode_keytheft_short.py --aspect 9:16 --engine chatterbox --out out/opencode_keytheft_short.mp4`

## Narration (9 scenes)

1. **Hook:** ok real quick. if you saved your AI provider keys in OpenCode Console, go revoke them right now. people are getting charged over a thousand dollars overnight.
2. so OpenCode disclosed a breach. attackers hit an old system they were decommissioning, and grabbed the provider keys people had saved in Console.
3. we're talking your OpenAI, Anthropic, and Google keys. the ones you connected in the hosted console.
4. and the damage is real. some users got hit with unauthorized charges. one over seventeen hundred dollars overnight. a few Google Cloud projects even got suspended.
5. they're calling it a distillation attack. basically, free model compute, on your dime.
6. one important thing. this is the hosted Console. keys you set only in the local app never hit their servers, so those are fine.
7. scope so far is about one point four percent of Console users. but if you're not sure, just assume you're in it.
8. so here's your move. revoke and rotate every provider key you stored in Console. then check your billing for anything weird, and set spend limits.
9. quick recap. revoke, rotate, watch your bill. it's a platform breach, not your code. follow for more breakdowns.

## Facts (real — OpenCode Console breach, disclosed Oct 17, 2026)

- **What:** intruder reached a legacy/decommissioning OpenCode system (night of Oct 16) and may have exposed third-party **AI provider API keys** users saved in the hosted **OpenCode Console** (OpenAI, Anthropic, Google).
- **Impact:** unauthorized charges — some users reported **>$1,700 overnight**; some **Google Cloud projects suspended**. Described as a **"distillation attack"** (stolen keys used for cheap model compute).
- **Scope:** ~**1.4% of Console users**; affected accounts had linked external providers.
- **Key nuance:** co-founder Dax Raad said keys configured only in the **locally installed app never reach company servers** → local-only keys not exposed; this is a hosted-Console exposure.
- **Response:** urged affected users to **revoke + rotate** credentials; working with providers; mentioned possible reimbursement. **No CVE.**
- ⚠ One outlier report (TechBytes) claims a broader leak (cached keys, webhook secrets, GitHub/GitLab tokens, CLI 2.8.4) — unverified, conflicts with the 1.4% Console scope. Treat with caution.

## Sources

- https://thehackernews.com/2026/10/opencode-console-breach-may-have.html
- https://techcrunch.com/2026/10/19/hackers-hit-ai-coding-tool-opencode-running-up-charges-on-users-ai-accounts/
- https://www.bleepingcomputer.com/news/security/opencode-hack-exposes-api-keys-amid-ai-distillation-attacks/
- https://www.rescana.com/post/opencode-console-breach-exposes-openai-anthropic-and-google-api-keys-in-credential-theft-and-distillation-attack-october
