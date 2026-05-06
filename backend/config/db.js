import { createClient } from "@supabase/supabase-js";
import ws from "ws";
import "../env.js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in backend/.env");
}

export const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
  realtime: {
    transport: ws,
  },
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

export async function checkDatabaseConnection() {
  const { error } = await supabase.from("users").select("id").limit(1);

  if (error) {
    return {
      connected: false,
      error: error.message,
    };
  }

  return {
    connected: true,
    error: null,
  };
}
