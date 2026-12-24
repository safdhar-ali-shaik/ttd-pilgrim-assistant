# Pre-Release Test & Packaging Checklist (Ubuntu)

Run these checks on Ubuntu before tagging a release or uploading a ZIP to GitHub Releases / Chrome Web Store.

## 1. Automated validation & unit tests

Make the script executable once, then run it:

```bash
chmod +x tests/validate-extension.sh
./tests/validate-extension.sh
```

What it checks (via `python3`, pre-installed on Ubuntu):
- `manifest.json` is valid JSON and `manifest_version` is `3`.
- `manifest.json` version matches the latest version heading in `CHANGELOG.md`.
- Every script, icon, popup, and documentation file referenced exists.
- `content_security_policy.extension_pages` includes required hardening directives and allows `https://ttdevasthanams.ap.gov.in`.
- No unsafe DOM/eval patterns (`innerHTML`, `outerHTML`, `document.write`, `eval`, `new Function`).
- Regression guards for legacy migration, React `_valueTracker`, camelCase splitting, and custom combobox support.

If `node` (18+) is installed, `validate-extension.sh` also runs `tests/run-checks.mjs` automatically. You can also run it directly:

```bash
node tests/run-checks.mjs
```

`run-checks.mjs` checks:
- Syntax parsing for `background.js`, `content.js`, and `popup.js`.
- Field classification (including TTD camelCase names and false-positive exclusions).
- Dropdown option matching priority (exact → alias → substring) and state/ID aliases.
- Release notice detection and timestamp parsing.

## 2. Manual smoke tests in Chrome / Chromium

1. Open `chrome://extensions/`, enable **Developer mode**, and click **Reload** (or **Load unpacked**).
2. Confirm the displayed version matches `manifest.json` and `CHANGELOG.md`.
3. Open a booking page on `https://ttdevasthanams.ap.gov.in` or `https://tirupatibalaji.ap.gov.in` **before** reloading the extension, then reload the extension and click **Fill open TTD form** in the popup to confirm on-demand script injection works.
4. Verify:
   - Text inputs (`name`, `age`, `idNumber`, `email`, `mobile`, `gothram`) fill and pass validation on blur (no stale errors).
   - Native `<select>` and custom/floating dropdowns (`gender`, `identityType`, `country`, `state`, `city`) select the expected option.
   - Dependent fields (such as `idNumber` after `identityType`, or `state`/`city` after `country`) wait and populate properly.
   - Existing non-empty values are never overwritten.
   - File inputs (e.g., Aadhaar document upload) are never touched.
   - No form is submitted automatically.
5. Switch pilgrims or family groups in the popup/full-page tab and confirm the floating on-page widget count updates immediately.
6. Test encrypted backup **Export** and **Restore** with a passphrase of 8+ characters, confirming the passphrase field clears afterward.
7. Test light/dark theme toggle and check `help.html` and `privacy.html` links from the popup footer.

## 3. Packaging a clean release ZIP

From the repository root (excludes `.git`, `tests`, and local scratch files):

```bash
VERSION="$(python3 -c 'import json; print(json.load(open("manifest.json"))["version"])')"
OUT_ZIP="ttd-pilgrim-assistant-v${VERSION}.zip"
rm -f "$OUT_ZIP"
zip -r "$OUT_ZIP" \
  manifest.json \
  background.js \
  content.js \
  popup.html \
  popup.js \
  help.html \
  privacy.html \
  assets \
  icons \
  LICENSE \
  README.md \
  HELP.md \
  PRIVACY.md \
  CHANGELOG.md
```

Verify the ZIP by extracting it into a temporary directory and loading it via `chrome://extensions/` → **Load unpacked**:

```bash
TMPDIR="$(mktemp -d)"
unzip -q "$OUT_ZIP" -d "$TMPDIR"
ls -la "$TMPDIR"
```
