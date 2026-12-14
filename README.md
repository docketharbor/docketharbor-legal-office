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

## Demo Credentials

- **Managing Partner**: `m.holloway@docketharbor.example` / `Partner2026!`
- **Attorney**: `s.morales@docketharbor.example` / `Attorney2026!`
- **Paralegal**: `j.rivera@docketharbor.example` / `Paralegal2026!`
- **Billing & Clerical**: `k.brooks@docketharbor.example` / `Clerical2026!`
- **Demo Encrypted Folder (`Mercer BioLabs Inc.`) Passphrase**: `docketharbor`

## License & Third-Party Credits

Licensed under the MIT License — see `LICENSE` and `THIRD_PARTY_LICENSES.md`.
