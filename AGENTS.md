# Agent instructions

## General

- Ask the user to confirm non-obvious implementation choices or decisions not specified in the request.
- Keep changes simple, concise, and limited to what is needed. Ask before expanding the scope.
- Never create a commit unless the user explicitly requests one.
- Suggest improvements when a user's decision may cause problems, explaining the tradeoff briefly.

## Backend

- Write secure, testable code and prevent common security issues.
- Keep tests independent of each other and external services. If a database is needed, use an isolated test database.

## Frontend

- Make interfaces accessible.
- Separate responsibilities: components call services; services call the API and return data ready for components to use.
