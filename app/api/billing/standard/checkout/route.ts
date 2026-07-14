import { NextResponse } from "next/server";
import { getUserEntitlements } from "@/lib/billing";
import { enforceRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { buildStandardCheckoutData } from "@/lib/razorpay";
import { getCurrentMailodiUser } from "@/lib/users";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return NextResponse.json({ ok: false, reason: "unauthenticated" }, { status: 401 });
  }

  const rateLimit = await enforceRateLimit({
    request,
    scope: "billing-checkout",
    userId: user.id,
    limit: 8,
    windowSeconds: 60 * 60,
  });

  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit, "Checkout was started too many times. Please wait and try again.");
  }

  const entitlements = await getUserEntitlements(user.id);

  if (entitlements.source === "admin_override") {
    return NextResponse.json({ ok: false, reason: "admin-override", message: "Your account already has Standard through an admin entitlement." }, { status: 409 });
  }

  if (entitlements.plan === "standard" && entitlements.source === "subscription") {
    return NextResponse.json({ ok: false, reason: "already-standard", message: "Your Standard subscription is already active or processing." }, { status: 409 });
  }

  const fullName = [user.first_name, user.last_name].filter(Boolean).join(" ").trim() || user.email;
  const checkout = await buildStandardCheckoutData({ userId: user.id, email: user.email, name: fullName });

  return NextResponse.json({ ok: true, checkout });
}
