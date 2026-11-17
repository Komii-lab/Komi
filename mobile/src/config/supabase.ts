import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://bnwgpttpzepolncjnvaz.supabase.co';
export const SUPABASE_ANON_KEY =
  'sb_publishable_tugu_nLs0WvcvKgcmAM8VQ_jZns-JFu';

export const API_BASE_URL = 'https://komi-com.vercel.app';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

