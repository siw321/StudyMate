export type ChatRole = 'user' | 'model';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  createdAt: number;
}

export interface PlanStep {
  id: string;
  index: number;
  text: string;
  durationLabel: string | null;
  durationMinutes: number | null;
  completed: boolean;
}

export interface ParsedStudyMateReply {
  isClarifyingQuestionOnly: boolean;
  intro: string | null;
  summary: string | null;
  planSteps: PlanStep[];
  tip: string | null;
  followUp: string | null;
  rawText: string;
}

export interface StudentContextInput {
  subjectAndYear: string;
  deadlines: string;
  dailyHours: string;
  commitments: string;
  feeling: string;
}
