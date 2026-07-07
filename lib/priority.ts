import { analyzePriorityV0 } from "./rules/priority-v0";
import type { MailodiCategory, PriorityLabel, SuggestedAction } from "./rules/types";

export type PriorityResult = {
  priorityScore: number;
  priorityLabel: PriorityLabel;
  priorityReason: string;
  suggestedAction: SuggestedAction;
  confidenceScore?: number;
  category?: MailodiCategory;
};

type MessageForPriority = {
  subject: string | null;
  fromEmail: string | null;
  fromName: string | null;
  snippet: string | null;
  labelIds: string[];
  replyToEmail?: string | null;
  currentUserEmail?: string | null;
  hasAttachment?: boolean;
  previousInteraction?: boolean;
};

export function scoreEmailPriority(message: MessageForPriority): PriorityResult {
  const result = analyzePriorityV0(message);

  return {
    priorityScore: result.priorityScore,
    priorityLabel: result.priorityLabel,
    priorityReason: result.priorityReason,
    suggestedAction: result.suggestedAction,
    confidenceScore: result.confidenceScore,
    category: result.category,
  };
}