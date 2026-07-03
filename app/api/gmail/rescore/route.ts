import { rescoreStoredGmailMessages } from "@/lib/gmail-messages";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getCurrentMailodiUser } from "@/lib/users";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  const rateLimit = await enforceRateLimit({
    request,
    scope: "gmail-rescore",
    userId: user.id,
    limit: 3,
    windowSeconds: 60 * 60,
  });

  if (!rateLimit.allowed) {
    return NextResponse.redirect(new URL("/dashboard?gmail=rate-limited&reason=Please%20wait%20before%20rescoring%20again", request.url));
  }

  try {
    const count = await rescoreStoredGmailMessages(user, 50);
    return NextResponse.redirect(new URL(`/dashboard?gmail=rescored&count=${count}`, request.url));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Inbox rescore failed.";
    return NextResponse.redirect(
      new URL(`/dashboard?gmail=error&reason=${encodeURIComponent(message)}`, request.url),
    );
  }
}
