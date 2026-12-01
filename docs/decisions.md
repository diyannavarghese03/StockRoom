# Decision log

Required by BRD Annexure A.4. Add a new entry at the top for every decision that
changes how the system is built, and link the pull request or client answer.

| No. | Date | Decision | Why | By |
|---|---|---|---|---|
| D-007 | 2026-12-01 | Staging on Render from a Blueprint (`render.yaml`): one web service runs the API and serves the built web app, plus Render PostgreSQL and Render Key Value, all on free plans in Singapore. Migrations run in the start command. | One address means no cross-site settings for the web app or Socket.io. Free plans are enough for staging; the pre-deploy step that would run migrations separately is not on the free plan. Free-plan limits: one free database per workspace, which Render expires after a set period (check the dashboard for the date); free Redis keeps no data across restarts, so queued jobs are lost on restart; a failed migration makes the service restart in a loop rather than fail the deploy. Revisit before the client demo (design risk K7). | Victor |
| D-006 | 2026-11-30 | Design in `docs/design.md`: company-scoped tables with composite company keys (plus row-level security), an append-only movement ledger with a balance table kept in the same transaction, quantities as `numeric(18,3)` in the base unit, and every module posting stock through one `postMovement` function. | BRD R3, R9–R13, R27 and rules 1 and 10. Pending approval by the mentor or client. | Victor |
| D-001 | 2026-11-28 | One repository with npm workspaces: `api/` (Node 22, Express 5, Prisma 7) and `web/` (React 18, Vite). | Matches the starter kit's folder structure and lets CI run every check from the root. | Victor |
| D-002 | 2026-11-28 | Prisma 7 with the `@prisma/adapter-pg` driver adapter; the generated client lives in `api/src/generated/` and is not committed. | Prisma 7 requires an adapter and an explicit output path. Generating on install keeps the client in step with the schema. | Victor |
| D-003 | 2026-11-28 | React is pinned to 18.3 and TypeScript to 5.9, although the Vite template now defaults to React 19 and TypeScript 7. | Annexure A.1 names React 18. typescript-eslint does not yet support TypeScript 7. | Victor |
| D-004 | 2026-11-28 | Only a `Company` table exists for now. The full data model waits for the approved design document (due 1 Dec). | Lets migrations and the database test run end to end without deciding the model early. | Victor |
| D-005 | 2026-11-28 | `npm audit` reports a high-severity ReDoS in `effect`, pulled in by the Prisma CLI. Accepted for now. | It is a development tool and is not shipped to users. The only offered fix downgrades to Prisma 6. Recheck when Prisma releases an update. | Victor |
