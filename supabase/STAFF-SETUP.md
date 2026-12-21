# Staff workspace pilot
This change is additive. It does not migrate existing local workspaces or grant cloud access to their records. Never enter confidential client information into the pilot before production review.

## Deploy and verify
1. In the existing Supabase project dashboard, open the project (resume if paused).
2. Back up existing data and inspect the SQL migration. Run the migration once through SQL Editor in an isolated development project if available, then the intended project after approval. It creates a private schema and narrowly scoped authenticated RPCs; it does not require a service-role key on the website.
3. In Authentication, enable email sign-up and email confirmation. Add the deployed `staff.html` URL to allowed redirect URLs. If desired, enable Google and GitHub and configure their provider credentials and callbacks in Supabase; never commit OAuth secrets. Keep the existing index redirect if needed for legacy users.
4. Deploy the PR after verification. Open staff.html, register and verify the owner's email, then create an empty firm. Invite staff by email and role; share the page URL manually. Staff register/sign in with that exact verified email and explicitly accept their invitation.
5. With separate browsers/accounts and fictional data, perform this acceptance matrix:
   - Anonymous RPC calls fail, including direct access to all private tables.
   - Owner A can create firm A, authorize staff, view audit, assign a task.
   - Staff A sees tasks and team after accepting; cannot authorize invitations, disable another user, or read audit even using direct RPC calls.
   - Owner B creates a different firm; calls to every firm-scoped RPC with firm A's UUID must be denied.
   - Staff cannot accept an invitation for a different verified email; cancelled and expired invitations fail; reused invitations fail.
   - Disabled staff loses access on the next server request, including already-open sessions; an owner cannot disable their own partner membership via RPC.
   - Sign out and refresh: private lists clear; password recovery, bad credentials, email confirmation and configured OAuth paths work.
   - On a second browser, the same verified account sees its firm and the same shared assignments.
6. Verify results before use with actual firm information. Monitor errors, free-tier quotas and inactivity. Visit the dashboard or use the app normally; free projects can still pause, and this release does not promise uptime.

## Not yet migrated
The legacy app's local role picker and local credentials are not cloud authorization. Client folders, confidential files, time entries, billing, trust accounting and their migration must receive a separate server-enforced authorization/data model. The new staff portal coordinates staff and non-confidential tasks only. Existing local backups and encrypted vault packages remain unchanged. For production, also review MFA, restrictive content-security policy, session/device handling, audit retention, backups, confidentiality, and cross-tenant/authorization testing.
