import { NextResponse } from "next/server";
import {
  applySubscriptionPatch,
  insertBillingEvent,
  mapRazorpayEventToSubscriptionPatch,
  redactRazorpayEvent,
  verifyRazorpayWebhookSignature,
} from "@/lib/razorpay";

export const runtime = "nodejs";

type RazorpayWebhookPayload = {
  event?: string;
  payload?: {
    subscription?: { entity?: { notes?: Record<string, string | number | null | undefined> | null } };
    payment?: { entity?: { notes?: Record<string, string | number | null | undefined> | null } };
  };
};

function readUserId(payload: RazorpayWebhookPayload) {
  const raw = payload.payload?.subscription?.entity?.notes?.mailodi_user_id ?? payload.payload?.payment?.entity?.notes?.mailodi_user_id;
  const parsed = typeof raw === "number" ? raw : typeof raw === "string" ? Number.parseInt(raw, 10) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");
  const eventId = request.headers.get("x-razorpay-event-id");

  if (!eventId) {
    return NextResponse.json({ ok: false, reason: "missing-event-id" }, { status: 400 });
  }

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ ok: false, reason: "invalid-signature" }, { status: 401 });
  }

  let payload: RazorpayWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return NextResponse.json({ ok: false, reason: "invalid-json" }, { status: 400 });
  }

  const eventType = payload.event ?? "unknown";
  const redactedPayload = redactRazorpayEvent(payload);
  const userId = readUserId(payload);
  const inserted = await insertBillingEvent({ eventId, eventType, payload: redactedPayload, userId });

  if (!inserted) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  try {
    const patch = mapRazorpayEventToSubscriptionPatch(payload);
    if (patch) {
      await applySubscriptionPatch(patch);
    }
  } catch (error) {
    await insertBillingEvent({
      eventId: `${eventId}:processing-error`,
      eventType: `${eventType}.processing_error`,
      payload: redactedPayload,
      userId,
      processingStatus: "failed",
      errorMessage: error instanceof Error ? error.message : "Unknown Razorpay webhook processing error",
    });
    throw error;
  }

  return NextResponse.json({ ok: true });
}
