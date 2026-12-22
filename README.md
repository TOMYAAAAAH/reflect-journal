# 5 Ans de Reflexion

how to run
backend / npx ts-node server.ts

## Environment setup

Use Node.js 24.24.0, the latest version supported by o2switch Node.js apps.
With nvm, run `nvm install` and `nvm use` from the project root.

Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to
`frontend/.env`, then fill in the values. Generate a random `JWT_SECRET` (for
example, with `openssl rand -hex 32`); never use the example placeholder in production.
Run backend and frontend commands from their respective directories so their
environment files are loaded.

The current backend tests modify database records and require existing test data
and JWTs for users 1 and 3. Use a separate test database, never production data.
The Prisma runtime currently uses the default database port; `DB_PORT` is used by
the separate MySQL connector.


## TODO

// 8. Register CORS (allow frontend to access API)
fastify.register(cors, {
origin: true,
});
What this does:

Registers the CORS plugin
origin: true allows all origins (for development)
Later, you can restrict to only your domain: origin: 'https://cinqans.tomalmarcha.fr'
**in server.ts**

