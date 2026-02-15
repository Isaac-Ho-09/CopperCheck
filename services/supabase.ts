import { createClient, SupabaseClient } from '@supabase/supabase-js';

// User provided defaults
const DEFAULT_URL = 'https://pwbdzbkjqmxngkcetyhp.supabase.co';
const DEFAULT_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB3YmR6YmtqcW14bmdrY2V0eWhwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA0NDA3MDMsImV4cCI6MjA4NjAxNjcwM30.Xefw-hLivwhX4Yd7pwb4gHUlzqIPruu4lKMZSqc1FrM';

// 1. Try Environment Variables (for local dev or properly configured deployments)
const envUrl = process.env.SUPABASE_URL;
const envKey = process.env.SUPABASE_KEY;

// 2. Try Local Storage (for "Bring Your Own Key" support in sandboxed deployments)
const localUrl = typeof window !== 'undefined' ? localStorage.getItem('custom_supabase_url') : null;
const localKey = typeof window !== 'undefined' ? localStorage.getItem('custom_supabase_key') : null;

// Determine final credentials
// Priority: Local Storage (Override) > Environment > Hardcoded Default
const finalUrl = localUrl || envUrl || DEFAULT_URL;
const finalKey = localKey || envKey || DEFAULT_KEY;

// Export the client
export const supabase: SupabaseClient | null = (finalUrl && finalKey) 
  ? createClient(finalUrl, finalKey) 
  : null;

// Helper to check status
export const isSupabaseConfigured = !!supabase;

// Helper to save keys manually and reload to apply
export const saveSupabaseConfig = (url: string, key: string) => {
  if (!url || !key) return;
  localStorage.setItem('custom_supabase_url', url);
  localStorage.setItem('custom_supabase_key', key);
  window.location.reload();
};

// Helper to clear keys
export const clearSupabaseConfig = () => {
  localStorage.removeItem('custom_supabase_url');
  localStorage.removeItem('custom_supabase_key');
  window.location.reload();
};
