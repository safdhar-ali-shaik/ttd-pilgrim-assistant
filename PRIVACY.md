# Privacy

Pilgrim profiles, family groups, general details, selected alert services, alert state, and appearance preference are stored in Chrome local storage on the user's device. The extension does not send profile data to project maintainers or a third-party account service. Local browser storage is not encrypted at rest.

The optional backup feature encrypts the backup file in the browser with PBKDF2-SHA-256 and AES-GCM. Its passphrase is not an extension password and is not transmitted.

The extension may fetch public service and release-notice data from the official TTD portal for the alert feature. Requests omit credentials and do not include pilgrim profiles. Autofill runs only on supported TTD pages and only after user action.

Users can edit or remove profiles, disable alerts, clear the extension's local data in Chrome, or uninstall the extension. Profile details may include sensitive identity data; secure the device and exported backups.

The extension also includes an in-app privacy page. This Markdown file is the readable repository version.
