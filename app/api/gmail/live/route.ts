import { isGmailReconnectRequiredError, syncGmailConnection } from "@/lib/gmail-sync";
import { getInboxConnection, markInboxNeedsReconnect } from "@/lib/inboxes";
import { enforceRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getCurrentMailodiUser } from "@/lib/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return Response.json({ ok: false, reason: "not-authenticated" }, { status: 401 });
  }

  const rateLimit = await enforceRateLimit({
    request,
    scope: "gmail-live",
    userId: user.id,
    limit: 6,
    windowSeconds: 60 * 60,
  });

  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit, "Live Gmail checks are temporarily limited. Dashboard DB polling can continue.");
  }

  const connection = await getInboxConnection(user.id);

  if (!connection || connection.status !== "connected") {
    return Response.json({ ok: false, reason: "gmail-not-connected" }, { status: 409 });
  }

  try {
    const result = await syncGmailConnection({ user, connection });

    return Response.json({
      ok: true,
      checkedCount: result.checkedCount,
      savedCount: result.savedCount,
      newMessageCount: result.newMessageCount,
      notificationCount: result.notificationCount ?? 0,
      limitReached: result.limitReached,
    });
  } catch (error) {
    if (isGmailReconnectRequiredError(error)) {
      const latestConnection = await getInboxConnection(user.id);

      if (latestConnection) {
        await markInboxNeedsReconnect(latestConnection.id);
      }

      return Response.json(
        { ok: false, reason: "gmail-needs-reconnect", message: "Reconnect Gmail and approve the requested permissions to resume syncing." },
        { status: 409 },
      );
    }

    const message = error instanceof Error ? error.message : "Live Gmail sync failed.";
    return Response.json({ ok: false, reason: message }, { status: 500 });
  }
}
