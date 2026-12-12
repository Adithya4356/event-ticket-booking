# TicketDock - Event Ticket Booking System

A full-stack event ticket booking app built for the Incubyte Software Craftsperson apprenticeship
TDD kata: a REST API with JWT auth on a real SQLite database, and a React + Tailwind SPA for
browsing events, booking seats and managing events as an admin.

**Stack:** Node.js + TypeScript + Express + SQLite (better-sqlite3) on the backend, React 19 +
Vite + Tailwind CSS on the frontend, Vitest + Supertest for tests. SQLite is the database because it
is a real, file-backed database with no external server to install, so `npm install && npm run seed
&& npm run dev` is the whole setup.

## Screenshots

| | |
| --- | --- |
| ![Sign in](docs/screenshots/01-login.png) | ![Event discovery](docs/screenshots/02-events.png) |
| **Sign in / create account** | **Browse, search and filter upcoming events** |
| ![Booking dialog](docs/screenshots/03-booking-dialog.png) | ![Booking confirmed](docs/screenshots/04-booking-confirmed.png) |
| **Pick the number of tickets, see the live total** | **Confirmation toast, seat count updated in place** |
| ![My bookings](docs/screenshots/05-my-bookings.png) | ![Search](docs/screenshots/06-search.png) |
| **My bookings, with cancellation** | **Search narrows the list as you type** |
| ![Admin](docs/screenshots/07-admin-events.png) | ![Admin form](docs/screenshots/08-admin-event-form.png) |
| **Admin: every event, including past ones** | **Admin: create or edit an event** |

Mobile (390 x 844): [event list](docs/screenshots/09-mobile-events.png) ·
[my bookings](docs/screenshots/10-mobile-bookings.png)

## What it does

### Attendee
- Register and sign in (JWT, stored in `localStorage`, revalidated on every boot).
- Browse upcoming events with live seat counts.
- Search by name and filter by venue, category, date range and price range, plus sorting.
- Book 1-10 tickets from an event card; the Book button is disabled and explains itself when an
  event is sold out or has already started.
- See every booking with its status and total, and cancel a booking until the event starts.

### Admin
- Create, edit and delete events.
- Add seats to an existing event.
- See past events too, with booked/available seat meters.
- Admins are provisioned out of band (seed script), never through public sign-up.

### Business rules (all enforced server-side and covered by tests)
- **Unique event code** - rejected with a 409, case-insensitively, on create and on update.
- **Ticket count** - a whole number between 1 and the seats available, capped at 10 per booking. A
  rejected request changes nothing.
- **No past events** - an event that has started cannot be booked.
- **Booking record** - user, event, tickets, total price (price at booking time x tickets), the time
  of booking, and a status of `confirmed` or `cancelled`.
- **Cancellation** - only the owner, only before the event starts, only once. Cancelling releases the
  seats immediately.

## Getting started

Requirements: Node.js 20+ (developed on 22). No database server needed.

```bash
# 1. API
npm install
cp .env.example .env          # optional: change PORT / DATABASE_PATH / JWT_SECRET
npm run seed                  # creates data/app.db with demo users, events and bookings
npm run dev                   # http://localhost:4000

# 2. Web app (second terminal)
cd web
npm install
npm run dev                   # http://localhost:5173  (proxies /api to :4000)
```

Demo logins created by the seed:

| Role | Email | Password |
| --- | --- | --- |
| Attendee | `adithya@example.com` | `Password123` |
| Admin | `admin@incubyte.test` | `Admin@12345` |

Production build of the SPA: `cd web && npm run build && npm run preview` (serves on
`http://localhost:4173`, still proxying `/api` to port 4000). Set `VITE_API_URL` to point the SPA at
a different API origin.

### Tests

```bash
npm test            # API: 59 specs
cd web && npm test  # UI helpers: 26 specs
```

The full result, with every spec name, is in [docs/test-report.md](docs/test-report.md).

## API

Base URL `/api`. Authenticated routes expect `Authorization: Bearer <jwt>`.

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | - | Create an account, returns a JWT |
| POST | `/auth/login` | - | Sign in, returns a JWT |
| GET | `/auth/me` | user | The caller behind the token |
| GET | `/events` | - | Upcoming events, soonest first |
| GET | `/events/search` | - | Search and filter (see parameters below) |
| GET | `/events/:id` | - | One event with live seat counts |
| POST | `/events` | admin | Create an event |
| PUT | `/events/:id` | admin | Update an event |
| DELETE | `/events/:id` | admin | Delete an event (and its bookings) |
| POST | `/events/:id/add-seats` | admin | Add seats, body `{ "seats": 50 }` |
| POST | `/events/:id/book` | user | Book tickets, body `{ "tickets": 2 }` |
| GET | `/bookings/me` | user | The caller's bookings, newest first |
| POST | `/bookings/:id/cancel` | user | Cancel one of the caller's bookings |

`GET /events/search` parameters: `name`, `venue`, `category`, `from`, `to` (ISO date-times),
`minPrice`, `maxPrice`, `sort` (`date`, `price_asc`, `price_desc`, `name`), `includePast` (`true`
to include events that have started).

Errors share one shape, with a message the UI shows directly:

```json
{ "error": { "code": "conflict", "message": "Event code \"BTS-2027\" is already in use" } }
```

`401` unauthenticated, `403` not allowed, `404` not found, `409` conflict, `400` validation.

### Data model

```
users     (id, email unique, password_hash, role: user|admin, created_at)
events    (id, code unique, name, venue, category, starts_at, total_seats, price_paise, created_by, ...)
bookings  (id, event_id, user_id, seats, total_price_paise, status: confirmed|cancelled, created_at, cancelled_at)
```

Two deliberate choices:

- **Money is stored in paise** as an integer and converted once at the API edge, so totals cannot
  drift through floating point.
- **Seats available is derived**, never stored: `total_seats - SUM(seats of confirmed bookings)`.
  Cancelling only flips a status, so seats come back automatically and a counter can never drift out
  of sync with the bookings table. Booking runs inside one SQLite transaction that re-reads
  availability, so the last seats cannot be sold twice.

## Project structure

```
src/
  app.ts                 express app factory (routers, error handling)
  server.ts              process entry point
  db.ts                  SQLite connection + schema
  config.ts              env-backed configuration
  errors.ts              HttpError, zod -> 400 mapping, error middleware
  auth/                  password hashing, JWT signing/verification, guards
  http/params.ts         route-parameter parsing
  repositories/          SQL only: users, events, bookings
  services/              booking rules (ticket bounds, no past events, cancellation)
  routes/                HTTP only: auth, events, bookings
tests/                   Vitest + Supertest specs against a real SQLite file
scripts/seed.ts          demo data
web/src/
  api/                   typed fetch client
  context/AuthContext    session state
  lib/                   booking limits, search query building, formatting (+ specs)
  components/            cards, dialogs, filters, toasts, icons
  pages/                 Events, Auth, Bookings, Admin
docs/                    test report, raw test output, screenshots
prompts/                 AI session history (see the AI section)
```

## Notes on a few decisions

- **Browsing is public, everything else is not.** `GET /events` and `GET /events/search` work
  without a token so the catalogue can be seen before signing in; every write and every booking
  route requires a JWT, and admin routes additionally require the `admin` role. If the assessment
  expects the catalogue to be private too, wrapping those two routes in `authenticate` is a one-line
  change.
- **The UI mirrors the server rules** (Book button state, ticket stepper bounds) for a good
  experience, but the API re-checks everything; the client is never the source of truth.
- **One error shape** for the whole API, and the UI shows `error.message` verbatim.
- **The SPA has helper tests, not component tests.** The rules that can silently go wrong (limits,
  query building, money) are covered; DOM rendering was verified by hand and by the screenshot run.
  With more time I would add React Testing Library specs for the booking dialog and the admin form.

## My AI Usage

**Tool:** Instinct, an AI assistant I use day to day (chat-driven, with file and shell access to my
machine).

**How I used it.** I gave it the assessment brief and built the project with it in the open, in small
steps:

- It scaffolded the TypeScript/Express project, the SQLite schema and the Vitest + Supertest harness.
- For each backend slice (auth, events, bookings) I had it write the failing specs first, run them to
  show red, and only then write the implementation, so the commit history shows the red-green pairs
  rather than a single "final" commit. The same pattern was used for the UI helper functions.
- It wrote the React frontend: the API client, the auth context, the event grid with search and
  filters, the booking dialog, My Bookings, the admin console and the Tailwind styling.
- It wrote the seed script, ran the app, and captured the screenshots with a headless Chrome script
  that also checks for console errors.
- Every AI-assisted commit carries a `Co-authored-by` trailer, as the brief asks.

**What I checked.** The business rules against the brief line by line (unique code, ticket bounds, no
past bookings, price frozen at booking time, owner-only cancellation before the start, no double
cancel), the API shapes, the test report, and every screen at desktop and mobile widths before
submitting.

**Reflection.** The useful part was not "generate the code", it was the order: writing the failing
spec first forced the business rules to be decided before the implementation, and having the AI work
from the brief kept the rules it is usually lazy about (a started event, a second cancel, the price
changing after booking) visible. The risky part is volume: it is easy to accept a large diff without
reading it, so I kept the commits small and reviewed them one at a time. Next time I would ask for
the frontend specs before the frontend too, not just the backend.

The full, unedited session history is in `prompts/` (see the note in that folder).
