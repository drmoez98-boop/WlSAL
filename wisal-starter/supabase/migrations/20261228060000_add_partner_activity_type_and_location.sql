-- Add explicit partner activity classification without changing existing partner records.
ALTER TABLE public.suppliers
  ADD COLUMN IF NOT EXISTS business_type text NOT NULL DEFAULT 'marketplace_supplier',
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS country text;

ALTER TABLE public.suppliers
  DROP CONSTRAINT IF EXISTS suppliers_business_type_check;

ALTER TABLE public.suppliers
  ADD CONSTRAINT suppliers_business_type_check
  CHECK (business_type IN ('marketplace_supplier', 'restaurant', 'cafe', 'grocery'));

COMMENT ON COLUMN public.suppliers.business_type IS
  'Partner activity: marketplace_supplier, restaurant, cafe, or grocery.';
COMMENT ON COLUMN public.suppliers.city IS
  'Partner operating city; optional during initial application.';
COMMENT ON COLUMN public.suppliers.country IS
  'Partner operating country; optional during initial application.';
