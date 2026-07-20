export function getCommitmentNextAction(kind: string, status: string) {
  if (status === "completed" || status === "dismissed") return null;
  if (status === "waiting" || kind === "waiting_on_other") return "Follow up when appropriate";
  return "Review and mark complete";
}
