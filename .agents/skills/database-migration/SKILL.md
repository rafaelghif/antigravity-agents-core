---
name: database-migration
description: Plans zero-downtime Expand-Migrate-Contract schema and API migrations with rollback verification.
---

# Database Migration (Expand → Migrate → Contract)

Evolve database schemas and external contracts with zero downtime or data loss. Follow `.agents/rules/database-migrations.md` for lock/statement timeouts and `CONCURRENTLY` rules.

## Decision tree

1. **Are the DB engine and migration tool verified from workspace manifests?**
   - **No** → Call `ask_question` before generating migrations.
   - **Yes** → Proceed to step 2.
2. **Is the migration purely additive (new table, nullable column, or non-blocking index)?**
   - **Yes** → Run **Step 1 (Expand)** and **Step 4 (Verify Rollback)**, then stop.
   - **No (rename, split, type change, drop)** → Execute all 4 steps across separate deployments.

## Migration workflow

1. **Expand**: Add nullable columns or constant non-volatile defaults; create indexes non-blockingly (`CREATE INDEX CONCURRENTLY` outside transactions).
2. **Dual-Write & Backfill**: Write both old and new columns atomically; backfill existing rows idempotently in throttled cursor batches; switch readers with fallback.
3. **Contract**: Drop legacy columns/constraints only after all running instances use the new schema.
4. **Verify Rollback & Stop**: Run `up` → `down` → `up` plus integration tests via `run_command` (`exit 0`), then stop.
