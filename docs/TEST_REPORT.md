# Evently Test Report

## Evidence scope

This report records the latest successful verification runs from the final audit. It does not claim the documentation commit reran them.

## Backend verification

| Command | Result |
| --- | --- |
| `npm run coverage` | 15 test files, **161 passed**, 0 failed, 0 skipped |
| `npm run typecheck` | Passed |
| `npm run build` | Passed |

### Backend coverage

| Statements | Branches | Functions | Lines |
| ---: | ---: | ---: | ---: |
| 87.81% (310/353) | 83.33% (150/180) | 96.55% (56/58) | 87.74% (308/351) |

Integration tests use the real isolated `TEST_DATABASE_URL` PostgreSQL database. Runtime configuration rejects a test URL equal to `DATABASE_URL`; the final connectivity diagnosis confirmed that the two configured endpoints were distinct. No database mock is used for these integration tests.

Critical covered behavior includes registration/login validation, administrator authorization, event CRUD/search, canonical `{ "tickets": 2 }` booking, insufficient inventory, historical prices, booking history, cancellation ownership/eligibility, and integer overflow limits.

Concurrency coverage includes concurrent booking, duplicate cancellation, concurrent seat addition, and concurrent add-seats plus cancellation. Commit `9f6b68f` added the near-`INTEGER`-limit add-seats/cancellation regression. Its focused suite had 18 passing tests; the full coverage run had 161 passing tests.

## Frontend verification

| Command | Result |
| --- | --- |
| `npm test` | 8 test files, **52 passed** |
| `npm run coverage` | 8 test files, **52 passed** |
| `npm run typecheck` | Passed |
| `npm run build` | Passed |
| `npm run lint` | Completed with advisories and no lint errors |

### Frontend coverage

| Statements | Branches | Functions | Lines |
| ---: | ---: | ---: | ---: |
| 85.63% (614/717) | 82.23% (486/591) | 89.63% (173/193) | 88.07% (576/654) |

Frontend tests mock HTTP responses and verify auth routing, event discovery/filtering, header search, booking, booking history/cancellation, admin management, navigation, and route guards. They do not replace a live browser pass.

## Live-browser evidence and limitation

Earlier real-browser workflows covered roles, event creation, booking, seat addition, price edits, cancellation, and delete-conflict feedback. The latest browser attempt could not reach `127.0.0.1:5173`: backend/Vite reported startup, but no reachable listener was visible to either available browser surface. Therefore the latest responsive browser checklist remains pending.

### Reviewed screenshot evidence

Eleven genuine desktop captures were supplied and saved under `docs/screenshots/`; every referenced PNG was read successfully during this documentation update. They show the homepage, discovery and advanced filters, sign-in and registration, booking dialog, My Bookings and cancellation confirmation, and administrator dashboard/add-event/add-seats dialogs. No genuine mobile-layout or post-booking-success capture was supplied, so neither is recorded as verified.

When browser access is restored, verify desktop/mobile layouts, keyboard access, dialog viewport positioning and body scroll lock, images, search/filter apply/clear behavior, booking confirmation, My Bookings cancellation, and admin CRUD actions.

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

Use a configured TLS-enabled `TEST_DATABASE_URL`; never point automated tests to the development database.
