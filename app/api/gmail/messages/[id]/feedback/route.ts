import { NextResponse } from "next/server";
import { recordMessageFeedback, type MessageFeedbackType } from "@/lib/message-feedback";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getCurrentMailodiUser } from "@/lib/users";

function normalizeFeedback(value: FormDataEntryValue | null): MessageFeedbackType | null {
  if (
    value === "correct" ||
    value === "too_high" ||
    value === "too_low" ||
    value === "not_important" ||
    value === "risky_sender"
  ) {
    return value;
  }

  return null;
}

function normalizeRedirect(value: FormDataEntryValue | null) {
  if (typeof value === "string" && value.startsWith("/dashboard")) {
    return value;
  }

  return "/dashboard?view=priorities#priorities";
}

function appendFeedbackParam(path: string, messageId: number, feedbackType: MessageFeedbackType) {
  const [basePath] = path.split("#");
  const separator = basePath.includes("?") ? "&" : "?";
  const nextPath = `${basePath}${separator}state=feedback&feedbackId=${messageId}&feedback=${feedbackType}`;

  return `${nextPath}#message-${messageId}`;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  const rateLimit = await enforceRateLimit({
    request,
    scope: "message-feedback",
    userId: user.id,
    limit: 120,
    windowSeconds: 60 * 60,
  });

  if (!rateLimit.allowed) {
    return NextResponse.redirect(new URL("/dashboard?view=priorities&state=rate-limited#priorities", request.url));
  }

  const { id } = await params;
  const messageId = Number.parseInt(id, 10);

  if (!Number.isFinite(messageId)) {
    return NextResponse.redirect(new URL("/dashboard?view=priorities&state=invalid#priorities", request.url));
  }

  const formData = await request.formData();
  const feedbackType = normalizeFeedback(formData.get("feedback"));
  const redirectTo = normalizeRedirect(formData.get("redirectTo"));

  if (!feedbackType) {
    return NextResponse.redirect(new URL("/dashboard?view=priorities&state=invalid-feedback#priorities", request.url));
  }

  const feedback = await recordMessageFeedback({ userId: user.id, messageId, feedbackType });

  if (!feedback) {
    return NextResponse.redirect(new URL("/dashboard?view=priorities&state=missing#priorities", request.url));
  }

  return NextResponse.redirect(new URL(appendFeedbackParam(redirectTo, messageId, feedbackType), request.url));
}
