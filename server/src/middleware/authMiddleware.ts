import type { NextFunction, Request, Response } from "express";
import { getUserFromToken, isSupabaseConfigured } from "../lib/supabaseAdmin.js";

export interface AuthedRequest extends Request {
  userId?: string;
}

export async function authMiddleware(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  // Fail open only while Supabase isn't configured yet, so the app still runs
  // during setup. Once the env vars are present, auth is enforced.
  if (!isSupabaseConfigured()) {
    console.warn("Auth disabled: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set.");
    next();
    return;
  }

  const header = request.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    console.warn("Auth: request had no Bearer token.");
    response.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const user = await getUserFromToken(token);
    if (!user) {
      console.error(
        "Auth: token rejected by Supabase | SUPABASE_URL:",
        process.env.SUPABASE_URL,
      );
      response.status(401).json({ error: "Unauthorized" });
      return;
    }
    (request as AuthedRequest).userId = user.id;
    next();
  } catch (err) {
    console.error("Auth verification threw:", err);
    response.status(401).json({ error: "Unauthorized" });
  }
}
