#!/usr/bin/env node
/*
 * Generic tailored-résumé generator for the linkedin-auto-apply skill.
 *
 * Usage:
 *   node generate_resumes.js <profile.json> <jobs.json> <outDir>
 *
 * profile.json:
 *   { "name":"...", "contact":[{"label":"Email","href":"mailto:..","text":".."}, ...],
 *     "experience":[{ "title":"..","org":"..","date":"..","bullets":["..",..] }, ...],
 *     "projects":{ "<key>":{ "title":"..","tag":"..","bullets":["..",..] }, ... } }
 *
 * jobs.json: [
 *   { "file":"01_company_role.html", "role":"Job-matched title",
 *     "company":"Company", "summary":"HTML summary tailored to the JD",
 *     "skills":[["Category","values"], ...],
 *     "projOrder":["projKey1","projKey2", ...] }, ...
 * ]
 *
 * Writes <file>.html and <file>.pdf into outDir. PDF via headless Chrome (auto-detected).
 * NOTHING is invented here — all content comes from the JSON the caller assembled from
 * the user's real résumé. Keep it truthful.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const [, , profilePath, jobsPath, outDirArg] = process.argv;
if (!profilePath || !jobsPath) {
  console.error('Usage: node generate_resumes.js <profile.json> <jobs.json> [outDir]');
  process.exit(1);
}
const profile = JSON.parse(fs.readFileSync(profilePath, 'utf8'));
const jobs = JSON.parse(fs.readFileSync(jobsPath, 'utf8'));
const OUT = path.resolve(outDirArg || 'Tailored_Resumes');
fs.mkdirSync(OUT, { recursive: true });

const CSS = `
:root{--ink:#1a2230;--muted:#55617a;--accent:#0f5a72;--accent-soft:#e7f0f4;--line:#d6dce6;--page:#fff}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:"Segoe UI",-apple-system,"Helvetica Neue",Arial,sans-serif;color:var(--ink);background:#eef1f5;line-height:1.42;font-size:10.4px}
.page{max-width:820px;margin:22px auto;background:var(--page);padding:40px 46px 44px;box-shadow:0 4px 24px rgba(20,30,50,.12)}
header{border-bottom:2.5px solid var(--accent);padding-bottom:14px;margin-bottom:16px}
.name{font-size:28px;font-weight:700;letter-spacing:.4px}
.role{font-size:12.5px;font-weight:600;color:var(--accent);letter-spacing:2px;text-transform:uppercase;margin-top:3px}
.contact{margin-top:9px;font-size:9.8px;color:var(--muted)}
.contact .sep{margin:0 9px;color:var(--line)}
.contact a{color:var(--muted);text-decoration:none}
section{margin-top:16px}
h2{font-size:10.5px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase;color:var(--accent);padding-bottom:4px;margin-bottom:9px;border-bottom:1px solid var(--line)}
p.summary{font-size:10.6px;color:#33405a;line-height:1.5}
.skills{display:grid;grid-template-columns:158px 1fr;row-gap:5px;column-gap:14px}
.skills dt{font-weight:700;font-size:9.9px}
.skills dd{color:#3a465e;font-size:9.9px}
.entry{margin-bottom:12px}.entry:last-child{margin-bottom:0}
.entry-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
.entry-title{font-weight:700;font-size:11px}
.entry-org{font-weight:600;color:var(--accent);font-size:10.2px}
.entry-date{font-size:9.3px;color:var(--muted);white-space:nowrap;font-weight:600}
.tag{display:inline-block;background:var(--accent-soft);color:var(--accent);font-size:8.4px;font-weight:700;letter-spacing:.4px;padding:1.5px 7px;border-radius:9px;margin-left:8px;vertical-align:middle;text-transform:uppercase}
ul{list-style:none;margin-top:5px}
ul li{position:relative;padding-left:13px;margin-bottom:3px;font-size:9.9px;color:#33405a;line-height:1.4}
ul li::before{content:"";position:absolute;left:2px;top:6px;width:4px;height:4px;border-radius:50%;background:var(--accent)}
li b{color:var(--ink);font-weight:600}
@media print{body{background:#fff;font-size:10.2px}.page{margin:0;max-width:100%;box-shadow:none;padding:26px 32px}@page{size:A4;margin:11mm}section,.entry{page-break-inside:avoid}}
`;

const esc = s => String(s);
function contactHTML() {
  return profile.contact.map(c =>
    c.href ? `<a href="${esc(c.href)}">${esc(c.text)}</a>` : esc(c.text)
  ).join('<span class="sep">|</span>');
}
function experienceHTML() {
  return `<section><h2>Professional Experience</h2>` + profile.experience.map(e =>
    `<div class="entry"><div class="entry-head"><div><span class="entry-title">${esc(e.title)}</span> &nbsp;&mdash;&nbsp; <span class="entry-org">${esc(e.org)}</span></div><div class="entry-date">${esc(e.date)}</div></div><ul>${e.bullets.map(b => `<li>${b}</li>`).join('')}</ul></div>`
  ).join('') + `</section>`;
}
function projectsHTML(order) {
  const keys = (order && order.length) ? order : Object.keys(profile.projects);
  return `<section><h2>Key Projects</h2>` + keys.filter(k => profile.projects[k]).map(k => {
    const p = profile.projects[k];
    const tag = p.tag ? `<span class="tag">${esc(p.tag)}</span>` : '';
    return `<div class="entry"><div class="entry-head"><div><span class="entry-title">${esc(p.title)}</span>${tag}</div></div><ul>${p.bullets.map(b => `<li>${b}</li>`).join('')}</ul></div>`;
  }).join('') + `</section>`;
}
function skillsHTML(rows) {
  return `<section><h2>Technical Skills</h2><dl class="skills">` +
    rows.map(([dt, dd]) => `<dt>${esc(dt)}</dt><dd>${dd}</dd>`).join('') + `</dl></section>`;
}
function build(job) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${esc(profile.name)} — ${esc(job.role)} — ${esc(job.company)}</title><style>${CSS}</style></head><body><div class="page"><header><div class="name">${esc(profile.name)}</div><div class="role">${esc(job.role)}</div><div class="contact">${contactHTML()}</div></header><section><h2>Professional Summary</h2><p class="summary">${job.summary}</p></section>${skillsHTML(job.skills)}${experienceHTML()}${projectsHTML(job.projOrder)}</div></body></html>`;
}

function findChrome() {
  const cands = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    (process.env.LOCALAPPDATA || '') + '/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  ];
  return cands.find(p => { try { return fs.existsSync(p); } catch { return false; } });
}
const chrome = findChrome();
const tmpProfile = path.join(OUT, '.chrome-pdf-profile');

// RULE: résumé filenames are ONLY the applicant's name + an index — nothing else.
// e.g. Rizwan_Ansar_Resume_0.pdf  (NOT the company/role). Index is 0-based.
const namePrefix = String(profile.name || 'Applicant').trim().replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
jobs.forEach((job, idx) => {
  const fileName = `${namePrefix}_Resume_${idx}.html`;
  const htmlPath = path.join(OUT, fileName);
  fs.writeFileSync(htmlPath, build(job), 'utf8');
  console.log('wrote', fileName);
  if (chrome) {
    const pdfPath = htmlPath.replace(/\.html$/i, '.pdf');
    try {
      execFileSync(chrome, ['--headless=new', '--disable-gpu', '--no-first-run',
        '--user-data-dir=' + tmpProfile, '--no-pdf-header-footer',
        '--print-to-pdf=' + pdfPath, 'file:///' + htmlPath.replace(/\\/g, '/')],
        { stdio: 'ignore' });
      const sz = fs.statSync(pdfPath).size;
      console.log('  -> pdf', path.basename(pdfPath), sz + 'b', sz < 25000 ? '(WARN: looks blank)' : 'ok');
    } catch (e) { console.error('  ! pdf failed:', e.message); }
  } else {
    console.error('  ! Chrome not found — HTML only. Convert manually (see SKILL.md).');
  }
});
console.log('DONE ->', OUT);
