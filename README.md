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

## Demo Credentials

- **Managing Partner**: `m.holloway@docketharbor.example` / `Partner2026!`
- **Attorney**: `s.morales@docketharbor.example` / `Attorney2026!`
- **Paralegal**: `j.rivera@docketharbor.example` / `Paralegal2026!`
- **Billing & Clerical**: `k.brooks@docketharbor.example` / `Clerical2026!`
- **Demo Encrypted Folder (`Mercer BioLabs Inc.`) Passphrase**: `docketharbor`

## License & Third-Party Credits

Licensed under the MIT License — see `LICENSE` and `THIRD_PARTY_LICENSES.md`.
