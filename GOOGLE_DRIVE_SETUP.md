# Per-user Google Drive backup and multi-device sync

## Agreed product behavior

- One public app URL; each person owns a separate payroll workspace.
- Google Drive connection is optional.
- Each person connects their own Google account; backups must never be written to the app owner's Drive by default.
- Automatic backup after meaningful changes, with retry after connectivity returns.
- A separate month-end snapshot.
- Restore to a new device and sync the same workspace across the owner's devices.
- Preserve existing payroll calculations, UI, archive, exports, QR, and password behavior.

## Existing app architecture (baseline)

The current app is a static GitHub Pages PWA. Its main state is stored under the fixed localStorage key `salary_preview_v1`; `load()` and `save()` are called by the main inline script. Manual backup currently creates a JSON file and opens the native share sheet. There is no server-side identity, database, OAuth client configuration, or scheduled backend in this repository.

## Required architecture

1. Keep the existing local-only mode available.
2. Add Google OAuth consent initiated by the user. Never embed a Google client secret in browser code.
3. Use the least-privilege Drive scope that supports app-created backup files (prefer `https://www.googleapis.com/auth/drive.file`).
4. After consent, identify the connected Google account and namespace local workspaces by that account. Do not load one account's local state into another account's workspace.
5. Create an app-owned folder in that user's Drive, then maintain a current backup file and dated monthly snapshots.
6. For multi-device use, treat the user's Drive backup as the sync source; add revision metadata and conflict handling so simultaneous edits do not silently overwrite one another.
7. Keep manual JSON export/import as a fallback.
8. Do not report success until Drive confirms the upload. Queue changes locally while offline.
9. Encrypt backup payloads before upload; do not store OAuth access tokens or encryption secrets in the public repository.
10. Do not auto-publish this feature until OAuth and cross-account isolation tests pass.

## Google Cloud setup required from the app owner

A Google Cloud project must be configured before the live OAuth flow can work:

1. Create/select a Google Cloud project.
2. Enable the Google Drive API.
3. Configure the OAuth consent screen and publish it appropriately for the intended users. While in Testing, add test users.
4. Create an OAuth 2.0 Client ID of type **Web application**.
5. Add this authorized JavaScript origin: `https://ahmeddiab1515.github.io`.
6. Copy the Client ID (it ends in `.apps.googleusercontent.com`). Do not share or create a client secret for browser code.

The Client ID is public configuration, but the client secret is not. Google may require OAuth verification before unrestricted public use, depending on the consent-screen configuration and scopes.

## Scheduling limitation

A static PWA cannot guarantee that code runs at the exact end of a month while the app is closed. The client-only first phase can create a missed month-end snapshot the next time the app opens, using the last successfully synced state. Guaranteed month-end execution while all devices are offline/closed requires a trusted scheduled backend and secure per-user authorization; it must not be simulated with a browser timer.

## Release gate

Do not change `main` or the live GitHub Pages URL until:
- the owner supplies the Google OAuth Web Client ID;
- the Drive consent flow is tested with two separate Google accounts;
- account A cannot read, restore, or overwrite account B's data;
- backup, offline queue, restore, and two-device sync are tested;
- existing app behavior is regression-tested.
