import type { Request, Response } from "express";
import type { AuthedRequest } from "../middleware/authMiddleware.js";
import { isSupabaseConfigured } from "../lib/supabaseAdmin.js";
import { listSummaries } from "../lib/summariesStore.js";

export async function listSummariesRoute(request: Request, response: Response) {
  const userId = (request as AuthedRequest).userId;

  // No persistence configured (or no authenticated user) -> empty history.
  if (!isSupabaseConfigured() || !userId) {
    response.json({ data: [] });
    return;
  }

  const data = await listSummaries(userId);
  response.json({ data });
}
