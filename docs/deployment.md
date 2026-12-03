# Deployment

SmartStock is a Next.js application intended for Vercel, with MongoDB Atlas and a Redis provider outside the function instances.

## Required environment variables

- `MONGODB_URI` — Atlas connection string. Atlas is a replica set, so stock movements use multi-document transactions.
- `AUTH_SECRET` — long random string used for sessions and webhook-secret encryption.
- `AUTH_URL` — public https origin.
- `CRON_SECRET` — bearer token checked by `/api/cron/maintenance`.

## Recommended environment variables

- `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` for shared cache, rate limits, and idempotency keys. These HTTP clients work inside serverless functions.
- `REDIS_URL` only for the separate BullMQ worker. Do not run BullMQ inside a Vercel function.
- `RESEND_API_KEY` and `EMAIL_FROM` for verification, password reset, and alert email.
- `BLOB_READ_WRITE_TOKEN` for product images. Local disk uploads are refused in production.
- `SUPERADMIN_EMAIL` and `SUPERADMIN_PASSWORD` for `npm run seed`.

## Vercel

`vercel.json` schedules `/api/cron/maintenance` daily at 06:00 UTC. The route scans expiry and retries webhook deliveries. Vercel invokes cron with `Authorization: Bearer $CRON_SECRET` when that variable exists.

Serverless functions reuse the Mongoose connection stored on `globalThis`. There is no in-memory job queue in the web app.

A persistent worker is optional. Deploy `worker/index.ts` with `npm run worker` on a long-running Node service that has `MONGODB_URI`, `AUTH_SECRET`, and `REDIS_URL`. If you only use Vercel Cron, you do not need the worker for the daily expiry scan. Webhook retries then wait for the next cron run. Run the worker when you need retries within minutes.

## Security checklist

- Serve the app over HTTPS.
- Keep database, Redis, email, blob, and auth secrets in the host environment, never in `NEXT_PUBLIC_` variables.
- Confirm signup, stock issue, and webhook test traffic against a staging organization before pointing a custom domain at production.
- Review `docs/load-test-results.md` after running the load script against the deployed health endpoint. Those numbers describe that run only.

## What this repository does not do by itself

Creating the Atlas cluster, Upstash database, Resend domain, Blob store, and Vercel project requires those accounts. The app reads them from the environment and stays runnable locally with Docker.
