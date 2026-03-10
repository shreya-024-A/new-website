import { createClient } from '@supabase/supabase-js';

const supabaseUrl = ((import.meta as any).env.VITE_SUPABASE_URL || (import.meta as any).env.SUPABASE_URL || '').trim();
const supabaseAnonKey = ((import.meta as any).env.VITE_SUPABASE_ANON_KEY || (import.meta as any).env.SUPABASE_ANON_KEY || '').trim();
const geminiKey = ((import.meta as any).env.VITE_GEMINI_API_KEY || '').trim();

export const isSupabaseConfigured = !!(
  supabaseUrl && 
  supabaseAnonKey && 
  geminiKey &&
  supabaseUrl.startsWith('https://') && 
  supabaseUrl.includes('.supabase.co')
);

export const supabase = isSupabaseConfigured 
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      }
    }) 
  : null as any;
