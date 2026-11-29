// Supabase Single Source of Truth Connection Init
const SUPABASE_URL = 'https://aulhqkwmjbmrhnxwdusc.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_3gBzkTvt-RAp-g5pzbah7w_28gDrHqw';

if (!window.supabase) {
  console.error("Supabase CDN script is missing. Make sure to include the Supabase JS library before this file.");
} else {
  window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}
