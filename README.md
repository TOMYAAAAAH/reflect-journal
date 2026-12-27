# 5 Ans de Reflexion

how to run
backend / npx ts-node server.ts

## Node.js

Use Node.js 24.24.0, the latest version supported by o2switch Node.js apps.
With nvm, run `nvm install` and `nvm use` from the project root.

## Formatting

After cloning, run `npm install` from the repository root to install Prettier and
set up the Git pre-commit hook. The hook formats staged supported files before
each commit, regardless of editor. It does not run on save.

Run `npm run format` to format the whole project or `npm run format:check` to
check it without making changes. Generated Prisma files, lockfiles, and build
outputs are excluded. Existing files are not reformatted until you run the
formatter or stage them for a commit.

## Environment setup

Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to
`frontend/.env`, then fill in the values. Generate a random `JWT_SECRET` (for
example, with `openssl rand -hex 32`); never use the example placeholder in production.
Generate a separate `ANSWER_ENCRYPTION_KEY` with `openssl rand -hex 32`. Answers
are encrypted with AES-256-GCM before storage; keep the key safe and backed up.
Changing or losing it makes existing answers unreadable. The fresh database must
not contain plaintext answers; migrating older answers requires a separate script.
Run backend and frontend commands from their respective directories so their
environment files are loaded.

Sentry reports unexpected frontend errors and backend server errors when
`VITE_SENTRY_DSN` and `SENTRY_DSN` are configured. Request bodies and
breadcrumbs are excluded; frontend error messages and messages from login,
registration, and answer submission are redacted. Tracing, logs, and session
replay are not enabled. The frontend DSN is public and is embedded at build time.
The frontend deployment workflow sets its DSN at build time. For the backend,
set `SENTRY_DSN` and `NODE_ENV=production` in the hosting environment; the
deployment workflow does not upload the local `.env` file.

The frontend deployment builds hidden source maps and uploads them to Sentry
using the `SENTRY_FRONTEND_AUTH_TOKEN` GitHub Actions secret. The maps are
excluded from the FTP deployment.

## Frontend colors

The light and dark palettes are defined in `frontend/src/index.css`. Use the
Tailwind colors `background`, `background-surface`, `background-outer`, `text`,
`text-secondary`, `border`, and `primary-1` through `primary-9`, mapped to
Tailwind shades 100 through 900. The primary shades reverse in dark mode.

The current backend tests modify database records and require existing test data
and JWTs for users 1 and 3. Use a separate test database, never production data.
The Prisma runtime currently uses the default database port; `DB_PORT` is used by
the separate MySQL connector.

## Web Push setup

The profile can subscribe a device, but reminders are not active yet: the
delivery scheduler and notification display are not implemented.

For an existing database, back it up and apply `docs/add-web-push-tables.sql`
once using your MySQL/MariaDB administration tool **before deploying the new
backend**. The script adds the nullable
user time zone and two empty push tables; it does not change existing answers.
For a new database, use the Prisma schema instead; do not also apply the script
to a database already created from that schema. The time zone will be shared by
all devices, so a later login from another time zone will affect every device.
The subscription endpoint hash is the lowercase SHA-256 hex digest of the
UTF-8 endpoint, for unique lookup without indexing the full URL. The delivery
attempt table reserves one record per subscription and local date.

Generate one VAPID key pair with `npx web-push generate-vapid-keys`. Set
`VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` in `backend/.env` locally and in
the backend hosting environment in production, then restart the backend. The
private key is not used until delivery is implemented; never commit or share it.
Keep the same pair across restarts and deployments. The authenticated public-key
API exposes only the public key to the browser.
In production, apply the database change first, configure and deploy the
backend, then deploy the frontend.

Test subscriptions on HTTPS or localhost. Log in and enable notifications from
the profile. Logging out removes the device subscription; if removal fails,
the user remains signed in and can retry. Login, registration, and enabling
update the shared user time zone, so logging in from another zone changes the
schedule for all devices.

Before deploying the future sender, validate push destinations against server-side
request forgery (including redirects and DNS resolution). HTTPS alone is not a
sufficient destination check.

After delivery is implemented, verify on physical devices:

- On a supported iOS device, use the app installed to the Home Screen, grant
  permission, leave it offline through the scheduled time, and confirm delivery
  before the local day ends; tap to open the app.
- On Android, grant permission and repeat the offline-delivery and tap checks.
- On both devices, confirm answered questions do not notify and logout stops
  future reminders. Repeat around daylight-saving changes when practical.
