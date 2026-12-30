# Final exam checklist — Variant 2

Muhammad Taha Nawab / FA23-BCS-112

| Exam requirement | Implementation | Verification |
|---|---|---|
| Q1: Next.js App Router, TypeScript, Tailwind, shared layout | app/, components/, app/globals.css | 31 initial TS/TSX files parsed without syntax errors; full build pending dependency installation |
| Q1: Routes /, /resources, /resources/[id], /dashboard and custom 404 | app/ | Source implemented; live browser run pending |
| Q1: SSG, ISR, SSR, Client Component | DECISIONS.md and page exports | Source implemented; production build pending |
| Q2: TanStack Query loading/error, optimistic insertion/rollback, API 409 message | components/dashboard.tsx and booking-form.tsx | Component test verified optimistic insertion, 409 message and rollback |
| Q2: NextAuth credentials + student/staff role, middleware, server role checks | lib/auth.ts, middleware.ts, app/api/staff/ | Source implemented; requires NextAuth install and live login test |
| Q3: Two Jest and RTL component tests | tests/booking-form.test.tsx, room-card.test.tsx | Passed, along with two additional tests |
| Q3: Playwright end-to-end login and booking | e2e/booking.spec.ts, playwright.config.ts | Implemented; Playwright unavailable here |
| Q3: Passing npm test screenshot | evidence/tests.txt | Actual passing text output saved; screenshot pending |
| Q4: Health 200/503, dependency status | app/api/health/route.ts | Handler verified for both status codes |
| Q4: Pino correlation ID | middleware.ts, lib/logger.ts | evidence/logs.txt contains real handler-test logs; live curl capture pending |
| Q4: Vercel deployment and GitHub | README.md, render.yaml, .env.example | Config and instructions ready; live URLs not created |
| Footer name and registration | components/navigation.tsx | Muhammad Taha Nawab / FA23-BCS-112 included in shared footer |
| API compatibility (Variant 2) | original-midterm/campus-booking, local-api/ | 4 local SQLite API handler tests passed; PostgreSQL integration requires its database |

See evidence/README.md for the precise distinction between verified test evidence and pending live evidence.
