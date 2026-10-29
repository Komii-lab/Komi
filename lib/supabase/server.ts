import { createClient, SupabaseClient } from '@supabase/supabase-js';

const globalForSupabase = globalThis as unknown as {
  supabaseAdminClient?: SupabaseClient;
};

export function createAdminClient(): SupabaseClient {
  if (globalForSupabase.supabaseAdminClient) {
    return globalForSupabase.supabaseAdminClient;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Supabase environment variables not configured (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)');
  }

  if (typeof globalThis.WebSocket === 'undefined') {
    (globalThis as any).WebSocket = class ServerWebSocket {};
  }

  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  globalForSupabase.supabaseAdminClient = client;
  return client;
}
