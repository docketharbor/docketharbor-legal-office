# DocketHarbor changelog

## Unreleased — Local document vault

- Added **Scan & Local Vault** to the shared desktop and mobile navigation. It opens a dedicated page with no third-party scripts or document network requests.
- Kept wide tables in their own scrollers and adjusted mobile navigation to fit the visible browser window.
- Added iPhone and Android rear-camera capture and PDF/image import. Files are encrypted on-device before the user saves them to Files or Downloads.
- Added local-folder saving in browsers with directory access and encrypted download where it is unavailable.
- Added the Node/NAPS2 scanner companion for Windows, macOS and Linux. It converts hardware scans into the same encrypted format as browser imports.
- Added versioned AES-256-GCM packages with encrypted filenames, explicit confirmation for plaintext exports, and no change to existing browser-stored case files or Supabase.
- Updated the in-app guide and README for capture, local saving, scanner setup, backups, and recovery limitations.

### Testing and release checks

Run `node --test tests/*.cjs` with Node.js 22 or later. Tests cover encryption round trips, invalid passwords, tamper rejection, mobile entry markup, and mocked scanner output/cleanup. Chromium browser smoke tests used iPhone 13 and Pixel 7 viewport profiles with dummy files and verified navigation, encrypted saving and exact recovery. Those tests emulate phones and do not validate Safari or physical cameras. Before using real client documents, verify the browser's camera/download workflow on a physical iPhone and Android device, and scan a dummy page with a configured physical scanner on each target desktop OS.
