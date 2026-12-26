# Backoffice

Copy `.env.example` to `.env`, then run `npm ci` and `npm run dev`. The
backend must support `POST /v1/admin/login`,
`GET /v1/admin/stats/nb_answers_by_date`, and
`GET /v1/admin/stats/nb_answers_by_time`.
Styles use Tailwind utility classes and MUI; `src/style.css` imports Tailwind.

The login, home, date chart, and time chart have separate routes: `/login`,
`/home`, `/answers-by-date`, and `/answers-by-time`. Protected routes redirect
to login when needed and reopen the requested page after authentication. The
server must serve `index.html` for these routes; the included Apache
configuration provides this fallback.

The admin token is kept in session storage, so a refresh in the same tab
retains the login. The statistics request checks the admin session and returns
the user to login if access has expired or been revoked. The chart counts
existing answers by creation date for an inclusive UTC date range. The default
is the last 30 days, including today; shortcuts select the last 7, 30, or 365
days. Grouping by day, week (starting Monday), month, or year determines the
bars. Choose a range and grouping, then select **Valider** to load or refresh
the chart; shortcuts only update the dates. Partial first and last periods include only dates within the selected
range; empty periods remain visible. Custom ranges have no fixed length limit,
but charts with many bars may be slow. The endpoint accepts both `start` and
`end` as `YYYY-MM-DD` query parameters, or neither for the 30-day default.
The optional `group` parameter is `day` (default), `week`, `month`, or `year`;
each returned `date` is the UTC start of its calendar period.
Each bar distinguishes answers created on their question's day, month, and year
from answers created on other dates.
The average line uses the total answers in each displayed period, including
empty and partial periods. Its legend value is rounded to at most one decimal
place.
The time-of-day chart sums answers across the selected range into UTC time
intervals of 5, 10, 15, 30, or 60 minutes and uses the same answer categories.
The static site's content security policy allows inline styles for MUI.

The backoffice deployment workflow requires `FTP_BACKOFFICE_HOST`,
`FTP_BACKOFFICE_USERNAME`, and `FTP_BACKOFFICE_PASSWORD` GitHub Actions
secrets. The account's FTP root must be the separate document root for
`backoffice.journal.tomalmarcha.fr`. Configure DNS and a trusted HTTPS
certificate for that subdomain before deploying. The workflow runs on changes
to `main`; once present on the default branch, it can also be dispatched
manually for a branch containing it.
