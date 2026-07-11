import Anthropic from "@anthropic-ai/sdk";
import type { SummaryResponse } from "../types/index.js";

const MODEL = "claude-haiku-4-5";

const systemPrompt =
  "You are a professional meeting assistant. Analyze raw meeting notes or " +
  "transcripts and extract structured information. Base every field strictly " +
  "on the provided notes and never invent owners, deadlines, decisions, or " +
  "questions that are not supported by the text.";

// Constrains Claude's response to exactly the shape the client renders.
const summarySchema = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description:
        "A short, specific title (4-8 words) describing what the meeting " +
        "was actually about. Do not copy the first line of the transcript.",
    },
    summary: {
      type: "string",
      description: "A 3-5 sentence paragraph summarizing the meeting.",
    },
    action_items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          item: { type: "string" },
          owner: { type: ["string", "null"] },
          deadline: { type: ["string", "null"] },
        },
        required: ["item", "owner", "deadline"],
        additionalProperties: false,
      },
    },
    decisions: {
      type: "array",
      items: {
        type: "object",
        properties: { text: { type: "string" } },
        required: ["text"],
        additionalProperties: false,
      },
    },
    open_questions: {
      type: "array",
      items: {
        type: "object",
        properties: { text: { type: "string" } },
        required: ["text"],
        additionalProperties: false,
      },
    },
  },
  required: ["title", "summary", "action_items", "decisions", "open_questions"],
  additionalProperties: false,
} as const;

type SummaryPayload = Pick<
  SummaryResponse,
  "title" | "summary" | "action_items" | "decisions" | "open_questions"
>;

function toTitle(notes: string) {
  const firstLine =
    notes.trim().split(/\r?\n/).find(Boolean) ?? "Meeting notes";
  return firstLine.slice(0, 60);
}

let client: Anthropic | null = null;

function getClient() {
  if (!client) {
    // Reads ANTHROPIC_API_KEY from the environment.
    client = new Anthropic();
  }
  return client;
}

export function hasClaudeCredentials() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export async function summarizeWithClaude(
  notes: string,
): Promise<SummaryResponse> {
  const response = await getClient().messages.create({
    model: MODEL,
    max_tokens: 1500,
    system: systemPrompt,
    output_config: {
      format: { type: "json_schema", schema: summarySchema },
    },
    messages: [
      {
        role: "user",
        content:
          "Analyze the following meeting notes and return the structured " +
          "summary. Give the meeting a short, specific title based on what was " +
          "actually discussed (not the first line). For each action item " +
          "include the owner and deadline only if the notes mention them, " +
          "otherwise use null.\n\nMeeting notes:\n---\n" +
          notes +
          "\n---",
      },
    ],
  });

  const textBlock = response.content.find((block) => block.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Claude returned no text content");
  }

  const payload = JSON.parse(textBlock.text) as SummaryPayload;
  const wordCount = notes.trim().split(/\s+/).filter(Boolean).length;

  return {
    id: crypto.randomUUID(),
    title: payload.title?.trim() || toTitle(notes),
    summary: payload.summary,
    action_items: payload.action_items,
    decisions: payload.decisions,
    open_questions: payload.open_questions,
    word_count: wordCount,
    created_at: new Date().toISOString(),
  };
}
