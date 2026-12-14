# DocketHarbor — Free Law Firm Billing, Timekeeping & Secure Client Folders

STILL WORKING OUT THE KINKS

DocketHarbor is a free, local-first, all-in-one law office web application for billing, timekeeping, legal documentation, paralegal workflows, and AES-256-GCM encrypted client folders.

## Features

- **Isolated Client Billing & Case Folders**: Each client matter has its own isolated workspace with tabs for **Legal Docs & Case Files**, **Paralegal & Clerical**, **Time & Expenses**, **Billing & Invoices**, and **Folder Security & Info**.
- **Client-Side AES-256-GCM Encryption**: Lock any client folder with its own passphrase using the Web Crypto API (`PBKDF2-SHA256`, 100,000 iterations + `AES-GCM` 256-bit). Encrypted files are excluded from search until unlocked.
- **Searchable Legal Documentation & Templates**: Upload digital client files or draft pleadings, motions, discovery requests, demand letters, authorizations, intake/conflict sheets, and court filing checklists directly inside client folders, with document review statuses and global search across unlocked matters.
- **Timekeeping & Legal Billing**: Built-in live stopwatch timer (0.1-hr rounding), UTBMS activity codes, one-click invoice generation from unbilled WIP, IOLTA trust retainer tracking/drawdowns, printable invoices, and CSV export.
- **Multi-User Law Firm Logins (RBAC)**: Supports **Managing Partner**, **Attorney**, **Paralegal**, and **Billing & Clerical** accounts with **Email & Password** and local **Google / GitHub SSO** profiles plus a user-stamped audit log. (For production OAuth, connect Firebase Auth or Supabase Auth using official provider SDK buttons.)
- **Zero-Cost Local Backup**: Export and restore your entire firm vault as a local `.json` backup file (with encrypted folders preserved as ciphertext).

## Quick Start (GitHub Pages — Free Hosting)

1. Create a new repository on [GitHub](https://github.com/new) (e.g., `docketharbor-legal-office`).
2. Upload all files from this folder (`index.html`, `README.md`, `LICENSE`, `THIRD_PARTY_LICENSES.md`, `.gitignore`) via **Add file -> Upload files** (or push via `git`).
3. Go to **Settings -> Pages**, set **Source** to **Deploy from a branch**, select `main` and `/ (root)`, and click **Save**.
4. Your app will be live at `https://<your-username>.github.io/<repo-name>/`.

## Practice before signing up

Open **Practice Training** from the demo sidebar (on a phone, open the navigation menu first). The five lessons walk through the actual menus and controls to open a matter, draft a case document, log time, review an invoice, and back up or lock the workspace. Each lesson shows what to expect when the task is done. After the lessons, take a separate five-question quiz for a score and explanations; scores are not saved. No account is needed, no data is stored by the lessons, and training is not shown in a real firm workspace. Use fictional information while exploring the demo.

## Real firms start empty

Creating a firm no longer copies sample clients, invoices, time entries, or staff. Demo reset and quick-fill controls are limited to the public demo workspace. Existing firm records stay unchanged. Firm workspaces are still browser-local in this version.

## New firms after Google or GitHub sign-in

On the demo, choose **Switch Login**, then continue with Google or GitHub. After Supabase verifies a new social identity, DocketHarbor opens **Set up your new firm**. Enter a firm name and leave **Start with a clean blank workspace** checked before choosing **Create Your Firm**. Clearing the checkbox or choosing **Not now** creates nothing. Demo clients, invoices, and accounts are never copied. Returning users already linked to a local workspace do not get the form again; a matching email by itself does not link an existing firm.

This workflow creates a workspace in the current browser only. It does not set up shared firm storage, staff enrollment, or an account migration. For live testing, the project owner must enable [Google](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) and [GitHub](https://supabase.com/docs/guides/auth/social-sign-in/auth-github) in Supabase Auth, configure each provider’s official callback, and allow the DocketHarbor site’s `index.html` URL in Supabase Redirect URLs. Keep OAuth secrets in the provider/Supabase settings, not the website or repository. Test with dedicated accounts before use with real firm data.

## Search for clients and case files

Use **Search clients and case files** in the header. Enter at least two characters. Search uses only the workspace currently open: sample records in the public demo, or your firm's records after setup. Look up clients by name or matter and case files by filename, category, Bates number or tag. It does not search case-file contents, billing attachments, other firms, or the separate Local Document Vault packages.

For an encrypted client folder, an authorized user can unlock the folder and turn on **Show case filenames in search while locked** under **Folder Security & Info**. This is off by default. Turning it on makes those case filenames visible without the passphrase in this browser and in future workspace backups; file contents, tags, and other details are not exposed by the locked listing. Clicking a locked result prompts for the folder passphrase first. Turn the option off to remove its local filename list; copies of older backups may still include those names.

## Local Document Vault

The sidebar's **Scan & Local Vault** opens a dedicated page. On iPhone or Android, open the navigation menu first. The vault is separate from existing case folders and backups; it does not move, alter, or index previously saved case files. It works over HTTPS (or localhost for testing).

### iPhone and Android: camera or an existing document

1. Open **Scan & Local Vault** in Safari on iPhone or a current Android browser. Use **Take a photo** to request the rear camera, or use the file picker to import a PDF or image. If your browser only offers a picker, take the photo separately and select it there.
2. Enter and confirm a strong, unique passphrase (at least 12 characters). Choose **Encrypt document** and then **Save encrypted file**. DocketHarbor encrypts the document and original filename before saving and does not upload them.
3. On iPhone, use **Files** to locate the download or choose **Save to Files** if offered. Choose **On My iPhone** rather than iCloud Drive if you want local-only storage. On Android, use **Downloads** or the **Files** app; move the file to the device folder you want. The browser controls the download location and may not let the site write directly to any folder.

### Desktop: import and save locally

On Windows, macOS, or Linux, open the same page and import a PDF or image. If **Choose local vault folder** is available, grant access to the folder you want. Otherwise use **Save encrypted file** and your browser's normal save workflow. Use a non-synced directory to keep it off the cloud. Browser camera capture is optional; desktop cameras and scanner controls are not assumed to be available in the browser.

### Windows, macOS and Linux: scan directly with a hardware scanner

1. Install **Node.js 22 or newer** and [NAPS2](https://www.naps2.com/). Clone or download this repository with its `tools` directory.
2. In NAPS2, create a scanner profile and test it with a non-sensitive page. Use the official installer on Windows, place NAPS2.app in Applications on Mac, or use the deb/rpm version exposing `naps2` on PATH on Linux. Scanner drivers and profiles are configured in NAPS2. The companion does not auto-install drivers or support the Linux Flatpak command.
3. In a terminal at the repository root, run (replace all paths with folders that already exist):

   ```sh
   node tools/docketharbor-scan.cjs --vault "path-to-local-vault" --profile "My scanner" --temp "path-to-private-encrypted-temp"
   ```

   The terminal asks for the vault passphrase twice without echoing it or putting it in the command. Select a private temporary folder on an OS-encrypted volume (or RAM disk): the scanner has to produce a temporary plaintext PDF before DocketHarbor encrypts it. The companion attempts cleanup, but cannot guarantee secure deletion after a crash or control all scanner/OS caches. Use full-disk encryption and consult your firm's IT policy before handling client files. The destination must support hard links (e.g., NTFS, APFS or ext4); unsupported destinations fail rather than replacing a file.

### Reopen and back up

Use **Open an encrypted document** to select the `.dhvault` file, enter the same passphrase and confirm only if you want an **unencrypted** export. Move and back up the encrypted packages separately from the workspace JSON. A lost vault passphrase cannot be reset. The vault does not delete existing files or camera copies. Phone photos, OS downloads and selected folders may sync independently if your settings allow it.

Packages use AES-256-GCM with an independent random salt and nonce per file and PBKDF2-SHA-256 (600,000 iterations). Filenames and file types are encrypted; package size and filesystem timestamps remain visible. The browser accepts one PDF or image at a time up to 50 MiB. A desktop scanner profile can create a multi-page PDF. The camera path does not perform OCR or crop pages automatically.

For test and release notes see [CHANGELOG.md](CHANGELOG.md). This feature does not certify the application for confidential client records.

## Demo Credentials

- **Managing Partner**: `m.holloway@docketharbor.example` / `Partner2026!`
- **Attorney**: `s.morales@docketharbor.example` / `Attorney2026!`
- **Paralegal**: `j.rivera@docketharbor.example` / `Paralegal2026!`
- **Billing & Clerical**: `k.brooks@docketharbor.example` / `Clerical2026!`
- **Demo Encrypted Folder (`Mercer BioLabs Inc.`) Passphrase**: `docketharbor`

## License & Third-Party Credits

Licensed under the MIT License — see `LICENSE` and `THIRD_PARTY_LICENSES.md`.

## Shared Staff Case Portal (pilot, not enabled by this repository alone)

The portal is separate from the demo and main browser-local workspace. It is a **fictional-data pilot**, and shares only a case reference, short name, and status that a firm owner or manager expressly enters. It doesn't copy local folders, notes, client documents, encrypted scans, invoices, or billing records. Staff access is read-only; there is no role self-promotion or joining by email alone.

1. On a staging Supabase project and controlled HTTPS test site, set the portal's project URL, public publishable key, and CSP connection origin. Enable verified sign-in, keep email confirmation required, and add the portal's exact callback URL to **Authentication → URL Configuration → Redirect URLs**. Email/password registration needs working confirmation mail for non-team addresses; configure approved SMTP or start the test with dedicated Google/GitHub accounts.
2. Apply the versioned migration in `supabase/migrations`. In SQL Editor, enroll only an approved, verified pilot owner by exact Auth user ID from the dashboard. For example, after confirming the destination and identity, run `insert into dh_staff_private.pilot_owners(user_id) values ('<verified-owner-uuid>');`. Never put admin keys, database passwords, invitation codes or real case data in GitHub.
3. The owner signs in, creates a blank shared firm, and privately gives an invited staff member the one-time code. The recipient signs in with the exact verified work email and enters the code under **Join firm** within 24 hours.
4. In the owner/manager view, create a fictional shared case and assign it. In a separate browser with a dedicated staff account, open the case; unassigned cases should not appear. Remove the assignment or staff membership and verify the next server request refuses access. Removed staff cannot recover assignments by accepting a new invite.
5. Check tenant isolation and revocation on the deployed staging database before enabling links or inviting real staff. Review hosting, privacy controls, operational logging, and the cloud case fields with the firm before storing real client information. GitHub Pages is for the public demo, not the recommended host for the authenticated firm portal.

Validation: run `npm ci` and then `npm test` with Node.js 22 or later. The migration test uses a temporary PostgreSQL engine with simulated Supabase identities. For Chromium UI emulation with a mocked identity/API, run `python tests/staff-portal-browser.py` with Playwright and Chromium, setting `DOCKET_CHROMIUM` if needed. Neither test substitutes for staging OAuth and cross-browser access checks.
