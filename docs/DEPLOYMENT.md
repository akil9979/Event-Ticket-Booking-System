# Production deployment

Evently is configured for a Vercel frontend, a Render backend, and Neon PostgreSQL. This document describes the coordinated deployment and rollback procedure; it does not provision services, push code, or trigger deployments automatically.

## Production environment layout

Use three separate Neon branches or projects:

| Environment | Database variable | Recommendation |
| --- | --- | --- |
| Production | `DATABASE_URL` | Dedicated Neon production branch, with no development or test traffic. |
| Development | local `DATABASE_URL` | Local development branch. |
| Test | local `TEST_DATABASE_URL` | Isolated test branch used by automated integration tests. |

Do not point `TEST_DATABASE_URL` at production or development. The backend rejects equal test and development URLs when `NODE_ENV=test`.

In the Neon Console, select the project, open **Branches**, and confirm the `production` branch. Copy its connection string only into Render's `DATABASE_URL` setting.

## Backend on Render

Deploy the **Web Service** (`https://evently-backend-9zfw.onrender.com`) from the repository with **Root Directory** set to `backend`:

| Render setting | Value |
| --- | --- |
| Runtime | Node |
| Build command | `npm ci && npm run build` |
| Start command | `npm run start` |
| Health check path | `/api/health` |

Set these environment variables in the Render dashboard; do not commit their values:

| Variable | Required value |
| --- | --- |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Direct or pooled Neon production-branch connection string with `sslmode=require` or `sslmode=verify-full` |
| `JWT_SECRET` | High-entropy production-only secret |
| `CORS_ORIGIN` | Exact Vercel production origin: `https://event-ticket-booking-system-beige.vercel.app` (no trailing slash) |
| `PORT` | Managed automatically by Render |

The server reads Render's assigned `PORT`. It requires TLS database URLs and uses certificate verification. Do not use `sslmode=no-verify` or `uselibpqcompat=true`.

On every migration-bearing deploy, run `npm run migrate` against the production branch once (via Render **Pre-Deploy Command** or the Render Shell before rollout).

## Frontend on Vercel & same-origin `/api` proxy

Deploy the Vercel project (`https://event-ticket-booking-system-beige.vercel.app`) with **Root Directory** set to `frontend`:

| Vercel setting | Value |
| --- | --- |
| Framework preset | Vite |
| Build command | `npm run build` |
| Output directory | `dist` |

Configure frontend environment variables in Vercel:

| Variable | Required value |
| --- | --- |
| `VITE_API_BASE_URL` | Leave unset or set to `/api` (do **not** set to the direct Render URL) |

### Why same-origin `/api` proxying is required

Evently uses an `HttpOnly`, `Secure`, `SameSite=Lax`, host-only cookie (`evently_auth`) for browser sessions:

1. `frontend/vercel.json` rewrites `/api/(.*)` to `https://evently-backend-9zfw.onrender.com/api/$1` **before** the SPA fallback `/(.*) -> /index.html`.
2. Because the browser sends all requests to `https://event-ticket-booking-system-beige.vercel.app/api/*`, `evently_auth` is issued and sent as a **first-party** cookie on the Vercel origin with **no third-party cookie dependency**.
3. `frontend/vercel.json` sets `Cache-Control: no-store` on `/api/(.*)`, matching the backend's `Cache-Control: no-store` headers on authentication and private API responses.
4. Vercel forwards the browser's `Origin` header (`https://event-ticket-booking-system-beige.vercel.app`), which Render validates against `CORS_ORIGIN` in `requireTrustedOrigin` for `POST /api/auth/cookie-login`, `POST /api/auth/logout`, and state-changing cookie-authenticated requests.
5. Local development remains unchanged: `VITE_API_BASE_URL=/api` uses `frontend/vite.config.ts` to proxy `/api` to `http://localhost:3000`, and backend CSRF trusts `http://localhost:5173` when `CORS_ORIGIN` is unset.

## Coordinated release order

Because the Render backend preserves backward-compatible Bearer authentication alongside the new cookie endpoints (`/api/auth/cookie-login`, `/api/auth/me`, `/api/auth/logout`), deploy in this order to avoid breaking active sessions during rollout:

1. Confirm the Neon `production` branch and any pending migrations (`npm run migrate` on Render if applicable).
2. Deploy the updated backend to Render with `NODE_ENV=production` and `CORS_ORIGIN=https://event-ticket-booking-system-beige.vercel.app`.
3. Verify `GET https://evently-backend-9zfw.onrender.com/api/health` returns `200` (`{ "status": "ok" }`).
4. In Vercel project settings, remove any direct Render URL from `VITE_API_BASE_URL` (leave unset or set to `/api`).
5. Deploy the updated frontend to Vercel so `frontend/vercel.json` rewrites and the cookie-auth client take effect together.
6. Verify live production flows:
   - Sign in (`POST /api/auth/cookie-login` returns `200` with `{ user }`, no `token` in body, `Set-Cookie: evently_auth=...; HttpOnly; SameSite=Lax; Secure` with no `Domain=` attribute).
   - Confirm `localStorage` and `sessionStorage` contain no JWTs or `event-session` entries.
   - Refresh `/events`, `/my-bookings`, and `/admin` directly to verify `/api/auth/me` session restoration and SPA routing.
   - Verify booking, cancellation, multi-tab sync, logout (`POST /api/auth/logout`), and admin operations.

## Rollback steps

1. **Frontend-only rollback (fastest):** In the Vercel dashboard, promote the previous production deployment. If rolling back to a pre-cookie-auth frontend build that requires direct Render calls, restore `VITE_API_BASE_URL=https://evently-backend-9zfw.onrender.com/api` and redeploy that commit. Because the backend retains backward-compatible Bearer auth (`POST /api/auth/login` and `Authorization: Bearer <JWT>`), the previous frontend continues working against the updated backend.
2. **Backend rollback (if needed):** In the Render dashboard under **Events** / **Deploys**, roll back the Render service to the previous verified deploy. Only roll back the database if a migration was applied and is incompatible (this cookie-auth migration introduces no database schema changes).

### Verified deployment & rollback record (`2026-12-13`)

| Service | Current live deployment | Previous rollback target |
| --- | --- | --- |
| Render backend (`evently-backend`) | Commit `dc4c17b` (Deploy `dep-dcf79s95efls73ed2lqg`, `Live`) | Commit `b787778` (Deploy `dep-dcf2b4dg1s2s7396mi80`) |
| Vercel frontend (`event-ticket-booking-system`) | Commit `dc4c17b` (Deployment `dpl_Hj7qkGM1ppS9DFsaGHsmqbexiAiR`, `VITE_API_BASE_URL=/api`) | Commit `d981459` (Deployment `2waauzdjjeAUJ4nndSQ3v6GVXTDt`, `https://event-ticket-booking-system-gjfexbmps-akilrizwani627-3794.vercel.app`) |

Keep all secrets private: manage `DATABASE_URL` and `JWT_SECRET` strictly in provider dashboards and never commit `.env` files.

## Provider references

- [Vercel rewrites and SPA routing](https://vercel.com/kb/guide/why-is-my-deployed-project-giving-404)
- [Render deploys](https://render.com/docs/deploys) and [Render environment variables](https://render.com/docs/configure-environment-variables)
- [Neon branching](https://neon.com/branching)
