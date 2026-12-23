# Contributing

Contributions that improve accessibility, reliability, documentation, or safe user-controlled form filling are welcome.

## Development

This is a Manifest V3 extension with no build step or runtime dependencies.

1. Make a change in a local copy of the project.
2. Load the project directory using `chrome://extensions/` → **Developer mode** → **Load unpacked**.
3. Reload the extension after edits and verify the affected flow on a test page or supported TTD page.
4. Confirm profile data stays local and that no form is submitted automatically.

Please include a concise description of the behavior changed and the manual checks performed. Do not include real pilgrim identity details, credentials, or backup files in contributions or issue reports.

## Project boundaries

- Keep all core features free and independent of credentials, paid passes, and third-party account services.
- Do not automate booking submission, CAPTCHA/OTP handling, payments, or access controls.
- Use original implementation and wording; do not copy another extension's code, branding, or assets.
- Treat user-supplied background artwork and existing icons as separately licensed assets unless their rights are confirmed.
- Update the README and in-extension Help or Privacy page when user-facing behavior or data handling changes.

The project is provided under the MIT license. Contributions are understood to be offered under that license.
