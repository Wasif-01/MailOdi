import { NextResponse } from "next/server";
import { updateGmailMessageState, type GmailMessageStateAction } from "@/lib/gmail-messages";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getCurrentMailodiUser } from "@/lib/users";
import { getMessageStateRedirect } from "@/lib/message-state-redirect";

function normalizeAction(value: FormDataEntryValue | null): GmailMessageStateAction {
  if (value === "resolved" || value === "active") {
    return value;
  }

  return "reviewed";
}

function normalizeRedirect(value: FormDataEntryValue | null) {
  if (typeof value === "string" && value.startsWith("/dashboard")) {
    return value;
  }

  return "/dashboard?view=priorities#priorities";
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
    return mutationResponse(request, "/sign-in", 401, "Sign in again to update this email.");
  }

  const rateLimit = await enforceRateLimit({
    request,
    scope: "message-state",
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
    return mutationResponse(request, "/dashboard?view=priorities&state=invalid#priorities", 400, "This email could not be updated.");
  }

  const formData = await request.formData();
  const action = normalizeAction(formData.get("action"));
  const redirectTo = normalizeRedirect(formData.get("redirectTo"));
  const message = await updateGmailMessageState(user.id, messageId, action);

  if (!message) {
    return mutationResponse(request, "/dashboard?view=priorities&state=missing#priorities", 404, "This email could not be found.");
  }

  return mutationResponse(request, getMessageStateRedirect({ redirectTo, state: action, messageId }), 200);
}
