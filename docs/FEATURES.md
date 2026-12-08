# Product feature list

A social platform where people find others to do things with: **offline activities** (food, sports, travel, events, study meetups) and **online activities** (classes, workshops, study groups, gaming, language exchange).

Each feature has a release tag:

- **MVP**: needed for the first real users
- **V1**: needed soon after launch
- **Later**: wait until real users ask for it

Each feature also names the learning phase that builds it. The phases are in [../learningfile.md](../learningfile.md).

---

## Core product decisions

These rules shape the database and the API. Change them on purpose, not by accident.

| # | Decision | Current choice |
|---|----------|----------------|
| D1 | Minimum age | **18+ only** in MVP. Users meet strangers, so no minors. DOB is required and checked at signup. |
| D2 | Activity modes | `IN_PERSON`, `ONLINE`, `HYBRID` |
| D3 | Location privacy | Public pages show only the **approximate area** (for example, the neighbourhood). Accepted participants see the exact venue. |
| D4 | Online meeting links | Stored on the activity. Only **accepted participants** and the host can see them. |
| D5 | Joining | The host picks a join policy: `AUTO` (join instantly) or `APPROVAL` (host accepts or rejects). |
| D6 | Capacity | `capacity` is the number of participants, **not counting the host**. |
| D7 | Activity status | `OPEN → FULL → OPEN` (when someone leaves), `OPEN/FULL → CANCELLED`, `OPEN/FULL → COMPLETED`. `CANCELLED` and `COMPLETED` are final. |
| D8 | Group chat | Only the host and accepted participants of an activity. Leaving the activity removes chat access. |
| D9 | Direct messages | Only between two users who are or were accepted in the **same activity**, and only if neither has blocked the other. |
| D10 | Blocking | When either user blocks the other: neither sees the other's profile or activities, can join the other's activities, or can message the other. |
| D11 | Dating | **Later.** Dating needs stronger safety rules. MVP is friendship and activity partners only. |
| D12 | Identity documents | Never stored by us. A verification provider checks them, and we keep only the result (verified yes/no, level, date). |
| D13 | Reputation | Based on attendance and cancellation history, never on a single review or on popularity. |

---

## 1. Authentication (Phases 1–2)

| Feature | Tag | Phase |
|---|---|---|
| Sign up with email and password | MVP | 1 ✅ basic version exists |
| Sign in | MVP | 1 ✅ basic version exists |
| Log out (revoke the current session) | MVP | 1 |
| Secure session management (access token + refresh token in an httpOnly cookie) | MVP | 1 |
| Refresh session, token rotation, reuse detection | MVP | 1 |
| Multi-device sessions: list devices, log out one device, log out all devices | MVP | 1 |
| Login rate limiting and brute-force protection | MVP | 1 |
| Email verification | MVP | 2 |
| Forgot password / reset password | MVP | 2 |
| Phone verification with OTP | V1 | 2 |
| Google sign-in | V1 | 2 |
| Apple sign-in | Later | 2 |
| Account deactivation (reversible) | V1 | 2 |
| Account deletion (permanent, with a grace period) | MVP | 2 |
| Accept terms and privacy policy at signup (store the version and the time) | MVP | 2 |

## 2. Profile (Phase 3)

| Feature | Tag |
|---|---|
| Display name and unique username | MVP |
| Profile photo | MVP |
| Photo gallery (max ~6) | V1 |
| Date of birth (shown as age only) | MVP |
| Gender (optional, with a "show on profile" setting) | MVP |
| Bio / introduction | MVP |
| Interests and hobbies (from a fixed list) | MVP |
| Preferred activities (categories) | MVP |
| Languages spoken | MVP |
| City / general location (never an exact address) | MVP |
| Social preferences: friendship, activity partner (dating comes later) | MVP |
| Availability (weekday evenings, weekends, …) | V1 |
| Preferred group size | V1 |
| Profile visibility: public / members only / hidden | MVP |
| Edit profile | MVP |
| View another user's profile (respects blocks and visibility) | MVP |
| Report or block from a profile | MVP |

## 3. Verification and trust (Phases 2, 10)

| Feature | Tag |
|---|---|
| Email verified badge | MVP |
| Phone verified badge | V1 |
| ID verification through a provider (no documents stored by us) | Later |
| Badges that say exactly what was verified ("Phone verified", not just "Verified") | MVP |
| Verification status and expiry | V1 |
| Suspicious account detection (signup velocity, reports) | V1 |
| Duplicate or abusive account detection (same phone, device signals) | Later |
| Reputation from completed activities | V1 |
| Attendance and cancellation history | V1 |
| Private feedback after an activity | V1 |
| Verification review and appeal process | Later |

## 4. Activities (Phase 4)

| Feature | Tag |
|---|---|
| Create an activity | MVP |
| Category: food, sports, travel, events, study, classes, gaming, … | MVP |
| Mode: in-person / online / hybrid | MVP |
| Title and description | MVP |
| Date, start time, duration (stored in UTC, shown in the user's time zone) | MVP |
| Meeting point / venue (in person) or meeting link (online) | MVP |
| Participant capacity | MVP |
| Individual (1:1) or group activity | MVP |
| Joining rules: auto join or approval | MVP |
| Eligibility rules: age range, gender restriction, verified users only | V1 |
| Visibility: public / restricted (only people with the link, or invited) | MVP |
| Edit activity (with rules: can't reduce capacity below the current participant count, can't edit after it starts) | MVP |
| Cancel activity (notifies participants) | MVP |
| Status: open, full, cancelled, completed | MVP |
| Manage participants | MVP |
| Remove a participant (host only, before the start time) | MVP |
| Duplicate an activity | V1 |
| Repeat an activity (weekly classes, recurring meetups) | Later |
| Save / bookmark an activity | MVP |
| Share an activity link | MVP |
| Prevent invalid or conflicting changes (state machine + transactions) | MVP |

## 5. Discovery and search (Phase 6)

| Feature | Tag |
|---|---|
| Home feed of upcoming activities | MVP |
| Browse by category | MVP |
| Search by title and keywords (Postgres full-text search) | MVP |
| Filter by date and time | MVP |
| Filter by distance | MVP |
| Filter by open spots left | MVP |
| Filter by mode (online / in person), activity type, group size | MVP |
| Find activities near a chosen area | MVP |
| Sort by time, distance, relevance | MVP |
| Cursor-based pagination | MVP |
| Empty states and suggested alternatives | V1 |
| Saved activities | MVP |
| Recently viewed | V1 |
| Personalised recommendations | Later |
| Map-based discovery | Later |

## 6. Joining and group management (Phase 5)

| Feature | Tag |
|---|---|
| Request to join | MVP |
| Join instantly when the policy is AUTO | MVP |
| Host accepts or rejects requests | MVP |
| Cancel a pending request | MVP |
| Leave an activity | MVP |
| View request status | MVP |
| View the participant list (members only) | MVP |
| Capacity checks | MVP |
| Prevent duplicate requests (unique constraint) | MVP |
| Prevent joining cancelled, completed, or past activities | MVP |
| Two people taking the last spot at the same time: only one gets it (transaction + row lock) | MVP |
| Waitlist for full activities | Later |
| Invite another user | V1 |
| Handle host cancellation | MVP |
| Handle participant removal | MVP |
| Record every membership change (who did what, when) | MVP |

## 7. Communication and chat (Phase 9)

| Feature | Tag |
|---|---|
| Group chat for accepted participants (rule D8) | MVP |
| 1:1 messages (rule D9) | V1 |
| Send and receive text messages | MVP |
| Timestamps and delivery status | MVP |
| Conversation list | MVP |
| Message history with pagination | MVP |
| Unread counts | MVP |
| Message notifications | MVP |
| Leave / close a conversation | V1 |
| Report a message | MVP |
| Block users | MVP |
| Spam controls and message rate limits | MVP |
| Real-time messaging over WebSockets | V1 (REST + polling first) |
| Image sharing | Later |
| Read receipts and typing indicators | Later |
| Message retention and deletion policy | V1 |

## 8. Safety and moderation (Phase 7)

| Feature | Tag |
|---|---|
| Block and unblock users | MVP |
| Report a user / activity / message | MVP |
| Report categories and optional evidence | MVP |
| Moderation queue for admins | MVP |
| Review and resolve reports | MVP |
| Warn, suspend, or ban accounts | MVP |
| Remove unsafe activities | MVP |
| Appeal moderation decisions | V1 |
| Hide exact locations (rule D3) | MVP |
| Privacy settings for profile and activity visibility | MVP |
| Blocked users can't interact (rule D10) | MVP |
| Anti-spam controls | MVP |
| Admin audit logs | MVP |
| Safety guidance for meeting strangers | MVP |
| Share activity details with a trusted contact | Later |
| Account and content retention policy | V1 |

## 9. Notifications (Phase 8)

| Feature | Tag |
|---|---|
| In-app notification centre | MVP |
| Join request received / accepted / rejected | MVP |
| Activity reminder (24h and 1h before) | MVP |
| Activity updated or cancelled | MVP |
| New chat message | MVP |
| Activity almost full / capacity changed | V1 |
| Participant left | MVP |
| Report / moderation status update | V1 |
| Email notifications | V1 |
| Push notifications | Later |
| SMS (OTP only) | V1 |
| Notification preferences | V1 |
| Mark as read / unread | MVP |
| Prevent duplicate notifications (idempotency key) | MVP |
| Retry failed delivery (background job) | V1 |
| Notification history and retention | V1 |

## 10. Settings and preferences (Phase 11)

Account settings, privacy settings, notification preferences, location permissions, language and accessibility, blocked users list, active sessions, download my data, delete my account.

## 11. Ratings, reviews and reputation (Phase 10)

| Feature | Tag |
|---|---|
| Rate a completed activity | V1 |
| Private feedback about participants | V1 |
| Track attendance (host marks who showed up) and cancellations | V1 |
| One rating per user per activity (unique constraint) | V1 |
| Detect rating abuse | Later |
| Clear reliability indicator ("Attended 12 of 13 activities") | V1 |

## 12. Admin panel (Phase 7)

Admin login with role-based access (USER / MODERATOR / ADMIN), user lookup and account actions, activity moderation, report queue, verification review, suspensions and appeals, audit logs, basic health and abuse metrics.

## 13. Platform work (built across all phases)

- **Infrastructure:** migrations and seed data, env config, central error handling, request validation, structured logging, health check, backups, file storage, API docs (OpenAPI), background jobs.
- **Security and privacy:** auth checks, secure password storage, secure cookies, input validation, rate limiting, CORS, OWASP Top 10, safe file uploads, least-privilege DB user, data minimisation, secure deletion.
- **Testing:** unit tests, API integration tests, authorization tests, validation and error tests, load tests, regression tests.
- **Analytics:** signup completion, profile completion, activities created, join-request conversion, **activities that actually happen**, repeat activity rate, retention, report and cancellation rates.
- **Deployment and operations:** dev / test / prod environments, CI/CD, domain + HTTPS, migration process, error monitoring, rollback, dependency updates, backup checks, runbooks.

## 14. Business (Later)

Subscriptions, premium discovery, paid promotion, **paid online classes** (payments, refunds, payouts to hosts), billing history, customer support, terms of service and privacy policy, legal and regulatory compliance (for India: the DPDP Act 2023).
