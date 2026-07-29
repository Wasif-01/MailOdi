import { isGmailReconnectRequiredError } from "@/lib/gmail-sync";
import { renewGmailWatchForConnection } from "@/lib/gmail-watch";
import { getInboxConnection, markInboxNeedsReconnect } from "@/lib/inboxes";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getCurrentMailodiUser } from "@/lib/users";
import { NextResponse } from "next/server";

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

  const rateLimit = await enforceRateLimit({
    request,
    scope: "gmail-watch",
    userId: user.id,
    limit: 6,
    windowSeconds: 60 * 60,
  });

  if (!rateLimit.allowed) {
    return redirectToDashboard(request, "rate-limited", "Please wait before renewing background watch again.");
  }

  if (!process.env.GOOGLE_PUBSUB_TOPIC) {
    return redirectToDashboard(request, "watch-missing-topic");
  }

  try {
    const connection = await getInboxConnection(user.id);

    if (!connection || connection.status !== "connected") {
      return redirectToDashboard(request, "watch-not-connected");
    }

    await renewGmailWatchForConnection(connection);

    return redirectToDashboard(request, "watch-started");
  } catch (error) {
    if (isGmailReconnectRequiredError(error)) {
      const connection = await getInboxConnection(user.id);

      if (connection) {
        await markInboxNeedsReconnect(connection.id);
      }

      return redirectToDashboard(request, "needs-reconnect", "Reconnect Gmail and approve the requested permissions before renewing background watch.");
    }

    const message = error instanceof Error ? error.message : "Gmail watch setup failed.";
    return redirectToDashboard(request, "error", message);
  }
}
