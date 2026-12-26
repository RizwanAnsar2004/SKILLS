# Video script — Railway secrets breach (October 2026)

- **Source scene file:** `scripts/railway_breach_short.py`
- **Output:** `out/railway_breach_short.mp4`
- **Tone:** Gen-Z lite (light sprinkle, no emoji — spoken) · **Framing:** defensive/actionable
- **Note:** This is a **vendor breach, not a code CVE**. Keep it factual/measured ("may have been", "up to ~1.85%", "reports say").
- **Render:** `PYTHONUNBUFFERED=1 .venv/bin/python scripts/railway_breach_short.py --aspect 9:16 --engine chatterbox --out out/railway_breach_short.mp4`

## Narration (9 scenes)

1. **Hook:** ok real quick. if you deploy anything on Railway, go rotate your secrets right now. seriously, this one's important.
2. so Railway disclosed a breach. someone got into the internal systems that store your environment variables.
3. and yeah, those hold the good stuff. API keys, database passwords, registry tokens. some of them were even decrypted.
4. scope so far. up to around one point eight five percent of workspaces, roughly a hundred thousand, may be affected. accounts themselves weren't touched. but the investigation's still going.
5. here's why it matters. those secrets unlock your databases and your third-party accounts. reports say attackers were even after AI provider keys.
6. Railway's response was aggressive. they paused every deployment, and invalidated all API tokens and sessions. that broke some running containers, ngl.
7. so what do you do? rotate every single secret you've stored in Railway. all of it. assume it's exposed.
8. then redeploy with the new secrets, and check your logs for anything sketchy. set up alerts if you haven't.
9. quick thing. this isn't a bug in your code. it's a platform breach. rotate, redeploy, monitor. follow for more breakdowns.

## Facts (real — Railway incident disclosed Oct 21, 2026)

- **What:** anomalous activity on internal systems that store customer **environment variables**. An unauthorized third party may have accessed encrypted env vars and, for some, obtained decrypted values.
- **At risk:** API keys, database credentials, private registry tokens.
- **Scope:** preliminary — up to **~1.85% of workspaces (~100k)** potentially affected; attacker reached internal systems ~Oct 20–22; **user accounts were not accessed**; investigation ongoing. No source code/volumes/DB contents stated accessed.
- **Response:** paused builds/deployments in all regions; invalidated all Railway API tokens + OAuth sessions (broke running containers that had loaded old tokens). Urged all customers to **rotate secrets**.
- **Context:** possibly part of a broader campaign against platform companies to reach AI inference provider keys. **No CVE** — not a bug in customer code.

## Sources

- https://blog.gitguardian.com/railway-october-2026-incident-environment-variables/
- https://www.rescana.com/post/developer-platform-security-incidents-railway-zeabur-tidb-cloud-october-2026
- https://thecybersecguru.com/news/railway-security-breach-environment-variables/
- https://openclassactions.com/news/data-breaches/railway-hack-api-keys-passwords-exposed-2026.php
