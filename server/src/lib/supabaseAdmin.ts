export interface SupabaseUser {
  id: string;
  email?: string;
}

// Env is read lazily (not at import time) because dotenv.config() runs after
// module imports are evaluated in index.ts.
export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

// Validates a Supabase access token by calling the GoTrue /auth/v1/user
// endpoint directly with Node's built-in fetch. This deliberately avoids
// @supabase/supabase-js, whose realtime client requires a native WebSocket
// (Node 22+) that isn't available on older Node versions.
export async function getUserFromToken(
  token: string,
): Promise<SupabaseUser | null> {
  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error("Supabase is not configured");
  }

  const response = await fetch(`${url.replace(/\/$/, "")}/auth/v1/user`, {
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    return null;
  }

  return (await response.json()) as SupabaseUser;
}
