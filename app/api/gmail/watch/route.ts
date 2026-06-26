import { getUsableAccessToken } from "@/lib/gmail-sync";
import { getInboxConnection, updateInboxWatchState } from "@/lib/inboxes";
import { getCurrentMailodiUser } from "@/lib/users";
import { NextResponse } from "next/server";

type GmailWatchResponse = {
  historyId?: string;
  expiration?: string;
  error?: {
    message?: string;
  };
};

function redirectToDashboard(request: Request, gmail: string, reason?: string) {
  const url = new URL("/dashboard", request.url);
  url.searchParams.set("gmail", gmail);

  if (reason) {
    url.searchParams.set("reason", reason);
  }

  return NextResponse.redirect(url);
}

export async function GET(request: Request) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  const topicName = process.env.GOOGLE_PUBSUB_TOPIC;

  if (!topicName) {
    return redirectToDashboard(request, "watch-missing-topic");
  }

  try {
    const connection = await getInboxConnection(user.id);

    if (!connection || connection.status !== "connected") {
      return redirectToDashboard(request, "watch-not-connected");
    }

    const accessToken = await getUsableAccessToken(connection);
    const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/watch", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        topicName,
        labelIds: ["INBOX"],
        labelFilterBehavior: "INCLUDE",
      }),
    });

    const data = (await response.json()) as GmailWatchResponse;

    if (!response.ok || !data.historyId) {
      throw new Error(data.error?.message ?? "Could not start Gmail watch.");
    }

    await updateInboxWatchState({
      connectionId: connection.id,
      historyId: data.historyId,
      expiresAt: data.expiration ? new Date(Number(data.expiration)) : null,
    });

    return redirectToDashboard(request, "watch-started");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gmail watch setup failed.";
    return redirectToDashboard(request, "error", message);
  }
}
