# Evently Test Report

## Evidence scope

This report records the verified automated test, coverage, type-checking, build, lint, and live Chrome DevTools verification runs completed after the `HttpOnly` cookie authentication migration, same-origin Vercel proxy configuration, and backend startup `JWT_SECRET` validation fix.

## Backend verification

| Command | Result |
| --- | --- |
| `npm run coverage` | 20 test files, **191 passed**, 0 failed, 0 skipped |
| `npm run typecheck` | Passed (`tsc --noEmit -p tsconfig.json`) |
| `npm run build` | Passed (`tsc -p tsconfig.json`) |

### Backend coverage

| Statements | Branches | Functions | Lines |
| ---: | ---: | ---: | ---: |
| 88.16% | 85.52% | 94.73% | 88.11% |

Integration tests run against the real isolated `TEST_DATABASE_URL` PostgreSQL database (Neon). Runtime configuration rejects a test URL equal to `DATABASE_URL`; no database mock is used in integration tests.

Covered behavior includes registration/login validation, `POST /api/auth/cookie-login`, `GET /api/auth/me`, `POST /api/auth/logout`, `HttpOnly`/`SameSite=Lax`/host-only/`Secure` cookie attributes, trusted-`Origin` CSRF protection, `Cache-Control: no-store` headers, backward-compatible Bearer authentication, startup `JWT_SECRET` validation, administrator authorization, event CRUD/search, canonical `{ "tickets": 2 }` booking, insufficient inventory, historical prices, booking history, cancellation ownership/eligibility, integer overflow limits, and concurrent seat/booking operations.

## Frontend verification

| Command | Result |
| --- | --- |
| `npm test` | 9 test files, **65 passed**, 0 failed, 0 skipped |
| `npm run coverage` | 9 test files, **65 passed**, 0 failed, 0 skipped |
| `npm run typecheck` | Passed (`tsc -b`) |
| `npm run build` | Passed (`tsc -b && vite build`) |
| `npm run lint` | Passed with 15 non-blocking advisories and 0 errors (`oxlint`) |

### Frontend coverage

| Statements | Branches | Functions | Lines |
| ---: | ---: | ---: | ---: |
| 87.59% | 81.32% | 89.85% | 89.89% |

Frontend tests mock `fetch` and verify `cookieLogin`, asynchronous `/api/auth/me` session restoration, loading and recoverable error states, confirmed `401` handling vs network failure distinction, stale `/api/auth/me` and delayed `401` race protection, `BroadcastChannel('evently-auth')` cross-tab login/logout sync without transmitting JWTs or user PII, logout failure preservation, absence of tokens in `localStorage`/`sessionStorage` (`length === 0`) and `Authorization: Bearer` headers, USER/ADMIN route protection, event discovery/filtering, header search, booking, booking history/cancellation, admin CRUD, and `frontend/vercel.json` proxy rewrite precedence and `Cache-Control: no-store` rules.

## Live-browser verification (Chrome DevTools)

Live Chrome automation verified the running local stack (`http://localhost:5173` proxying `/api` to `http://localhost:3000` against the isolated Neon development database) using development-only demo accounts (`demo-user-1797155831@example.com` as `USER` and `demo-admin-1797155831@example.com` promoted to `ADMIN` via `scripts/promote-admin.ts`):

- **Registration & cookie login:** Both demo accounts registered (`POST /api/auth/register` → `201`). Signing in via `POST /api/auth/cookie-login` returned `200 OK` with `{ user }` and **no `token`** field, `Cache-Control: no-store`, and `Set-Cookie: evently_auth=...; Max-Age=86400; Path=/; Expires=...; HttpOnly; SameSite=Lax` (no `Domain=` attribute / host-only; `Secure` omitted on local HTTP).
- **No Bearer headers:** Outgoing `/api/*` requests (`GET /api/auth/me`, `GET /api/events`, `POST /api/events/:id/book`, `POST /api/bookings/:id/cancel`, `POST /api/auth/logout`, admin CRUD) automatically sent the `evently_auth` cookie with **no `Authorization` header**.
- **Storage limitation & corroboration:** `chrome_devtools/evaluate_script` was denied by local MCP permission settings (`Permission denied for mcp(chrome_devtools/evaluate_script)`), so direct JS evaluation of `localStorage`/`sessionStorage` in the live tab could not execute. Network inspection confirmed no JWT is returned to frontend JS by `cookie-login` and no `Authorization: Bearer` header is sent, corroborating the automated Vitest checks that assert `localStorage.length === 0` and `sessionStorage.length === 0`.
- **Refresh, multi-tab restoration & cross-tab sync:** Full page reload on `/events` restored the session via `GET /api/auth/me` (`200`) without flashing `/login`. Opening a second tab to `/events` automatically restored the session via `/api/auth/me`. Logging out in Tab 2 (`POST /api/auth/logout` → `200`, clearing `evently_auth`) automatically signed out Tab 1 and redirected both to `/login`; signing in as `ADMIN` in Tab 2 automatically synchronized Tab 1 to the authenticated `/events` view with `Admin Dashboard` navigation.
- **Authorization & workflows:** Direct `/admin` access as `USER` redirected to `/events`. As `ADMIN`, created `COOKIE-2027` (`Cookie Auth Gala`, `₹500.00`, 10 seats → `201`), edited price to `₹600.00` (`200`), added 5 seats (`15` available → `200`), and created/deleted `DEL-2027` (`201`/`204`). As `USER`, booked 2 tickets (`₹1,200.00`, seats `15 → 13` → `201`), verified `CONFIRMED` status in `/my-bookings`, cancelled (`200` → `CANCELLED`), and verified seats restored (`13 → 15`).
- **Responsive UI & diagnostics:** Checked desktop (`1280x800`) and mobile (`375x812`) layouts with no horizontal overflow or clipped dialogs. Zero console errors, zero uncaught exceptions, and zero unexpected 4xx/5xx responses occurred after configuring local `JWT_SECRET`.

## Live production verification

Verified against the live coordinated deployment (`dc4c17b`) at `https://event-ticket-booking-system-beige.vercel.app/` (Vercel proxy) and `https://evently-backend-9zfw.onrender.com` (Render backend):

- **Proxy, CSRF & SPA checks:**
  - `GET https://event-ticket-booking-system-beige.vercel.app/api/health` returned `200` with `Cache-Control: no-store`.
  - `POST https://event-ticket-booking-system-beige.vercel.app/api/auth/cookie-login` and `POST .../api/auth/logout` with untrusted `Origin: https://untrusted.example` returned `403` (`{"message":"Forbidden"}`) with `Cache-Control: no-store`.
  - Direct GET requests to `/login`, `/events`, `/my-bookings`, and `/admin` returned `200 text/html; charset=utf-8` (confirming `/api/*` rewrite precedence ahead of the SPA fallback).
  - Backward-compatible Bearer auth (`POST /api/auth/login`, `GET /api/auth/me`, `GET /api/events`) returned `200` with `Cache-Control: no-store` on Render.
- **Live Chrome production verification (`prod-demo-1797158905000@example.com`, isolated context):**
  - **Registration & same-origin cookie login:** Registration returned `201`. `POST https://event-ticket-booking-system-beige.vercel.app/api/auth/cookie-login` (`sec-fetch-site: same-origin`) returned `200` with `{ user }` (no `token` field), `Cache-Control: no-store`, and `Set-Cookie: evently_auth=...; Max-Age=86400; Path=/; Expires=...; HttpOnly; Secure; SameSite=Lax` (no `Domain=` attribute / host-only).
  - **First-party cookies & no Bearer headers:** Zero requests were sent directly to `evently-backend-9zfw.onrender.com`, and all `/api/*` requests sent the `evently_auth` cookie with no `Authorization` header.
  - **Refresh, multi-tab sync & route guards:** Refreshing `/events` and `/my-bookings` and opening a second tab to `/events` restored sessions via `GET /api/auth/me` (`200`) without flashing `/login`. Cross-tab logout in Tab 2 (`POST /api/auth/logout` → `200`) automatically signed out Tab 1; cross-tab login in Tab 2 automatically synchronized Tab 1 to `/events`. Direct `/admin` navigation as `USER` redirected to `/events`.
  - **Booking, cancellation & seat restoration:** Booked 1 ticket for `Cookie Auth Gala` (`15 → 14` seats, `201`), verified `CONFIRMED` in `/my-bookings`, cancelled (`200` → `CANCELLED`), and verified seats restored (`14 → 15`).
  - **Responsive UI & diagnostics:** Verified desktop (`1280x800`) and mobile (`375x812`) layouts cleanly with 0 console errors, 0 console warnings, and 0 unexpected network errors.
  - **Production limitations:** `chrome_devtools/evaluate_script` was denied by local MCP permission settings (manual DevTools Application storage check instructions are included in the deployment report); production `ADMIN` CRUD was not executed directly to avoid modifying production data/roles without direct production DB access.

### Reviewed screenshot evidence

Eleven desktop captures from earlier verification are stored under `docs/screenshots/`. Mobile responsive layouts and post-booking confirmation were verified interactively in live Chrome during this migration pass.

## Reproduction

```powershell
cd backend
npm run migrate:test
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

Use a configured TLS-enabled `TEST_DATABASE_URL`; never point automated tests to the development or production database.
