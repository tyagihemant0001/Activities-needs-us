# Learning file: building the activity platform backend

This file is the roadmap and progress tracker. Every step builds a real product feature and teaches one backend idea.

**How to use it**

1. Look at **Current step** below.
2. Read the concept notes for that step. Search for anything you don't understand.
3. Build it yourself, or with Claude Code, or with a browser AI using [AI_MENTOR_PROMPT.md](AI_MENTOR_PROMPT.md).
4. Test it with `curl` or [requests/auth.http](requests/auth.http).
5. Tick the box `[x]`, write one line in the **Progress log**, and move **Current step** forward.

Rule for yourself: **don't tick a box until you can explain the step to someone else.**

---

## 📍 Current step

> **Phase 0 → Step 0.3: Save your work with Git**
> Then do Step 0.4 (the pivot migration). After that, Phase 1 starts.

---

## Progress log

| Date | What I did | What I learned |
|------|-----------|----------------|
| 2026-10-24 | Set up Express + TypeScript + Prisma 7 + Postgres, made Product CRUD and register/login | ORM basics, migrations, JWT, bcrypt |
| 2026-10-31 | Pivoted the repo from MiniCart to the activity platform; added env validation, AppError, central error handler | Fail-fast config, error handling layers |
|  |  |  |

---

## Phase overview

| Phase | Builds | Main backend concepts | Release |
|---|---|---|---|
| 0 | Foundation and pivot | Project structure, env config, error handling, migrations, Git | — |
| 1 | Auth core: sessions, refresh, logout, devices, rate limits | Hashing, JWT, cookies, sessions, token rotation, rate limiting, testing | MVP |
| 2 | Email verification, password reset, OTP, Google login, delete account | One-time tokens, expiry, email/SMS providers, OAuth | MVP |
| 3 | Profiles, interests, photos, visibility | 1:1 and many-to-many relations, file uploads, access control | MVP |
| 4 | Activities CRUD (offline + online) | CRUD, state machines, business rules, ownership checks | MVP |
| 5 | Join requests and members | Transactions, race conditions, unique constraints, audit trail | MVP |
| 6 | Discovery and search | Query params, filtering, indexes, cursor pagination, full-text, geo queries | MVP |
| 7 | Safety: block, report, moderation, admin | RBAC, moderation workflows, audit logs, privacy | MVP |
| 8 | Notifications | Outbox pattern, background jobs, idempotency, retries | MVP |
| 9 | Chat | Conversation modelling, pagination, WebSockets, rate limits | MVP/V1 |
| 10 | Trust and reputation | Aggregations, abuse-resistant scoring | V1 |
| 11 | Settings, data export, deletion | Privacy by design, data retention | V1 |
| 12 | Quality: logging, API docs, load tests | Observability, OpenAPI, performance | ongoing |
| 13 | Deploy and operate | Docker, CI/CD, environments, monitoring, backups | MVP launch |
| 14 | Analytics and business | Event tracking, metrics, payments | Later |

**MVP = Phases 0–9 (basic chat), plus Phase 13 to launch.** Start the frontend (separate repo) after Phase 5, when there is enough API to click through.

---

## Phase 0: Foundation and pivot

**Goal:** a clean, well-organised project that is ready to grow.

- [x] **0.1 Remove the MiniCart code.** Deleted `src/modules/product` and `src/modules/project`, removed `Product` from `schema.prisma`, renamed the package.
- [x] **0.2 Foundation code** (done for you; read every file so you understand it):
  - [src/config/env.ts](src/config/env.ts): checks env vars with zod **at startup**. A missing `JWT_SECRET` stops the server right away instead of failing on someone's first login. This is called *fail fast*.
  - [src/lib/app-error.ts](src/lib/app-error.ts): one error class with a status code and a machine-readable `code`. Services `throw AppError.conflict(...)`, and the frontend can check `error.code === "EMAIL_TAKEN"`.
  - [src/middleware/error.middleware.ts](src/middleware/error.middleware.ts): one place that turns errors into JSON. Unknown errors are logged and return a plain 500, so stack traces never reach users.
  - [src/modules/auth/](src/modules/auth/): uses `schema.parse()` and `AppError`. No try/catch in controllers, because **Express 5 sends errors from async handlers to the error middleware automatically.**
  - `prisma7.config.ts` → `prisma.config.ts`: the default name, so Prisma finds it without `--config`.
  - `tsconfig.json`: added `"types": ["node"]` and `include`, so `npm run typecheck` works.
  - Added `.env.example` (safe to commit) and npm scripts (`db:migrate`, `typecheck`, …).
- [ ] **0.3 Save your work with Git** ← *you do this*
  ```bash
  git init
  git add .
  git status          # check that .env is NOT in the list
  git commit -m "Pivot from MiniCart to activity platform foundation"
  ```
  Then create an empty **private** repo on GitHub and push it. From now on, make one commit per finished step.
- [ ] **0.4 Run the pivot migration** ← *you do this*

  The schema now has no `Product` table, and `Role` changed from `CUSTOMER | ADMIN` to `USER | MODERATOR | ADMIN`. Renaming an enum value is a **data migration**: existing rows still say `CUSTOMER`, so the generated SQL has to convert them.
  1. Create the migration **without applying it**:
     ```bash
     npm run db:migrate -- --name pivot_to_activity_platform --create-only
     ```
  2. Open the new file in `prisma/migrations/*_pivot_to_activity_platform/migration.sql`. Find the line similar to:
     ```sql
     ALTER TABLE "User" ALTER COLUMN "role" TYPE "Role_new" USING ("role"::text::"Role_new");
     ```
     Change it so old `CUSTOMER` rows become `USER`:
     ```sql
     ALTER TABLE "User" ALTER COLUMN "role" TYPE "Role_new"
       USING (CASE WHEN "role"::text = 'CUSTOMER' THEN 'USER' ELSE "role"::text END)::"Role_new";
     ```
     Also check that the default becomes `'USER'` and that there is a `DROP TABLE "Product";`.
  3. Apply it: `npm run db:migrate` (Prisma also regenerates the client).
  4. Check: `npm run db:studio` → User table → roles are `USER`/`ADMIN`, and Product is gone.
  5. `npm run typecheck`, then `npm run dev`, then try register/login from [requests/auth.http](requests/auth.http).

  *If you only have test data and something goes wrong:* `npx prisma migrate reset` deletes **all data** and re-runs every migration. Use it only on a dev database.
- [ ] **0.5 (Optional) Fix the `pg` SSL warning:** in `.env`, change `sslmode=require` to `sslmode=verify-full` in `DATABASE_URL` (and `DIRECT_URL`, if present). Restart and confirm the warning is gone and the DB still connects.
- [ ] **0.6 Install a REST client:** the VS Code extension "REST Client" (humao.rest-client) runs `.http` files. Open [requests/auth.http](requests/auth.http) and click "Send Request".

**Check yourself**
- Why validate env vars at startup instead of when they're used?
- What is the difference between a 400, 401, 403, 404 and 409? Give an example from this app for each.
- Why does login return the same error for "no such email" and "wrong password"?
- What does `DIRECT_URL` do that `DATABASE_URL` doesn't?

---

## Phase 1: Authentication core

**Goal:** login that is secure enough for real users, works across several devices, and can be revoked.

**Concepts to learn first**
- **Hashing vs encryption:** a hash can't be reversed. Passwords are hashed with a slow hash (bcrypt) plus a salt.
- **Access token vs refresh token:** a short-lived JWT (15 min) that isn't stored on the server, plus a long-lived random token (30 days) stored *hashed* in the DB that can be revoked.
- **Cookies:** `httpOnly`, `secure`, `sameSite`, `path`. Why the refresh token goes in an httpOnly cookie (JavaScript can't read it, which protects against XSS).
- **Token rotation and reuse detection:** every refresh gives a new refresh token. If an old one is used again, someone stole it, so revoke the whole session.
- **Rate limiting:** limits per IP and per account. Return 429 with `Retry-After`.

**Steps**
- [ ] **1.1 Account status.** Add `enum AccountStatus { ACTIVE DEACTIVATED SUSPENDED BANNED PENDING_DELETION }` and `status` on `User`. Login must refuse non-active accounts with a clear error code.
- [ ] **1.2 Session model.** `Session { id, userId, refreshTokenHash (unique), userAgent, ipAddress, createdAt, lastUsedAt, expiresAt, revokedAt? }`. Index `userId`. Learn why we store a **hash** of the refresh token (SHA-256 is fine here, because the token is random and long).
- [ ] **1.3 Login creates a session.** Generate `crypto.randomBytes(32)`, store its hash, and set it as an httpOnly cookie on path `/api/auth`. Put the session id (`sid`) in the access token. Install `cookie-parser`.
- [ ] **1.4 `POST /api/auth/refresh`.** Read the cookie, find the session by hash, check it isn't expired or revoked, **rotate** the token, and return a new access token.
- [ ] **1.5 Reuse detection.** Keep the previous token hash. If someone presents it again, revoke the session and return 401.
- [ ] **1.6 `POST /api/auth/logout`** (current session) and **`POST /api/auth/logout-all`** (every session).
- [ ] **1.7 Device management.** `GET /api/auth/sessions` (shows "Chrome on Windows · last active 2h ago" and marks the current one) and `DELETE /api/auth/sessions/:id` (only your own sessions!).
- [ ] **1.8 Decide:** should `requireAuth` check the DB on every request to make sure the session is still alive? Write down the trade-off (instant revoke vs one extra query per request) and pick one.
- [ ] **1.9 Rate limiting and brute-force protection.** `express-rate-limit` on `/login` and `/register` (for example, 10 per 15 min per IP). Also count failed logins per account and slow down or lock it temporarily.
- [ ] **1.10 Security headers.** Add `helmet`. Lock `cors` to your frontend origin (already reads `CORS_ORIGIN`).
- [ ] **1.11 First tests.** Install `vitest` + `supertest`. Use a separate **test database** (`.env.test`). Write tests: register → 201, duplicate → 409, wrong password → 401, refresh rotates, reused refresh → 401, logout → refresh fails.

**Done when:** you can log in on two "devices" (two cookie jars), see both sessions, log one out remotely, and the refresh token from the logged-out device stops working.

**Check yourself:** What would an attacker get if they stole the DB? If they stole a refresh-token cookie? If they stole an access token? How long does each attack last?

---

## Phase 2: Verification, recovery, and account lifecycle

**Concepts:** one-time tokens (random, hashed, with an expiry, single use), email/SMS provider abstraction (`console` in dev, a real provider in prod), user enumeration, OAuth 2.0 / OpenID Connect ID tokens.

- [ ] **2.1 Terms acceptance:** `termsVersion` + `termsAcceptedAt` on the user, required at signup.
- [ ] **2.2 Date of birth at signup, 18+ check** (product rule D1).
- [ ] **2.3 Email sender interface:** `sendEmail({ to, subject, html })`. The dev version logs to the console. Swap in a real provider (Resend, SES, …) later.
- [ ] **2.4 Email verification:** `VerificationToken { userId, type, tokenHash, expiresAt, usedAt }`, plus `emailVerifiedAt` on User. Endpoints: send, resend (rate-limited), confirm.
- [ ] **2.5 Forgot password:** always answer "If that email exists, we sent a link" (no enumeration). The token expires in 30 min.
- [ ] **2.6 Reset password:** set the new hash, mark the token used, and **revoke all sessions**.
- [ ] **2.7 Phone OTP:** 6-digit code, hashed, 10-min expiry, max 5 attempts, resend cooldown 60 s. SMS provider interface (console in dev; MSG91/Twilio later). `phoneVerifiedAt` on User.
- [ ] **2.8 Google sign-in:** verify Google's ID token on the server. Add an `AuthIdentity { provider, providerUserId, userId }` table so one user can have password + Google. Think about linking an existing email.
- [ ] **2.9 Deactivate account** (reversible: hidden from others; logging in again reactivates it).
- [ ] **2.10 Delete account:** set `PENDING_DELETION` with a 30-day grace period, revoke sessions, and actually delete or anonymise later (job in Phase 8). Decide what stays: messages show "Deleted user", reports stay for safety.
- [ ] **2.11 Apple sign-in** (Later: needed when you ship an iOS app).

**Check yourself:** Why hash a one-time token that expires in 30 minutes anyway? What goes wrong if the reset token isn't single-use?

---

## Phase 3: Profiles

**Concepts:** 1:1 relations (User ↔ Profile), many-to-many (User ↔ Interest), lookup tables + seed data, file uploads (multipart), access control on reads, data minimisation.

- [ ] **3.1 `Profile` model:** `username` (unique, lowercase), `displayName`, `bio`, `gender?`, `showGender`, `city`, `approxLat/approxLng` (rounded), `socialPreferences[]`, `preferredGroupSize`, `visibility`.
- [ ] **3.2 Seed data:** `prisma/seed.ts` for interests, languages, and categories. Learn `prisma db seed`.
- [ ] **3.3 Interests and languages:** join tables `UserInterest`, `UserLanguage` (composite primary key).
- [ ] **3.4 `GET/PATCH /api/users/me/profile`** with partial updates (zod `.partial()`).
- [ ] **3.5 `GET /api/users/:username`** returns a **public view** (age, not DOB; never the email or phone). Respect visibility.
- [ ] **3.6 Photo upload:** accept only jpeg/png/webp (check magic bytes, not just the extension), max 5 MB, re-encode and **strip EXIF (it can contain GPS!)**, store in object storage (Supabase Storage / S3 / Cloudinary), keep only the URL/key in the DB. Max 6 photos, with ordering.
- [ ] **3.7 Availability preferences.**
- [ ] **3.8 Profile completion %** (feeds analytics later).

**Check yourself:** Why not store images in Postgres? Why round coordinates before storing a user's home area?

---

## Phase 4: Activities (offline + online)

**Concepts:** CRUD, ownership-based authorization, **state machines**, business-rule validation, UTC dates, private fields.

- [ ] **4.1 `Category`** (seeded) and **`Activity` model:** `hostId, categoryId, title, description, mode (IN_PERSON|ONLINE|HYBRID), type (INDIVIDUAL|GROUP), startsAt, durationMinutes, capacity, participantCount, joinPolicy (AUTO|APPROVAL), visibility (PUBLIC|RESTRICTED), status (OPEN|FULL|CANCELLED|COMPLETED)`, venue fields (`venueName, address, lat, lng` = exact; `areaLabel, approxLat, approxLng` = public), `meetingUrl` (online), eligibility (`minAge, maxAge, verifiedOnly`), `shareSlug`, timestamps. Indexes on `(status, startsAt)`, `hostId`, `categoryId`.
- [ ] **4.2 Create:** zod refinements (start time in the future, a venue is required when IN_PERSON/HYBRID, a meeting URL is required when ONLINE/HYBRID, capacity 1–100, INDIVIDUAL means capacity 1).
- [ ] **4.3 Read one:** two response shapes. Public (approximate area, no meeting link) and member (exact venue + link). Write one `toActivityResponse(activity, viewerRole)` function.
- [ ] **4.4 Update:** host only; can't edit after start; can't set capacity below `participantCount`.
- [ ] **4.5 State machine:** one `canTransition(from, to)` function plus a table of allowed moves (product rule D7). Cancel = host only, before end. Complete = after the end time (later automatic, by a job).
- [ ] **4.6 Save/bookmark:** `SavedActivity (userId, activityId)` composite key.
- [ ] **4.7 Duplicate an activity** (copy fields, new date).
- [ ] **4.8 Share link:** `GET /api/activities/s/:shareSlug` (works for RESTRICTED activities).
- [ ] **4.9 Tests for every rule above.**

**Check yourself:** Draw the status diagram. What stops a participant from editing the activity just by sending a PATCH request?

---

## Phase 5: Joining and group management

**Concepts:** many-to-many with status, **transactions**, **race conditions**, conditional updates and row locks, idempotency, audit trail.

- [ ] **5.1 `ActivityMember`:** `activityId, userId, status (PENDING|ACCEPTED|REJECTED|CANCELLED|LEFT|REMOVED), message?, decidedAt, decidedById`, with `@@unique([activityId, userId])`.
- [ ] **5.2 `MembershipEvent`:** an append-only log (`who, what, when, fromStatus, toStatus`).
- [ ] **5.3 Join:** AUTO → ACCEPTED immediately; APPROVAL → PENDING. Refuse when the activity is cancelled, completed, or started, when the user is the host, blocked, or ineligible, or when they already have an active request.
- [ ] **5.4 The last-spot problem.** Two users click "join" for the last spot at the same moment. Make it safe:
  ```sql
  UPDATE "Activity" SET "participantCount" = "participantCount" + 1
  WHERE id = $1 AND "participantCount" < capacity AND status = 'OPEN'
  ```
  If 0 rows were updated, the activity is full. Do it in the **same transaction** as creating the member row, and set `FULL` when count = capacity. Then **write a test that fires 20 joins in parallel** and checks that exactly `capacity` succeed.
- [ ] **5.5 Host accepts/rejects** (accepting uses the same safe capacity check).
- [ ] **5.6 Cancel a pending request / leave** (frees a spot → FULL becomes OPEN).
- [ ] **5.7 Host removes a participant.**
- [ ] **5.8 Host cancels the activity** → all members are affected (notifications come in Phase 8).
- [ ] **5.9 Participant list** (members and host only) and **my activities** (hosting / joined / pending).
- [ ] **5.10 Invite a user.**
- [ ] **5.11 Waitlist** (Later).

**Check yourself:** What happens with only the `if (count < capacity)` check in JS and no transaction? Reproduce the bug on purpose before fixing it.

---

## Phase 6: Discovery and search

**Concepts:** query-string validation, dynamic `where` building, **indexes and `EXPLAIN ANALYZE`**, offset vs **cursor pagination**, Postgres full-text search, geospatial queries (PostGIS or a bounding box + Haversine).

- [ ] **6.1 Seed 5,000 fake activities** (faker) so performance problems show up.
- [ ] **6.2 `GET /api/activities`** with filters: `category, mode, from, to, minSpots, type, groupSize, q`. Validate the query with zod (`z.coerce`).
- [ ] **6.3 Cursor pagination:** `?cursor=<startsAt,id>&limit=20`. Learn why offset pagination gets slow and skips or repeats rows.
- [ ] **6.4 Sorting:** time, distance, relevance.
- [ ] **6.5 Distance filter:** start with a bounding box + Haversine in SQL, then upgrade to PostGIS `geography` + a GiST index. Compare speed with `EXPLAIN ANALYZE`.
- [ ] **6.6 Full-text search:** a `tsvector` generated column + GIN index (needs a raw SQL migration).
- [ ] **6.7 Hide blocked users' activities and activities that are cancelled, past, or deleted.**
- [ ] **6.8 Recently viewed** and empty-state suggestions.
- [ ] **6.9 Recommendations, map view** (Later).

**Check yourself:** Show an `EXPLAIN ANALYZE` before and after adding an index. What is the difference between B-tree, GIN and GiST?

---

## Phase 7: Safety, moderation, and admin

**Concepts:** role-based access control (RBAC), moderation workflows (a state machine again), audit logs, privacy by default.

- [ ] **7.1 `Block`** (`blockerId, blockedId`) and one helper `isBlockedEitherWay(a, b)`. Use it in profile, activity, join, and chat code (product rule D10).
- [ ] **7.2 `Report`:** `reporterId, targetType (USER|ACTIVITY|MESSAGE), targetId, category, description, evidenceUrls, status (OPEN|IN_REVIEW|RESOLVED|DISMISSED)`. Rate-limit report creation.
- [ ] **7.3 `requireRole("MODERATOR")` middleware** and an `/api/admin` router.
- [ ] **7.4 Moderation queue:** list, assign, and resolve reports.
- [ ] **7.5 `ModerationAction`:** warn, suspend (until a date), ban, remove activity. Enforce suspensions in login and `requireAuth`.
- [ ] **7.6 `AuditLog`:** every admin action (`actorId, action, targetType, targetId, before, after, at`). Append-only.
- [ ] **7.7 Appeals.**
- [ ] **7.8 Safety guidance content** endpoint (shown before the first in-person activity).
- [ ] **7.9 Abuse metrics** for admins (reports per day, top-reported users).

**Check yourself:** Why should moderators have fewer permissions than admins? Why is the audit log append-only?

---

## Phase 8: Notifications and background jobs

**Concepts:** the **transactional outbox**, background job queues, scheduled jobs (cron), idempotency keys, retries with backoff.

- [ ] **8.1 `Notification`:** `userId, type, data (Json), readAt, dedupeKey (unique)`.
- [ ] **8.2 Create notifications inside the same transaction as the event** (join request, accepted, cancelled, …).
- [ ] **8.3 In-app centre:** list (cursor), unread count, mark read / unread, mark all read.
- [ ] **8.4 Job queue:** add `pg-boss` (runs on Postgres, nothing new to host). Jobs: send email, reminders 24h/1h before, auto-complete past activities, finish account deletions.
- [ ] **8.5 Notification preferences** per type and channel.
- [ ] **8.6 Email delivery with retries**; push notifications later.

**Check yourself:** What happens if the server crashes right after saving a join request but before sending the email? How does the outbox fix that?

---

## Phase 9: Chat

**Concepts:** conversation modelling, membership-based access, cursor pagination by time, unread tracking, WebSockets (connection auth, rooms), backpressure and rate limits.

- [ ] **9.1 Models:** `Conversation (type GROUP|DIRECT, activityId?)`, `ConversationMember (lastReadMessageId, leftAt)`, `Message (senderId, body, createdAt, deletedAt)`.
- [ ] **9.2 Auto-create the group chat** when an activity is created; add/remove members when membership changes (product rule D8).
- [ ] **9.3 REST first:** list conversations (last message + unread count), message history (cursor), send a message.
- [ ] **9.4 Direct messages** with rule D9, and blocks enforced.
- [ ] **9.5 Spam limits:** for example, 20 messages per minute per user, max length, duplicate-message detection.
- [ ] **9.6 Real time:** `socket.io` (or `ws`), authenticate the socket with the access token, one room per conversation, emit on new messages.
- [ ] **9.7 Report a message**, delete your own message, retention policy.
- [ ] **9.8 Read receipts, typing indicators, images** (Later).

**Check yourself:** How do you calculate unread counts without counting every message on every request?

---

## Phase 10: Trust and reputation

- [ ] **10.1 Attendance:** the host marks attended / no-show within 48h after the end.
- [ ] **10.2 Late-cancellation tracking** (left less than 2h before the start).
- [ ] **10.3 Private feedback:** one per rater per activity (unique), visible only to the platform.
- [ ] **10.4 Reliability indicator:** "Attended 12 of 13 · 1 late cancellation". A plain count, not a magic score.
- [ ] **10.5 Abuse checks:** ignore feedback from people who didn't attend; detect rating rings.

## Phase 11: Settings, privacy, and data

- [ ] **11.1 Settings endpoints:** privacy, notifications, language, location permission flag.
- [ ] **11.2 Blocked users list.**
- [ ] **11.3 Download my data** (a JSON export built by a background job).
- [ ] **11.4 Deletion job:** anonymise or delete personal data after the grace period. Document what you keep and why (the retention policy).

## Phase 12: Quality (run alongside the other phases from Phase 1 on)

- [ ] **12.1 Structured logging** with `pino` + a request id on every log line.
- [ ] **12.2 OpenAPI docs** (generate from zod schemas, served at `/docs`).
- [ ] **12.3 Authorization tests** for every "only the host / only a member / only an admin" rule.
- [ ] **12.4 Load test** the join endpoint and search with `k6`.

## Phase 13: Deploy and operate

- [ ] **13.1 Dockerfile** + `docker compose` for local Postgres (test DB).
- [ ] **13.2 GitHub Actions CI:** install → typecheck → test → build.
- [ ] **13.3 Environments:** dev / staging / prod, each with its own DB and secrets.
- [ ] **13.4 Deploy** (Render / Railway / Fly.io), custom domain + HTTPS, `prisma migrate deploy` in the release step.
- [ ] **13.5 Error monitoring** (Sentry) + uptime check on `/health`.
- [ ] **13.6 Backups:** check that they run, and **practise a restore once**.
- [ ] **13.7 Runbooks:** "DB is down", "bad deploy → rollback", "user reports harassment".
- [ ] **13.8 Least-privilege DB user** for the app (no DROP/ALTER rights; migrations use a separate user).

## Phase 14: Analytics and business (Later)

- [ ] Event tracking for signup completion, profile completion, activities created, join conversion, **activities that actually happened**, repeat rate, retention, report and cancellation rates.
- [ ] Terms of service + privacy policy pages (versioned).
- [ ] Payments for paid online classes (Razorpay/Stripe), refunds, host payouts.
- [ ] Subscriptions and premium features.

---

## Concepts glossary (fill in as you learn, in your own words)

| Concept | My explanation | Where I used it |
|---|---|---|
| Hashing |  |  |
| JWT |  |  |
| Refresh token rotation |  |  |
| Transaction |  |  |
| Race condition |  |  |
| Index |  |  |
| Cursor pagination |  |  |
| RBAC |  |  |
| Outbox pattern |  |  |
| WebSocket |  |  |
