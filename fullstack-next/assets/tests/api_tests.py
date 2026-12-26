#!/usr/bin/env python3
"""End-to-end API test runner — drives a RUNNING instance over HTTP.

Prints PASS/FAIL/SKIP per check and a summary. Exit code = number of failures (0 = green).
A 429 is a SKIP (rate limiter doing its job), not a FAIL — re-run after the window.

    python3 Tests/api_tests.py --base http://localhost:3000 --email admin@example.com --password '...'
    APP_BASE=... APP_ADMIN_EMAIL=... APP_ADMIN_PASSWORD=... python3 Tests/api_tests.py
"""

import argparse
import json
import os
import sys
import urllib.error
import urllib.request

try:
    import requests  # type: ignore
except ImportError:  # stdlib fallback so the suite runs on a bare server
    requests = None

USE_COLOR = sys.stdout.isatty() and os.name != "nt"


def paint(text, code):
    return f"\033[{code}m{text}\033[0m" if USE_COLOR else text


class Resp:
    def __init__(self, status, body):
        self.status_code = status
        self.text = body.decode("utf-8", "replace")
        try:
            self._json = json.loads(self.text) if self.text else None
        except ValueError:
            self._json = None

    def json(self):
        return self._json


def http(method, url, token=None, body=None, headers=None, timeout=30):
    h = {"Accept": "application/json", **(headers or {})}
    if token:
        h["Authorization"] = f"Bearer {token}"
    if requests is not None:
        r = requests.request(method, url, headers=h, json=body, timeout=timeout, allow_redirects=False)
        return Resp(r.status_code, r.content)
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        h["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=h, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return Resp(r.status, r.read())
    except urllib.error.HTTPError as e:
        return Resp(e.code, e.read())


class Runner:
    def __init__(self, base):
        self.base = base.rstrip("/")
        self.api = f"{self.base}/v1/api"
        self.passed = self.failed = self.skipped = 0

    def check(self, name, method, path, expect_status, token=None, body=None, predicate=None):
        """One API call: status + envelope ({data,message,success,statusCode}) + optional predicate(data, envelope)."""
        try:
            r = http(method, f"{self.api}{path}", token=token, body=body)
        except Exception as exc:
            return self._fail(name, method, path, body, f"HTTP {expect_status}", f"request error: {exc}")
        if r.status_code == 429:
            self.skipped += 1
            print(f"{paint('[SKIP]', '33')} {name} — rate limited (429)")
            return None
        env = r.json()
        ok = r.status_code == expect_status and isinstance(env, dict)
        ok = ok and env.get("success") is (expect_status < 400) and env.get("statusCode") == expect_status
        if ok and predicate is not None:
            try:
                ok = bool(predicate(env.get("data"), env))
            except Exception:
                ok = False
        if not ok:
            return self._fail(name, method, path, body, f"HTTP {expect_status}", f"HTTP {r.status_code}: {r.text[:400]}")
        self.passed += 1
        print(f"{paint('[PASS]', '32')} {name}")
        return env.get("data")

    def expect(self, name, ok, detail=""):
        if ok:
            self.passed += 1
            print(f"{paint('[PASS]', '32')} {name}")
        else:
            self.failed += 1
            print(f"{paint('[FAIL]', '31')} {name}" + (f"\n       detail  : {str(detail)[:400]}" if detail else ""))
        return ok

    def _fail(self, name, method, path, body, expected, actual):
        self.failed += 1
        print(f"{paint('[FAIL]', '31')} {name}")
        print(f"       request : {method} {self.api}{path}")
        if body is not None:
            print(f"       payload : {json.dumps(body)[:400]}")
        print(f"       expected: {expected}\n       actual  : {actual}")
        return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default=os.environ.get("APP_BASE", "http://localhost:3000"))
    ap.add_argument("--email", default=os.environ.get("APP_ADMIN_EMAIL"))
    ap.add_argument("--password", default=os.environ.get("APP_ADMIN_PASSWORD"))
    a = ap.parse_args()
    t = Runner(a.base)

    # ---- platform contract (keep these in every project)
    t.check("health", "GET", "/health", 200)
    t.check("unknown endpoint → JSON 404", "GET", "/does-not-exist", 404)
    t.check("unsupported method → JSON 405", "PATCH", "/health", 405)
    t.check("admin list without token → 401", "GET", "/admin/products", 401)
    t.check("bad id → 400", "GET", "/products/detail?id=abc", 400)

    token = None
    if a.email and a.password:
        data = t.check("login", "POST", "/auth/login", 200, body={"email": a.email, "password": a.password})
        token = (data or {}).get("token")
    t.check("wrong password → 401", "POST", "/auth/login", 401, body={"email": a.email or "x@example.com", "password": "wrong-password"})

    if token:
        # ---- CRUD round trip per resource: create → detail → update → audit history → delete → 404
        made = t.check("create product", "POST", "/admin/products", 201, token, {"name": "API test item", "price": 1})
        pid = (made or {}).get("id")
        if pid:
            t.check("detail", "GET", f"/admin/products/detail?id={pid}", 200, token, predicate=lambda d, _: d["id"] == pid)
            t.check("update", "PUT", f"/admin/products?id={pid}", 200, token, {"name": "API test item 2", "price": 2})
            t.check("audit history has the update", "GET", f"/admin/audit-logs?entityType=product&entityId={pid}", 200, token,
                    predicate=lambda d, _: any(i["action"] == "update" for i in d["items"]))
            t.check("delete", "DELETE", f"/admin/products?id={pid}", 200, token)
            t.check("deleted → 404", "GET", f"/admin/products/detail?id={pid}", 404, token)

    print(f"\n{t.passed} passed, {t.failed} failed, {t.skipped} skipped")
    sys.exit(t.failed)


if __name__ == "__main__":
    main()
