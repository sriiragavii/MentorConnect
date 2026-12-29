import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
// Support Supabase's Publishable key (preferred) or legacy anon key
const supabaseKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

const isSecretKey = supabaseKey.startsWith('sb_secret_');

// Check that real public credentials are present (not empty, placeholder, or secret key)
export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseKey &&
    supabaseUrl.startsWith('http') &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseKey.includes('your-supabase-publishable-key') &&
    !supabaseKey.includes('your-supabase-anon-key') &&
    !isSecretKey
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey)
  : null;
