import { savePushSubscription, type BrowserPushSubscription } from "@/lib/push-notifications";
import { getCurrentMailodiUser } from "@/lib/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isValidSubscription(value: unknown): value is BrowserPushSubscription {
  if (!value || typeof value !== "object") {
    return false;
  }

  const subscription = value as BrowserPushSubscription;
  return Boolean(subscription.endpoint && subscription.keys?.p256dh && subscription.keys?.auth);
}

export async function POST(request: Request) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return Response.json({ error: "Not authenticated." }, { status: 401 });
  }

  let subscription: unknown;

  try {
    subscription = await request.json();
  } catch {
    return Response.json({ error: "Invalid subscription payload." }, { status: 400 });
  }

  if (!isValidSubscription(subscription)) {
    return Response.json({ error: "Invalid push subscription." }, { status: 400 });
  }

  await savePushSubscription({
    userId: user.id,
    subscription,
    userAgent: request.headers.get("user-agent"),
  });

  return Response.json({ ok: true });
}
