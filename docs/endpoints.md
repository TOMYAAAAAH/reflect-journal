# Reflect Journal - API Routes

```
➖ not implemented
✔️ implemented
```

## 1. Authentication Routes `routes/auth.ts`

|     | Method | Endpoint        | Description                           | Auth? | Body                                          |
| --- | ------ | --------------- | ------------------------------------- | ----- | --------------------------------------------- |
| ✔️  | POST   | /v1/register    | Create account                        | -     | `{ "email": "string", "password": "string" }` |
| ✔️  | POST   | /v1/login       | Login, returns JWT                    | -     | `{ "email": "string", "password": "string" }` |
| ✔️  | POST   | /v1/admin/login | Admin login, returns admin-scoped JWT | -     | `{ "email": "string", "password": "string" }` |
| ✔️  | GET    | /v1/me          | Get current user info                 | 🔒    |                                               |

Admin login uses existing journal credentials and requires `users.is_admin`. It
returns `{ "token": "...", "user": { "id": 1, "email": "..." } }` on success,
400 for malformed credentials, and 401 for invalid credentials or a non-admin.
Admin tokens expire after seven days. Future admin routes must use the
`requireAdmin` pre-handler, which checks both token scope and current user role
on every request. It returns 401 for invalid, expired or non-admin-scoped tokens,
and 403 for deleted or no-longer-admin users.

Admin tokens can also access journal endpoints; journal tokens are not accepted
by admin routes. Revoking the admin role blocks admin routes immediately.

### Admin answer statistics

`GET /v1/admin/stats/nb_answers_by_date`,
`GET /v1/admin/stats/nb_answers_by_time`, and
`GET /v1/admin/stats/answers_by_length` require an admin token. Optional
`start` and `end` are inclusive UTC dates in `YYYY-MM-DD` format and must be
provided together; the default is the last 30 UTC days. Alternatively, use
`all=true` without dates to include every recorded answer, including future
dates. The date and time endpoints reject the removed `group` parameter.

The date endpoint returns `{ "days": [{ "date": "2026-03-01", "total": 0,
"sameDay": 0 }, ...] }` with one entry per day, including empty days. For all
time, it covers the first through last answer date, or returns an empty array
when there are no answers.

The time endpoint returns five-minute UTC buckets:
`{ "buckets": [{ "time": "00:00", "total": 0, "sameDay": 0 }, ...] }`,
including empty buckets throughout the day. In both responses, `sameDay`
counts answers created on the UTC date of their question, using the answer's
year.

The length endpoint returns sorted, nonempty counts by stored text length:
`{ "lengths": [{ "length": 5, "total": 2 }, ...] }`. It returns an empty
array when there are no answers and does not access answer text. Lengths use
the UTF-16 code-unit count recorded when the answer was saved.

## 2. Questions Routes `routes/questions.ts`

|     | Method | Endpoint                      | Description          | Auth? | Body |
| --- | ------ | ----------------------------- | -------------------- | ----- | ---- |
| ✔️  | GET    | /v1/questions/day/:month/:day | Get question by date | -     |      |

## 3. Answers Routes `routes/answers.ts`

Answer text is encrypted at rest in `answers.answer_text`; authenticated API responses
continue to return plaintext. Answer length and other metadata are not encrypted.

|     | Method | Endpoint                                    | Description                                                    | Auth? | Body                      |
| --- | ------ | ------------------------------------------- | -------------------------------------------------------------- | ----- | ------------------------- |
| ✔️  | GET    | /v1/answers/day/:month/:day                 | Get answers by date                                            | 🔒    |                           |
| ✔️  | POST   | /v1/answers/question/:questionId/year/:year | Create, update, or delete an answer for the authenticated user | 🔒    | `{ "content": "string" }` |

POST trims leading and trailing whitespace from `content`. Nonempty content is
saved and returned in `{ "answer": ... }`. Empty or whitespace-only content
deletes the answer and returns `{ "message": "Answer deleted" }` with status
200, including when no answer existed. A nonexistent question returns 404.

## 5. Calendar Routes `routes/calendar.ts`

|     | Method | Endpoint           | Description                     | Auth? | Body |
| --- | ------ | ------------------ | ------------------------------- | ----- | ---- |
| ✔️  | GET    | /v1/calendar/:year | Get days with an answer by year | 🔒    |      |

## 6. other Routes `routes/health.ts`

|     | Method | Endpoint   | Description             | Auth? | Body |
| --- | ------ | ---------- | ----------------------- | ----- | ---- |
| ✔️  | GET    | /v1/       | Get api welcome message |       |      |
| ✔️  | GET    | /v1/health | Get api health          |       |      |
