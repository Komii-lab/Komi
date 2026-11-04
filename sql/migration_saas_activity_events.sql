-- =====================================================
-- EVENTOS DE ACTIVIDAD DE LA PLATAFORMA (SUPER ADMIN)
-- Registra interacciones públicas (ej. clic en botones de WhatsApp)
-- para que el APK del Super Admin pueda consultarlos y notificar.
-- =====================================================

CREATE TABLE IF NOT EXISTS public.saas_activity_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  page_path TEXT,
  source TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_saas_activity_events_type_created
  ON public.saas_activity_events (event_type, created_at DESC);

-- Solo el backend (service_role) escribe/lee estos eventos.
ALTER TABLE public.saas_activity_events ENABLE ROW LEVEL SECURITY;

-- Verificación rápida:
-- SELECT event_type, page_path, source, created_at
-- FROM public.saas_activity_events
-- ORDER BY created_at DESC LIMIT 20;
