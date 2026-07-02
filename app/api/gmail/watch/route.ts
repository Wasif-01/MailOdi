import { renewGmailWatchForConnection } from "@/lib/gmail-watch";
import { getInboxConnection } from "@/lib/inboxes";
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
    const message = error instanceof Error ? error.message : "Gmail watch setup failed.";
    return redirectToDashboard(request, "error", message);
  }
}
