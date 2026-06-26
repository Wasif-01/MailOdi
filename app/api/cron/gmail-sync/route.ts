import { syncGmailConnection } from "@/lib/gmail-sync";
import { listConnectedInboxConnections } from "@/lib/inboxes";
import { NextResponse } from "next/server";

type CronSyncResult = {
  connectionId: number;
  userId: number;
  checkedCount: number;
  savedCount: number;
  newMessageCount: number;
  limitReached: boolean;
  ok: boolean;
  error?: string;
};

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const connections = await listConnectedInboxConnections(25);
  const results: CronSyncResult[] = [];

  for (const connection of connections) {
    try {
      const result = await syncGmailConnection({
        user: connection.user,
        connection,
      });

      results.push({
        connectionId: connection.id,
        userId: connection.user.id,
        checkedCount: result.checkedCount,
        savedCount: result.savedCount,
        newMessageCount: result.newMessageCount,
        limitReached: result.limitReached,
        ok: true,
      });
    } catch (error) {
      results.push({
        connectionId: connection.id,
        userId: connection.user.id,
        checkedCount: 0,
        savedCount: 0,
        newMessageCount: 0,
        limitReached: false,
        ok: false,
        error: error instanceof Error ? error.message : "Scheduled Gmail sync failed.",
      });
    }
  }

  return NextResponse.json({
    ok: true,
    processed: results.length,
    newMessages: results.reduce((total, result) => total + result.newMessageCount, 0),
    results,
  });
}
