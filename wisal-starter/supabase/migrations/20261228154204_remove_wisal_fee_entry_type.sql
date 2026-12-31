
ALTER TABLE public.supplier_financial_entries DROP CONSTRAINT supplier_financial_entries_entry_type_check;
ALTER TABLE public.supplier_financial_entries
  ADD CONSTRAINT supplier_financial_entries_entry_type_check
  CHECK (entry_type = ANY (ARRAY['sale'::text, 'refund'::text, 'payout'::text, 'adjustment'::text]));
