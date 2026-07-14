import { NextResponse } from "next/server";
import { getUserEntitlements } from "@/lib/billing";
import { enforceRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { buildStandardCheckoutData } from "@/lib/razorpay";
import { getCurrentMailodiUser } from "@/lib/users";

export const runtime = "nodejs";

function getSafeCheckoutError(error: unknown) {
  const rawMessage = error instanceof Error ? error.message : "Could not start Razorpay checkout.";

  if (rawMessage.includes("RAZORPAY_")) {
    return "Razorpay Test Mode is not fully configured. Please check the server environment variables.";
  }

  if (rawMessage.includes("BAD_REQUEST_ERROR") || rawMessage.includes("invalid") || rawMessage.includes("could not be found")) {
    return "Razorpay could not create the Test Mode subscription. Check that the Test Mode key pair and Standard Plan ID belong to the same Razorpay account.";
  }

  return "Could not start Razorpay checkout. Please try again or contact support@mailodi.com.";
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentMailodiUser();

    if (!user) {
      return NextResponse.json({ ok: false, error: "Please sign in before starting checkout.", reason: "unauthenticated" }, { status: 401 });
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
      return NextResponse.json({ ok: false, error: "Your account already has Standard through an admin entitlement.", reason: "admin-override" }, { status: 409 });
    }

    if (entitlements.plan === "standard" && entitlements.source === "subscription") {
      return NextResponse.json({ ok: false, error: "Your Standard subscription is already active or processing.", reason: "already-standard" }, { status: 409 });
    }

    const fullName = [user.first_name, user.last_name].filter(Boolean).join(" ").trim() || user.email;
    const checkout = await buildStandardCheckoutData({ userId: user.id, email: user.email, name: fullName });

    return NextResponse.json({ ok: true, checkout });
  } catch (error) {
    console.error("Razorpay checkout failed", error);
    return NextResponse.json({ ok: false, error: getSafeCheckoutError(error), reason: "checkout-failed" }, { status: 502 });
  }
}
