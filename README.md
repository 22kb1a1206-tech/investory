# SmartStock

SmartStock is a multi-tenant inventory application. Organizations only see their own products, batches, purchases, notifications, webhooks, and audit logs. Stock quantities live on batches. Product on-hand quantity is recomputed from those batches after every movement.

## Local setup

1. Copy `.env.example` to `.env.local` and set `AUTH_SECRET` and `MONGODB_URI`.
2. Start MongoDB. `docker compose up -d` starts MongoDB and Redis. A single-node replica set needs one-time initiation:

```bash
docker compose up -d
docker compose exec mongo mongosh --eval "rs.initiate()"
```

3. Install and run:

```bash
npm install
npm run seed
npm run dev
```

Signup creates an organization and an admin user. In development, without `RESEND_API_KEY`, the verification link is returned by the signup API and printed in the server log. Login stays blocked until the email is verified.

`npm run worker` processes expiry alerts and webhook retries when `REDIS_URL` points at a TCP Redis. On Vercel, the same job runs from the daily cron at `/api/cron/maintenance`.

## Scripts

- `npm run dev` starts the app
- `npm run test` runs unit and integration tests
- `npm run typecheck` runs TypeScript
- `npm run seed` creates the platform super admin from `SUPERADMIN_EMAIL`
- `npm run worker` runs the BullMQ worker, or a local interval when Redis is absent
- `node scripts/load-test.mjs` bursts concurrent requests at a running server

## Production

See [docs/deployment.md](docs/deployment.md), [docs/api.md](docs/api.md), and [docs/database.md](docs/database.md).

Redis is optional in local development. Production should set Upstash (`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`) or `REDIS_URL`. Without Redis, production skips the shared cache. Set `ALLOW_MEMORY_RATE_LIMIT=true` only for a single instance; otherwise authentication rate limits fail closed.

Do not commit `.env.local` or real secrets.
