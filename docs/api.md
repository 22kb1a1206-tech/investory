# HTTP API

All `/api` routes except auth helpers, `/api/health`, and `/api/cron/maintenance` require a signed-in session. The session carries `organizationId` and `role`. Handlers check permissions again on the server.

Mutating browser requests must send a same-origin `Origin` header. Stock, purchase receipt, and stock-issue calls accept an `Idempotency-Key` header.

## Auth

- `POST /api/auth/signup` `{ name, email, password, organizationName }`
- `POST /api/auth/verify-email` `{ token }`
- `POST /api/auth/forgot-password` `{ email }`
- `POST /api/auth/reset-password` `{ token, password }`
- `POST /api/auth/[...nextauth]` Auth.js credential sign-in and sign-out

## Inventory

- `GET/POST /api/products`
- `GET/PATCH/DELETE /api/products/:id` — delete archives the product. Stocked products require `?confirm=true`
- `POST /api/products/import` CSV upload or `{ csv }`
- `GET /api/products/export?format=csv|xlsx`
- `GET/POST /api/categories`, `PATCH/DELETE /api/categories/:id`
- `GET/POST /api/suppliers`, `GET/PATCH/DELETE /api/suppliers/:id`
- `GET/POST /api/stock` — `type` is `stock_in`, `stock_out`, `adjustment`, `transfer`, `return`, `damaged`, `reserve`, or `release`
- `GET /api/batches?window=today|7|15|30|60|expired|none`
- `GET/POST /api/purchases`, `GET /api/purchases/:id`, `POST /api/purchases/:id/receive`
- `GET/POST /api/sales`

## Operations

- `GET /api/dashboard`
- `GET /api/reports/:type?from&to&categoryId&format=csv|xlsx|pdf`
- `GET/POST /api/notifications`, `PATCH /api/notifications/:id`
- `GET/PUT /api/notification-preferences`
- `GET/POST /api/webhooks` — create returns the signing secret once
- `PATCH/DELETE /api/webhooks/:id`
- `GET/POST /api/webhooks/:id/deliveries`
- `GET/POST /api/users`, `PATCH /api/users/:id`
- `GET /api/audit`
- `GET/PATCH /api/settings?section=profile|password`
- `POST /api/uploads`
- `GET /api/health`
- `GET/POST /api/cron/maintenance` with `Authorization: Bearer CRON_SECRET`

## Webhook signature

Each delivery posts JSON and these headers:

- `x-smartstock-timestamp` — unix milliseconds
- `x-smartstock-signature` — hex HMAC SHA-256 of `` `${timestamp}.${rawBody}` `` using the endpoint secret
- `x-smartstock-id` — event id, unique per endpoint delivery
- `x-smartstock-event`

Receivers should reject timestamps older or newer than five minutes and store the event id so retries are not applied twice.
