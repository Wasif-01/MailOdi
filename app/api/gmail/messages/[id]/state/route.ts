import { NextResponse } from "next/server";
import { updateGmailMessageState, type GmailMessageStateAction } from "@/lib/gmail-messages";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getCurrentMailodiUser } from "@/lib/users";

function normalizeAction(value: FormDataEntryValue | null): GmailMessageStateAction {
  if (value === "resolved" || value === "active") {
    return value;
  }

  return "reviewed";
}

function appendStateParam(path: string, state: GmailMessageStateAction) {
  const [basePath, fragment] = path.split("#");
  const separator = basePath.includes("?") ? "&" : "?";
  const nextPath = `${basePath}${separator}state=${state}`;

  return fragment ? `${nextPath}#${fragment}` : nextPath;
}

function normalizeRedirect(value: FormDataEntryValue | null) {
  if (typeof value === "string" && value.startsWith("/dashboard")) {
    return value;
  }

  return "/dashboard#priorities";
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
    scope: "message-state",
    userId: user.id,
    limit: 120,
    windowSeconds: 60 * 60,
  });

  if (!rateLimit.allowed) {
    return NextResponse.redirect(new URL("/dashboard?state=rate-limited#priorities", request.url));
  }

  const { id } = await params;
  const messageId = Number.parseInt(id, 10);

  if (!Number.isFinite(messageId)) {
    return NextResponse.redirect(new URL("/dashboard?state=invalid#priorities", request.url));
  }

  const formData = await request.formData();
  const action = normalizeAction(formData.get("action"));
  const redirectTo = normalizeRedirect(formData.get("redirectTo"));
  const message = await updateGmailMessageState(user.id, messageId, action);

  if (!message) {
    return NextResponse.redirect(new URL("/dashboard?state=missing#priorities", request.url));
  }

  return NextResponse.redirect(new URL(appendStateParam(redirectTo, action), request.url));
}
