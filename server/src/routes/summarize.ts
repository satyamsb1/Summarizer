import type { Request, Response } from "express";
import type { SummarizeRequestBody, SummaryResponse } from "../types/index.js";
import type { AuthedRequest } from "../middleware/authMiddleware.js";
import { summarizeNotes } from "../services/summarizer.js";
import {
  hasClaudeCredentials,
  summarizeWithClaude,
} from "../services/claudeService.js";
import { isSupabaseConfigured } from "../lib/supabaseAdmin.js";
import { saveSummary } from "../lib/summariesStore.js";

export async function summarizeRoute(
  request: Request<unknown, unknown, SummarizeRequestBody>,
  response: Response,
) {
  const text = request.body.text?.trim();

  if (!text) {
    response.status(400).json({ error: "No input provided" });
    return;
  }

  // Use real AI summarization when a key is configured; otherwise fall back to
  // the local heuristic so the app still runs end-to-end in local dev.
  let result: SummaryResponse;
  if (hasClaudeCredentials()) {
    try {
      result = await summarizeWithClaude(text);
    } catch (error) {
      console.error("Claude summarization failed, using heuristic:", error);
      result = summarizeNotes(text);
    }
  } else {
    result = summarizeNotes(text);
  }

  // Persist per-user when logged in and Supabase is configured. Best-effort:
  // a save failure must not break the summary response.
  const userId = (request as AuthedRequest).userId;
  if (userId && isSupabaseConfigured()) {
    const savedId = await saveSummary(userId, result, text);
    if (savedId) {
      result.id = savedId;
    }
  }

  response.json(result);
}
