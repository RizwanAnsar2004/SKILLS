# SKILLS

A collection of Claude Code skills.

## Skills

- **[linkedin-auto-apply](./linkedin-auto-apply/)** — résumé-driven LinkedIn job-hunt
  pipeline: discover jobs → score against the résumé → generate a JD-tailored résumé
  (HTML + PDF) per qualifying job → apply through the right channel → emailed summary.

## Install

Copy a skill folder into your Claude Code skills directory:

- User (global): `~/.claude/skills/`
- Project: `<repo>/.claude/skills/`

```bash
cp -r linkedin-auto-apply ~/.claude/skills/
```

Then invoke it in Claude Code (e.g. `/linkedin-auto-apply`) or trigger it naturally
("find and apply to LinkedIn jobs from my resume").

## ⚠️ Important notice (read before using linkedin-auto-apply)

Automating searches, applications, and messages on LinkedIn may violate LinkedIn's
[User Agreement](https://www.linkedin.com/legal/user-agreement) and can lead to account
restriction. This skill is built to be **human-paced and confirmation-gated** — it stops
for your explicit approval before every application, email, or message, and it never
handles your passwords, tokens, or CAPTCHAs. Use it as an **assistant**, at your own
discretion and risk. You are responsible for compliance with all platform terms.

## License

Provided as-is, no warranty. Use at your own risk.
