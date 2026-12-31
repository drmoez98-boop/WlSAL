
-- Historical applied migration. Superseded by 20261227204026_remove_supplier_commission_model.sql.
-- This is retained only to reproduce the recorded migration history; it is NOT current WISAL pricing policy.
ALTER TABLE public.categories ALTER COLUMN commission_rate SET DEFAULT 3;
ALTER TABLE public.commissions ALTER COLUMN commission_rate SET DEFAULT 3;
