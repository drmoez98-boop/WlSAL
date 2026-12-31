# Disposable PostgreSQL CI validation

This harness is intentionally separate from the linked production Supabase project.

The GitHub Actions workflow starts a PostgreSQL 17 service container for the duration of the job. It creates only synthetic identities, suppliers, products, and orders in that disposable database.

The concurrency runner extracts the exact atomic checkout function definition from the repository migration, applies the PR's idempotency wrapper migration, and launches independent `psql` sessions concurrently to verify:
- same customer + same request key returns one identical order UUID to both callers and decrements stock once;
- different request keys competing for the final unit result in exactly one successful order and stock never below zero.

The backup/restore smoke test uses `pg_dump` and `pg_restore` to a second disposable database and checks that order count, stock total, and function execution grants survive restore.

A green CI result is evidence for this isolated PostgreSQL test harness only. It does not prove a production Supabase backup exists, does not replace a Supabase point-in-time recovery exercise, and does not validate hosted Supabase Auth or Vercel routes.
