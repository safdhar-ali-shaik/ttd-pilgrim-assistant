# TTD Pilgrim Assistant — Tirumala Darshan Booking Form Autofill for Chrome

Free, open-source Chrome extension for Tirupati and Tirumala pilgrims: save pilgrim details locally and autofill matching empty fields on supported TTD pages. No account; it works in your browser and never submits a form.

**Independent project:** not affiliated with or endorsed by Tirumala Tirupati Devasthanams (TTD).

## Features

- Save and edit multiple pilgrim profiles, including international-traveller details.
- Save family groups with shared contact/address details. Autofill uses the selected group's pilgrims and details; with no group selected, it uses individually selected pilgrims.
- Check core profile completeness before using autofill. This checklist is a convenience, not an official TTD requirement or booking guarantee.
- Fill recognized, currently empty fields when you choose **Fill open TTD form**. Supported field types include pilgrim name, age, gender, identity type/number, passport and visa details, address and country, plus general email, phone, city, state, postal code and Gothram. Existing values are left unchanged.
- Open the assistant as a centered full-page tab with the supplied Balaji image, or use the draggable autofill prompt shown on supported TTD pages.
- Choose a light or dark appearance.
- Select services from the current official TTD service list to receive browser notifications based on published release notices. Public notices are checked hourly; alerts may be up to an hour late and are not live inventory alerts.
- Export and restore a backup encrypted with a passphrase you choose. This passphrase protects the backup file only.

## Supported TTD pages and services

The content script runs on pages under `tirupatibalaji.ap.gov.in` and `ttdevasthanams.ap.gov.in`, including their subdomains. Autofill is based on matching recognized field labels on those domains, not on a fixed list of named booking services; TTD can change its pages, and some forms or fields may not match. The optional booking-opening alerts use the service list and release notices fetched from TTD, so available alert categories can change. They do not monitor live ticket inventory.

## Screenshots

### Chrome extension popup

![TTD Pilgrim Assistant open in the Chrome extension popup.](docs/screenshots/extension-popup.png)

### Full-page assistant

![Full-page TTD Pilgrim Assistant with sample profile fields; the ID number is redacted.](docs/screenshots/full-page-assistant.png)

### Autofill prompt

![The TTD Autofill prompt displayed over a supported TTD page.](docs/screenshots/ttd-autofill-prompt.png)

The full-page screenshot's sample ID number is redacted. Do not enter real pilgrim or identity data in screenshots shared publicly.

## Install

### Load the project from source

1. Open `chrome://extensions/` in Chrome and enable **Developer mode**.
2. Choose **Load unpacked** and select this project directory.
3. Open the extension and add/select the pilgrim details you want to use.
4. Open a supported TTD booking page and choose **Fill open form**, or use **Fill open TTD form** in the extension.
5. Review every field and complete the booking yourself.

Once a GitHub Release is published, its installable ZIP will be available from the repository's [Releases page](https://github.com/safdhar-ali-shaik/ttd-pilgrim-assistant/releases). Extract it, then use **Load unpacked** to select the extracted extension folder.

The extension only runs on `tirupatibalaji.ap.gov.in` and `ttdevasthanams.ap.gov.in` domains. TTD pages can change their form structure, so some fields may need to be entered manually.

To set booking alerts, open the assistant in a full-page tab, select one or more services under **Booking opening notifications**, then save. Uncheck all services and save to turn alerts off. Alerts use public service and release notices from the official `ttdevasthanams.ap.gov.in` portal, without API keys or personal profile data. They are based on TTD's announced date/time (IST), not live ticket inventory; actual availability can change. Chrome and browser/OS notifications must be enabled.

## Frequently asked questions

### How do I autofill pilgrim details on the TTD booking website?

Save and select the pilgrim profiles in the extension, open a page on a supported TTD domain, and activate **Fill open form**. It fills matching fields only when they are empty. Check all details yourself before continuing on TTD's website.

### Is TTD Pilgrim Assistant affiliated with TTD?

No. It is an independent project and is not affiliated with or endorsed by TTD.

### Does this extension book tickets for me?

No. It does not submit forms, reserve tickets, solve CAPTCHA, handle OTPs, make payments, or guarantee availability. You review details and complete all booking steps yourself.

### Where is my pilgrim data stored?

Profiles, groups, general details, alert settings and appearance preference are stored in Chrome local storage on your device. This storage is not encrypted at rest. The optional backup file is encrypted in the browser with a passphrase; that passphrase is not transmitted.

### Can I upload an Aadhaar card through the extension?

No. If a TTD form asks for an identity document, choose it directly with that page's own file picker. The extension does not read or store Aadhaar images or PDFs; TTD's page handles any upload. Use only the file formats accepted by the current TTD form.

### What network requests does the extension make?

When loading services or checking optional alerts, it requests public service/release-notice data from the official TTD portal. Those requests omit credentials and do not include pilgrim profiles. Autofill places selected details into the active TTD page but never submits the form.

For more information, see the [GitHub Pages landing page](https://safdhar-ali-shaik.github.io/ttd-pilgrim-assistant/), [help guide](./HELP.md), and [privacy policy](./PRIVACY.md).

## Privacy and safety

Profiles, groups, general details, alert preferences, and appearance preference are stored in Chrome local storage on this device. Saved photo ID/identity numbers (including Aadhaar numbers), passport numbers, and visa details are included and are not encrypted at rest. Save them only on a device you control. The extension does not sync profile data to its maintainers or an account service. When you activate autofill, selected details are placed in the TTD page, which may process them under TTD's own privacy practices. Encrypted backups use PBKDF2-SHA-256 and AES-GCM. Keep the backup passphrase safe: it cannot be recovered if forgotten.

Filling happens only after you click the button. The extension does not select slots, submit forms, solve CAPTCHA, request OTPs, make payments, monitor live availability, or guarantee a booking. It does not read, store, or upload Aadhaar-card files; if a TTD form requests a document, select it directly through TTD's own file picker. Always verify details and follow TTD's official process. See [PRIVACY.md](./PRIVACY.md) for data and permissions details.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for local development and contribution boundaries. There is no build step or runtime dependency.

The full-page assistant uses the supplied image at `assets/balaji-background.png`. Existing background and icon assets may have separate rights and are not relicensed by the project license. The social preview is text-only and does not reuse the Balaji image.

## License and assets

Project source and documentation are provided under the [MIT License](./LICENSE). The user-supplied background image and existing icon assets may have separate rights and are not relicensed by the project license; confirm their provenance before redistribution.
