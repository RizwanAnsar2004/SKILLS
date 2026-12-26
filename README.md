# SKILLS

A collection of Claude Code skills.

## Skills

- **[dotnet-builder](./dotnet-builder/)** — scaffold and modify ASP.NET Core Web API backends in one fixed layered structure.
- **[frontend-optimizer](./frontend-optimizer/)** — measure-first performance audits and fixes for websites, proven with before/after numbers.
- **[fullstack-next](./fullstack-next/)** — full-stack Next.js site with SEO-first public side, `/v1/api` backend and React CMS.
- **[linkedin-auto-apply](./linkedin-auto-apply/)** — résumé-driven LinkedIn job-hunt pipeline: discover jobs → score against the résumé → generate a JD-tailored résumé (HTML + PDF) per qualifying job → apply through the right channel → emailed summary.
- **[linkedin-profile-optimizer](./linkedin-profile-optimizer/)** — rewrite a LinkedIn profile for recruiter visibility.
- **[cv-job-apply-setup](./cv-job-apply-setup/)** — first-time setup guide for a CV generation and job-apply pipeline (accounts, CV build, apply steps, thresholds, browser setup, checklist).
- **[op](./op/)** — list pending OpenProject tickets or open one by number (read-only).
- **[op-fix](./op-fix/)** — investigate and fix assigned OpenProject tickets, then mark them Code Committed.
- **[python-builder](./python-builder/)** — scaffold and modify FastAPI backends in one fixed layered structure.
- **[react-panel-builder](./react-panel-builder/)** — build or extend a React admin panel / CRUD back-office from one template.
- **[software-engineer](./software-engineer/)** — turn a vague idea into an implementation-ready spec through discovery questions, no code.
- **[system-qa](./system-qa/)** — black-box QA of a live system without source code.
- **[system-tester](./system-tester/)** — write scoped test cases and run them for a system whose source you can read.
- **[video-pipeline](./video-pipeline/)** — code-driven narrated, captioned short videos (animated or whiteboard style, edge-tts, no GPU) rendered from Python scene scripts.
- **[website-info-collector](./website-info-collector/)** — crawl a whole site with a real browser into structured Markdown.
- **[website-redesign](./website-redesign/)** — autonomously redesign a live website into a modern, brand-specific new site.

## Install

Copy a skill folder into your Claude Code skills directory:

- User (global): `~/.claude/skills/`
- Project: `<repo>/.claude/skills/`

```bash
cp -r <skill-name> ~/.claude/skills/
```

Then invoke it in Claude Code (e.g. `/op`) or trigger it naturally. Placeholders such as
`<YOUR_OPENPROJECT_HOST>` must be replaced with your own values; credentials are read from local
files outside the repo.

## ⚠️ Important notice (read before using linkedin-auto-apply)

Automating searches, applications, and messages on LinkedIn may violate LinkedIn's
[User Agreement](https://www.linkedin.com/legal/user-agreement) and can lead to account
restriction. This skill is built to be **human-paced and confirmation-gated** — it stops
for your explicit approval before every application, email, or message, and it never
handles your passwords, tokens, or CAPTCHAs. Use it as an **assistant**, at your own
discretion and risk. You are responsible for compliance with all platform terms.

## License

Provided as-is, no warranty. Use at your own risk.
