# linkedin-auto-apply

An end-to-end, résumé-driven LinkedIn job-hunt pipeline for Claude Code.

**Pipeline:** intake → profile → discover jobs → score vs. résumé → tailor a résumé per
qualifying job (HTML + PDF) → apply via the right channel → emailed summary.

Fully parameterized — it asks for everything (résumé, location rule, keywords, score
threshold, preferences, email method, summary recipient) and assumes nothing.

## Files

- `SKILL.md` — the pipeline instructions and rules.
- `scripts/generate_resumes.js` — Node. Builds a styled, ATS-friendly HTML résumé per
  job from `profile.json` + `jobs.json`, then converts each to PDF via headless Chrome.
  Output files are named `<Name>_Resume_<i>.pdf`.
- `scripts/send_gmail.js` — Node (`npm i googleapis`). Sends email **with PDF
  attachments** via the Gmail API using **your own** OAuth token (you configure and
  store it; the assistant never sees the secret).

## Behavior guarantees

- **Truthful résumés** — tailoring re-emphasizes your real experience and surfaces JD
  keywords you genuinely have; it never invents skills. Gaps are reported, not faked.
- **Always PDF** — every résumé is exported to PDF right after creation.
- **Confirmation gates** — stops for your explicit "yes" before every apply / email / DM.
- **No credentials handled** — never types passwords, tokens, or API keys; never solves
  CAPTCHAs. Login and first-time file uploads are handed to you.

## Requirements

- Node.js (for the scripts), Google Chrome (for PDF export).
- For automatic email attachments: a Gmail API OAuth token you create yourself
  (scope `gmail.send`) + `googleapis`.

## ⚠️ See the repository README for the LinkedIn Terms-of-Service / account-risk notice.
