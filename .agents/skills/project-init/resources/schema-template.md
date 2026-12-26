# Data Model & Database Schema: <System Name>

- **Status**: `DRAFT` | `APPROVED`
- **Engine / Version**: `<e.g., PostgreSQL 16>`
- **Updated**: `<YYYY-MM-DD>`
- **Related Docs**: `docs/PRD.md` · `docs/ARCHITECTURE.md` · `docs/openapi.yaml`

## 1. Entity-Relationship Diagram (ERD)
```mermaid
erDiagram
  TENANT ||--o{ USER : owns
  TENANT ||--o{ ITEM : scopes
  USER ||--o{ ITEM : creates

  TENANT {
    uuid id PK
    text slug UK
    timestamptz created_at
  }
  USER {
    uuid id PK
    uuid tenant_id FK
    text email
    text role
    timestamptz created_at
  }
  ITEM {
    uuid id PK
    uuid tenant_id FK
    uuid created_by FK
    text status
    int version
    timestamptz created_at
    timestamptz updated_at
  }
```

## 2. Table Contracts, Constraints & Indexes
| Table | Primary Key | Foreign Keys | Unique / Check Constraints | Composite Indexes (incl. `tenant_id`) |
| :--- | :--- | :--- | :--- | :--- |
| `tenant` | `id (uuid)` | `None` | `UNIQUE(slug)` | `idx_tenant_slug` |
| `user` | `id (uuid)` | `tenant_id -> tenant.id` | `UNIQUE(tenant_id, email)` | `(tenant_id, email)` |
| `item` | `id (uuid)` | `tenant_id -> tenant.id`, `created_by -> user.id` | `CHECK(version >= 1)` | `(tenant_id, status, created_at DESC)` |

## 3. Tenancy, Audit & Concurrency Rules
- **Tenant Isolation**: Every tenant-owned table includes `tenant_id NOT NULL` and every query filters by authenticated `tenant_id` (`WHERE tenant_id = $1 AND id = $2`).
- **Optimistic Concurrency**: Mutable entities use `version INT NOT NULL DEFAULT 1` with conditional `UPDATE ... WHERE id = $1 AND tenant_id = $2 AND version = $3`.
- **Audit / Soft Delete**: Document retention policy, `created_at`/`updated_at` UTC timestamps, and whether deletes are hard or soft (`deleted_at`).
- **Master / Reference Data**: Mutable categories, statuses, roles, and fee rules live in reference tables or versioned config — not hardcoded switch lists.

## 4. Zero-Downtime Migration Policy (Expand-Migrate-Contract)
1. **Expand**: Add nullable columns / new tables / new indexes (`CREATE INDEX CONCURRENTLY` with `lock_timeout`).
2. **Migrate**: Dual-write in app code, backfill in bounded batches, verify parity.
3. **Contract**: Remove old reads/writes in one release, then drop legacy columns/tables in a later approved migration.
