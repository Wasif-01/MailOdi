import { isGmailReconnectRequiredError, syncGmailConnection } from "@/lib/gmail-sync";
import { getInboxConnection, markInboxNeedsReconnect } from "@/lib/inboxes";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getCurrentMailodiUser } from "@/lib/users";
import { NextResponse } from "next/server";

function redirectWithReason(request: Request, gmail: string, reason?: string) {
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
    scope: "gmail-sync",
    userId: user.id,
    limit: 8,
    windowSeconds: 60 * 60,
  });

  if (!rateLimit.allowed) {
    return redirectWithReason(request, "rate-limited", "Please wait before syncing Gmail again.");
  }

  try {
    const connection = await getInboxConnection(user.id);

    if (!connection || connection.status !== "connected") {
      return NextResponse.redirect(new URL("/dashboard?gmail=sync-not-connected", request.url));
    }

    const result = await syncGmailConnection({ user, connection });

    if (result.limitReached) {
      return NextResponse.redirect(new URL("/dashboard?gmail=limit-reached", request.url));
    }

    return NextResponse.redirect(
      new URL(`/dashboard?gmail=synced&count=${result.savedCount}&new=${result.newMessageCount}`, request.url),
    );
  } catch (error) {
    if (isGmailReconnectRequiredError(error)) {
      const connection = await getInboxConnection(user.id);

      if (connection) {
        await markInboxNeedsReconnect(connection.id);
      }

      return redirectWithReason(request, "needs-reconnect", "Reconnect Gmail and approve the requested permissions to resume syncing.");
    }

    const message = error instanceof Error ? error.message : "Gmail sync failed.";
    return NextResponse.redirect(
      new URL(`/dashboard?gmail=error&reason=${encodeURIComponent(message)}`, request.url),
    );
  }
}
