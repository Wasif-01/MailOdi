import Link from "next/link";
import { ComposeWorkspace } from "@/app/dashboard/compose-workspace";
import { createDailyDigest } from "@/lib/digest";
import { getCommitmentSummary } from "@/lib/commitments";
import { hasGmailSendScope } from "@/lib/gmail-send";
import { getCachedRecentGmailMessages } from "@/lib/gmail-messages";
import { getInboxConnection } from "@/lib/inboxes";
import { getCurrentMailodiUser, getPlanLabel } from "@/lib/users";
import { CommitmentWorkspace } from "./commitment-workspace";

type SearchParams = Promise<{ commitment?: string; view?: string }>;

function getCommitmentNotice(status?: string) {
  if (status === "created") return "Commitment added.";
  if (status === "updated") return "Commitment updated.";
  if (status === "completed") return "Commitment marked complete.";
  if (status === "dismissed") return "Commitment removed from your active list.";
  if (status === "open" || status === "waiting") return "Commitment restored.";
  if (status === "missing") return "That commitment was not found for your account.";
  if (status === "invalid") return "That commitment needs a title and valid type.";
  if (status === "rate-limited") return "Too many commitment changes. Please wait a moment.";
  return null;
}

export default async function CommitmentsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const user = await getCurrentMailodiUser();

  if (!user) {
    return (
      <main className="settingsPage"><section className="settingsShell"><div className="settingsHeader"><div><p className="dashboardEyebrow">Commitments</p><h1>Sign in to see commitments.</h1></div><Link className="settingsButton" href="/sign-in">Sign in</Link></div></section></main>
    );
  }

  const [summary, inboxConnection, recentMessages] = await Promise.all([
    getCommitmentSummary(user.id),
    getInboxConnection(user.id),
    getCachedRecentGmailMessages(user.id, 10, "active"),
  ]);
  const gmailStatus = inboxConnection?.status ?? "not_connected";
  const gmailCanSend = gmailStatus === "connected" && hasGmailSendScope(inboxConnection?.scopes);
  const gmailActionHref = gmailStatus === "connected" ? "/api/gmail/sync" : "/api/gmail/connect";
  const gmailActionLabel = gmailStatus === "connected" ? "Check new Gmail" : gmailStatus === "needs_reconnect" ? "Reconnect Gmail" : "Connect Gmail";
  const composeFromName = [user.first_name, user.last_name].filter(Boolean).join(" ");
  const composeFromEmail = inboxConnection?.provider_account_email ?? user.email;
  const priorityCount = recentMessages.filter((message) => (message.priority_score ?? 0) >= 55).length;
  const followUpCount = createDailyDigest(recentMessages).followUpCount;

  return (
    <ComposeWorkspace fromName={composeFromName} fromEmail={composeFromEmail} canSend={gmailCanSend}>
      <CommitmentWorkspace
        summary={summary}
        notice={getCommitmentNotice(params.commitment)}
        showArchive={params.view === "archive"}
        priorityCount={priorityCount}
        followUpCount={followUpCount}
        gmailStatus={gmailStatus}
        gmailCanSend={gmailCanSend}
        gmailActionHref={gmailActionHref}
        gmailActionLabel={gmailActionLabel}
        planLabel={`${getPlanLabel(user.plan)} Plan`}
      />
    </ComposeWorkspace>
  );
}
