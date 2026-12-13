# Evently

Evently is a full-stack event ticket booking system built for the Incubyte Software Craftsperson Apprenticeship assessment. Users discover upcoming events, reserve tickets with live inventory, review booking history, and cancel eligible bookings. Administrators manage events and seat capacity through a protected dashboard.

## Live application

- **Live Demo (Frontend):** [https://event-ticket-booking-system-beige.vercel.app/](https://event-ticket-booking-system-beige.vercel.app/)

## Features

### Regular users

- Register and sign in securely.
- Browse upcoming events with category imagery and availability.
- Search event names and filter by venue, category, date range, and price range.
- Book a whole-number quantity of tickets.
- View confirmed and cancelled bookings in **My Bookings**.
- Cancel eligible bookings before the event starts.

### Administrators

- Create, edit, and soft-delete events.
- Add seats safely while preserving inventory integrity.
- Receive conflict feedback when confirmed bookings prevent unsafe event changes.
- Access the protected administrator dashboard after controlled promotion.

## Technology stack

| Area | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, React Router, Tailwind CSS, Lucide, Vite |
| Backend | Node.js, Express 5, TypeScript |
| Database | PostgreSQL / Neon, `pg`, node-pg-migrate |
| Security | Argon2id, JSON Web Tokens, Zod |
| Testing | Vitest, Supertest, Testing Library, jsdom, V8 coverage |
| Tooling | npm, Oxlint |

## Architecture

```mermaid
flowchart LR
  Client[React client] --> Routes[Express routes]
  Routes --> Middleware[Authentication / authorization]
  Middleware --> Controller[Controller]
  Controller --> Service[Service]
  Service --> Repository[Repository]
  Repository --> PostgreSQL[(PostgreSQL / Neon)]
```

The backend is a modular monolith: routes map requests, middleware verifies identity and role, controllers validate HTTP input/output, services own business rules, and repositories issue SQL. The frontend is feature-based: pages, dialogs, and API modules live with `admin`, `auth`, `bookings`, and `events`; shared navigation, modal, footer, and guards live in `src/components`. `App.tsx` composes providers and routes.

```mermaid
flowchart TD
  App[App.tsx] --> Auth[Auth context]
  App --> Features[Feature pages]
  Features --> Api[Fetch API modules]
  Api --> Backend[/api]
```

## Project structure

```text
event-ticket-booking-system/
├── backend/
│   ├── migrations/
│   ├── scripts/promote-admin.ts
│   ├── src/{config,db,middleware,modules}/
│   └── tests/{integration,unit}/
├── frontend/src/
│   ├── components/
│   ├── features/{admin,auth,bookings,events}/
│   └── lib/
├── docs/
│   ├── screenshots/
│   ├── SUBMISSION_CHECKLIST.md
│   └── TEST_REPORT.md
└── README.md
```

## Local setup

### Prerequisites

- Node.js and npm compatible with the lockfiles.
- Two separate PostgreSQL databases or Neon branches: one development database and one isolated test database.

```powershell
git clone <your-repository-url>
cd event-ticket-booking-system
cd backend; npm install
cd ..\frontend; npm install
```

Create `backend/.env` from `backend/.env.example`. Keep real values private and use separate, TLS-enabled direct URLs:

```env
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://<user>:<password>@<development-host>/<database>?sslmode=require
TEST_DATABASE_URL=postgresql://<user>:<password>@<test-host>/<database>?sslmode=require
JWT_SECRET=<strong-development-secret>
TEST_JWT_SECRET=<strong-test-secret>
```

Leave `VITE_API_BASE_URL` unset (or set to `/api`) for both local Vite proxying (`http://localhost:3000`) and Vercel production proxying (`frontend/vercel.json`).

Apply migrations to each database independently:

```powershell
cd backend
npm run migrate:dev
npm run migrate:test
```

Start each application in a separate terminal:

```powershell
cd backend
npm run dev
```

```powershell
cd frontend
npm run dev
```

Vite normally serves the app at `http://localhost:5173`. Configure a development proxy or `VITE_API_BASE_URL` when the API runs separately.

### Verification commands

```powershell
cd backend
npm test
npm run coverage
npm run typecheck
npm run build
```

```powershell
cd frontend
npm test
npm run coverage
npm run typecheck
npm run build
npm run lint
```

## Administrator setup

1. Register a normal account. Public registration always creates a `USER`; the client cannot assign itself an administrator role.
2. From `backend`, promote the intended account:

   ```powershell
   node --env-file-if-exists=.env --import tsx scripts/promote-admin.ts person@example.com
   ```

3. Sign out and sign in again to refresh your `evently_auth` session cookie with the `ADMIN` role.
4. Open **Admin Dashboard** and create or manage events.

## Application workflows

- **Create an event:** An administrator supplies code, name, venue, category, future start time, INR price, and initial seats.
- **Discover and book:** A user searches event names or applies filters, opens a card, selects tickets, and confirms.
- **My Bookings:** The user sees event details, status, and the stored unit and total price.
- **Cancel:** The booking owner cancels one eligible upcoming booking; seats return exactly once.
- **Manage inventory:** Administrators add positive whole-number seats, update safe event fields, and delete only eligible events.

## API reference

Protected endpoints accept either the `evently_auth` `HttpOnly` cookie (used by the web frontend, with trusted-`Origin` CSRF validation on state-changing requests) or `Authorization: Bearer <JWT>` (retained for backward-compatible API callers).

| Method | Path | Access | Purpose and important fields | Representative outcomes |
| --- | --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | `name`, `email`, `password` | `201`, `400`, `409` |
| POST | `/api/auth/login` | Public | `email`, `password` (legacy Bearer login) | `200`, `400`, `401` |
| POST | `/api/auth/cookie-login` | Public (trusted `Origin`) | `email`, `password`; sets `evently_auth` cookie, returns `{ user }` | `200`, `400`, `401`, `403` |
| GET | `/api/auth/me` | Authenticated | Return current safe user profile (`no-store`) | `200`, `401` |
| POST | `/api/auth/logout` | Public (trusted `Origin`) | Clear `evently_auth` cookie | `200`, `403` |
| POST | `/api/events` | ADMIN | Event code, name, venue, category, future `startsAt`, price, `availableSeats` | `201`, `400`, `409` |
| GET | `/api/events` | Authenticated | List upcoming non-deleted events | `200` |
| GET | `/api/events/search` | Authenticated | `name`, `venue`, `category`, date and price bounds | `200`, `400` |
| PUT | `/api/events/:id` | ADMIN | Update event fields except availability | `200`, `400`, `404`, `409` |
| DELETE | `/api/events/:id` | ADMIN | Soft-delete an eligible event | `204`, `400`, `404`, `409` |
| POST | `/api/events/:id/book` | Authenticated | Create booking with `{ "tickets": 2 }` | `201`, `400`, `404`, `409` |
| POST | `/api/events/:id/add-seats` | ADMIN | Add `{ "seats": 3 }` | `200`, `400`, `404`, `409` |
| GET | `/api/bookings/me` | Authenticated | List caller booking history | `200` |
| POST | `/api/bookings/:id/cancel` | Authenticated owner | Cancel an eligible booking | `200`, `400`, `404`, `409` |

`GET /api/events/featured` is also implemented for the public landing-page preview. It is not one of the assessment's eleven mandatory endpoints.

## Authentication persistence and security

Evently authenticates browser sessions using an `HttpOnly`, `SameSite=Lax`, host-only JWT cookie named `evently_auth` (`Secure` in production, 24-hour `Max-Age`), issued by `POST /api/auth/cookie-login` and cleared by `POST /api/auth/logout`.

- **No browser-stored JWTs:** The frontend keeps authenticated user state only in React memory, sends `credentials: 'include'` without `Authorization: Bearer` headers, and clears any legacy `event-session` entries from `localStorage` and `sessionStorage` on startup.
- **Asynchronous restoration & race protection:** On startup and page refresh, `AuthProvider` restores the session via `GET /api/auth/me`, handles loading, confirmed `401` unauthenticated, and recoverable network/server error states separately, and prevents stale `/auth/me` responses or delayed `401`s from overwriting newer sessions.
- **Cross-tab synchronization:** `AuthProvider` uses `BroadcastChannel('evently-auth')` with minimal `{ type: 'login' | 'logout' }` notifications—never transmitting JWTs or user PII—and revalidates via `GET /api/auth/me` on cross-tab login. Failed server logouts keep the local session intact and display an error rather than falsely signing out.
- **CSRF & caching protection:** The backend enforces strict trusted-`Origin` validation on `cookie-login`, `logout`, and state-changing cookie-authenticated requests, and returns `Cache-Control: no-store` on authentication and protected responses. In production, `frontend/vercel.json` proxies `/api/*` same-origin to Render with `Cache-Control: no-store`, eliminating third-party cookie dependencies.

## Business rules, concurrency, and security

- Event codes are unique. Ticket and seat quantities must be positive whole numbers within PostgreSQL integer limits.
- Only future, non-deleted events can be booked. Insufficient seats are rejected.
- Unit and total prices are saved with a booking, so later price edits preserve history.
- Only the owner can cancel; cancellation must occur before start time and cannot be repeated.
- Confirmed bookings restrict unsafe venue/start-time updates and deletion. Seat addition protects against integer overflow.

Booking, cancellation, update, deletion, and seat addition run in PostgreSQL transactions. `FOR UPDATE` locks make competing operations wait and re-read current values, preventing overbooking, lost inventory updates, and duplicate seat restoration.

Passwords use Argon2id; JWTs use HS256 with expiry; Zod validates API input; administrator middleware protects privileged endpoints; SQL values are parameterized; ownership is enforced; and runtime configuration requires distinct development/test database URLs. Local `.env` files are ignored.

## Testing and TDD

Backend integration tests run against an isolated PostgreSQL test database; middleware has focused unit tests. Frontend tests use Vitest, Testing Library, jsdom, and mocked HTTP. The history shows RED-GREEN examples: `1308f58` added a failing canonical-ticket test before `68bab11` implemented support; `b9bff01` preceded `fb35738` for the landing preview.

Latest recorded results are in [docs/TEST_REPORT.md](docs/TEST_REPORT.md); they are evidence from prior verification, not a claim that this documentation change reran them.

## Screenshots

The following are genuine desktop captures stored in `docs/screenshots/`. Each linked file was checked before this document was updated.

### Homepage and event discovery

<p align="center">
  <img src="docs/screenshots/homepage-desktop.png" alt="Evently homepage with the header search, navigation, hero, and event categories" width="1000" />
</p>
<p align="center"><em>Homepage — the two-level navigation, category search, hero, and category discovery cards.</em></p>

<p align="center">
  <img src="docs/screenshots/event-discovery-desktop.png" alt="Event discovery page with event cards and availability states" width="1000" />
</p>
<p align="center"><em>Event discovery — live availability, pricing, event metadata, and administrator navigation.</em></p>

<p align="center">
  <img src="docs/screenshots/advanced-filters.png" alt="Advanced event filters dialog with search, venue, category, date, and price fields" width="760" />
</p>
<p align="center"><em>Advanced filters — venue, category, date range, and price-range controls.</em></p>

### Authentication

<p align="center">
  <img src="docs/screenshots/login-desktop.png" alt="Evently sign-in screen" width="1000" />
</p>
<p align="center"><em>Sign in — account credentials form with a link to registration.</em></p>

<p align="center">
  <img src="docs/screenshots/registration-desktop.png" alt="Evently account registration screen" width="1000" />
</p>
<p align="center"><em>Registration — account creation form with password confirmation.</em></p>

### Ticket booking experience

<p align="center">
  <img src="docs/screenshots/booking-dialog.png" alt="Booking dialog for selecting ticket quantity and confirming price" width="760" />
</p>
<p align="center"><em>Booking dialog — quantity controls, seat availability, calculated total, and confirmation action.</em></p>

### My Bookings and cancellation

<p align="center">
  <img src="docs/screenshots/my-bookings-desktop.png" alt="My Bookings page showing confirmed reservations and cancellation controls" width="1000" />
</p>
<p align="center"><em>My Bookings — booking summary, status tabs, confirmed reservations, and cancellation controls.</em></p>

<p align="center">
  <img src="docs/screenshots/cancellation-confirmation.png" alt="Cancellation confirmation dialog for an Evently booking" width="760" />
</p>
<p align="center"><em>Cancellation confirmation — a deliberate confirmation step before a reservation is cancelled.</em></p>

### Administrator event management

<p align="center">
  <img src="docs/screenshots/admin-dashboard-desktop.png" alt="Administrator event management dashboard with inventory and filters" width="1000" />
</p>
<p align="center"><em>Administrator dashboard — inventory summary, filters, event table, and management actions.</em></p>

<p align="center">
  <img src="docs/screenshots/admin-add-event.png" alt="Administrator add event form dialog" width="760" />
</p>
<p align="center"><em>Add event — event code, venue, category, date, price, and available-seat fields.</em></p>

<p align="center">
  <img src="docs/screenshots/admin-add-seats.png" alt="Administrator add seats dialog" width="760" />
</p>
<p align="center"><em>Add seats — a focused inventory adjustment dialog for an existing event.</em></p>

### Responsive mobile experience

No genuine mobile capture was supplied for this documentation update. Capture and add a mobile homepage or authenticated layout before submission; no responsive screenshot has been fabricated or substituted here.

> A post-booking success-state capture is also still needed. The booking dialog above documents the real booking flow up to confirmation.

## My AI Usage

ChatGPT was the primary AI assistant used throughout the Evently project. It supported requirement analysis, architecture planning, development guidance, test-driven development planning, debugging, UI/UX design, code-simplicity reviews, and verification.

I used ChatGPT to understand the assessment requirements, identify business rules, break the work into manageable tasks, and plan the backend and frontend structure. It also helped evaluate the separation of backend responsibilities, feature-based frontend organization, database and transaction design, and practical use of KISS, YAGNI, DRY, and SOLID principles.

For testing, ChatGPT helped identify meaningful scenarios and edge cases for authentication, authorization, concurrent bookings, cancellation, historical pricing, and inventory consistency. Its guidance was used alongside automated tests, production builds, real database integration, and browser-based checks; those checks were used to evaluate behaviour rather than relying only on AI output.

ChatGPT also helped establish the visual direction for navigation, event discovery, booking dialogs, responsive layouts, and accessibility considerations while preserving the existing application behaviour. During review, it assisted with checking readability, architecture compliance, security concerns, unnecessary abstractions, and regressions.

Codex provided repository-level implementation assistance, test execution, debugging, and technical verification. Its contributions are recorded in the Git history where co-author trailers are present.

Antigravity assisted with completing the frontend `HttpOnly` cookie authentication migration (Stage 3B–3D), configuring the same-origin Vercel API proxy (Stage 4), adding startup `JWT_SECRET` validation on the backend, running full automated test/coverage/typecheck/build suites, conducting live Chrome DevTools multi-tab and end-to-end verification, and updating documentation. Its commits include the `Assisted by Antigravity.` note and `AI@users.noreply.github.com` co-author trailer, and the session record is preserved under `prompts/`.

AI accelerated planning and helped surface important edge cases, particularly around transaction safety and concurrent operations. The project work also reinforced that AI guidance and passing automated tests are not substitutes for reviewing implementation decisions and validating the running application.

Original assessment-related AI sessions are preserved separately in `prompts/` for transparency and review. They are retained as original exports and are not reproduced, summarized, selectively omitted, or rewritten in this README.

**GitHub Attribution Note:** The AI co-author email `AI@users.noreply.github.com` was used as explicitly instructed in the Incubyte assessment. GitHub associates this address with the existing `@ai` account, which may appear in the repository's contributor list. This attribution does not indicate direct involvement by that account holder in the development of Evently.

## Design decisions and limitations

Direct PostgreSQL queries, a modular monolith, React feature folders, native Fetch with `HttpOnly` cookie sessions (`BroadcastChannel` cross-tab sync and same-origin Vercel `/api` proxying), controlled administrator promotion, transactional inventory, and CSS/Tailwind visual enhancements keep the assessment scope understandable without unnecessary dependencies or enterprise abstractions.

Known limitations: no payment processing or email notifications; administrator promotion is manual; `npm run lint` has 15 non-blocking advisories (0 errors); legacy `POST /api/auth/login` and Bearer authentication remain enabled on the backend for backward compatibility; during both local and live production Chrome verification, `chrome_devtools/evaluate_script` was blocked by MCP permission settings, so absence of storage tokens in the live browser was corroborated by network payload/header inspection alongside automated Vitest assertions (`localStorage.length === 0`, `sessionStorage.length === 0`); and production `ADMIN` CRUD was not executed directly in production to avoid creating/promoting a production admin without direct production DB access (verified locally and via backend integration tests). See [docs/SUBMISSION_CHECKLIST.md](docs/SUBMISSION_CHECKLIST.md).
