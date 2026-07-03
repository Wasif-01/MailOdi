import { NextResponse } from "next/server";
import {
  normalizeDigestTime,
  normalizeFocusCategories,
  normalizePrioritySensitivity,
  normalizeTrustedSenders,
  updateUserPreferences,
} from "@/lib/preferences";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getCurrentMailodiUser } from "@/lib/users";

export async function POST(request: Request) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  const rateLimit = await enforceRateLimit({
    request,
    scope: "preferences-update",
    userId: user.id,
    limit: 30,
    windowSeconds: 60 * 60,
  });

  if (!rateLimit.allowed) {
    return NextResponse.redirect(new URL("/settings?preferences=rate-limited#preferences", request.url));
  }

  const formData = await request.formData();
  const dailyDigestTime = normalizeDigestTime(formData.get("dailyDigestTime"));
  const prioritySensitivity = normalizePrioritySensitivity(formData.get("prioritySensitivity"));
  const focusCategories = normalizeFocusCategories(formData.getAll("focusCategories"));
  const trustedSenders = normalizeTrustedSenders(formData.get("trustedSenders"));

  await updateUserPreferences({
    userId: user.id,
    dailyDigestTime,
    prioritySensitivity,
    focusCategories,
    trustedSenders,
  });

  return NextResponse.redirect(new URL("/settings?preferences=saved#preferences", request.url));
}
