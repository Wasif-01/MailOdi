import type { CategoryResult, CommitmentRuleResult, PriorityLabel, ReplyBlockingResult, ScamRiskResult, SuggestedAction } from "./types";

export function selectSuggestedAction({
  label,
  category,
  commitment,
  scamRisk,
  replyBlocking,
  isDistressMessage,
  isOwnershipDeal,
}: {
  label: PriorityLabel;
  category: CategoryResult;
  commitment: CommitmentRuleResult;
  scamRisk: ScamRiskResult;
  replyBlocking: ReplyBlockingResult;
  isDistressMessage: boolean;
  isOwnershipDeal: boolean;
}): SuggestedAction {
  if (isDistressMessage) return "Verify and respond";
  if (isOwnershipDeal) return "Review terms";
  if (category.category === "security") return "Check security";
  if (scamRisk.shouldVerifySender && label !== "low") return "Verify sender";
  if (category.category === "health") return "Review health details";
  if (category.category === "student") return "Check deadline";
  if (category.category === "finance") return "Review payment";
  if (commitment.hasCommitment) return "Add commitment";
  if (replyBlocking.shouldBlockReply) return "Ignore for now";
  if (label === "urgent") return "Reply";
  if (label === "follow_up") return "Reply";
  if (label === "watch") return "Scan later";
  return "Ignore for now";
}