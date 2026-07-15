import { deleteUserData } from "@/lib/privacy";
import { enforceRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getCurrentMailodiUser } from "@/lib/users";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return Response.json({ ok: false, reason: "not-authenticated" }, { status: 401 });
  }

  const formData = await request.formData().catch(() => null);
  if (formData?.get("confirmation") !== "DELETE") {
    return Response.json({ ok: false, reason: "confirmation-required" }, { status: 400 });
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

  const requestId = await deleteUserData(user);

  return Response.json({ ok: true, deleted: true, requestId }, { headers: { "Cache-Control": "no-store" } });
}
