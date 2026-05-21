import { createClient } from '@supabase/supabase-js';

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

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
