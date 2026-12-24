# Changelog

## 1.0.4 - 2026-12-24

- Added left-side floating tile navigation (**Profiles**, **Alerts**, **Backup**, **About**) in both the popup and full-page views.
- Changed the theme button to a one-click Light/Dark toggle that saves your preference automatically.
- Fixed the `name` field matching regex in `content.js` to handle indexed camelCase field names (such as `fName0`).

## 1.0.3 - 2026-12-23

- Use the selected family group's pilgrims and shared details for autofill, while retaining individual-pilgrim autofill when no group is selected.
- Make the on-page autofill prompt draggable and keep it within the visible viewport.

## 1.0.2 - 2026-12-23

- Exclude file inputs from generic autofill; select requested ID documents directly through TTD's own file picker.
- Clarify that saved identity, passport, and visa details remain in Chrome local storage without encryption at rest.
- Add an in-app warning and update the privacy, help, and landing-page guidance for sensitive details and document files.
- Add README screenshots of the popup, full-page assistant, and autofill prompt. The sample ID number is redacted.
