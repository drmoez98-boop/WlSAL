import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Keep this client for public browser-safe operations only.
// Never put the service_role key in a NEXT_PUBLIC_ variable or browser code.
export const supabase = url && anonKey ? createClient(url, anonKey) : null;
