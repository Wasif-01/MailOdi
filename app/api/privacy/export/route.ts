import { exportUserData } from "@/lib/privacy";
import { enforceRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { getCurrentMailodiUser } from "@/lib/users";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return Response.json({ ok: false, reason: "not-authenticated" }, { status: 401 });
  }

  const rateLimit = await enforceRateLimit({
    request,
    scope: "privacy-export",
    userId: user.id,
    limit: 3,
    windowSeconds: 60 * 60,
  });

  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit, "You can export data again after the rate limit resets.");
  }

  const payload = await exportUserData(user);

  return Response.json(payload, {
    headers: {
      "Content-Disposition": `attachment; filename="mailodi-data-${user.id}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
