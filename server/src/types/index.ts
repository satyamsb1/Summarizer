export type SummaryActionItem = {
  item: string;
  owner: string | null;
  deadline: string | null;
};

export type SummaryDecision = {
  text: string;
};

export type SummaryQuestion = {
  text: string;
};

export type SummaryResponse = {
  id: string;
  title: string;
  summary: string;
  action_items: SummaryActionItem[];
  decisions: SummaryDecision[];
  open_questions: SummaryQuestion[];
  word_count: number;
  created_at: string;
};

export type SummarizeRequestBody = {
  text?: string;
};
