# Backoffice

Copy `.env.example` to `.env`, then run `npm ci` and `npm run dev`. The
backend must support `POST /v1/admin/login`. Styles use Tailwind utility
classes; `src/style.css` only imports Tailwind.

The admin token is kept in session storage, so a refresh in the same tab
retains the login. The API does not currently provide an admin session
validation endpoint, so the placeholder page cannot detect expiry or revoked
access. Future protected API routes must validate the token and admin role on
the server.

The backoffice deployment workflow requires `FTP_BACKOFFICE_HOST`,
`FTP_BACKOFFICE_USERNAME`, and `FTP_BACKOFFICE_PASSWORD` GitHub Actions
secrets. The account's FTP root must be the separate document root for
`backoffice.journal.tomalmarcha.fr`. Configure DNS and a trusted HTTPS
certificate for that subdomain before deploying. The workflow runs on changes
to `main`; once present on the default branch, it can also be dispatched
manually for a branch containing it.
