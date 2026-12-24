# Privacy

Pilgrim profiles, family groups, general details, selected alert services, alert state, and appearance preference are stored in Chrome local storage on the user's device. This includes any saved photo ID/identity numbers (including Aadhaar numbers), passport numbers, and visa details. Chrome local storage is not encrypted at rest; anyone with access to the browser profile or device may be able to read these values. Save them only on a device you control. The extension does not send profile data to project maintainers or a third-party account service.

The extension does not read or store Aadhaar-card image or PDF files. If a TTD booking form requests a document, choose it directly using the file picker on TTD's page. The TTD page handles any subsequent upload; the extension does not access or forward the selected file.

The optional backup feature encrypts the backup file in the browser with PBKDF2-SHA-256 and AES-GCM. Its passphrase is not an extension password and is not transmitted.

The extension may fetch public service and release-notice data from the official TTD portal for the alert feature. These requests omit credentials and do not include pilgrim profiles. Autofill runs only on supported TTD pages and only after user action (if a supported TTD tab was already open before installing or updating the extension, the extension may inject its content script into that tab when you click Fill). Autofilled values are placed into the TTD page; TTD may process them under its own privacy practices. The extension does not submit the form.

Users can edit or remove profiles, disable alerts, clear the extension's local data in Chrome, or uninstall the extension. Profile details may include sensitive identity data; secure the device and exported backups.

The extension also includes an in-app privacy page. This Markdown file is the readable repository version.
