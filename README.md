# Activity Platform: Backend

The API for a social platform where people find others to do things with: **offline activities** (food, sports, travel, events, study meetups) and **online activities** (classes, workshops, study groups).

> Working name. Rename it when the brand is decided.

## Docs

| File | What it's for |
|---|---|
| [docs/FEATURES.md](docs/FEATURES.md) | Full feature list, product rules, MVP/V1/Later tags |
| [learningfile.md](learningfile.md) | Step-by-step build and learning roadmap + progress |
| [AI_MENTOR_PROMPT.md](AI_MENTOR_PROMPT.md) | Paste into any browser AI to continue from the current step |
| [CLAUDE.md](CLAUDE.md) | Instructions for Claude Code in this repo |

## Stack

Node.js 24 · TypeScript 7 · Express 5 · Prisma ORM 7 · PostgreSQL · Zod 4 · JWT · bcrypt

## Getting started

```bash
npm install
cp .env.example .env        # then fill in real values
npm run db:migrate          # apply migrations + generate Prisma Client
npm run dev                 # http://localhost:3000/health
```

## Scripts

| Script | Does |
|---|---|
| `npm run dev` | Start the API with auto-reload |
| `npm run typecheck` | Type-check without building |
| `npm run build` / `npm start` | Compile to `dist/` and run it |
| `npm run db:migrate -- --name x` | Create + apply a migration |
| `npm run db:studio` | Browse the database |

## API (so far)

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | – | Health check |
| POST | `/api/auth/register` | – | Create an account |
| POST | `/api/auth/login` | – | Get an access token |
| GET | `/api/auth/me` | Bearer | Current user |

Try them with [requests/auth.http](requests/auth.http).
