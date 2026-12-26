---
name: cv-job-apply-setup
description: First-time setup guide for a CV and job-apply pipeline: accounts needed, how the CV is generated from a master profile, the step-by-step apply process, thresholds and skip rules, browser automation (Playwright MCP), and a numbered setup checklist for a new user. Use when setting up or explaining this flow.
---

# CV + Job-Apply Pipeline: First-Time Setup Guide

This guide explains a personal system that (a) builds a tailored, ATS-safe CV from one master profile and (b) finds, filters and applies to jobs with help from Claude Code and a Playwright-driven browser. It was written by reading the source folder `Personal_Profiler`. Everything personal (name, email, phone, accounts) is replaced here with placeholders like `<YOUR_EMAIL>`; you supply your own.

Honest caveat up front: the repo has two layers. The **core** (`pipeline/generate_cv.py`, `ats_check.py`, `apply_tracker.py`, `master_profile.json`) is clean and portable. The **apply tooling** (`pipeline/apply_tools/`) grew organically and contains hard-coded paths, name/phone strings and one person's rules. You will have to adapt it (see section 7).

---

## 1. What the system does, end to end

```
 find jobs  ->  filter (eligibility)  ->  JD text  ->  tailored CV  ->  you review  ->  apply  ->  log + panel
 (LinkedIn     (apply_tools/          (jd/<id>.json  (generate_cv.py   (PDF + match    (company ATS  (applications_
 guest search,  eligibility.py)        or jobs/*.txt) + ats_check.py)    report)         form or email) log.tsv, panel)
 sheets, boards)
```

1. **Discover** jobs (LinkedIn public search, job-board spreadsheets, company career pages).
2. **Queue** them in a JSON file and **filter** out ones you cannot or will not take (pay floor, seniority, language, sponsorship, duplicates).
3. **Fetch the job description** (JD) for each survivor.
4. **Generate a tailored CV**: `generate_cv.py` scores every bullet/project/skill in your `master_profile.json` against the JD, picks and orders the best, writes `.docx`, `.md`, a match report, then runs the ATS check.
5. Optionally generate a **cover note / email** and a one-page cover letter PDF per job (`make_app.py`).
6. **You review** the CV (it is never sent unreviewed in the current rules).
7. **Apply**: through the company's own application form (browser automation) or by email to the employer.
8. **Log** every result to `pipeline/applications_log.tsv`; a local web **panel** shows reports.

Core design rules: one source of truth (the profile), no invented facts (gaps are reported, never inserted), no client names, no keyword stuffing.

---

## 2. Registration and onboarding: what you need

### Accounts and tools
| Need | Why | Required? |
|---|---|---|
| A dedicated **job-search Gmail** (separate from your personal one) | Used as the applicant email on all forms; app password lets scripts send application emails and read verification codes | Strongly recommended |
| Gmail **App Password** (needs 2FA on) | SMTP sending / read-only IMAP for OTP and verification links | Only for email-apply and code-reading scripts |
| **LinkedIn** account | Used to *find* jobs and see postings. Guest search works without login | Optional for discovery |
| Company ATS accounts (Workday, Greenhouse, Lever, Ashby, etc.) | Created on demand per employer; password stored locally | Created as you go |
| **Claude Code** (CLI) with an Anthropic plan | Drives the skills, browser automation and judgement steps | Yes |
| GitHub account/portfolio links | Linked from the CV | Optional |

### Information you must supply (about yourself)
- Name, email, phone, city/country, LinkedIn URL, GitHub URL, languages, time zone, relocation wording.
- Employment history: title, company, location, start/end (MM/YYYY), and honest bullets.
- Projects: name, your role, whether public (link allowed), URL, tags, bullets, a `weight`.
- Skills grouped by category, each tagged.
- Education, certifications.
- A `known_gaps` list: things the JD may ask for that you do NOT have, with a mitigation line (these are never claimed on the CV).
- Salary expectations and current salary (used in application forms), notice period, region-by-region relocation/sponsorship wording.
- Your own targeting rules: regions, seniority, pay floor, roles to skip.

### Rules you should write down early
Put these in `CLAUDE.md` (auto-loaded by Claude Code) so every session obeys them: target regions, pay floor, "no daily cap / daily cap", level, wording for relocation/visa, whether Claude may submit without asking, and the anti-fabrication rules.

---

## 3. How the CV is created and where its content comes from

### Inputs
| Source | File / folder | Role |
|---|---|---|
| Master profile | `pipeline/master_profile.json` | **Single source of truth.** Edit this, never a generated CV |
| Job description | `pipeline/jobs/<name>.txt` | Text of the ad, optionally with front-matter lines |
| Skill vocabulary | `VOCAB` dict inside `generate_cv.py` (~120 phrases mapped to tags) | Detects what a JD asks for |
| Raw material (optional) | `knowledge_base/papers`, `notes`, `extractions` | For the older academic LaTeX flow (section 3b) |
| Templates | `resume_builder/templates/` (`.cls`, `.tex`) | LaTeX flow only; the main flow writes `.docx` directly |
| Config | `config.md` | Personal info, page counts, provenance flags, corrections log |

### `master_profile.json` structure
Top-level keys: `_meta`, `personal`, `headlines` (per family), `summaries` (per family), `experience[]` (each has title, company, `company_generic`, location, start, end, `bullets` with tags), `projects[]` (`id, name, role, public, url, weight, tags, bullets`), `skills{group: [tagged items]}`, `education[]`, `certifications[]`, `known_gaps[]`.

Families: `ai`, `dotnet`, `backend`, `fullstack`, `fde`, `generic` (a few more title variants exist, e.g. frontend). Add your own families by editing `FAMILIES`, `headlines` and `summaries`.

### How tailoring works (`generate_cv.py`)
1. Read the JD; count hits for each tag in `VOCAB` (whole-word matching).
2. **Pick the family** (ai / dotnet / backend / fullstack / ...) by the dominant tag group; headline and summary switch to that family.
3. **Score** every bullet = sum of JD hit counts for the tags it carries (+ optional per-bullet `boost`).
4. Order experience bullets by score; trim to the caps (section 5).
5. Rank projects by `score + weight x 0.35`; take the top N, or the ones you pin.
6. Rank skills inside each group by score, order the groups by total score, drop groups that score 0 (except `Languages` or ones you force with `SkillsFirst`).
7. Write `out/<company-role>/` containing `.docx`, `.md`, `match_report.md`, then run `ats_check.py`.

### Job-file front matter (first lines of `jobs/<name>.txt`)
Optional directive lines, one per line, before the JD text:
`Role:`, `Company:`, `Location:`, `Headline:`, `Summary:`, `SkillsFirst: a, b`, `HideSkills:`, `HideJobs: <company>`, `HidePhone: yes`, `Projects: id1, id2, ...` (pin), `MaxProjects: n`, `Bullets: n`, `FirstJobBullets: n`, `OtherJobBullets: n`, `JobBullets: <Company>=n`, `ProjectBullets: id=n`, `BulletOrder: fixed`.

### Per-job writing
Beyond the CV, the rule set asks for a CV **summary written for that role** and a **short note about the company's actual product** (read their site or ad, no template). `make_app.py` also has pre-approved intro/highlight text per role type; override with the `HEADLINE`, `SUMMARY`, `NOTE`, `PROJECTS`, `ROLE` environment variables.

### 3b. The older academic/LaTeX flow (optional)
Claude skills in `.claude/skills/`: `setup-extract` (papers to extractions), `setup-build-kb` (experience files, bundles, taxonomy), `make-resume` (Phase 0 research, Phase 1 bullet plan, Phase 2 generate `.tex`), `make-cl` (cover letter), `critique` (8-dimension score), `edit-resume`, plus the router `claude-resume-kit`. Output is `.tex` only. In the current setup the final deliverable is `.docx` (LaTeX is not installed and PDFs from LaTeX parse worse in ATS). Most job seekers outside academia can skip this flow.

---

## 4. How it replies and applies: the full process

1. **Search** (all read-only, last 48 h, posted within 24 h preferred):
   - `li_guest.py out.json "Loc1|Loc2" "kw1|kw2" [hours=48] [remote=0|1]` : LinkedIn public search, no login.
   - `li_jd.py <queue_out.json> <search.json:REGION> ...` : fetches JDs, keeps relevant titles (software/AI/backend/.NET/Python/full stack), drops interns, managers, PHP/Java/Angular/mobile-native, QA, etc., writes `jd/<id>.json` and the queue.
   - `build_queue.py` does the same from scored Excel sheets in a sibling repo (see section 7).
2. **Filter**: `eligibility.py <queue.json> [--mark]` prints skip reasons; `--mark` records them as Skipped in the log (rules in section 5).
3. **Build the application**: `make_app.py <job id> [profile]` picks the role family from the title, writes a job file, runs `generate_cv.py`, converts the CV to PDF with LibreOffice (`soffice`), checks it is at most 2 pages, writes `email.md` and a cover-letter PDF, and saves `meta/<id>.json` (salary text, sponsorship answer, region, cover text, apply URL).
4. **Review gate**: open the PDF and show headline, summary and projects; submit only after approval. Read `match_report.md` for keywords the CV lacks.
5. **Submit**, by the first route that exists:
   - the company's own careers/ATS form (preferred; LinkedIn Easy Apply is switched off by policy);
   - email to the employer's hiring address using `send_app_mail.py <to> <job_out_dir> [docx|pdf]` (CV attached, `email.md` as body);
   - if no official route exists, list the job for a human instead.
   Browser form-filling runs Playwright scripts (section 6). Verification codes/links are read from the job mailbox by `get_code.py`, `get_link.py`, `wd_verify.sh`.
6. **Record**: `mark.py <id> Applied "<note>"` appends to `applications_log.tsv` (tab-separated: `job id, status, date, note`) and updates any sheets. Log replies, rejections and hand-offs as they happen. Statuses used: Applied, Skipped, Rejected, etc.
7. **Follow up**: `apply_tracker.py due` (7 days after applying by default) and `stats`.
8. **Review**: `python3 pipeline/panel/server.py` then open http://127.0.0.1:8787.

Safety stances baked in: never auto-solve CAPTCHAs/bot checks (skip those jobs), never reveal or print stored passwords, never invent facts for open-ended answers, free text uses relocation wording only (no visa/sponsorship asks).

---

## 5. Thresholds and rules

### Targeting and policy (from `CLAUDE.md`; these are one person's choices, set your own)
- Recency: jobs from the last 48 hours; apply within 24 hours of posting.
- One application per company per 30 days (enforced in `eligibility.py`).
- No daily cap on applications, but quality first: role-specific summary + company-product note on each.
- Mid-level titles; skip Senior/Lead unless the ad asks 4 years or less.
- Skip pure ML / data-science titles (AI Engineer titles pass).
- Skip on-site/hybrid in sponsorship markets (UK, DE, US, AU, EU) unless remote; Netherlands re-allowed (needs a recognised sponsor).
- No LinkedIn Easy Apply; CV reviewed before submit.
- Pay floor (only enforced when the ad states pay; no stated pay passes): Pakistan PKR 400,000/month; Gulf AED 12,000/month (other Gulf currencies converted at fixed rates); remote USD 2,000/month or USD 15/hour.

### `eligibility.py` skip reasons
`pay` (below floor), `targeting`, `level` (Senior/Lead and over 4 years or none stated), `role` (ML/data-science title), `seniority` (staff, principal, distinguished, head of, director, VP), `language` (required Dutch/German/French, or an ad written in that language unless English is stated as enough; needs 15+ marker words and over 1.5x the English markers), `residence` (must already live/hold work rights; not applied to Gulf region), `sponsorship` ("no visa sponsorship"; not applied to Gulf, remote, Pakistan), `already applying to <company>`. Recruiter/"confidential" employers are exempt from the duplicate check.

### Queue ranking (`apply_tracker.py`, base 50)
Country rank bonus `(10 - rank) x 5` (Poland/remote 1, Netherlands 2, Germany/Singapore 3, Canada 5, UAE 7, Saudi/Qatar 8, Kuwait/Bahrain/Oman 9); senior-type title -35; junior/associate/mid title +20; relevant tech title +15; remote +15; AI/LLM/RAG in title +12; "forward deployed" +40; agentic/voice/conversational +18; irrelevant (intern, sales, etc.) -60; "US remote" -55. Workbook `Match` verdict: strong +45, good +28, moderate +12, possible +8, stretch -5, weak -10. Experience band: junior/0-2 yrs +25, graduate +20, 2+ +15, mid +12, 3+ 0, 3-5 -5, 4+ -10, 5+ -25, senior/6+ -30, 8+ -35. `init` keeps listings scoring 60 or more, top 60. Follow-up due date = applied date + 7 days. Stats warns when 15+ applications give zero replies.

### CV size limits
- Experience bullets: up to 7 per job by default; the shipped job template uses current job 3, other jobs 4, first job 5 (via front matter).
- Projects: up to 5 (`max_projects`/`MaxProjects`); per-project bullet caps via `ProjectBullets`.
- Two pages maximum for the PDF (`make_app.py` reports page count); `ats_check.py` word count 300 to 1100 (warns outside).
- Font Calibri 10.5 pt, single column, ASCII hyphen bullets, MM/YYYY dates.

### `ats_check.py` (exit non-zero on FAIL)
Fails on tables, images, text boxes, header/footer content, non-standard headings, bad dates, odd characters. Warns on more than 2 fonts or over 1100 words. Keyword check: PASS at 70% or more of detected JD tags present in CV text.

### LaTeX-flow scoring (critique)
8 dimensions scored out of 100: 85+ submit; 80-84 strong; 75-79 good; 70-74 first draft; below 70 fundamental issues. ATS keyword match: 70%+ pass, 60-69 marginal, below 60 fail. Accuracy > Relevance > Impact > ATS > Brevity.

### Hard content rules
No client names (sector only); only approved public repos linked (`public: true`); no LOC/test counts; no claims for things in `known_gaps`; full-ownership verbs only for work you did alone; "et al." author format; scientific notation via `\ce{}` and `$\sim$` in LaTeX.

---

## 6. Browser/automation and login/session handling

- **Tool**: the **Playwright MCP server** inside Claude Code. The apply scripts are JavaScript functions of the form `async (page) => {...}` that Claude runs through the MCP "run code" tool, with `page` being the MCP-controlled browser. Templates live in `.playwright-mcp/` (`ea_*.js` LinkedIn flow, `ext_fill.tpl.js` generic external-ATS form filler, `wd_*.js` Workday, `pwc_*.js`, `gd_resolve.js`, etc.). Generators in `apply_tools/` (`ext_prep.py`, `batch_gen.py`, `ea_batch.py`, `prep.py`, `wd_job.py`) fill the template placeholders (`__PARAMS__`, `__JOBID__`) from `meta/<id>.json`.
- **Dry run vs submit**: `batch_gen.py <dry|submit> <ids...>` and `ext_prep.py <id> [submit]` default to a dry run that fills the form without sending.
- **Local helper server**: `jd_sink.py` listens on `127.0.0.1:8765`. The browser scripts POST JDs and results to it (saved under `jd/`), and request mailbox codes via `/code?key=<company>&n=<digits>`. Start it before a batch.
- **LinkedIn**: used only for discovery (guest search needs no session). If you do log in, you do it once manually in the MCP browser profile; the profile persists the session, no cookie files are handled by the scripts.
- **Company accounts**: when a site demands registration, `acct_secret.py new <site> <login_url> <used_for>` generates a unique 18-character password (mixed case, digit, symbol, starts with a letter) and stores it in `application_accounts.json` (mode 600, git-ignored); `serve` hands it to the browser once over a random localhost URL so it is never printed or echoed; `status` updates the note. `log_account.py` appends an account entry. File format (placeholders only):
  ```json
  {"note": "...", "updated": "YYYY-MM-DD",
   "accounts": [{"site": "<SITE>", "used_for": "<WHY>", "login_url": "<URL>",
                 "username": "<YOUR_JOB_EMAIL>", "password": "<GENERATED>",
                 "status": "Pending|Created YYYY-MM-DD", "created_on": "YYYY-MM-DD"}]}
  ```
- **Mailbox access**: `get_code.py`, `get_link.py`, `inbox.py` log in over IMAP (read-only, last 24 h, INBOX and Spam) using `GMAIL_USER` and `GMAIL_APP_PASSWORD` from a `.env` file. `send_app_mail.py` sends via SMTP SSL on port 465 using the same credentials.
- **Never** commit `application_accounts.json`, `.env`, `reports.db` or `.playwright-mcp/` (the repo `.gitignore` already covers the first, third and the last).
- Anything with a CAPTCHA or bot check is skipped.

---

## 7. First-time setup checklist

**A. Prerequisites**
1. Install: Python 3.10+, Node (for Claude Code), Claude Code CLI, LibreOffice (`soffice`, for PDF), `poppler-utils` (`pdfinfo`), Chrome/Chromium.
2. `pip install python-docx openpyxl` (core). The apply tooling also expects a venv at `pipeline/apply_tools/.venv`; create with `python3 -m venv pipeline/apply_tools/.venv` and install the same packages.
3. Add the Playwright MCP server to Claude Code (`claude mcp add playwright -- npx @playwright/mcp@latest`) and confirm `/mcp` lists it.

**B. Create the folder**
4. Copy the repo (or fork the kit) to a new folder; clear personal data: empty `pipeline/applications_log.tsv`, delete `pipeline/jobs/*`, `pipeline/out/*`, `pipeline/apply_tools/{jd,meta,queue_*.json,srv}`, `application_accounts.json`, `pipeline/panel/reports.db`, and the other personal files at the repo root (Fiverr, gig panel, video scripts, `*.xlsx`).
5. Make a new job Gmail, enable 2FA, create an App Password.

**C. Files to create or edit**
6. `pipeline/master_profile.json`: rewrite every section with your data (use the structure in section 3). Tag each bullet/project/skill using tag names from `VOCAB` in `generate_cv.py`; add new tags to `VOCAB` with real JD phrasing.
7. `config.md`: your name, email, phone, links, page counts, provenance flags, corrections.
8. `CLAUDE.md`: your targeting rules, pay floor, wording rules, anti-fabrication rules (rewrite the "Standing Job Sources" and "Targeting" sections).
9. `.env` holding `GMAIL_USER=<YOUR_JOB_EMAIL>` and `GMAIL_APP_PASSWORD=<APP_PASSWORD>`. The scripts currently read it from a sibling repo path `../email_summarize/.env`; change the paths in `get_code.py`, `get_link.py`, `inbox.py`, `send_app_mail.py` (it also imports `fetch_mail` from that repo) or recreate that small repo.
10. `application_accounts.json`: create the skeleton from section 6 with an empty `accounts` list, `chmod 600`.
11. Edit hard-coded personal strings: `make_app.py` (`SIG`, `CURRENT`, `INTRO`, `HIGHLIGHTS`, `PROJECTS`, `PROFILE_SRC`, salary figures in `region_terms`, the CV file names `Rizwan_Ansar_*`), `eligibility.py` floors, `build_queue.py` and `mark.py` (they point at a sibling `linkedin-reachout` repo of Excel sheets; skip these two if you don't keep such sheets, and remove the sheet-update part of `mark.py`).
12. Optional: `JDs/example_jd.txt` shows the JD format; put your first real JD in `pipeline/jobs/<company>-<role>.txt`.

**D. First run (CV only, no browser)**
13. `cd pipeline && python generate_cv.py jobs/<name>.txt` : writes `out/<company-role>/` and prints the ATS result.
14. Open `match_report.md` (gaps, scores), read every bullet in the `.docx`, fix `master_profile.json` (never the output), rerun.
15. Convert to PDF if needed: `soffice --headless --convert-to pdf --outdir <dir> <file>.docx`.

**E. Tracking**
16. `python apply_tracker.py init` (needs a jobs workbook; see `jobs_middle_east.xlsx` layout) or simply keep `applications_log.tsv` by hand. Use `next`, `applied <n> <cv folder>`, `status`, `due`, `stats`.
17. Start the panel: `python3 pipeline/panel/server.py` and open http://127.0.0.1:8787.

**F. Automated applying (after A-E work)**
18. Open Claude Code in the folder; it auto-loads `CLAUDE.md`. Ask it to run the loop: search, build queue, `eligibility.py`, `make_app.py`, show the CV, apply, log.
19. Start `python3 pipeline/apply_tools/jd_sink.py` (port 8765) in another terminal for browser batches.
20. Always start with `batch_gen.py dry ...` and read the result before using `submit`.
21. Back up your profile and log; keep secrets out of git.

---

## 8. Scripts at a glance

**Core (`pipeline/`)**
| Script | Purpose |
|---|---|
| `generate_cv.py <jd.txt>` | JD to tailored `.docx`, `.md`, `match_report.md`; runs ATS check |
| `ats_check.py <docx> [jd]` | Reads the CV back like a parser; PASS/WARN/FAIL |
| `apply_tracker.py init/list/next/applied/status/due/stats` | Ranked queue in an Excel `Applications` sheet; follow-ups |
| `panel/server.py`, `panel/sync.py` | Local reports panel and its SQLite sync/migrations |

**Apply tools (`pipeline/apply_tools/`)**
| Script | Purpose |
|---|---|
| `li_guest.py` | LinkedIn guest job search to JSON, skips logged jobs |
| `li_jd.py` | Fetch JDs, filter relevant titles, build queue |
| `build_queue.py` | Build queue from scored Excel sheets (sibling repo) |
| `find_ats.py` | Find the employer's own Greenhouse/Lever/Ashby posting |
| `eligibility.py` | Skip rules (pay, level, language, sponsorship, duplicates) |
| `make_app.py` | Per-job CV + PDF + email + cover letter + meta |
| `mark.py` | Log status (`Applied`, `Skipped`, ...), update sheets, `restore` |
| `send_app_mail.py` | Email an application with CV attached |
| `prep.py`, `ea_batch.py`, `ea_collect.py` | LinkedIn Easy Apply flow (disabled by current policy) |
| `ext_prep.py`, `batch_gen.py` | External ATS form filling scripts (dry/submit) |
| `wd_job.py`, `wd_verify.sh` | Workday flow and verification link |
| `get_code.py`, `get_link.py`, `inbox.py` | Read-only mailbox: OTP codes, links, listing |
| `jd_sink.py` | Local receiver on port 8765 for browser to disk |
| `acct_secret.py`, `log_account.py` | Create/store site passwords, never print them |

**Root-level extras (not part of CV/apply):** `add_*.py`, `make_jobs_excel.py`, `refresh_*.py`, `export_snapshot.py` (job-sheet building), `build_gig_panel.py`, `fiverr_*`, `freelancer_profile.md`, `make_*video.py` (freelance profile and intro video material).

---

## 9. Pitfalls
- Output folder and file names are hard-coded to one person's name; rename throughout.
- Several paths are absolute (`/home/<user>/Documents/GitHub/...`); search and replace them.
- The apply tooling is a record of one person's sessions; read each script before running it.
- Truthfulness is the rule that matters most: add a `known_gaps` entry for anything you lack and let the match report flag it instead of padding the CV.
