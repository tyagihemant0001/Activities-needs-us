# CLAUDE.md

Instructions for Claude Code when working in this repository.

## What this project is

The backend for a **social activity platform**. Users create and join **offline activities** (food, sports, travel, events, study meetups) and **online activities** (classes, workshops, study groups). The developer is building it as a **startup project** and as a **way to learn backend engineering**.

- Full feature list and product rules: [docs/FEATURES.md](docs/FEATURES.md)
- Learning roadmap and progress: [learningfile.md](learningfile.md)
- Prompt for browser AI tools: [AI_MENTOR_PROMPT.md](AI_MENTOR_PROMPT.md)

This repo started as "minicart-backend" (a shop API). The shop code is gone. Don't add product, cart, or order code.

## How to work with this developer (important)

The developer is **learning**. Building fast matters less than understanding.

1. **Teach while building.** Before writing a feature, explain in 3–6 short sentences the concept behind it (for example, why refresh tokens are hashed) and the plan. Use simple English.
2. **Small steps.** One step = one small, testable change (one model, one endpoint, one middleware). Don't build a whole module in one go unless asked.
3. **Let them try first when it's cheap.** For small, well-scoped tasks, give them the task and hints first, then review their code. If they say "just do it", write it.
4. **Explain what you wrote.** After code changes, say which files changed and why, and give one or two commands to see it working (`curl` or the REST client).
5. **Leave a short exercise or question** at the end of each step to check understanding.
6. **Update progress.** When a step is done, tick it in `learningfile.md` (the phase checklist and "Current step") and update the "CURRENT STATUS" block in `AI_MENTOR_PROMPT.md`.
7. **Never run destructive commands on their database** (`migrate reset`, `db push --force-reset`, `DROP`, deleting rows) without asking. Show migration SQL before applying it.
8. Follow the phase order in `learningfile.md` unless the developer asks for something else.

## Tech stack

- **Node.js 24**, **TypeScript 7** (`tsc` native), ESM (`"type": "module"`)
- **Express 5**: errors thrown in async handlers go to the error middleware automatically, so controllers don't need try/catch
- **Prisma ORM 7** with **PostgreSQL** (hosted, pooled `DATABASE_URL` + `DIRECT_URL` for migrations)
  - Generator `prisma-client`, output `generated/prisma` (import from `../../generated/prisma/client.js`)
  - Driver adapter `@prisma/adapter-pg` (required in Prisma 7)
  - Config in `prisma.config.ts` (migrations use `DIRECT_URL`)
  - Project Prisma skills live in `.claude/skills/`. Use them for Prisma questions.
- **Zod 4** for validation (`z.email()`, `z.url()`, `z.prettifyError`)
- **bcryptjs** (cost 12) for password hashing, **jsonwebtoken** for access tokens

Planned additions (add them only when their phase starts): `cookie-parser`, `helmet`, `express-rate-limit`, `pino` (logging), `vitest` + `supertest` (tests), `socket.io` or `ws` (chat), a job queue (pg-boss or BullMQ), PostGIS (geo search).

## Commands

```bash
npm run dev          # start API with reload (tsx watch)
npm run typecheck    # tsc --noEmit — run after every change
npm run build        # compile to dist/
npm run db:migrate -- --name <change>   # create + apply a migration (dev)
npm run db:migrate -- --name <change> --create-only  # create SQL only, to review/edit first
npm run db:generate  # regenerate Prisma Client
npm run db:studio    # browse data
npm run db:status    # check migration state
```

Windows machine. Use PowerShell or Git Bash syntax as needed.

## Folder structure

```
src/
  server.ts               # starts the HTTP server
  app.ts                  # express app: middleware, routes, error handlers
  config/
    env.ts                # zod-validated env vars — import `env`, never read process.env directly
    prisma.ts             # single PrismaClient instance
  lib/
    app-error.ts          # AppError + helpers (badRequest, forbidden, notFound, conflict...)
  middleware/
    error.middleware.ts   # notFoundHandler + errorHandler (AppError, ZodError, Prisma errors)
  modules/
    <feature>/            # one folder per feature: auth, users, activities, memberships...
      <feature>.routes.ts      # URL → middleware → controller
      <feature>.controller.ts  # HTTP only: parse input, call service, send response
      <feature>.service.ts     # business rules + database access
      <feature>.schemas.ts     # zod schemas + inferred types
      <feature>.test.ts        # tests (from Phase 1 on)
prisma/
  schema.prisma, migrations/
docs/
  FEATURES.md
```

## Code conventions

- **Layers:** routes → controller → service → prisma. Controllers never call Prisma directly. Services never touch `req`/`res`.
- **Validation:** every body, query, and params input goes through a zod schema in `<feature>.schemas.ts`, using `schema.parse(...)`. A ZodError becomes a 400.
- **Errors:** throw `AppError.xxx("message", "MACHINE_CODE")` for expected failures. Never use `res.status(500)` by hand.
- **Response shape:**
  - success → `{ success: true, data: ... }`
  - list → `{ success: true, data: [...], nextCursor: string | null }`
  - error → `{ success: false, error: { code, message, details? } }`
- **Never return `passwordHash`**, tokens, exact locations, or meeting links unless the requester is allowed to see them. Use explicit Prisma `select`.
- **Authorization lives in services** (for example, "only the host can edit"), checked against `res.locals.userId` passed in as an argument.
- **Multi-step writes** (joining, capacity changes, status changes) use `prisma.$transaction`. "Last spot" logic needs row locking or a conditional update.
- **Imports** use `.js` extensions (ESM + nodenext) and `import type` for types (`verbatimModuleSyntax`).
- **Naming:** files `kebab.case.ts` like `auth.service.ts`; Prisma models PascalCase singular; enums UPPER_CASE values.
- **Dates:** store UTC (`DateTime`), accept ISO strings, convert time zones on the client.
- **IDs:** UUID strings.
- Keep comments short and useful. They teach the "why", because a learner reads this code.

## Database rules

- Every schema change goes through a migration. Never use `db push` on the shared database.
- Review the generated SQL before applying it. For enum renames or data changes, use `--create-only` and edit the SQL.
- Add indexes for columns used in `where`/`orderBy` in lists (status, startsAt, hostId, categoryId).
- Use unique constraints to stop duplicates (one join request per user per activity, one rating per user per activity).
- Use soft delete (`deletedAt`) or status fields where history matters (users, activities). Hard delete personal data when an account deletion completes.

## Security checklist (for every endpoint)

- Is authentication required? (`requireAuth`)
- Is the user allowed to do this to this resource? (check in the service)
- Is every input validated with zod?
- Does the response leak private fields?
- Does it respect blocks (rule D10 in FEATURES.md)?
- Does it need a rate limit?
