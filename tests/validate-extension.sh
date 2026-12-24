#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

python3 - "$ROOT" <<'PY'
import json
import pathlib
import re
import sys

root = pathlib.Path(sys.argv[1])
failures = []

def ok(msg):
    print(f"PASS: {msg}")

def fail(msg):
    failures.append(msg)
    print(f"FAIL: {msg}", file=sys.stderr)

# 1. Validate manifest.json
manifest_path = root / "manifest.json"
if not manifest_path.is_file():
    fail("manifest.json is missing.")
    sys.exit(1)

try:
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    ok("manifest.json is valid JSON.")
except Exception as exc:
    fail(f"manifest.json failed JSON parsing: {exc}")
    sys.exit(1)

if manifest.get("manifest_version") != 3:
    fail(f"Expected manifest_version 3, got {manifest.get('manifest_version')}.")
else:
    ok("manifest_version is 3.")

# 2. Version matches latest CHANGELOG.md heading
changelog_path = root / "CHANGELOG.md"
if changelog_path.is_file():
    changelog = changelog_path.read_text(encoding="utf-8")
    match = re.search(r"^##\s+(\d+\.\d+\.\d+)\b", changelog, re.MULTILINE)
    if match:
        latest_version = match.group(1)
        if manifest.get("version") != latest_version:
            fail(f"Version mismatch: manifest.json={manifest.get('version')}, CHANGELOG.md={latest_version}.")
        else:
            ok(f"manifest.json version ({manifest.get('version')}) matches CHANGELOG.md.")
    else:
        fail("Could not find a version heading in CHANGELOG.md.")
else:
    fail("CHANGELOG.md is missing.")

# 3. Referenced extension and doc files exist
required = [
    manifest.get("action", {}).get("default_popup"),
    manifest.get("background", {}).get("service_worker"),
    "help.html",
    "privacy.html",
    "README.md",
    "PRIVACY.md",
    "HELP.md",
    "LICENSE",
]
required.extend(manifest.get("icons", {}).values())
required.extend(manifest.get("action", {}).get("default_icon", {}).values())
for cs in manifest.get("content_scripts", []):
    required.extend(cs.get("js", []))

missing = sorted({p for p in required if p and not (root / p).is_file()})
if missing:
    fail("Missing referenced files: " + ", ".join(missing))
else:
    ok("All referenced manifest and documentation files exist.")

# 4. Content Security Policy checks
csp = manifest.get("content_security_policy", {}).get("extension_pages", "")
expected_directives = [
    "default-src 'none'",
    "script-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "https://ttdevasthanams.ap.gov.in",
]
missing_directives = [d for d in expected_directives if d not in csp]
if missing_directives:
    fail("CSP missing expected directives: " + ", ".join(missing_directives))
else:
    ok("CSP contains required hardening directives and TTD API origin.")

# 5. Static safety checks on extension scripts
js_files = ["background.js", "content.js", "popup.js"]
unsafe_patterns = [
    ("innerHTML", r"\.innerHTML\s*="),
    ("outerHTML", r"\.outerHTML\s*="),
    ("document.write", r"document\.write\s*\("),
    ("eval()", r"\beval\s*\("),
    ("new Function", r"new\s+Function\s*\("),
]
hits = []
for name in js_files:
    text = (root / name).read_text(encoding="utf-8")
    for label, pattern in unsafe_patterns:
        if re.search(pattern, text):
            hits.append(f"{name} matched {label}")
if hits:
    fail("Unsafe JS patterns detected: " + "; ".join(hits))
else:
    ok("No unsafe DOM/eval patterns found in background.js, content.js, or popup.js.")

# 6. Regression checks for fixed bugs
popup_text = (root / "popup.js").read_text(encoding="utf-8")
if re.search(r"identityNumber:\s*person\.identityNumber\s*\|\|\s*person\.id\b", popup_text):
    fail("popup.js still falls back to person.id during legacy family migration.")
else:
    ok("Legacy family migration does not fall back to person.id.")

content_text = (root / "content.js").read_text(encoding="utf-8")
for label, needle in [
    ("content.js handles React _valueTracker rewind.", "_valueTracker"),
    ("content.js splits camelCase field descriptors.", "splitCamelCase"),
    ("content.js includes custom combobox dropdown support.", "selectComboboxOption"),
]:
    if needle not in content_text:
        fail(f"Missing expected fix: {label}")
    else:
        ok(label)

if failures:
    print(f"\nValidation failed with {len(failures)} issue(s).", file=sys.stderr)
    sys.exit(1)

print("\nAll pre-release validation checks passed.")
PY

if command -v node >/dev/null 2>&1; then
  echo ""
  node "$ROOT/tests/run-checks.mjs"
else
  echo ""
  echo "SKIP: node not found; run 'node tests/run-checks.mjs' after installing Node.js 18+."
fi
