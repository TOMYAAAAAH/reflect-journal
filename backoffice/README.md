# Backoffice

Copy `.env.example` to `.env`, then run `npm ci` and `npm run dev`. The
backend must support `POST /v1/admin/login` and `GET /v1/admin/stats/nb_answers_by_date`.
Styles use Tailwind utility classes and MUI; `src/style.css` imports Tailwind.

The admin token is kept in session storage, so a refresh in the same tab
retains the login. The statistics request checks the admin session and returns
the user to login if access has expired or been revoked. The chart counts
existing answers by creation date for the last 30 UTC days, including today.
Each bar distinguishes answers created on their question's day, month, and year
from answers created on other dates.
The static site's content security policy allows inline styles for MUI.

The backoffice deployment workflow requires `FTP_BACKOFFICE_HOST`,
`FTP_BACKOFFICE_USERNAME`, and `FTP_BACKOFFICE_PASSWORD` GitHub Actions
secrets. The account's FTP root must be the separate document root for
`backoffice.journal.tomalmarcha.fr`. Configure DNS and a trusted HTTPS
certificate for that subdomain before deploying. The workflow runs on changes
to `main`; once present on the default branch, it can also be dispatched
manually for a branch containing it.
