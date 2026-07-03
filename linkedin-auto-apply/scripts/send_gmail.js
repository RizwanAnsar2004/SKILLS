#!/usr/bin/env node
/*
 * Gmail sender with attachments for the linkedin-auto-apply skill (Phase 6 + email
 * applications). Sends an email WITH the résumé PDF(s) attached, programmatically.
 *
 * CREDENTIALS ARE THE USER'S. This script uses an OAuth token the user created and
 * stored themselves. The assistant never types, reads, or handles the token/secret —
 * it only invokes this script. Do NOT paste tokens into chat or into any web field.
 *
 * One-time user setup (done by the user, outside the assistant):
 *   1. In Google Cloud Console: enable the Gmail API, create an OAuth Desktop client.
 *   2. Obtain an authorized token with scope https://www.googleapis.com/auth/gmail.send
 *      and save it as token.json next to credentials.json (e.g. via google's quickstart).
 *   3. `npm i googleapis` (in this scripts folder or globally).
 *
 * Usage:
 *   node send_gmail.js <config.json>
 * config.json:
 *   { "credentials":"C:/path/credentials.json", "token":"C:/path/token.json",
 *     "to":"user@example.com", "cc":"", "subject":"...", "body":"plain text",
 *     "attachments":["C:/.../Rizwan_Ansar_Resume_0.pdf", ...] }
 *
 * Prints the sent message id on success. Sending is irreversible — the caller must have
 * already shown the draft (to/subject/body/attachments) and gotten the user's "yes".
 */
const fs = require('fs');
const path = require('path');

async function main() {
  const cfgPath = process.argv[2];
  if (!cfgPath) { console.error('Usage: node send_gmail.js <config.json>'); process.exit(1); }
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  const { google } = require('googleapis');

  const cred = JSON.parse(fs.readFileSync(cfg.credentials, 'utf8'));
  const c = cred.installed || cred.web;
  const oAuth2 = new google.auth.OAuth2(c.client_id, c.client_secret, c.redirect_uris ? c.redirect_uris[0] : undefined);
  oAuth2.setCredentials(JSON.parse(fs.readFileSync(cfg.token, 'utf8')));
  const gmail = google.gmail({ version: 'v1', auth: oAuth2 });

  const boundary = 'b_' + Date.now().toString(36);
  const lines = [];
  lines.push(`To: ${cfg.to}`);
  if (cfg.cc) lines.push(`Cc: ${cfg.cc}`);
  lines.push(`Subject: ${cfg.subject}`);
  lines.push('MIME-Version: 1.0');
  lines.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
  lines.push('');
  lines.push(`--${boundary}`);
  lines.push('Content-Type: text/plain; charset="UTF-8"');
  lines.push('Content-Transfer-Encoding: 7bit');
  lines.push('');
  lines.push(cfg.body || '');
  for (const a of (cfg.attachments || [])) {
    const data = fs.readFileSync(a).toString('base64');
    const name = path.basename(a);
    lines.push(`--${boundary}`);
    lines.push('Content-Type: application/pdf');
    lines.push('Content-Transfer-Encoding: base64');
    lines.push(`Content-Disposition: attachment; filename="${name}"`);
    lines.push('');
    lines.push(data);
  }
  lines.push(`--${boundary}--`);

  const raw = Buffer.from(lines.join('\r\n')).toString('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const res = await gmail.users.messages.send({ userId: 'me', requestBody: { raw } });
  console.log('SENT id=' + res.data.id + ' attachments=' + (cfg.attachments || []).length);
}
main().catch(e => { console.error('SEND FAILED:', e.message); process.exit(1); });
