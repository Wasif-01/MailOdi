import { createSetupRequiredInboxConnection } from "@/lib/inboxes";
import { createGmailOAuthState, GMAIL_OAUTH_STATE_COOKIE } from "@/lib/gmail-oauth-state";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getCurrentMailodiUser } from "@/lib/users";
import { NextResponse } from "next/server";

const GMAIL_SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
  "openid",
  "email",
  "profile",
];

function isLocalhostUrl(value: string) {
  try {
    const url = new URL(value);
    return url.hostname === "localhost" || url.hostname === "127.0.0.1";
  } catch {
    return value.includes("localhost") || value.includes("127.0.0.1");
  }
}

function getBaseUrl(request: Request) {
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL;
  const requestUrl = new URL(request.url);
  const requestBaseUrl = `${requestUrl.protocol}//${requestUrl.host}`;

  if (configuredUrl && (!isLocalhostUrl(configuredUrl) || isLocalhostUrl(requestBaseUrl))) {
    return configuredUrl.replace(/\/$/, "");
  }

  return requestBaseUrl;
}

function getRedirectUri(request: Request) {
  const configuredRedirectUri = process.env.GOOGLE_REDIRECT_URI;
  const fallbackRedirectUri = `${getBaseUrl(request)}/api/gmail/callback`;

  if (configuredRedirectUri && (!isLocalhostUrl(configuredRedirectUri) || isLocalhostUrl(fallbackRedirectUri))) {
    return configuredRedirectUri;
  }

  return fallbackRedirectUri;
}

export async function GET(request: Request) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  const rateLimit = await enforceRateLimit({
    request,
    scope: "gmail-connect",
    userId: user.id,
    limit: 10,
    windowSeconds: 60 * 10,
  });

  if (!rateLimit.allowed) {
    return NextResponse.redirect(new URL("/dashboard?gmail=rate-limited", request.url));
  }

  await createSetupRequiredInboxConnection(user);

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = getRedirectUri(request);

  if (!clientId) {
    return NextResponse.redirect(new URL("/dashboard?gmail=missing-google-client-id", request.url));
  }

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent");
  authUrl.searchParams.set("include_granted_scopes", "true");
  authUrl.searchParams.set("scope", GMAIL_SCOPES.join(" "));
  const oauthState = createGmailOAuthState();
  authUrl.searchParams.set("state", oauthState);

  const response = NextResponse.redirect(authUrl);
  response.cookies.set(GMAIL_OAUTH_STATE_COOKIE, oauthState, {
    httpOnly: true,
    secure: !isLocalhostUrl(request.url),
    sameSite: "lax",
    maxAge: 60 * 10,
    path: "/api/gmail/callback",
  });
  return response;
}
