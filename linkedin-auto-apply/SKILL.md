---
name: linkedin-auto-apply
description: End-to-end LinkedIn job-hunt pipeline driven from a résumé. Use when the user wants to find LinkedIn jobs matching their résumé, score the matches, generate a tailored résumé (HTML+PDF) per qualifying job, apply through the right channel (Easy Apply / external ATS / email from a hiring post / LinkedIn DM to the hiring manager), and get an emailed summary. Triggers: "find and apply to LinkedIn jobs from my resume", "auto-apply", "tailor my resume per job and apply", "job hunt pipeline".
---

# LinkedIn Auto-Apply Pipeline

A generic, résumé-driven pipeline: discover → score → tailor → apply → report.
It is fully parameterized — **assume nothing about the user; always ask.**

## Non-negotiable rules (read first)

1. **Assume nothing.** Every input below is collected from the user. Never invent a
   résumé path, location, email, keywords, seniority, or preferences. If a value is
   missing mid-run, stop and ask.
2. **Never fabricate résumé content.** Tailoring = re-ordering/re-emphasizing the
   user's *real* experience and surfacing JD keywords they genuinely have. If a JD
   requires a skill the user lacks, do NOT add it — report it as a gap instead.
3. **Confirmation gate before every irreversible action.** Submitting an application,
   sending an email, or sending a LinkedIn message is outward-facing and irreversible.
   Present a review (recipient, subject/body or the form to submit, résumé attached)
   and get an explicit "yes" before firing. Offer a per-item confirm or a single
   batch approval, but default to per-item for messages/emails.
4. **Credentials are the user's job.** Never type passwords, Gmail passwords, OAuth
   tokens, or API keys into any field. Never solve CAPTCHAs or bot-checks. If a step
   needs login or a CAPTCHA, hand it to the user and wait.
5. **Personal data into forms needs approval.** External ATS forms and Easy Apply
   screens often ask for personal details — confirm before entering/submitting.
6. **Résumé filenames = applicant name + index only, nothing else.** Each generated
   résumé (HTML and PDF) is named `Firstname_Lastname_Resume_<i>.pdf` (0-based index) —
   NO company, role, or other text in the filename (e.g. `Rizwan_Ansar_Resume_0.pdf`).
   `scripts/generate_resumes.js` enforces this from `profile.name`. Because the
   filename no longer identifies the job, **maintain a job↔résumé-index mapping** and
   include it in the Phase 5 log and the Phase 6 summary (which résumé index went to
   which job).
7. **Always attach the tailored résumé PDF.** Every job application (Easy Apply,
   external ATS, application email, LinkedIn DM) AND the Phase 6 summary email must
   carry the job's tailored résumé PDF. Never submit/send any of them without the
   résumé attached. See "Attachment mechanics" below for how per channel.

## Phase 0 — Intake (ask everything up front)

Use `AskUserQuestion` (batch related questions). Collect:

- **Résumé source** — file path, or a link (Google Drive / URL / Google Doc). If a
  link, download/read it first. Read the actual document; do not open it in a browser
  if a direct read works.
- **Target location(s)** and the location rule (e.g. "city X only; elsewhere must be
  remote"). Ask; never default.
- **Keywords / target roles** — propose some derived from the résumé but **confirm**
  before searching.
- **Score threshold** — the minimum match score to qualify (the user's example was
  `>75`). Confirm the number.
- **Job preferences** — seniority level, employment type, shift tolerance, salary
  floor, on-site/hybrid/remote, industries to include/exclude, companies to avoid.
- **Auto-apply?** — on or off. If on, confirm the routing (Phase 5) and the
  confirmation posture (per-item vs batch).
- **Email sending method** — ask the user to either (a) provide their own Gmail API
  setup (they configure OAuth locally; see Phase 6 — you never handle the secret), or
  (b) fall back to **browser Gmail** where they are logged in and you draft, they
  review & send. Ask which.
- **Summary recipient email** — the address to send the final report to. Confirm it;
  do not assume the session/system email.

## Phase 1 — Profile extraction

Read the résumé, extract: name, contact, years of experience, core stack, domains,
notable projects. **Show the extracted profile back to the user and confirm** before
proceeding.

## Phase 2 — Job discovery

Browser automation (Chrome MCP). LinkedIn public **Jobs** search works logged-out;
**Posts** search does not.

- **Jobs search (guest):**
  `https://www.linkedin.com/jobs/search/?keywords=<kw>&location=<loc>&sortBy=R`
  Remote filter: add `&f_WT=2`. Dismiss the sign-in modal, then `get_page_text`.
- **Collect job IDs** on a results page with one `javascript_tool` call:
  ```js
  JSON.stringify([...document.querySelectorAll('a[href*="/jobs/view/"]')].map(a=>{
    const m=a.href.match(/jobs\/view\/(?:[^\/]*-)?(\d+)/);
    const card=a.closest('li')||a; 
    return {id:m&&m[1],
      title:card.querySelector('h3')?.innerText?.trim(),
      company:card.querySelector('h4')?.innerText?.trim()};
  }).filter(x=>x.id&&x.title).filter((x,i,a)=>a.findIndex(y=>y.id===x.id)===i))
  ```
- **Fetch the real JD** per job (guest fragment — full text, no login):
  navigate to `https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/<id>` then
  `get_page_text`. Do NOT `fetch()` it from page JS (safety filter blocks it).
- **Posts search** requires login. Ask the user to sign in themselves in the tab
  (you cannot). Then search
  `https://www.linkedin.com/search/results/content/?keywords=<kw>` and extract
  hiring posts + the poster/contact.

## Phase 3 — Scoring (rubric, transparent)

Score each job 0–100 against the confirmed profile. Suggested weights:

- **Stack / keyword overlap (40)** — required tech the user actually has.
- **Seniority & years fit (25)** — penalize hard if required years ≫ the user's.
- **Domain match (15)** — e.g. fintech/payments/banking bonus if relevant.
- **Role-type fit (10)** — backend vs full-stack vs frontend vs other-language.
- **Freshness / actively-hiring (10)**.

**Read the JD before scoring — titles lie.** (A "fintech backend" role may be Node.js;
a "Lead .NET" role may need 8+ yrs + Azure.) Keep only jobs `>= threshold`. Present a
scored table with a one-line rationale each and the honest gaps; get the user's
go-ahead before tailoring.

## Phase 4 — Tailored résumé per job (HTML → PDF)

For **each** qualifying job, generate a résumé curated to that JD:
- Job-matched title, a rewritten summary using the JD's vocabulary, a skills grid
  re-ordered to surface the JD's screened keywords (truthful only), projects ordered
  by relevance.
- Use `scripts/generate_resumes.js` — it reads `profile.json` + `jobs.json` and writes
  one styled, ATS-friendly HTML per job. Output filenames are name + index only
  (rule 6), e.g. `Rizwan_Ansar_Resume_0.pdf`; keep the index→job mapping separately.
- **Always convert to PDF right after** (see the `always-pdf-resumes` memory).
  `scripts/generate_resumes.js` calls headless Chrome to emit a `.pdf` beside each
  `.html`. Verify each PDF: `%PDF` header present, `/Type /Page` count ≥ 1, size
  ≈ 80KB for styled output (≈10–20KB means it rendered blank — investigate).

## Phase 5 — Apply routing (with the confirmation gate)

For each qualifying job, pick the channel **in this order**, then gate on confirmation.
**In every channel the job's tailored résumé PDF must be attached (rule 7).**

1. **LinkedIn Jobs + Easy Apply** → drive the Easy Apply flow and **attach/upload the
   tailored PDF** on the résumé step. Requires the user logged in. Fill screens, then
   **stop at the final Submit and confirm.** Never enter passwords; never solve CAPTCHAs.
2. **LinkedIn Jobs + external apply link** → open the external ATS, **upload the
   tailored PDF**, fill known fields, **confirm before entering personal data and before
   submit.**
3. **Job found in a Post** → apply by **email** to the contact in/behind the post,
   **résumé PDF attached** (Phase 6 method). **Confirm before send.**
4. **Nothing else applies** → send a concise **LinkedIn message** (DM) to the hiring
   manager / poster with a short pitch and **the résumé attached** (LinkedIn DM supports
   file attachments via the paperclip). **Confirm before send.**

Log per job: channel, résumé index/file used, score, match %, **résumé attached (y/n)**,
outcome (applied / needs-user / failed + reason).

### Attachment mechanics (important tooling limitation)

Browser automation **cannot inject a host file into a web file-input** here: the
`file_upload` tool no longer accepts filesystem paths, and native OS file-picker dialogs
are not controllable. So attaching in a *browser* flow needs one of:

- **Preferred for emails — send via the Gmail API / a local sender script** the user
  configured (Phase 6). A local script reads the PDF and attaches it programmatically,
  so email attachments are fully automatic. Use this whenever an email carries a résumé
  (application-by-email and the summary email).
- **Browser upload steps (Easy Apply, external ATS, browser-Gmail compose, LinkedIn DM)
  — only a *fresh disk upload* needs the user.** Injecting a new file from disk is
  blocked, so open the attach control, give the user the exact PDF path to pick, and
  wait. BUT prefer these no-manual paths when available:
  - **Easy Apply → select an already-uploaded résumé.** If the tailored PDF is already
    on the user's LinkedIn (pre-uploaded once, or uploaded on the first application),
    Easy Apply shows a résumé chooser — **click-select it** (a normal page click, fully
    automatable). Only the *first* upload per résumé is manual; reuse is automatic.
  - **External ATS → résumé URL / "Apply with LinkedIn".** If the form accepts a
    résumé URL or LinkedIn import, use it instead of a disk upload.
  So: first upload per résumé = one manual pick; subsequent attaches = automatic.

Whichever path is used, **verify the résumé is actually attached before the confirm/
submit gate** (e.g. the attachment chip is visible).

## Phase 6 — Summary email to the user

Compile and send a report to the user's confirmed address containing, per applied job:
**job title, company, job link, channel used, résumé PDF used, score, profile-match %,
status** — plus totals (applied / skipped / failed). **Attach every tailored résumé PDF
that was used** to this summary email (rule 7) — automatic via the Gmail API path; via
browser Gmail the user attaches them (see Attachment mechanics).

Sending method (as chosen in Phase 0):
- **Gmail API:** the user configures their own OAuth locally and runs/points to a tiny
  local sender script; you invoke it. **You never see or type the token/secret.**
- **Browser Gmail fallback:** with the user logged into Gmail in Chrome, open compose,
  draft To/Subject/Body, attach the report, then **confirm and let the send happen on
  approval.**

Always **confirm the summary email before sending** (it's an outward send).

## Voice & humanization (applies to ALL generated writing)

Everything the applicant "says" — application emails, LinkedIn DMs to hiring managers,
the résumé summary/bullets, any cover note — must read like a real person wrote it, in
the applicant's voice. This is about genuine, personalized, well-crafted writing — NOT
about disguising authorship or defeating spam/AI/bot detection.

Do:
- Write in first person as the applicant; warm, direct, concise.
- Ground every claim in the actual résumé — real projects, real numbers (e.g. "10k+
  users", "integrated Stripe & Bank of America"). No invented enthusiasm or facts.
- Anchor to ONE concrete, true detail about the role/company pulled from the JD, so it
  clearly isn't a mass-blast.
- Vary sentence length and rhythm. Plain verbs. One clear ask ("happy to share more" /
  "open to a quick chat").
- Lengths: application email ≈ 120–160 words; LinkedIn DM 2–4 sentences; résumé summary
  3–4 lines.
- If the user has past writing samples, mirror that voice; otherwise
  professional-conversational.

Avoid (AI tells):
- "I am thrilled/excited to leverage my synergies", "In today's fast-paced world",
  "As a highly motivated individual…", buzzword stacks, em-dash overload, identical
  openers across messages, and any leftover placeholders like `[Company]`.

Always show the drafted email/DM/note to the user at the confirmation gate; let them
tweak the voice before anything sends.

## Scripts

- `scripts/generate_resumes.js` — Node. Input: `profile.json`, `jobs.json`
  (array of `{file, role, company, summary, skills[[k,v]], projOrder[]}`). Output:
  tailored `.html` + `.pdf` per job, named `<Name>_Resume_<i>.pdf`. Auto-detects Chrome.
- `scripts/send_gmail.js` — Node (needs `googleapis`). Sends an email **with PDF
  attachments** via the Gmail API using the user's own OAuth token. Use for the summary
  email and email-applications so the résumé is attached automatically. The user owns
  and stores the credentials/token; the assistant only invokes the script.
- Chrome headless PDF (manual fallback):
  `chrome --headless=new --disable-gpu --no-first-run --user-data-dir=<tmp> --no-pdf-header-footer --print-to-pdf="out.pdf" "file:///abs/path.html"`

## Failure / stop conditions

Stop and ask the user when: login/CAPTCHA is required, a form wants payment or
sensitive personal data, an apply flow errors twice, a JD can't be fetched, or a
score/gap looks contradictory. Never loop-retry a failing browser action.
