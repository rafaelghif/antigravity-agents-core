# Data model

- **Storage engine and version**: <Verified engine and version>
- **Scope**: <Data owned here and the callers that depend on it>

## Entities and access patterns

| Entity | Identity and invariants | Reads and writes | Ownership and retention |
| --- | --- | --- | --- |
| <Verified entity> | <Primary key, constraints, relationship> | <Actual filters, sort, cardinality> | <Owner, access boundary, lifecycle> |

Add an ERD where relationships benefit from one. Choose indexes for the documented query shapes and validate them against representative data. Record concurrency and atomic write requirements where applicable.

## Compatibility and rollout

Describe how current readers, writers, and existing records remain compatible. For a production change, specify migration order, validation, rollback limits, and any measurable lock or backfill budget. Use the database engine's supported migration operations.
