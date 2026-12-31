-- WISAL security hardening: remove non-application table privileges from public API roles.
-- Preserve existing SELECT/INSERT/UPDATE/DELETE grants where the application needs them.
-- PostgreSQL 17 supports MAINTAIN as a table privilege.
begin;

revoke maintain, references, trigger, truncate
  on all tables in schema public
  from anon, authenticated;

-- Prevent future tables created by the migration owner from inheriting these privileges.
alter default privileges for role postgres in schema public
  revoke maintain, references, trigger, truncate on tables
  from anon, authenticated;

commit;
