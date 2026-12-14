# DocketHarbor changelog

## Unreleased — Shared Staff Case Portal pilot

- Added separate firm-owner and office-manager workflows for verified, email-bound staff invitations and case assignment. Staff can open only cases assigned to them.
- Kept existing folders, encrypted scans, billing and demo data outside the portal. The staging migration and two-account pilot checks are required before launch.

## 2026-12-14

### Search clients and case files

- Added a phone-friendly header search limited to the open demo or firm. Searches client details and case-file labels, not file contents.
- Added per-folder opt-in for showing locked case filenames. Locked results lead to the unlock dialog; contents still require the folder passphrase.
- Cleared search on workspace changes and sign-out. Added instructions and tests for isolation, locked names, and removal of the filename index.

### Blank workspace after social sign-in

- Added a checked-by-default, explicit blank-workspace step for new verified Google and GitHub identities. No firm is created before confirmation.
- Removed automatic social-profile insertion into the active workspace. Existing browser-local workspace bindings use the verified account ID, not a role from profile metadata or an email match alone.
- Added setup instructions and tests for both mocked OAuth returns. Live provider configuration and cross-device firm access are not changed.

### Separate demo and newly created firms

- New firms always start empty. Existing records are not removed or changed.
- Demo reset, quick-fill, sample password labels, and test sign-in instructions appear only in the demo.
- The real firm workspace switcher no longer offers a switch back to sample data.

### Pre-signup practice training

- Added a guided, phone-friendly practice course in the demo sidebar. It covers matters, documents, timekeeping, billing, and workspace security with fictional examples, click-by-click walkthroughs, and expected outcomes.
- Added a separate scored quiz after the walkthrough, with an answer review and retake option.
- Practice does not require signup and does not save or transfer data to a real firm. The sidebar training link is not shown in a real workspace.
- Added directions in the README and automated tests for course flow and demo visibility.

### Local document vault

- Added **Scan & Local Vault** to the shared desktop and mobile navigation. It opens a dedicated page with no third-party scripts or document network requests.
- Kept wide tables in their own scrollers and adjusted mobile navigation to fit the visible browser window.
- Added iPhone and Android rear-camera capture and PDF/image import. Files are encrypted on-device before the user saves them to Files or Downloads.
- Added local-folder saving in browsers with directory access and encrypted download where it is unavailable.
- Added the Node/NAPS2 scanner companion for Windows, macOS and Linux. It converts hardware scans into the same encrypted format as browser imports.
- Added versioned AES-256-GCM packages with encrypted filenames, explicit confirmation for plaintext exports, and no change to existing browser-stored case files or Supabase.
- Updated the in-app guide and README for capture, local saving, scanner setup, backups, and recovery limitations.

#### Testing and release checks

Run `node --test tests/*.cjs` with Node.js 22 or later. Tests cover encryption round trips, invalid passwords, tamper rejection, mobile entry markup, and mocked scanner output/cleanup. Chromium browser smoke tests used iPhone 13 and Pixel 7 viewport profiles with dummy files and verified navigation, encrypted saving and exact recovery. Those tests emulate phones and do not validate Safari or physical cameras. Before using real client documents, verify the browser's camera/download workflow on a physical iPhone and Android device, and scan a dummy page with a configured physical scanner on each target desktop OS.
