# DocketHarbor changelog

## Unreleased — Search clients and case files

- Added a phone-friendly header search limited to the open demo or firm. Searches client details and case-file labels, not file contents.
- Added per-folder opt-in for showing locked case filenames. Locked results lead to the unlock dialog; contents still require the folder passphrase.
- Cleared search on workspace changes and sign-out. Added instructions and tests for isolation, locked names, and removal of the filename index.

## Unreleased — Blank workspace after social sign-in

- Added a checked-by-default, explicit blank-workspace step for new verified Google and GitHub identities. No firm is created before confirmation.
- Removed automatic social-profile insertion into the active workspace. Existing browser-local workspace bindings use the verified account ID, not a role from profile metadata or an email match alone.
- Added setup instructions and tests for both mocked OAuth returns. Live provider configuration and cross-device firm access are not changed.

## Unreleased — Separate demo and newly created firms

- New firms always start empty. Existing records are not removed or changed.
- Demo reset, quick-fill, sample password labels, and test sign-in instructions appear only in the demo.
- The real firm workspace switcher no longer offers a switch back to sample data.

## Unreleased — Pre-signup practice training

- Added a guided, phone-friendly practice course in the demo sidebar. It covers matters, documents, timekeeping, billing, and workspace security with fictional examples, click-by-click walkthroughs, and expected outcomes.
- Added a separate scored quiz after the walkthrough, with an answer review and retake option.
- Practice does not require signup and does not save or transfer data to a real firm. The sidebar training link is not shown in a real workspace.
- Added directions in the README and automated tests for course flow and demo visibility.
