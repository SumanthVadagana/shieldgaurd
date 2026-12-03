import { createClient } from "@supabase/supabase-js";
import { createClient as createServerClient } from "./server";

/**
 * Returns a privileged Supabase client using SUPABASE_SERVICE_ROLE_KEY when set
 * (needed by server-side Technician endpoints to view/update all bookings and
 * insert treatment_completed passport events across all customers).
 * Falls back to the cookie-scoped server client when no service role key is set.
 */
export async function getTechnicianClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (url && serviceKey) {
    return {
      client: createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      }),
      isAdmin: true,
    };
  }

  const client = await createServerClient();
  return { client, isAdmin: false };
}
