import { deleteUserData } from "@/lib/privacy";
import { enforceRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getCurrentMailodiUser } from "@/lib/users";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  const rateLimit = await enforceRateLimit({
    request,
    scope: "privacy-delete",
    userId: user.id,
    limit: 2,
    windowSeconds: 60 * 60,
  });

  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit, "Data deletion was requested too many times. Please wait and try again.");
  }

  await deleteUserData(user);

  return NextResponse.redirect(new URL("/?account=deleted", request.url));
}
