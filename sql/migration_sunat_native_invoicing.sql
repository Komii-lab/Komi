-- ==============================================================================
-- MIGRACIÓN OFICIAL: FACTURACIÓN ELECTRÓNICA DIRECTA SUNAT (SEE DEL CONTRIBUYENTE)
-- Proyecto: Komi.com
--
-- NOTA IMPORTANTE:
-- Este script está adaptado a tu esquema actual exacto. No altera datos previos.
-- Puedes ejecutarlo en el SQL Editor de Supabase cuando decidas aplicar los cambios.
-- ==============================================================================

-- 1. CORREGIR RESTRICCIÓN DE invoice_series PARA SOPORTE MULTI-TENANT
-- En tu esquema actual, "serie" tiene UNIQUE global. En un SaaS multi-tenant,
-- cada restaurante debe poder tener su propia serie B001 o F001 de forma independiente.
DO $$
BEGIN
  -- Eliminar restricción UNIQUE global si existe
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'invoice_series_serie_key'
  ) THEN
    ALTER TABLE public.invoice_series DROP CONSTRAINT invoice_series_serie_key;
  END IF;

  -- Agregar doc_type si no existe
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'invoice_series' AND column_name = 'doc_type'
  ) THEN
    ALTER TABLE public.invoice_series ADD COLUMN doc_type text DEFAULT 'BOLETA';
  END IF;

  -- Crear restricción UNIQUE compuesta por (restaurant_id, serie)
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'uq_invoice_series_restaurant_serie'
  ) THEN
    ALTER TABLE public.invoice_series 
      ADD CONSTRAINT uq_invoice_series_restaurant_serie UNIQUE (restaurant_id, serie);
  END IF;
END $$;

-- 2. FUNCIÓN RPC PARA CORRELATIVIDAD CONCURRENTE CON BLOQUEO PESIMISTA (FOR UPDATE)
-- Previene colisiones de correlativos o duplicados en horas pico cuando se cierran
-- varias mesas/comandas en el mismo segundo.
CREATE OR REPLACE FUNCTION public.next_invoice_correlative(
  p_restaurant_id UUID, 
  p_serie VARCHAR
)
RETURNS INT AS $$
DECLARE
  v_next INT;
BEGIN
  -- Insertar registro de serie para el restaurante si aún no existe
  INSERT INTO public.invoice_series (restaurant_id, serie, current_number, updated_at)
  VALUES (p_restaurant_id, p_serie, 0, now())
  ON CONFLICT (restaurant_id, serie) DO NOTHING;

  -- Bloqueo pesimista de fila (FOR UPDATE) garantizando exclusión mutua
  SELECT current_number + 1 INTO v_next
  FROM public.invoice_series
  WHERE (restaurant_id = p_restaurant_id OR (restaurant_id IS NULL AND p_restaurant_id IS NULL))
    AND serie = p_serie
  FOR UPDATE;

  -- Actualizar el correlativo consumido
  UPDATE public.invoice_series 
  SET current_number = v_next, updated_at = NOW()
  WHERE (restaurant_id = p_restaurant_id OR (restaurant_id IS NULL AND p_restaurant_id IS NULL))
    AND serie = p_serie;

  RETURN v_next;
END;
$$ LANGUAGE plpgsql;

-- 3. ADAPTAR TABLA issued_invoices CON COLUMNAS FISCALES Y DE AUDITORÍA
-- Tu tabla actual ya tiene id, restaurant_id, doc_type, formatted_number, customer_doc,
-- customer_name, total, subtotal, igv, payment_method, payload y created_at.
-- Agregamos de forma segura las columnas para almacenar el XML firmado y el CDR.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='issued_invoices' AND column_name='serie') THEN
    ALTER TABLE public.issued_invoices ADD COLUMN serie text;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='issued_invoices' AND column_name='number') THEN
    ALTER TABLE public.issued_invoices ADD COLUMN number integer;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='issued_invoices' AND column_name='customer_doc_type') THEN
    ALTER TABLE public.issued_invoices ADD COLUMN customer_doc_type text;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='issued_invoices' AND column_name='customer_address') THEN
    ALTER TABLE public.issued_invoices ADD COLUMN customer_address text;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='issued_invoices' AND column_name='hash') THEN
    ALTER TABLE public.issued_invoices ADD COLUMN hash text;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='issued_invoices' AND column_name='qr_string') THEN
    ALTER TABLE public.issued_invoices ADD COLUMN qr_string text;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='issued_invoices' AND column_name='sunat_status') THEN
    ALTER TABLE public.issued_invoices ADD COLUMN sunat_status text DEFAULT 'LOCAL';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='issued_invoices' AND column_name='sunat_response_code') THEN
    ALTER TABLE public.issued_invoices ADD COLUMN sunat_response_code integer;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='issued_invoices' AND column_name='sunat_description') THEN
    ALTER TABLE public.issued_invoices ADD COLUMN sunat_description text;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='issued_invoices' AND column_name='sunat_notes') THEN
    ALTER TABLE public.issued_invoices ADD COLUMN sunat_notes jsonb DEFAULT '[]'::jsonb;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='issued_invoices' AND column_name='xml_signed') THEN
    ALTER TABLE public.issued_invoices ADD COLUMN xml_signed text;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='issued_invoices' AND column_name='cdr_xml') THEN
    ALTER TABLE public.issued_invoices ADD COLUMN cdr_xml text;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='issued_invoices' AND column_name='cdr_b64') THEN
    ALTER TABLE public.issued_invoices ADD COLUMN cdr_b64 text;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='issued_invoices' AND column_name='updated_at') THEN
    ALTER TABLE public.issued_invoices ADD COLUMN updated_at timestamp with time zone DEFAULT now();
  END IF;
END $$;

-- 4. ÍNDICES DE RENDIMIENTO PARA AUDITORÍA Y REPORTES
CREATE INDEX IF NOT EXISTS idx_issued_invoices_restaurant_created 
  ON public.issued_invoices (restaurant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_issued_invoices_formatted_number 
  ON public.issued_invoices (restaurant_id, formatted_number);

CREATE INDEX IF NOT EXISTS idx_issued_invoices_status 
  ON public.issued_invoices (sunat_status);

-- 5. SEGURIDAD DE LOS CERTIFICADOS DIGITALES Y CREDENCIALES SOL (RLS)
-- Los certificados (.pem) y contraseñas SOL se almacenan en site_settings.
-- Esta política garantiza que usuarios anónimos o clientes web no autenticados
-- jamás puedan consultar configuraciones fiscales mediante la API pública de Supabase.
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'site_settings' AND policyname = 'service_role_full_access_site_settings'
  ) THEN
    CREATE POLICY service_role_full_access_site_settings 
      ON public.site_settings 
      FOR ALL 
      TO service_role 
      USING (true) 
      WITH CHECK (true);
  END IF;
END $$;
