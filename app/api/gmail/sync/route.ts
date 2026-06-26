import { syncGmailConnection } from "@/lib/gmail-sync";
import { getInboxConnection } from "@/lib/inboxes";
import { getCurrentMailodiUser } from "@/lib/users";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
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
    const message = error instanceof Error ? error.message : "Gmail sync failed.";
    return NextResponse.redirect(
      new URL(`/dashboard?gmail=error&reason=${encodeURIComponent(message)}`, request.url),
    );
  }
}
