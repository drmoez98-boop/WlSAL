
CREATE TABLE IF NOT EXISTS public.supplier_financial_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE RESTRICT,
  entry_type text NOT NULL CHECK (entry_type IN ('sale','wisal_fee','refund','payout','adjustment')),
  amount numeric(12,2) NOT NULL,
  currency text NOT NULL DEFAULT 'SAR' CHECK (currency = 'SAR'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','available','paid','reversed')),
  reference text,
  description text,
  effective_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS supplier_financial_entries_supplier_date_idx
  ON public.supplier_financial_entries (supplier_id, effective_at DESC);
ALTER TABLE public.supplier_financial_entries ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.supplier_financial_entries TO authenticated;
DROP POLICY IF EXISTS "Supplier reads own financial entries" ON public.supplier_financial_entries;
CREATE POLICY "Supplier reads own financial entries"
ON public.supplier_financial_entries FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.suppliers s
    WHERE s.id = supplier_financial_entries.supplier_id
      AND s.user_id = (SELECT auth.uid())
  )
);
DROP POLICY IF EXISTS "Admins read all financial entries" ON public.supplier_financial_entries;
CREATE POLICY "Admins read all financial entries"
ON public.supplier_financial_entries FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid()) AND p.role = 'admin'
  )
);
