import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

// Support both Vite env vars and standard Supabase integration env vars
export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_URL ||
  '';
export const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  '';

// Import the supabase client like this:
// import { supabase } from "@/integrations/supabase/client";

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
    // Social account OAuth is separate from Supabase authentication.
    detectSessionInUrl: !/^\/dashboard\/social\/callback\/(instagram|tiktok|youtube)\/?$/.test(window.location.pathname) && !/^\/auth\/apple\/callback\/?$/.test(window.location.pathname),
    flowType: 'pkce',
  }
});
