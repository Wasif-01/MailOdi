import { NextResponse } from "next/server";
import { markGmailMessageViewed } from "@/lib/gmail-messages";
import { enforceRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getCurrentMailodiUser } from "@/lib/users";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rateLimit = await enforceRateLimit({
    request,
    scope: "message-viewed",
    userId: user.id,
    limit: 240,
    windowSeconds: 60 * 60,
  });

  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit, "Too many message view updates.");
  }

  const { id } = await params;
  if (!/^\d+$/.test(id)) {
    return NextResponse.json({ error: "Invalid message ID" }, { status: 400 });
  }

  const messageId = Number.parseInt(id, 10);

  if (!Number.isSafeInteger(messageId) || messageId < 1) {
    return NextResponse.json({ error: "Invalid message ID" }, { status: 400 });
  }

  const message = await markGmailMessageViewed(user.id, messageId);

  if (!message) {
    return NextResponse.json({ error: "Message not found" }, { status: 404 });
  }

  return NextResponse.json({ viewed: true });
}
