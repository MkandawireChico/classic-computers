import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies, type UnsafeUnwrappedCookies } from "next/headers";
import type { Database } from "@/types/supabase";

/**
 * Supabase client for use in Server Components, Server Actions, and Route
 * Handlers. Runs with the user's session (via cookies) — still bound by RLS.
 * This is NOT the privileged client; see server-admin.ts for that.
 */
export function createClient(): SupabaseClient<Database> {
  const cookieStore = (/* @next-codemod-error Await this API and update its callers; remove the temporary UnsafeUnwrappedCookies cast after repairing the migration. */
  cookies() as unknown as UnsafeUnwrappedCookies);

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          try {
            cookieStore.set({ name, value, ...options });
          } catch {
            // Called from a Server Component during render — the session
            // refresh will be handled by middleware instead. Safe to ignore.
          }
        },
        remove(name: string, options: CookieOptions) {
          try {
            cookieStore.set({ name, value: "", ...options });
          } catch {
            // See note above.
          }
        },
      },
    },
  ) as unknown as SupabaseClient<Database>;
}
