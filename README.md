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
