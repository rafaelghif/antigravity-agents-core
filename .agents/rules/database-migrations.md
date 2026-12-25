---
trigger: glob
globs: "*.sql, **/migrations/**, **/migrate/**, **/prisma/**, **/drizzle/**, **/alembic/**, **/db/migrations/**"
description: "Zero-downtime DB migrations: Expand-Migrate-Contract, CONCURRENTLY indexes, lock timeouts, and tenant-safe SQL."
---

# Database & Migration Rules

1. **Defensive Timeouts**: Set lock and statement timeouts in production DDL (`SET lock_timeout = '2s'; SET statement_timeout = '30s';`) so queued `ACCESS EXCLUSIVE` locks cannot stall OLTP traffic.
2. **Non-Blocking Indexes & FKs**: Use `CREATE/DROP INDEX CONCURRENTLY` **outside** transaction blocks (`disable_ddl_transaction!`, no `BEGIN`/`COMMIT`). Add foreign keys on populated tables as `NOT VALID`, then `ALTER TABLE ... VALIDATE CONSTRAINT` separately.
3. **Expand-Migrate-Contract**: Never drop, rename, or tighten a column type in one deploy.
   - **Expand**: Add nullable column or constant non-volatile `DEFAULT` (backfill volatile defaults like `now()`/`random()` separately).
   - **Migrate**: Dual-write, backfill in throttled cursor batches (`WHERE id > $last_id ORDER BY id ASC LIMIT 1000`), switch readers.
   - **Contract**: Drop legacy columns/constraints only after all instances use the new schema.
4. **Transactions & Indexes**: Never perform HTTP/webhook/email I/O or unbounded scans inside open transactions. Order composite indexes with equality before range/sort columns (`(tenant_id, created_at)`); use covering `INCLUDE (...)` where hot reads benefit.
5. **Parameterized Tenant-Safe SQL**: Use parameterized queries exclusively (zero SQL interpolation). Scope every multi-tenant read/update/delete by authenticated `tenant_id`.
