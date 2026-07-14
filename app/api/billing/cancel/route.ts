import { NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { enforceRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { cancelRazorpaySubscriptionAtPeriodEnd } from "@/lib/razorpay";
import { getCurrentMailodiUser } from "@/lib/users";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  const rateLimit = await enforceRateLimit({
    request,
    scope: "billing-cancel",
    userId: user.id,
    limit: 4,
    windowSeconds: 60 * 60,
  });

  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit, "Cancellation was requested too many times. Please wait and try again.");
  }

  const sql = getSql();
  const rows = (await sql`
    SELECT provider_subscription_id
    FROM subscriptions
    WHERE user_id = ${user.id}
      AND provider = 'razorpay'
      AND provider_subscription_id IS NOT NULL
      AND status IN ('created', 'authenticated', 'active', 'trialing', 'past_due', 'grace_period')
    ORDER BY updated_at DESC, id DESC
    LIMIT 1
  `) as Array<{ provider_subscription_id: string }>;

  const providerSubscriptionId = rows[0]?.provider_subscription_id;

  if (!providerSubscriptionId) {
    return NextResponse.redirect(new URL("/settings?billing=no-subscription#plan", request.url));
  }

  await cancelRazorpaySubscriptionAtPeriodEnd(providerSubscriptionId);

  return NextResponse.redirect(new URL("/settings?billing=cancel-scheduled#plan", request.url));
}
