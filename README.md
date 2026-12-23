# TTD Pilgrim Assistant

An independent, open-source browser extension for preparing pilgrim details and filling matching empty fields on supported TTD booking pages. It runs locally in Chrome; no account, extension password, API key, access token, paid pass, or paid service is required.

## Features

- Save and edit multiple pilgrim profiles, including international-traveller details.
- Select individual pilgrims, save family groups, and retain general contact/address details with a group.
- Check core profile completeness before using autofill. This checklist is a convenience, not an official TTD requirement or booking guarantee.
- Fill currently empty, recognized form fields when you choose **Fill open TTD form**, including repeated pilgrim rows for name, age, gender, Photo ID Proof, and Photo ID Number. Existing values are left unchanged and the extension never submits the booking form.
- Open the assistant as a centered full-page tab with the supplied Balaji image, or use the autofill prompt shown on supported TTD pages.
- Choose a light or dark appearance.
- Select services from the official TTD service list to receive browser notifications based on published release notices. Public notices are checked hourly; alerts may be up to an hour late and are not live inventory alerts.
- Export and restore a backup encrypted with a passphrase you choose. This passphrase protects the backup file only.
- View the local [booking guide](./help.html) and [privacy information](./privacy.html).

## Feature comparison and project scope

The project was compared at a high level with publicly described booking-assistant features. It independently implements profile/family management, international identity fields, manual form filling, release reminders, readiness checks, backup/restore, and appearance settings.

Not currently implemented: dedicated Srivani or Srivari Seva workflows, document/photo storage, translated interface text, and rearrangeable tabs. Those features need their own requirements and privacy/safety review; they are not represented as supported. This project is inspired by the category, not affiliated with TTD or other extension publishers, and does not copy their source code, branding, text, or assets.

## Install

1. Open `chrome://extensions/` in Chrome and enable **Developer mode**.
2. Choose **Load unpacked** and select this directory.
3. Open the extension, add pilgrim details, and select the people you want to use.
4. Open a supported TTD booking page and click **Fill open form** in the assistant prompt, or open the extension popup and choose **Fill open TTD form**.
5. Review every field and complete the booking yourself.

The extension only runs on `tirupatibalaji.ap.gov.in` and `ttdevasthanams.ap.gov.in` domains. TTD pages can change their form structure, so some fields may need to be entered manually.

To set booking alerts, open the assistant in a full-page tab, select one or more services under **Booking opening notifications**, then save. Uncheck all services and save to turn alerts off. Alerts use public service and release notices from the official `ttdevasthanams.ap.gov.in` portal, without API keys or personal profile data. They are based on TTD's announced date/time (IST), not live ticket inventory; actual availability can change. Chrome and browser/OS notifications must be enabled.

The full-page background uses the supplied image at `assets/balaji-background.png` and loads locally. The extension logo remains unchanged.

## Privacy and safety

Profile data, groups, general details, alert preferences, and appearance preference are stored in Chrome local storage on this device. Profile data is not sent to a server. Local browser storage is not encrypted at rest; use a device account you trust and remove profiles you no longer need. Encrypted backups use PBKDF2-SHA-256 and AES-GCM. Keep the backup passphrase safe: it cannot be recovered if forgotten.

Filling happens only after you click the button. The extension does not select slots, submit forms, solve CAPTCHA, request OTPs, make payments, monitor live availability, or guarantee a booking. Always verify details and follow TTD's official process. See the in-extension [Privacy page](./privacy.html) for data and permissions details.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for local development and contribution boundaries. There is no build step or runtime dependency.

## License and assets

Project source and documentation are provided under the [MIT License](./LICENSE). The user-supplied background image and existing icon assets may have separate rights and are not relicensed by the project license; confirm their provenance before redistribution.
