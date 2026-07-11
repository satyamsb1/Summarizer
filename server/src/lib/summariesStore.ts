import type { SummaryResponse } from "../types/index.js";

// Talks to Supabase's PostgREST endpoint directly with fetch (no SDK, so it
// works on Node < 22). The service_role key is used server-side only, and every
// query is scoped by the authenticated user_id passed in from the verified JWT.

function baseUrl() {
  return (process.env.SUPABASE_URL as string).replace(/\/$/, "");
}

function restHeaders(): Record<string, string> {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
}

// Persists a generated summary for a user. Returns the new row id, or null on
// failure (so summarization still succeeds even if the save doesn't).
export async function saveSummary(
  userId: string,
  summary: SummaryResponse,
  rawInput: string,
): Promise<string | null> {
  try {
    const response = await fetch(`${baseUrl()}/rest/v1/summaries`, {
      method: "POST",
      headers: { ...restHeaders(), Prefer: "return=representation" },
      body: JSON.stringify({
        user_id: userId,
        title: summary.title,
        raw_input: rawInput,
        summary: summary.summary,
        action_items: summary.action_items,
        decisions: summary.decisions,
        open_questions: summary.open_questions,
        word_count: summary.word_count,
      }),
    });

    if (!response.ok) {
      console.error("saveSummary failed:", response.status, await response.text());
      return null;
    }

    const rows = (await response.json()) as Array<{ id: string }>;
    return rows[0]?.id ?? null;
  } catch (err) {
    console.error("saveSummary threw:", err);
    return null;
  }
}

// Lists a user's summaries, newest first.
export async function listSummaries(
  userId: string,
): Promise<SummaryResponse[]> {
  const select =
    "id,title,summary,action_items,decisions,open_questions,word_count,created_at";
  const url =
    `${baseUrl()}/rest/v1/summaries` +
    `?user_id=eq.${encodeURIComponent(userId)}` +
    `&order=created_at.desc&limit=100&select=${select}`;

  try {
    const response = await fetch(url, { headers: restHeaders() });
    if (!response.ok) {
      console.error("listSummaries failed:", response.status, await response.text());
      return [];
    }

    const rows = (await response.json()) as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: String(row.id),
      title: String(row.title ?? "Meeting summary"),
      summary: String(row.summary ?? ""),
      action_items: (row.action_items as SummaryResponse["action_items"]) ?? [],
      decisions: (row.decisions as SummaryResponse["decisions"]) ?? [],
      open_questions:
        (row.open_questions as SummaryResponse["open_questions"]) ?? [],
      word_count: Number(row.word_count ?? 0),
      created_at: String(row.created_at),
    }));
  } catch (err) {
    console.error("listSummaries threw:", err);
    return [];
  }
}
