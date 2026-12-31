-- Reduce the exposed SECURITY DEFINER surface without weakening RLS.
-- The existing admin RPCs already have matching admin-only RLS policies.
ALTER FUNCTION public.admin_update_supplier_status(uuid, text) SECURITY INVOKER;
ALTER FUNCTION public.wisal_admin_list_products() SECURITY INVOKER;
ALTER FUNCTION public.wisal_admin_save_product(uuid, numeric, numeric, numeric, numeric, text, text, text) SECURITY INVOKER;
ALTER FUNCTION public.wisal_admin_set_product_active(uuid, boolean) SECURITY INVOKER;
ALTER FUNCTION public.wisal_is_admin() SECURITY INVOKER;
ALTER FUNCTION public.wisal_is_supplier_for(uuid) SECURITY INVOKER;

-- Keep a single notification trigger. The surviving function now handles all
-- customer-visible terminal/progress states, including confirmation/cancel.
CREATE OR REPLACE FUNCTION public.wisal_enqueue_customer_order_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_event text;
  v_title text;
  v_message text;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status IS NOT DISTINCT FROM NEW.status THEN
    RETURN NEW;
  END IF;

  IF NEW.customer_id IS NULL THEN
    RETURN NEW;
  END IF;

  CASE NEW.status
    WHEN 'confirmed' THEN
      v_event := 'order_confirmed';
      v_title := 'تم تأكيد طلبك';
      v_message := 'تم تأكيد طلبك لدى وِصال وبدأت إجراءات تجهيزه.';
    WHEN 'shipped' THEN
      v_event := 'on_the_way';
      v_title := 'طلبك في الطريق إليك';
      v_message := 'تم تسليم طلبك لشريك التوصيل، وطلبك في الطريق إليك.';
    WHEN 'delivered' THEN
      v_event := 'delivered';
      v_title := 'تم تسليم طلبك';
      v_message := 'تم تسجيل اكتمال تسليم طلبك. شكرًا لاختيارك وِصال.';
    WHEN 'cancelled' THEN
      v_event := 'cancelled';
      v_title := 'تم إلغاء الطلب';
      v_message := 'تم تحديث حالة طلبك إلى ملغي. يمكنك التواصل مع دعم وِصال عند الحاجة.';
    ELSE
      RETURN NEW;
  END CASE;

  INSERT INTO public.order_notification_outbox (
    idempotency_key,
    order_id,
    recipient_user_id,
    event_type,
    customer_title,
    customer_message,
    delivery_state,
    channel
  ) VALUES (
    'order:' || NEW.id::text || ':status:' || NEW.status,
    NEW.id,
    NEW.customer_id,
    v_event,
    v_title,
    v_message,
    'queued',
    'in_app'
  )
  ON CONFLICT (idempotency_key) DO NOTHING;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS wisal_order_status_notification ON public.orders;
DROP FUNCTION IF EXISTS public.wisal_emit_order_status_update();

-- Cover both order-history foreign keys identified by the database advisor.
CREATE INDEX IF NOT EXISTS order_status_history_order_id_idx
  ON public.order_status_history (order_id);
CREATE INDEX IF NOT EXISTS order_status_history_actor_user_id_idx
  ON public.order_status_history (actor_user_id);
