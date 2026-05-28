import { createClient } from '@supabase/supabase-js';
import { clearInvalidSupabaseAuthStorage } from './supabase-auth';

const requirePublicEnv = (key: string, value: string | undefined): string => {
  if (!value) {
    throw new Error(`${key} must be set`);
  }
  return value;
};

export const supabaseUrl = requirePublicEnv(
  'NEXT_PUBLIC_SUPABASE_URL',
  process.env.NEXT_PUBLIC_SUPABASE_URL,
);
const supabaseAnonKey = requirePublicEnv(
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

clearInvalidSupabaseAuthStorage(supabaseUrl);

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: false,
    detectSessionInUrl: true,
    persistSession: true,
  },
});
