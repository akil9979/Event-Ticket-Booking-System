# Production deployment

Evently is prepared for a Vercel frontend, a Render backend, and Neon PostgreSQL. This document describes configuration only; it does not provision services or apply migrations.

## Production environment layout

Use three separate Neon branches or projects:

| Environment | Database variable | Recommendation |
| --- | --- | --- |
| Production | `DATABASE_URL` | Create a dedicated Neon production branch, with no development or test traffic. |
| Development | local `DATABASE_URL` | Keep the existing development branch. |
| Test | local `TEST_DATABASE_URL` | Keep the existing isolated test branch. |

Do not point `TEST_DATABASE_URL` at production or development. The backend rejects equal test and development URLs when `NODE_ENV=test`.

In the Neon Console, select the project, open **Branches**, and create a branch named `production` from the intended clean parent. Select that branch in **Connect** and copy its connection string only into Render's `DATABASE_URL` setting. Do not create the branch, run migrations, or copy development data until you approve those database actions. Neon documents branch-based environment isolation in its [branching workflows](https://neon.com/branching).

## Backend on Render

Create a **Web Service** from the repository and set **Root Directory** to `backend`.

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
| `DATABASE_URL` | Direct, pooled Neon production-branch connection string with `sslmode=require` or `sslmode=verify-full` |
| `JWT_SECRET` | New, high-entropy production-only secret |
| `CORS_ORIGIN` | Exact Vercel production URL, for example `https://<your-vercel-project>.vercel.app` (no trailing slash) |
| `PORT` | Do not set unless required; Render supplies it automatically. |

The server reads Render's assigned `PORT`. It requires TLS database URLs and uses certificate verification. Do not use `sslmode=no-verify`, `uselibpqcompat=true`, or a development/test connection string.

Before the first production deploy, and on every migration-bearing deploy, run `npm run migrate` against the production branch exactly once. On Render plans that support **Pre-Deploy Command**, set it to `npm run migrate`. Otherwise, run the command manually from the Render Shell before deploying the application version. Do not run it until the production Neon branch is confirmed.

## Frontend on Vercel

Create a Vercel project from the repository and set **Root Directory** to `frontend`.

| Vercel setting | Value |
| --- | --- |
| Framework preset | Vite |
| Build command | `npm run build` |
| Output directory | `dist` |

Set this production environment variable before deploying:

| Variable | Required value |
| --- | --- |
| `VITE_API_BASE_URL` | `https://<your-render-service>.onrender.com/api` |

`VITE_API_BASE_URL` is embedded into the frontend build. Redeploy Vercel after changing it. The committed `vercel.json` rewrites browser routes to `index.html`, so direct refreshes of React Router routes continue to work. Local development remains unchanged: `VITE_API_BASE_URL=/api` uses the existing Vite proxy to `http://localhost:3000`.

## Release order and checks

1. Create the isolated Neon production branch and copy only its TLS-enabled connection string into Render.
2. Configure and deploy the Render service. Confirm `GET https://<your-render-service>.onrender.com/api/health` returns `200`.
3. Set the Render service URL in Vercel as `VITE_API_BASE_URL` and deploy the frontend.
4. Set Render `CORS_ORIGIN` to the final Vercel production URL, then redeploy Render.
5. Verify registration, login, protected event discovery, booking, cancellation, and administrator workflows on the live URLs. Refresh `/login`, `/events`, `/bookings`, and `/admin` directly to confirm SPA routing.

Keep values secret: use provider environment-variable settings, generate a new production JWT secret, restrict `CORS_ORIGIN` to the final Vercel origin, and never add `.env` files or database URLs to Git.

## Provider references

Vercel requires an SPA rewrite for client-side routes: [Vercel SPA routing guidance](https://vercel.com/kb/guide/why-is-my-deployed-project-giving-404). Render documents build, pre-deploy, and start commands in its [deployment documentation](https://render.com/docs/deploys), and its [environment-variable guidance](https://render.com/docs/configure-environment-variables) explains dashboard-managed secrets.
