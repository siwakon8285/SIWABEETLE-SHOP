import { createClient } from '@supabase/supabase-js';

const requirePublicEnv = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`${key} must be set`);
  }
  return value;
};

const supabaseUrl = requirePublicEnv('NEXT_PUBLIC_SUPABASE_URL');
const supabaseAnonKey = requirePublicEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY');

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
