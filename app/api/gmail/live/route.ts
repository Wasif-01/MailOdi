import { syncGmailConnection } from "@/lib/gmail-sync";
import { getInboxConnection } from "@/lib/inboxes";
import { getCurrentMailodiUser } from "@/lib/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return Response.json({ ok: false, reason: "not-authenticated" }, { status: 401 });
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
    const message = error instanceof Error ? error.message : "Live Gmail sync failed.";
    return Response.json({ ok: false, reason: message }, { status: 500 });
  }
}
