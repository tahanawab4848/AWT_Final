# Rendering and architecture decisions

**Muhammad Taha Nawab — FA23-BCS-112 — Variant 2: Study Room Booking**

| Page | Strategy | Reason |
|---|---|---|
| / | SSG (force-static) | Landing content is identical for everyone; pre-rendering reduces latency and server work. The navigation hydrates independently for account state. |
| /resources | SSR (force-dynamic, cache: no-store) | Search and pagination are URL driven and the public catalogue can change. Fetch fresh results on every request. |
| /resources/[id] | ISR (revalidate = 60, generateStaticParams returns an empty array) | Rooms change infrequently. Generate individual room pages on their first visit and refresh the cached result every 60 seconds. API 404 triggers the route's custom not-found page. |
| /dashboard | Dynamic Server Component shell + Client Component | Session checked server-side, TanStack Query fetches private data and performs optimistic booking mutations in the browser. |
| /login | Server Component + Client Component | The server validates the redirect destination; the form needs client interaction with NextAuth. |
| /staff | SSR shell + Client Component | Server checks staff role; the interactive table fetches role-protected data and applies status mutations. |

## Data and security

The frontend accesses the existing midterm API through the server. A NextAuth Credentials provider talks to the username/password endpoint and stores the API JWT in its signed/encrypted session token; only the role and user identity are exposed in the browser session. Middleware protects both role-specific pages. Server Components independently check session roles, and staff API Route Handlers verify the role and access token again.

The catalogue and booking APIs preserve midterm Variant 2 identifiers and reject half-open time range overlaps (HTTP 409). The PostgreSQL backend retains the database exclusion constraint; the local SQLite development API uses BEGIN IMMEDIATE to serialize conflict checks and inserts. Booking form uses Pakistani local time, converted to ISO-8601 UTC before submission.

TanStack Query cancels the current bookings fetch, snapshots its cache and inserts a temporary pending record immediately. On error it restores the snapshot and displays the returned message; on success it replaces the temporary record and revalidates the list.

Middleware creates or propagates the correlation ID. Node.js Route Handlers use a child Pino logger with that ID, report start and finish, and return the ID in the response. The API health endpoint checks reachability with a 3.5-second timeout.
