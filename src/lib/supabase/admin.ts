import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.VITE_SUPABASE_URL ?? process.env.SUPABASE_URL;
const supabaseServiceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.warn(
    "Supabase URL or service role key is missing. Set SUPABASE_SERVICE_ROLE_KEY in your environment.",
  );
}

export const supabaseAdmin = createClient(supabaseUrl ?? "", supabaseServiceKey ?? "", {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});
