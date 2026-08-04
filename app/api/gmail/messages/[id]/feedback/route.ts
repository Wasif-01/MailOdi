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

function wantsJson(request: Request) {
  return request.headers.get("accept")?.includes("application/json") ?? false;
}

function mutationResponse(request: Request, path: string, status: number, error?: string) {
  if (wantsJson(request)) {
    return NextResponse.json(error ? { error } : { ok: true, redirectTo: path }, { status });
  }

  return NextResponse.redirect(new URL(path, request.url));
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return mutationResponse(request, "/sign-in", 401, "Sign in again to save priority feedback.");
  }

  const rateLimit = await enforceRateLimit({
    request,
    scope: "message-feedback",
    userId: user.id,
    limit: 120,
    windowSeconds: 60 * 60,
  });

  if (!rateLimit.allowed) {
    return mutationResponse(request, "/dashboard?view=priorities&state=rate-limited#priorities", 429, "Too many requests. Wait a moment and try again.");
  }

  const { id } = await params;
  const messageId = Number.parseInt(id, 10);

  if (!Number.isFinite(messageId)) {
    return mutationResponse(request, "/dashboard?view=priorities&state=invalid#priorities", 400, "Priority feedback could not be saved.");
  }

  const formData = await request.formData();
  const feedbackType = normalizeFeedback(formData.get("feedback"));
  const redirectTo = normalizeRedirect(formData.get("redirectTo"));

  if (!feedbackType) {
    return mutationResponse(request, "/dashboard?view=priorities&state=invalid-feedback#priorities", 400, "Choose valid priority feedback.");
  }

  const feedback = await recordMessageFeedback({ userId: user.id, messageId, feedbackType });

  if (!feedback) {
    return mutationResponse(request, "/dashboard?view=priorities&state=missing#priorities", 404, "This email could not be found.");
  }

  return mutationResponse(request, appendFeedbackParam(redirectTo, messageId, feedbackType), 200);
}
