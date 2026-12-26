---
name: linkedin-profile-optimizer
description: >-
  Rewrite a LinkedIn profile so recruiters find it and want to reply: headline, About, experience,
  skills, featured items, settings and keywords. Use for "optimize my LinkedIn", "LinkedIn headline",
  "LinkedIn summary", "sync my resume with LinkedIn", "get more recruiter messages", "improve my LinkedIn
  visibility". Produces text to paste in. Not for finding or applying to jobs; that is
  linkedin-auto-apply.
---

# LinkedIn Profile Optimizer

Turn a real career into a profile that shows up in recruiter searches and reads like a person wrote it.

## Rules

- **Never invent anything.** Titles, dates, employers, skills and numbers come from the user. If a bullet
  needs a metric you don't have, ask, or write it without one. Never leave a made-up figure as a
  placeholder.
- **Titles and dates must match the résumé.** Recruiters compare the two.
- **Deliver text to paste.** Don't edit the live profile unless the user asks.
- **Write for the target role**, not for everything the person has ever done.

## Workflow

### 1. Gather

Ask only for what is missing:
- The current profile: pasted text, or LinkedIn's "Save to PDF" export
- The résumé, if there is one
- The target: role titles, seniority, location or remote, industry
- Whether the job search is confidential, which affects the Open to Work setting
- 3–5 job descriptions they would apply to; offer to find some if they have none

### 2. Build the keyword list

From those job descriptions, list the titles, tools, methods and domain terms that keep recurring. Split
them into **has it** and **doesn't have it**. Use only the first group; report the second as gaps.

### 3. Assess, then rewrite section by section

Say what is weak and why, then give finished text for each section below.

### 4. Deliver

Use the output format at the end and offer to adjust the tone.

## Section guide

### Headline (220 characters)

Usually the section most worth fixing, because it appears next to the name in search results.

**Pattern:** `[Target role] | [2–3 key skills or domain] | [proof or value]`

| Weak | Strong |
|---|---|
| Looking for opportunities | Backend Engineer \| .NET, PostgreSQL, AWS \| Payment systems handling 2M transactions a month |
| Student at University | Data Analyst \| SQL, Python, Power BI \| Turning sales data into weekly decisions |

Start with the title recruiters type, not an internal one ("Software Engineer", not "Ninja III").

### About (2,600 characters; aim for 3–5 short paragraphs)

Only the first lines show before "see more", so open with the strongest point.

1. **Hook:** what they do and for whom, in one or two sentences
2. **Proof:** two or three achievements with real numbers
3. **Strengths:** what they are best at, in plain words
4. **Direction:** what they want next (leave out if the search is confidential)
5. **Skills line:** the main keywords, comma-separated
6. **Contact:** how to reach them

First person, conversational. Skip "results-driven professional" and similar filler.

### Experience

For each role: a searchable title, one or two sentences on the company and scope, then 3–6 bullets.

- **Bullet pattern:** action + what + result. "Cut checkout time from 9s to 2s by moving pricing to a
  cached service" beats "Responsible for checkout performance".
- Give recent, relevant roles the most space; older ones can be one line.
- Work in keywords where they are true, and tag the skills used.
- Suggest media worth attaching: a launch, talk, article or repo.

### Skills

Add every skill that is true and relevant, most relevant first, and pin the three that match the target
role. Use the exact wording from job descriptions. Remove outdated skills that attract the wrong roles.

### Photo and banner

- **Photo:** recent, sharp, well lit, face filling most of the frame, dressed as they would be at work.
- **Banner (1584 × 396 px):** simple and related to their field. Keep the lower left clear, because the
  photo covers it.

### Featured and recommendations

- **Featured:** two to four items that prove the headline, such as a project, article, talk or portfolio.
- **Recommendations:** a few specific ones from managers, colleagues or clients beat many vague ones.
  Offer to draft a request that reminds the person of the project they shared.

### Settings

- **Open to Work:** set target titles, locations and job types. "Recruiters only" hides the badge and
  tries to hide it from the current employer, but LinkedIn doesn't guarantee that. Say so if the search is
  confidential.
- Check that location, industry and the public profile are filled in and visible.
- Suggest a custom profile URL if they still have the default.

### Activity (only if the user wants it)

Regular, useful activity helps people find the profile. Suggest a pace they can keep, such as one post a
week plus thoughtful comments, and three post ideas from their own work.

## Résumé and LinkedIn

| Keep the same | Change for LinkedIn |
|---|---|
| Employers, titles, dates, numbers | Tone: first person, conversational |
| Core achievements | Scope: broader keywords, not one job's |
| Career story | Detail: more context and media, plus contact info |

## Output format

```markdown
# LinkedIn profile: <name> → <target role>

## What is holding it back
<3–5 specific points, most important first>

## Headline
Current: …
New: …  (plus 1–2 alternatives)

## About
<full text, ready to paste>

## Experience
### <Role, Company>
<full text, ready to paste>

## Skills
Add: … · Pin: … · Remove: …

## Keywords
Used: … · Gaps (asked for by jobs, not in your background): …

## To do, in order
1. …

## Needs your input
<missing numbers or facts>
```
