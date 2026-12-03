# Database

MongoDB collections are created by Mongoose. Every business document except the user account itself stores `organizationId`. Queries in the route handlers include that value from the session, not from an unchecked client field.

| Collection | Purpose |
| --- | --- |
| users | Credentials, email verification, active organization, lockout |
| organizations | Timezone, currency, negative-stock flag, expired-stock policy |
| memberships | User role inside one organization |
| verificationtokens | Hashed email-verification and password-reset tokens |
| categories | Soft-deleted category names |
| suppliers | Soft-deleted supplier contacts |
| products | Catalog fields and denormalized on-hand totals |
| batches | On-hand and reserved quantity, expiry, location |
| inventorytransactions | Append-only movement history and idempotency keys |
| purchaseorders | Supplier orders and received quantities |
| saleorders | Stock issues |
| notifications | Per-user inbox with a daily dedupe key |
| notificationpreferences | Email and in-app switches |
| webhookendpoints | URL, event list, encrypted secret |
| webhookdeliveries | Pending, successful, and failed attempts |
| auditlogs | Append-only actions. Update and delete hooks throw |

Important indexes:

- Unique product `(organizationId, sku)`
- Partial unique product barcode per organization
- Unique category name per organization
- Batch `(organizationId, productId, expiryDate)`
- Unique inventory idempotency key when present
- Unique webhook delivery `(endpointId, eventId)`
- Audit logs by organization and creation time

Stock deductions use `findOneAndUpdate` with an `$expr` check that sellable quantity (`quantity - reservedQuantity`) is sufficient. When the server is a replica set, the batch update, transaction insert, and product recompute commit together. A standalone server falls back to the same conditional update without a multi-document transaction.

Expired batches are excluded from FEFO allocation unless the organization policy is `admin_override` and the caller has the override permission. The movement stores `allowExpired: true`.
