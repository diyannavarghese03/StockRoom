# Diya - Counts Module Work Summary

**Module owner:** Diya Anna Varghese  
**Module:** Counts (Module 6)  
**Status:** Count creation is implemented; count-line entry and approval are not part of the current implementation described here.

## What is implemented

### Create a count

`POST /api/v1/counts` is mounted in `api/src/app.ts` and handled by the Counts router, controller, service, and repository.

- The route requires the configured authentication middleware.
- The authenticated user's `userId` becomes `countedBy`; clients cannot choose the counter, company, status, approver, or expected quantities through the create request.
- The request accepts `siteId` and `scope`. The validator checks that the site ID is a non-empty string and that the scope is a valid `CountScope`.
- The service checks that the authenticated user is permitted to access the requested site before making a database call.
- Count creation runs inside `withCompany(...)`, scoped to the authenticated user's company.
- New counts are created with `OPEN` status and return the count ID, site, scope, status, and counter.
- This operation creates the count record only; it does not write stock movements or change stock balances.

### Error handling and fail-closed behavior

- Missing authentication returns `401 unauthorized`.
- Invalid request fields return a specific count error and HTTP `400`.
- A user not assigned to the requested site receives `403 site_not_permitted`.
- Missing restricted database configuration returns `503 service_unavailable`.
- Database connectivity and busy-transaction errors return `503`; unexpected errors are logged and return `500 internal_error`.

### Database constraints

The migration `api/prisma/migrations/20261207154112_add_count_check_constraints/migration.sql` adds database checks to protect count data:

- The approver cannot be the same user as the counter.
- Expected and counted quantities and piece counts cannot be negative.
- A supplied length must be positive.

## Current API scope

| Method | Endpoint | Current behavior |
|---|---|---|
| `POST` | `/api/v1/counts` | Creates an authenticated user's open count for a permitted site and valid scope. |

The team's broader Counts requirements also include count lines, blind-count behavior, approval, and approved stock adjustments. Those flows are **not implemented by the count-creation code summarized above**. In particular, the team contract assigns stock changes to the ledger's `postMovement(...)` entry point rather than direct writes to stock tables.

## Main implementation files

- `api/src/modules/counts/routers.ts`
- `api/src/modules/counts/controller.ts`
- `api/src/modules/counts/validator.ts`
- `api/src/modules/counts/service.ts`
- `api/src/modules/counts/repository.ts`
- `api/prisma/migrations/20261207154112_add_count_check_constraints/migration.sql`

## Verification note

This summary reflects the implementation present in the repository. It does not claim that the full Counts workflow or its acceptance criteria are complete.
