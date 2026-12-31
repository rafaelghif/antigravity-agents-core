---
trigger: glob
globs: "*.sql, **/migrations/**, **/migrate/**, **/prisma/**, **/drizzle/**, **/alembic/**, **/db/migrations/**"
description: "Compatibility, safe schema changes, and production backfills for the verified database engine."
---

# Database migrations

1. Verify the engine, version, migration runner, table size, and deployed readers and writers.
2. When releases overlap, use Expand-Migrate-Contract. Keep old operations working during expansion, backfill in bounded batches, verify the new path, then contract when old consumers are gone.
3. Use engine-supported online operations, explicit lock budgets, and a tested rollout and rollback plan. PostgreSQL `CREATE INDEX CONCURRENTLY` and `NOT VALID` are conditional techniques. Verify database and migration-runner support before applying them.
4. Make constraints and indexes reflect actual invariants and query shapes. Parameterize values and enforce authenticated owner or tenant scope where the data model has one.
