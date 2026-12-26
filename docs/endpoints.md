# Reflect Journal - API Routes

```
➖ not implemented
✔️ implemented
```

## 1. Authentication Routes `routes/auth.ts`

|    | Method | Endpoint     | Description           | Auth? | Body                                          |
|----|--------|--------------|-----------------------|-------|-----------------------------------------------|
| ✔️ | POST   | /v1/register | Create account        | -     | `{ "email": "string", "password": "string" }` |
| ✔️ | POST   | /v1/login    | Login, returns JWT    | -     | `{ "email": "string", "password": "string" }` |
| ✔️ | POST   | /v1/admin/login | Admin login, returns admin-scoped JWT | - | `{ "email": "string", "password": "string" }` |
| ✔️ | GET    | /v1/me       | Get current user info | 🔒    |                                               |

Admin login uses existing journal credentials and requires `users.is_admin`. It
returns `{ "token": "...", "user": { "id": 1, "email": "..." } }` on success,
400 for malformed credentials, and 401 for invalid credentials or a non-admin.
Admin tokens expire after seven days. Future admin routes must use the
`requireAdmin` pre-handler, which checks both token scope and current user role
on every request. It returns 401 for invalid, expired or non-admin-scoped tokens,
and 403 for deleted or no-longer-admin users. No admin data routes are included.

Admin tokens can also access journal endpoints; journal tokens are not accepted
by admin routes. Revoking the admin role blocks admin routes immediately.

## 2. Questions Routes `routes/questions.ts`

|    | Method | Endpoint                       | Description          | Auth? | Body |
|----|--------|--------------------------------|----------------------|-------|------|
| ✔️ | GET    | /v1/questions/day/:month/:day  | Get question by date | -     |      |

## 3. Answers Routes `routes/answers.ts`

Answer text is encrypted at rest in `answers.answer_text`; authenticated API responses
continue to return plaintext. Answer length and other metadata are not encrypted.

|    | Method | Endpoint                                    | Description                           | Auth? | Body                                                                |
|----|--------|---------------------------------------------|---------------------------------------|-------|---------------------------------------------------------------------|
| ✔️ | GET    | /v1/answers/day/:month/:day | Get answers by date               | 🔒     |      |
| ✔️ | POST   | /v1/answers/question/:questionId/year/:year | Create, update, or delete an answer for the authenticated user | 🔒 | `{ "content": "string" }` |

POST trims leading and trailing whitespace from `content`. Nonempty content is
saved and returned in `{ "answer": ... }`. Empty or whitespace-only content
deletes the answer and returns `{ "message": "Answer deleted" }` with status
200, including when no answer existed. A nonexistent question returns 404.


## 5. Calendar Routes `routes/calendar.ts`

|    | Method | Endpoint           | Description                     | Auth? | Body |
|----|--------|--------------------|---------------------------------|-------|------|
| ✔️ | GET    | /v1/calendar/:year | Get days with an answer by year | 🔒    |      |

## 6. other Routes `routes/health.ts`

|    | Method | Endpoint   | Description             | Auth? | Body |
|----|--------|------------|-------------------------|-------|------|
| ✔️ | GET    | /v1/       | Get api welcome message |       |      |
| ✔️ | GET    | /v1/health | Get api health          |       |      |
