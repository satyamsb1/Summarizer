import type { SummaryResponse } from "../types/index.js";

const sentenceBreak = /(?<=[.!?])\s+/g;
const ownerPattern = /\b(?:will|to)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/;
const deadlinePattern = /\b(?:by|before|on)\s+([A-Za-z0-9,\- ]{3,30})/i;

function toTitle(notes: string) {
  const firstLine = notes.trim().split(/\r?\n/).find(Boolean) ?? "";
  // Drop a leading "Name:" speaker label so the title isn't just a greeting.
  const cleaned = firstLine.replace(/^[A-Z][a-zA-Z .'-]{0,30}:\s*/, "").trim();
  if (
    !cleaned ||
    /^(good (morning|afternoon|evening)|hi|hello|hey|thanks|welcome)\b/i.test(
      cleaned,
    )
  ) {
    return "Meeting summary";
  }
  return cleaned.slice(0, 60);
}

function splitSentences(notes: string) {
  return notes
    .replace(/\s+/g, " ")
    .split(sentenceBreak)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function uniqueItems(items: string[]) {
  return Array.from(new Set(items.map((item) => item.trim()).filter(Boolean)));
}

export function summarizeNotes(notes: string): SummaryResponse {
  const sentences = splitSentences(notes);
  const summarySentences = sentences.slice(0, 4);
  const wordCount = notes.trim().split(/\s+/).filter(Boolean).length;

  const actionCandidates = uniqueItems(
    sentences
      .filter((sentence) =>
        /\b(will|should|need to|follow up|send|review|confirm|update)\b/i.test(
          sentence,
        ),
      )
      .map((sentence) => {
        const ownerMatch = sentence.match(ownerPattern);
        const deadlineMatch = sentence.match(deadlinePattern);
        return JSON.stringify({
          item: sentence.replace(/^[-*]\s*/, "").trim(),
          owner: ownerMatch?.[1] ?? null,
          deadline: deadlineMatch?.[1]?.trim() ?? null,
        });
      }),
  ).map(
    (item) =>
      JSON.parse(item) as {
        item: string;
        owner: string | null;
        deadline: string | null;
      },
  );

  const decisions = uniqueItems(
    sentences
      .filter((sentence) =>
        /\b(agreed|decided|approved|confirmed|kept|set)\b/i.test(sentence),
      )
      .map((sentence) => sentence.replace(/^[-*]\s*/, "").trim()),
  ).map((text) => ({ text }));

  const openQuestions = uniqueItems(
    sentences
      .filter((sentence) =>
        /\b(question|unclear|open issue|need to decide|todo|still need)\b/i.test(
          sentence,
        ),
      )
      .map((sentence) => sentence.replace(/^[-*]\s*/, "").trim()),
  ).map((text) => ({ text }));

  const summary =
    summarySentences.length > 0
      ? summarySentences.join(" ")
      : "No summary could be generated from the provided notes.";

  return {
    id: crypto.randomUUID(),
    title: toTitle(notes),
    summary,
    action_items: actionCandidates.slice(0, 6),
    decisions: decisions.slice(0, 6),
    open_questions: openQuestions.slice(0, 6),
    word_count: wordCount,
    created_at: new Date().toISOString(),
  };
}
