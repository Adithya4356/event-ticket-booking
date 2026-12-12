# Test report

**Run:** 12 December 2026, Node 22.24.0, SQLite 3 (better-sqlite3, file-backed), Vitest 5

**Commands:** `npm test` (API) and `npm test` in `web/` (UI helpers)

**Result:** 85 specs, 85 passing, 0 failing, 0 skipped


| Suite | Files | Specs | Result |
| --- | --- | --- | --- |
| Backend API (`tests/`) | 4 | 59 | all passing |
| Frontend helpers (`web/src/lib`) | 3 | 26 | all passing |
| **Total** | **7** | **85** | **all passing** |

Every backend test talks to a real Express app over HTTP (Supertest) backed by a real SQLite file created in a temporary directory, so nothing is mocked. `tests/bookings.test.ts` also closes and reopens that file to prove the data survives a restart.

## Backend API

### `tests/bookings.test.ts`

- POST /api/events/:id/book > books tickets, stores the total price and reduces the seats available
- POST /api/events/:id/book > requires a signed-in user
- POST /api/events/:id/book > rejects zero tickets with 400 and leaves seats untouched
- POST /api/events/:id/book > rejects a negative count with 400 and leaves seats untouched
- POST /api/events/:id/book > rejects a fractional count with 400 and leaves seats untouched
- POST /api/events/:id/book > rejects a missing count with 400 and leaves seats untouched
- POST /api/events/:id/book > rejects more tickets than are available, with a clear message
- POST /api/events/:id/book > allows booking every remaining seat and then reports the event as sold out
- POST /api/events/:id/book > refuses to book an event that has already started
- POST /api/events/:id/book > 404s for an unknown event
- POST /api/events/:id/book > keeps the price agreed at booking time even if the event price later changes
- GET /api/bookings/me > returns only the caller bookings, newest first
- GET /api/bookings/me > returns an empty list for a user with no bookings
- GET /api/bookings/me > requires a signed-in user
- POST /api/bookings/:id/cancel > cancels the booking and returns the tickets to the event
- POST /api/bookings/:id/cancel > refuses to cancel somebody else booking
- POST /api/bookings/:id/cancel > refuses to cancel the same booking twice and only returns the seats once
- POST /api/bookings/:id/cancel > refuses to cancel once the event has started
- POST /api/bookings/:id/cancel > 404s for an unknown booking and 401s without a token
- persistence > keeps users, events and bookings after the database is reopened

### `tests/events.test.ts`

- POST /api/events > rejects an anonymous caller with 401
- POST /api/events > rejects a signed-in non-admin with 403
- POST /api/events > lets an admin create an event and returns it with seat information
- POST /api/events > rejects a duplicate event code with a clear 409
- POST /api/events > treats event codes case-insensitively
- POST /api/events > rejects invalid payloads with 400 and creates nothing
- GET /api/events > lists only upcoming events, soonest first
- GET /api/events > returns an event by id and 404s for an unknown one
- GET /api/events/search > finds events by a partial, case-insensitive name
- GET /api/events/search > finds events by venue
- GET /api/events/search > finds events by category
- GET /api/events/search > filters by a date range
- GET /api/events/search > filters by a price range
- GET /api/events/search > combines filters
- GET /api/events/search > returns an empty list when nothing matches
- GET /api/events/search > rejects a malformed date with 400
- PUT /api/events/:id > lets an admin update an event
- PUT /api/events/:id > rejects renaming to an existing code with 409
- PUT /api/events/:id > refuses to drop total seats below what is already booked
- PUT /api/events/:id > 404s for an unknown event
- DELETE /api/events/:id > lets an admin delete an event
- DELETE /api/events/:id > rejects a non-admin with 403
- DELETE /api/events/:id > 404s for an unknown event
- POST /api/events/:id/add-seats > increases total and available seats
- POST /api/events/:id/add-seats > rejects zero or negative seats with 400
- POST /api/events/:id/add-seats > rejects a non-admin with 403 and an unknown event with 404

### `tests/auth.test.ts`

- POST /api/auth/register > creates the account and returns a JWT plus the public user
- POST /api/auth/register > stores a password hash, never the raw password
- POST /api/auth/register > rejects an email that is already registered with 409
- POST /api/auth/register > treats emails case-insensitively when checking for duplicates
- POST /api/auth/register > rejects a malformed email with 400
- POST /api/auth/register > rejects a password shorter than 8 characters with 400
- POST /api/auth/login > returns a JWT for correct credentials
- POST /api/auth/login > rejects a wrong password with 401
- POST /api/auth/login > rejects an unknown email with the same generic message
- GET /api/auth/me > returns the caller described by the bearer token
- GET /api/auth/me > rejects a request with no token
- GET /api/auth/me > rejects a malformed token

### `tests/smoke.test.ts`

- health > reports the API and database as up

## Frontend helpers

### `src/lib/format.test.ts`

- formatCurrency > formats whole rupees the Indian way
- formatCurrency > keeps paise when the price has them
- formatDateTime > renders a readable date and time
- startLabel > says Started for a past event
- startLabel > says Today for an event later the same day
- startLabel > says Tomorrow for the next day
- startLabel > counts days for anything further out

### `src/lib/booking.test.ts`

- bookingLimits > allows between one ticket and the seats available
- bookingLimits > caps one booking at ten tickets even when more seats are free
- bookingLimits > disables booking when the event is sold out
- bookingLimits > disables booking once the event has started
- bookingLimits > disables booking when the start time has passed even if the payload says upcoming
- clampTickets > keeps a valid count unchanged
- clampTickets > never goes below the minimum
- clampTickets > never goes above the maximum
- clampTickets > rounds fractional input down to a whole ticket
- clampTickets > returns zero when booking is disabled
- totalPrice > multiplies the ticket price by the number of tickets
- totalPrice > keeps paise accurate instead of drifting on floats

### `src/lib/filters.test.ts`

- buildSearchQuery > is empty when no filter is set
- buildSearchQuery > trims text filters and skips blank ones
- buildSearchQuery > passes category, price bounds and sort through
- buildSearchQuery > turns date inputs into the start and end of that local day
- buildSearchQuery > omits the default sort so the API uses its own ordering
- activeFilterCount > counts only the filters that are set
- activeFilterCount > does not count the default sort

## What the suite covers

- **Auth**: hashed passwords, no password in any response, duplicate email (409, case-insensitive), validation (400), one generic 401 for bad credentials, JWT guard on protected routes.
- **Events**: admin-only create/update/delete/add-seats (401 anonymous, 403 non-admin), unique event code, validation that writes nothing, upcoming-only listing, search by name/venue/category/date range/price range alone and combined, refusing to shrink seats below what is booked.
- **Bookings**: ticket bounds (0, negative, fractional, missing, more than available), no booking for a started event, total price frozen at booking time, my-bookings isolation and ordering, owner-only cancel, no cancel after the start, no double cancel, seats returned exactly once, persistence across a database reopen.
- **UI helpers**: Book-button limits and reasons, ticket clamping, total price rounding to paise, search query building (only set filters, local-day date ranges, default sort omitted), currency and date formatting, "In N days" labels.

Raw output: `docs/test-output-backend.txt`, `docs/test-output-web.txt`.
