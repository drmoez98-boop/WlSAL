-- Restaurant menu foundation. This migration is additive and is NOT approved for
-- production application until hosted role acceptance and a separate review pass.
-- It deliberately does not create orders, checkout, payments, refunds or dispatch.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.wisal_is_approved_restaurant_owner(p_restaurant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.suppliers s
    WHERE s.id = p_restaurant_id
      AND s.user_id = auth.uid()
      AND s.status = 'approved'
      AND s.business_type = 'restaurant'
  );
$function$;

CREATE OR REPLACE FUNCTION private.wisal_is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'admin'
  );
$function$;

CREATE OR REPLACE FUNCTION private.wisal_restaurant_is_approved(p_restaurant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.suppliers s
    WHERE s.id = p_restaurant_id
      AND s.status = 'approved'
      AND s.business_type = 'restaurant'
  );
$function$;

REVOKE ALL ON FUNCTION private.wisal_is_approved_restaurant_owner(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.wisal_is_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.wisal_restaurant_is_approved(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.wisal_is_approved_restaurant_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.wisal_is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION private.wisal_restaurant_is_approved(uuid) TO anon, authenticated;

CREATE TABLE IF NOT EXISTS public.restaurant_menu_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  description text CHECK (description IS NULL OR char_length(description) <= 500),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, restaurant_id)
);

CREATE TABLE IF NOT EXISTS public.restaurant_menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  section_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 160),
  description text CHECK (description IS NULL OR char_length(description) <= 1200),
  base_price numeric(12,2) NOT NULL CHECK (base_price > 0),
  image_url text CHECK (image_url IS NULL OR (char_length(image_url) <= 2048 AND image_url ~ '^https://')),
  preparation_minutes integer CHECK (preparation_minutes IS NULL OR preparation_minutes BETWEEN 1 AND 240),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  is_available boolean NOT NULL DEFAULT true,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, restaurant_id),
  CONSTRAINT restaurant_menu_items_section_owner_fk
    FOREIGN KEY (section_id, restaurant_id)
    REFERENCES public.restaurant_menu_sections(id, restaurant_id)
    ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.restaurant_menu_option_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  menu_item_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  is_required boolean NOT NULL DEFAULT false,
  min_selections integer NOT NULL DEFAULT 0 CHECK (min_selections BETWEEN 0 AND 20),
  max_selections integer NOT NULL DEFAULT 1 CHECK (max_selections BETWEEN 1 AND 20),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  is_active boolean NOT NULL DEFAULT true,
  UNIQUE (id, restaurant_id),
  CONSTRAINT restaurant_menu_option_groups_item_owner_fk
    FOREIGN KEY (menu_item_id, restaurant_id)
    REFERENCES public.restaurant_menu_items(id, restaurant_id)
    ON DELETE CASCADE,
  CHECK (min_selections <= max_selections)
);

CREATE TABLE IF NOT EXISTS public.restaurant_menu_option_choices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  option_group_id uuid NOT NULL,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  additional_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (additional_price >= 0),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  is_available boolean NOT NULL DEFAULT true,
  UNIQUE (id, restaurant_id),
  CONSTRAINT restaurant_menu_option_choices_group_owner_fk
    FOREIGN KEY (option_group_id, restaurant_id)
    REFERENCES public.restaurant_menu_option_groups(id, restaurant_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS restaurant_menu_sections_owner_order_idx
  ON public.restaurant_menu_sections (restaurant_id, sort_order, created_at);
CREATE INDEX IF NOT EXISTS restaurant_menu_items_public_order_idx
  ON public.restaurant_menu_items (restaurant_id, section_id, is_published, is_available, sort_order);
CREATE INDEX IF NOT EXISTS restaurant_menu_option_groups_item_order_idx
  ON public.restaurant_menu_option_groups (menu_item_id, sort_order);
CREATE INDEX IF NOT EXISTS restaurant_menu_option_choices_group_order_idx
  ON public.restaurant_menu_option_choices (option_group_id, sort_order);

ALTER TABLE public.restaurant_menu_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_menu_option_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_menu_option_choices ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.restaurant_menu_sections, public.restaurant_menu_items,
  public.restaurant_menu_option_groups, public.restaurant_menu_option_choices
  FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.restaurant_menu_sections,
  public.restaurant_menu_items, public.restaurant_menu_option_groups,
  public.restaurant_menu_option_choices TO authenticated;

DROP POLICY IF EXISTS restaurant_sections_partner_admin_all ON public.restaurant_menu_sections;
CREATE POLICY restaurant_sections_partner_admin_all
ON public.restaurant_menu_sections FOR ALL TO authenticated
USING (private.wisal_is_approved_restaurant_owner(restaurant_id) OR private.wisal_is_admin())
WITH CHECK (private.wisal_is_approved_restaurant_owner(restaurant_id) OR private.wisal_is_admin());

DROP POLICY IF EXISTS restaurant_items_partner_admin_all ON public.restaurant_menu_items;
CREATE POLICY restaurant_items_partner_admin_all
ON public.restaurant_menu_items FOR ALL TO authenticated
USING (private.wisal_is_approved_restaurant_owner(restaurant_id) OR private.wisal_is_admin())
WITH CHECK (private.wisal_is_approved_restaurant_owner(restaurant_id) OR private.wisal_is_admin());

DROP POLICY IF EXISTS restaurant_option_groups_partner_admin_all ON public.restaurant_menu_option_groups;
CREATE POLICY restaurant_option_groups_partner_admin_all
ON public.restaurant_menu_option_groups FOR ALL TO authenticated
USING (private.wisal_is_approved_restaurant_owner(restaurant_id) OR private.wisal_is_admin())
WITH CHECK (private.wisal_is_approved_restaurant_owner(restaurant_id) OR private.wisal_is_admin());

DROP POLICY IF EXISTS restaurant_option_choices_partner_admin_all ON public.restaurant_menu_option_choices;
CREATE POLICY restaurant_option_choices_partner_admin_all
ON public.restaurant_menu_option_choices FOR ALL TO authenticated
USING (private.wisal_is_approved_restaurant_owner(restaurant_id) OR private.wisal_is_admin())
WITH CHECK (private.wisal_is_approved_restaurant_owner(restaurant_id) OR private.wisal_is_admin());

-- Public views intentionally omit restaurant_id and all internal supplier fields.
-- PostgreSQL's default owner-rights view execution is used so browser roles do
-- not need direct SELECT on the underlying private menu tables.
CREATE OR REPLACE VIEW public.wisal_public_restaurant_menu_sections
WITH (security_barrier = true)
AS
SELECT sec.id, sec.name, sec.description, sec.sort_order
FROM public.restaurant_menu_sections sec
WHERE sec.is_active = true
  AND private.wisal_restaurant_is_approved(sec.restaurant_id)
  AND EXISTS (
    SELECT 1 FROM public.restaurant_menu_items mi
    WHERE mi.section_id = sec.id AND mi.restaurant_id = sec.restaurant_id
      AND mi.is_published = true AND mi.is_available = true
  );

CREATE OR REPLACE VIEW public.wisal_public_restaurant_menu_items
WITH (security_barrier = true)
AS
SELECT mi.id, mi.section_id, mi.name, mi.description, mi.base_price,
       mi.image_url, mi.preparation_minutes, mi.sort_order
FROM public.restaurant_menu_items mi
JOIN public.restaurant_menu_sections sec
  ON sec.id = mi.section_id AND sec.restaurant_id = mi.restaurant_id
WHERE mi.is_published = true
  AND mi.is_available = true
  AND sec.is_active = true
  AND private.wisal_restaurant_is_approved(mi.restaurant_id);

CREATE OR REPLACE VIEW public.wisal_public_restaurant_menu_option_groups
WITH (security_barrier = true)
AS
SELECT og.id, og.menu_item_id, og.name, og.is_required,
       og.min_selections, og.max_selections, og.sort_order
FROM public.restaurant_menu_option_groups og
JOIN public.restaurant_menu_items mi
  ON mi.id = og.menu_item_id AND mi.restaurant_id = og.restaurant_id
JOIN public.restaurant_menu_sections sec
  ON sec.id = mi.section_id AND sec.restaurant_id = mi.restaurant_id
WHERE og.is_active = true
  AND mi.is_published = true AND mi.is_available = true
  AND sec.is_active = true
  AND private.wisal_restaurant_is_approved(og.restaurant_id);

CREATE OR REPLACE VIEW public.wisal_public_restaurant_menu_option_choices
WITH (security_barrier = true)
AS
SELECT ch.id, ch.option_group_id, ch.name, ch.additional_price, ch.sort_order
FROM public.restaurant_menu_option_choices ch
JOIN public.restaurant_menu_option_groups og
  ON og.id = ch.option_group_id AND og.restaurant_id = ch.restaurant_id
JOIN public.restaurant_menu_items mi
  ON mi.id = og.menu_item_id AND mi.restaurant_id = og.restaurant_id
JOIN public.restaurant_menu_sections sec
  ON sec.id = mi.section_id AND sec.restaurant_id = mi.restaurant_id
WHERE ch.is_available = true AND og.is_active = true
  AND mi.is_published = true AND mi.is_available = true
  AND sec.is_active = true
  AND private.wisal_restaurant_is_approved(ch.restaurant_id);

REVOKE ALL ON public.wisal_public_restaurant_menu_sections,
  public.wisal_public_restaurant_menu_items,
  public.wisal_public_restaurant_menu_option_groups,
  public.wisal_public_restaurant_menu_option_choices FROM PUBLIC;
GRANT SELECT ON public.wisal_public_restaurant_menu_sections,
  public.wisal_public_restaurant_menu_items,
  public.wisal_public_restaurant_menu_option_groups,
  public.wisal_public_restaurant_menu_option_choices TO anon, authenticated;
