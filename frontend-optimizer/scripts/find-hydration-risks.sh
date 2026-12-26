#!/usr/bin/env bash
# Lists rendering code whose output can differ between the server and the
# visitor's browser (locale, timezone, randomness) — each is a hydration
# mismatch waiting to happen once the page is server-rendered.
#
# Usage: find-hydration-risks.sh [src-dir]   (default: src)
set -uo pipefail

SRC="${1:-src}"

section() { printf '\n== %s\n' "$1"; }

section "Locale-dependent number/date formatting (no explicit locale)"
grep -rnE --include='*.ts' --include='*.tsx' --include='*.js' --include='*.jsx' \
  'toLocale(String|DateString|TimeString)\((undefined)?\)|Intl\.(NumberFormat|DateTimeFormat)\((undefined)?\)' "$SRC" || true

section "Date formatting with a locale but no timeZone (check the call site)"
grep -rnE --include='*.ts' --include='*.tsx' --include='*.js' --include='*.jsx' \
  'toLocale(DateString|TimeString)\(["'"'"'][^)]*\)|DateTimeFormat\(["'"'"']' "$SRC" | grep -v 'timeZone' || true

section "Local-clock date parts"
grep -rnE --include='*.ts' --include='*.tsx' --include='*.js' --include='*.jsx' \
  '\.(getDate|getMonth|getFullYear|getHours|getDay)\(\)' "$SRC" || true

section "Non-deterministic values (check they are not used during render)"
grep -rnE --include='*.tsx' --include='*.jsx' \
  'Math\.random\(\)|Date\.now\(\)|new Date\(\)' "$SRC" || true

printf '\nReview each hit: anything rendered into server HTML must produce identical text\n'
printf 'in every browser locale and timezone (pin locale, pin timeZone, or render after mount).\n'
