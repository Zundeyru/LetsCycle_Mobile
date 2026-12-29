// Klien service_role (HANYA di Edge Function) + pemeriksa JWT pengguna dari header Authorization.
import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';

declare const Deno: { env: { get(name: string): string | undefined } };

export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Pengguna yang memanggil (JWT dari aplikasi lewat supabase.functions.invoke). Null = tidak sah. */
export async function callerFrom(req: Request, admin: SupabaseClient): Promise<User | null> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  return error ? null : data.user;
}
