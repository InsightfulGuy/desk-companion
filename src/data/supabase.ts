// The Supabase client. URL and anon key come from .env.local (see .env.example).
// The anon key is public by design: Row Level Security in the database decides what it may read.

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** null when no Supabase project is configured: the app then runs in demo mode only. */
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null;
