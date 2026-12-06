-- =========================================================================
-- MIGRACIÓN: FUNCIÓN RPC TRANSACCIONAL ATÓMICA PARA PROCESAR VENTAS Y STOCK
-- Garantiza atomicidad, bloqueo pesimista FOR UPDATE y consistencia contable
-- =========================================================================

CREATE OR REPLACE FUNCTION process_order_sale(p_order jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_order_id UUID;
  v_restaurant_id UUID;
  v_waiter_id UUID;
  v_waiter_name TEXT;
  v_table_number TEXT;
  v_order_type TEXT;
  v_items JSONB;
  v_subtotal NUMERIC(10,2);
  v_takeaway_charge NUMERIC(10,2);
  v_total NUMERIC(10,2);
  v_customer_name TEXT;
  v_customer_phone TEXT;
  v_customer_doc TEXT;
  v_customer_doc_type TEXT;
  v_customer_id UUID;
  v_doc_type TEXT;
  v_status TEXT;
  v_payment_status TEXT;
  v_payment_method TEXT;
  v_archived BOOLEAN;
  v_notes TEXT;
  v_deduct_stock BOOLEAN;
  v_idempotency_key TEXT;
  v_has_idem_col BOOLEAN := FALSE;
  v_existing_order JSONB;

  v_item JSONB;
  v_prod_id TEXT;
  v_item_title TEXT;
  v_prod_uuid UUID;
  v_qty NUMERIC(10,2);
  v_prod_record RECORD;
  v_prod_found BOOLEAN;
  v_track_stock BOOLEAN;
  v_new_stock NUMERIC(10,2);
  v_final_order RECORD;
  v_active_shift_id UUID;
BEGIN
  -- 1. Extracción y normalización de parámetros
  IF (p_order->>'restaurant_id') IS NULL OR NOT ((p_order->>'restaurant_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') THEN
    RAISE EXCEPTION 'restaurant_id inválido o requerido en formato UUID';
  END IF;
  v_restaurant_id := (p_order->>'restaurant_id')::uuid;

  v_idempotency_key := NULLIF(TRIM(COALESCE(p_order->>'idempotency_key', '')), '');
  IF v_idempotency_key IS NOT NULL THEN
    v_has_idem_col := EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = ANY(current_schemas(false))
        AND table_name = 'waiter_orders'
        AND column_name = 'idempotency_key'
    );

    IF v_has_idem_col THEN
      PERFORM pg_advisory_xact_lock(hashtext(v_restaurant_id::text), hashtext(v_idempotency_key));

      EXECUTE 'SELECT to_jsonb(w) FROM waiter_orders w WHERE w.restaurant_id = $1 AND w.idempotency_key = $2 LIMIT 1'
      INTO v_existing_order
      USING v_restaurant_id, v_idempotency_key;

      IF v_existing_order IS NOT NULL THEN
        RETURN v_existing_order;
      END IF;
    END IF;
  END IF;

  IF (p_order->>'order_id') IS NOT NULL AND ((p_order->>'order_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') THEN
    v_order_id := (p_order->>'order_id')::uuid;
  ELSE
    v_order_id := NULL;
  END IF;

  IF (p_order->>'waiter_id') IS NOT NULL AND ((p_order->>'waiter_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') THEN
    v_waiter_id := (p_order->>'waiter_id')::uuid;
  ELSE
    -- Buscar un usuario administrador/personal por defecto si no se especificó un UUID válido
    SELECT id INTO v_waiter_id FROM admin_users WHERE restaurant_id = v_restaurant_id LIMIT 1;
    IF v_waiter_id IS NULL THEN
      SELECT id INTO v_waiter_id FROM admin_users LIMIT 1;
    END IF;
  END IF;

  v_waiter_name := COALESCE(p_order->>'waiter_name', 'Caja');
  v_table_number := p_order->>'table_number';
  v_order_type := COALESCE(p_order->>'order_type', 'llevar');
  v_items := COALESCE(p_order->'items', '[]'::jsonb);
  v_subtotal := COALESCE((p_order->>'subtotal')::numeric, 0);
  v_takeaway_charge := COALESCE((p_order->>'takeaway_charge')::numeric, 0);
  v_total := COALESCE((p_order->>'total')::numeric, 0);
  v_customer_name := COALESCE(p_order->>'customer_name', '');
  v_customer_phone := COALESCE(p_order->>'customer_phone', '');
  v_customer_doc := COALESCE(p_order->>'customer_doc', '');
  v_customer_doc_type := COALESCE(p_order->>'customer_doc_type', '');

  IF (p_order->>'customer_id') IS NOT NULL AND ((p_order->>'customer_id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') THEN
    v_customer_id := (p_order->>'customer_id')::uuid;
  ELSE
    v_customer_id := NULL;
  END IF;

  v_doc_type := COALESCE(p_order->>'doc_type', 'NTV');
  v_status := COALESCE(p_order->>'status', 'served');
  IF v_status = 'completed' THEN
    v_status := 'served';
  END IF;

  v_payment_status := COALESCE(p_order->>'payment_status', 'pending');
  v_payment_method := p_order->>'payment_method';
  v_archived := COALESCE((p_order->>'archived')::boolean, (v_payment_status = 'paid' AND v_order_type = 'mesa'));
  v_notes := COALESCE(p_order->>'notes', '');
  v_deduct_stock := COALESCE((p_order->>'deduct_stock')::boolean, true);

  -- 2. BLOQUEO PESIMISTA (FOR UPDATE) Y DESCUENTO DE STOCK ATÓMICO
  IF v_deduct_stock AND jsonb_array_length(v_items) > 0 THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_items)
    LOOP
      v_prod_id := NULLIF(TRIM(COALESCE(v_item->>'product_id', v_item->>'id', '')), '');
      v_item_title := NULLIF(TRIM(COALESCE(v_item->>'title', '')), '');
      v_qty := GREATEST(1, COALESCE((v_item->>'quantity')::numeric, 1));
      v_prod_found := FALSE;

      IF v_prod_id IS NOT NULL AND v_prod_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
        v_prod_uuid := v_prod_id::uuid;

        -- Bloqueo pesimista de fila en product_mappings por UUID
        SELECT id, title, stock, extra_data
        INTO v_prod_record
        FROM product_mappings
        WHERE id = v_prod_uuid AND (restaurant_id = v_restaurant_id OR restaurant_id IS NULL)
        LIMIT 1
        FOR UPDATE;
        v_prod_found := FOUND;
      ELSIF v_prod_id IS NOT NULL THEN
        -- Bloqueo pesimista de fila en product_mappings por ventify_id
        SELECT id, title, stock, extra_data
        INTO v_prod_record
        FROM product_mappings
        WHERE ventify_id = v_prod_id AND (restaurant_id = v_restaurant_id OR restaurant_id IS NULL)
        LIMIT 1
        FOR UPDATE;
        v_prod_found := FOUND;
      END IF;

      IF NOT v_prod_found AND v_item_title IS NOT NULL THEN
        -- Fallback por título normalizado dentro del mismo restaurante
        SELECT id, title, stock, extra_data
        INTO v_prod_record
        FROM product_mappings
        WHERE LOWER(title) = LOWER(v_item_title) AND restaurant_id = v_restaurant_id
        LIMIT 1
        FOR UPDATE;
        v_prod_found := FOUND;
      END IF;

      IF v_prod_found THEN
        v_track_stock := COALESCE(
          (v_prod_record.extra_data->>'track_stock')::boolean,
          (v_prod_record.stock IS NOT NULL)
        );

        IF v_track_stock AND v_prod_record.stock IS NOT NULL THEN
          IF v_prod_record.stock < v_qty THEN
            RAISE EXCEPTION 'Stock insuficiente para el producto "%": disponible %, solicitado %',
              v_prod_record.title, v_prod_record.stock, v_qty;
          END IF;

          v_new_stock := GREATEST(0, v_prod_record.stock - v_qty);

          UPDATE product_mappings
          SET stock = v_new_stock,
              extra_data = jsonb_set(
                COALESCE(extra_data, '{}'::jsonb),
                '{stock}',
                to_jsonb(v_new_stock)
              ),
              updated_at = now()
          WHERE id = v_prod_record.id;
        END IF;
      END IF;
    END LOOP;
  END IF;

  -- 3. PERSISTENCIA DE LA ORDEN EN waiter_orders
  IF v_order_id IS NOT NULL AND EXISTS (SELECT 1 FROM waiter_orders WHERE id = v_order_id) THEN
    UPDATE waiter_orders
    SET items = v_items,
        subtotal = v_subtotal,
        takeaway_charge = v_takeaway_charge,
        total = v_total,
        customer_name = v_customer_name,
        customer_phone = v_customer_phone,
        customer_doc = v_customer_doc,
        customer_doc_type = v_customer_doc_type,
        customer_id = v_customer_id,
        doc_type = v_doc_type,
        status = v_status,
        payment_status = v_payment_status,
        payment_method = v_payment_method,
        archived = v_archived,
        notes = v_notes,
        updated_at = now()
    WHERE id = v_order_id
    RETURNING * INTO v_final_order;
  ELSE
    INSERT INTO waiter_orders (
      restaurant_id, waiter_id, waiter_name, table_number, order_type,
      items, subtotal, takeaway_charge, total, customer_name, customer_phone,
      customer_doc, customer_doc_type, customer_id, doc_type, status,
      payment_status, payment_method, archived, notes, created_at, updated_at
    ) VALUES (
      v_restaurant_id, v_waiter_id, v_waiter_name, v_table_number, v_order_type,
      v_items, v_subtotal, v_takeaway_charge, v_total, v_customer_name, v_customer_phone,
      v_customer_doc, v_customer_doc_type, v_customer_id, v_doc_type, v_status,
      v_payment_status, v_payment_method, v_archived, v_notes, now(), now()
    )
    RETURNING * INTO v_final_order;

    IF v_idempotency_key IS NOT NULL AND v_has_idem_col THEN
      EXECUTE 'UPDATE waiter_orders SET idempotency_key = $1 WHERE id = $2 RETURNING *'
      INTO v_final_order
      USING v_idempotency_key, v_final_order.id;
    END IF;
  END IF;

  -- 4. VINCULACIÓN ATÓMICA CON CAJA (Si la venta es pagada en efectivo)
  IF v_payment_status = 'paid' AND (v_payment_method = 'efectivo' OR v_payment_method ILIKE '%efectivo%') THEN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'cash_shifts') THEN
      SELECT id INTO v_active_shift_id
      FROM cash_shifts
      WHERE restaurant_id = v_restaurant_id AND status = 'open'
      ORDER BY opened_at DESC
      LIMIT 1;

      IF v_active_shift_id IS NOT NULL AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'cash_movements') THEN
        IF NOT EXISTS (SELECT 1 FROM cash_movements WHERE order_id = v_final_order.id AND type = 'venta') THEN
          INSERT INTO cash_movements (
            shift_id, restaurant_id, order_id, type, amount, payment_method,
            category, description, responsible, created_at
          ) VALUES (
            v_active_shift_id, v_restaurant_id, v_final_order.id, 'venta',
            v_final_order.total, 'efectivo', 'Venta',
            'Venta de comanda #' || SUBSTRING(v_final_order.id::text, 1, 8),
            COALESCE(v_waiter_name, 'Cajero'), now()
          );
        END IF;
      END IF;
    END IF;
  END IF;

  RETURN to_jsonb(v_final_order);
END;
$$;
