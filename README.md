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
registration, and answer submission are redacted. Tracing and session replay
are not enabled. Backend console and Fastify/Pino logs are sent to Sentry; logs
that include exceptions use generic messages to avoid sending private error
details. The reminder job also sends structured logs to Sentry. The frontend
DSN is public and is embedded at build time.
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

The notification settings page subscribes each device separately. By default, the backend sends the
current question from the user's default playlist between 18:00 and 18:09 in
the user's shared time zone, only when that year's question is unanswered. Users
can select a different 15-minute time and weekdays or temporarily snooze
reminders. The scheduler checks the preferences and answer again immediately
before sending, but changes can still occur between that check and the push
request.

Authenticated reminder preference endpoints (under `/v1`):

- `GET /reminder-preferences` returns `reminderMinutes` (minutes after
  midnight), `weekdays` (lowercase English weekday names), `resumeDate`
  (`YYYY-MM-DD` or `null`), and `timeZone`.
- `PUT /reminder-preferences` accepts `reminderMinutes`, `weekdays`, and an
  optional `timeZone`. The time must be 0–1425 in increments of 15; an empty
  weekday array disables reminders.
- `PATCH /reminder-preferences` accepts any non-empty subset of
  `reminderMinutes`, `weekdays`, and `timeZone`, updating only those fields.
- `POST /reminder-preferences/snooze` accepts `{"days": 3}` (1–30). Today
  counts as the first local calendar day, and the response contains the date
  reminders may resume.
- `DELETE /reminder-preferences/snooze` cancels the snooze.

The five-minute cron should run continuously. A reminder is eligible for ten
minutes after the chosen local time; longer delays can miss it. A local time
skipped by a daylight-saving transition is missed; a repeated time can send
only once per device per local date.

Each subscription has one claimed attempt per local day. Concurrent cron runs
cannot send the same subscription twice. Uncertain failures are not retried:
this avoids duplicates but can miss a reminder. A crash after claiming also
misses that day's reminder. If preferences change after a claim, the reminder
may also be skipped for that device for the rest of the day. Logging out deletes the subscription and its
attempts, so re-enabling the same device during the send window can result in
another reminder. Simultaneous enablement and logout in different browser tabs
are not coordinated yet. A send already in progress can also race with logout.
These are known limitations.

Push services retain an accepted message until approximately local midnight,
but delivery depends on the push service and device. An unanswered question can
still be delivered after the user answers it if the device was offline when
the push was sent.

For an existing database, back it up and apply `docs/add-web-push-tables.sql`,
`docs/add-reminder-preferences.sql`, and `docs/require-user-time-zone.sql` once
each in that order using your MySQL/MariaDB administration tool **before
deploying the new backend**. Skip any script already applied. The last script
replaces missing time zones with UTC and makes UTC the default for new users.
Reminders for users without a previously saved time zone will therefore use UTC
until their time zone is updated.
For a new database, use the Prisma schema instead; do not also apply the script
to a database already created from that schema. The time zone is shared by
all devices. Older clients that send their time zone on login or subscription
can overwrite the selected time zone.
The subscription endpoint hash is the lowercase SHA-256 hex digest of the
UTF-8 endpoint, for unique lookup without indexing the full URL. The delivery
attempt table reserves one record per subscription and local date.

Generate one VAPID key pair with `npx web-push generate-vapid-keys`. Set
`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` in `backend/.env`
locally and in the backend hosting environment in production, then restart the
backend. The subject must be a real contact URI such as
`mailto:push@your-domain.example` or an HTTPS URL; Apple may reject localhost
subjects. Never commit or share the private key. Keep the same pair across
restarts and deployments. The authenticated public-key API exposes only the
public key to the browser.
In production, apply the database change first, configure and deploy the
backend, install its dependencies, and deploy the frontend before enabling the
cron job. Ensure the updated service worker is active before testing.

Test subscriptions on HTTPS or localhost. Log in and enable notifications from
the notification settings page. Logging out removes the device subscription; if
removal fails, the user remains signed in and can retry. Registration initializes
the shared time zone; subsequent changes can be made in notification settings.

Only Apple, Google, Mozilla, and Microsoft push-service endpoints are accepted.
The sender resolves and pins a public IP address and does not follow redirects.
Older subscriptions with other endpoints cannot receive reminders.

### Cron on o2switch

In cPanel, open **Advanced → Cron Jobs** and choose **Once Per 5 Minutes**
(`*/5 * * * *`). In the **Command** field, enter the following, replacing the
paths with the actual backend directory and Node 24 binary configured for the
app. Do not include the schedule in the Command field:

```sh
cd /home/USER/BACKEND_DIRECTORY && /ABSOLUTE/PATH/TO/NODE src/jobs/run-reminders.js >> /home/USER/reminders.log 2>&1
```

Click **Add New Cron Job**. The cron server's time zone does not determine
delivery time; the scheduler uses each user's stored time zone.
If the cron host calls the HTTP endpoint instead, append a newline after each
response so successive `curl` outputs stay on separate lines:

```sh
curl --fail --silent --show-error --max-time 240 --request POST \
  --header "Authorization: Bearer YOUR_REMINDER_JOB_TOKEN" \
  "https://YOUR_API_HOST/v1/internal/jobs/reminders" \
  >> /home/USER/reminders.log 2>&1
printf '\n' >> /home/USER/reminders.log
```

For a one-off production run, set `REMINDER_JOB_URL` to the full endpoint URL
and `REMINDER_JOB_TOKEN` to the configured job token in the backend environment
or its server-only `.env` file. From the backend directory, run:

```sh
npm run reminders:trigger
```

The command prints the endpoint response and exits with a nonzero status if the
request fails. It runs the normal production scheduler and can send real
notifications to subscriptions currently inside their reminder window.

The deployed backend has compiled JavaScript under `src/`; a local TypeScript
build uses `dist/jobs/run-reminders.js` instead. Cron does not necessarily
inherit environment variables configured for the hosted Node app: make the
database and VAPID variables available to cron, for example in a server-only
`backend/.env` readable only by the app owner. Include `SENTRY_DSN` and
`NODE_ENV=production` there for Sentry logs. Never commit that file. Check the
cron log or Sentry Logs for `reminder_job_complete`; a nonzero exit means
configuration, database, or delivery failures. Sentry logs include job events,
each subscription's outcome and ID, and provider status codes on failure.
Cron output is newline-delimited JSON; each line includes an ISO UTC
`timestamp` and one event.
`push_sent` means the push service accepted the notification, not that the
device displayed it. Logs do not include notification contents, subscription
URLs, or keys. Each run logs skipped subscriptions too, so log volume grows with
the number of subscriptions and cron frequency.

### Test a device locally

Set `NODE_ENV=development` and the VAPID variables, including `VAPID_SUBJECT`,
in `backend/.env`. Find the local subscription ID without displaying secrets:

```sql
SELECT id, user_id, created_at FROM push_subscriptions;
```

From `backend`, run `npm run test:push -- ID`, replacing `ID` with that device's
numeric ID. This sends a separately labelled test notification to that one
subscription, without changing daily reminder attempts. It is rejected unless
`NODE_ENV=development`. Provider acceptance does not guarantee device delivery.

### Physical device checks

Verify on physical devices:

- On a supported iOS device, use the app installed to the Home Screen, grant
  permission, leave it offline through the scheduled time, and confirm delivery
  before the local day ends; tap to open the app.
- On Android, grant permission and repeat the offline-delivery and tap checks.
- On both devices, confirm answered questions do not notify and logout stops
  future reminders. Repeat around daylight-saving changes when practical.
