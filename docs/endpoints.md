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
| ✔️ | GET    | /v1/me       | Get current user info | 🔒    |                                               |

## 2. Questions Routes `routes/questions.ts`

|    | Method | Endpoint                       | Description          | Auth? | Body |
|----|--------|--------------------------------|----------------------|-------|------|
| ✔️ | GET    | /v1/questions/day/:month/:day  | Get question by date | -     |      |

## 3. Answers Routes `routes/answers.ts`

Answer text is encrypted at rest in `answers.answer_text`; authenticated API responses
continue to return plaintext. Answer length and other metadata are not encrypted.

|    | Method | Endpoint                                    | Description                           | Auth? | Body                                                                |
|----|--------|---------------------------------------------|---------------------------------------|-------|---------------------------------------------------------------------|
| ✔️ | POST   | /v1/answers/question/:questionId/year/:year | Save answer by question ID and year   | 🔒    | `{ "content": "string" }`                                           |
| ✔️ | PUT    | /v1/answers/question/:questionId/year/:year | Update answer by question ID and year | 🔒    | `{ "content": "string" }`                                           |
| ✔️ | DELETE | /v1/answers/question/:questionId/year/:year | Delete answer by question ID and year | 🔒    |                                                                     |

## 4. Day Routes `routes/day.ts`

|    | Method | Endpoint                    | Description                       | Auth?  | Body |
|----|--------|-----------------------------|-----------------------------------|--------|------|
| ✔️ | GET    | /v1/answers/day/:month/:day | Get answers by date               | 🔒     |      |

## 5. Calendar Routes `routes/calendar.ts`

|    | Method | Endpoint           | Description                     | Auth? | Body |
|----|--------|--------------------|---------------------------------|-------|------|
| ✔️ | GET    | /v1/calendar/:year | Get days with an answer by year | 🔒    |      |

## 6. other Routes `routes/health.ts`

|    | Method | Endpoint   | Description             | Auth? | Body |
|----|--------|------------|-------------------------|-------|------|
| ✔️ | GET    | /v1/       | Get api welcome message |       |      |
| ✔️ | GET    | /v1/health | Get api health          |       |      |
