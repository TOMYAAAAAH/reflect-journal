# Backoffice

Copy `.env.example` to `.env`, then run `npm ci` and `npm run dev`. The
backend must support `POST /v1/admin/login`,
`GET /v1/admin/stats/nb_answers_by_date`, and
`GET /v1/admin/stats/nb_answers_by_time`, and
`GET /v1/admin/stats/answers_by_length`.
Styles use Tailwind utility classes and MUI; `src/style.css` imports Tailwind.

The login, home, date, time, and weekday charts have separate routes: `/login`,
`/home`, `/answers-by-date`, `/answers-by-time`, `/answers-by-weekday`, and
`/answers-by-length`. Protected routes redirect
to login when needed and reopen the requested page after authentication. The
server must serve `index.html` for these routes; the included Apache
configuration provides this fallback.

The admin token is kept in session storage, so a refresh in the same tab
retains the login. The statistics request checks the admin session and returns
the user to login if access has expired or been revoked. The chart counts
existing answers by creation date for an inclusive UTC date range. The default
is all recorded answers. Select **Valider** to load a custom range;
shortcuts immediately load the last 7, 30, or 365 days, or all recorded answers
(including future dates). The selected period is shared between charts while
the app remains open. Successful statistics responses are cached in memory per
endpoint and period for 10 minutes, so revisiting a chart can show data up to
10 minutes old without another request. Reloading the app clears the cache;
cached results do not recheck admin access until the next request.
Changing grouping updates the chart immediately without
a request. Date grouping supports day, week (starting Monday), month, and year.
Partial first and last periods include only dates within the selected range;
empty periods remain visible. Custom ranges have no fixed length limit, but
long ranges can increase transfer size and slow charts with many bars.
In the date, time, and weekday charts, each bar distinguishes answers created on their question's day, month, and year
from answers created on other dates.
The average line uses the total answers in each displayed period, including
empty and partial periods. Its legend value is rounded to at most one decimal
place.
The time-of-day chart sums answers across the selected range into UTC time
intervals of 5, 10, 15, 30, or 60 minutes and uses the same answer categories.
The weekday chart sums daily counts from Monday to Sunday.
The length chart groups answers into ranges of 1, 5, 10, 20, or 50 stored
UTF-16 code units (for example 1–5, 6–10). It shows the exact average and
median as vertical lines. Hover, focus, or touch a bar to see its range and count.
The static site's content security policy allows inline styles for MUI.

The backoffice deployment workflow requires `FTP_BACKOFFICE_HOST`,
`FTP_BACKOFFICE_USERNAME`, and `FTP_BACKOFFICE_PASSWORD` GitHub Actions
secrets. The account's FTP root must be the separate document root for
`backoffice.journal.tomalmarcha.fr`. Configure DNS and a trusted HTTPS
certificate for that subdomain before deploying. The workflow runs on changes
to `main`; once present on the default branch, it can also be dispatched
manually for a branch containing it.
