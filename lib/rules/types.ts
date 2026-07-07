export type PriorityLabel = "urgent" | "follow_up" | "watch" | "low";

export type MailodiCategory =
  | "business"
  | "student"
  | "finance"
  | "health"
  | "security"
  | "personal"
  | "travel"
  | "promotion/noise";

export type SuggestedAction =
  | "Reply"
  | "Verify sender"
  | "Verify and respond"
  | "Review terms"
  | "Check security"
  | "Review payment"
  | "Review health details"
  | "Check deadline"
  | "Add commitment"
  | "Mark reviewed"
  | "Read later"
  | "Ignore for now"
  | "Scan later";

export type RuleMessage = {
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

export type SenderScoreResult = {
  senderTrustScore: number;
  senderTrustLabel: "trusted" | "verify" | "risky";
  senderTrustReason: string;
  isFreeEmail: boolean;
  isTrustedProvider: boolean;
  isOwnEmail: boolean;
  isNoReply: boolean;
  replyToMismatch: boolean;
};

export type CategoryResult = {
  category: MailodiCategory;
  confidence: number;
  scoreBoost: number;
  reason: string;
  matchedTerms: string[];
};

export type DeadlineResult = {
  hasDeadline: boolean;
  dueDate: Date | null;
  phrase: string | null;
  urgency: "today" | "tomorrow" | "soon" | "dated" | "none";
  scoreBoost: number;
  confidence: number;
};

export type CommitmentRuleResult = {
  hasCommitment: boolean;
  kind: "user_owes" | "waiting_on_other" | null;
  title: string | null;
  confidence: number;
  scoreBoost: number;
  reason: string | null;
};

export type ScamRiskResult = {
  riskScore: number;
  riskLabel: "low" | "medium" | "high";
  reasons: string[];
  shouldVerifySender: boolean;
};

export type ReplyBlockingResult = {
  shouldBlockReply: boolean;
  reason: string | null;
};

export type PriorityV0Result = {
  priorityScore: number;
  priorityLabel: PriorityLabel;
  priorityReason: string;
  suggestedAction: SuggestedAction;
  confidenceScore: number;
  category: MailodiCategory;
  deadline: DeadlineResult;
  commitment: CommitmentRuleResult;
  scamRisk: ScamRiskResult;
  sender: SenderScoreResult;
  replyBlocking: ReplyBlockingResult;
};