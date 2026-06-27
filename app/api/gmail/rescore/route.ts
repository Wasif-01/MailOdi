import { rescoreStoredGmailMessages } from "@/lib/gmail-messages";
import { getCurrentMailodiUser } from "@/lib/users";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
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
