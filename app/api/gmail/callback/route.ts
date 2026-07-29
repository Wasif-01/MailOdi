import { encryptSecret } from "@/lib/crypto";
import { GMAIL_OAUTH_STATE_COOKIE, isValidGmailOAuthState } from "@/lib/gmail-oauth-state";
import { isGmailReconnectRequiredError, syncGmailConnection } from "@/lib/gmail-sync";
import { getInboxConnection, markInboxConnectionConnected, markInboxNeedsReconnect } from "@/lib/inboxes";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getCurrentMailodiUser } from "@/lib/users";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

type GoogleTokenResponse = {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
  id_token?: string;
  error?: string;
  error_description?: string;
};

type GoogleUserInfo = {
  email?: string;
};
const GMAIL_READONLY_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";

function getGrantedScopes(scope: string | undefined) {
  return (scope ?? "")
    .split(" ")
    .map((value) => value.trim())
    .filter(Boolean);
}

function hasGmailReadonlyScope(scopes: string[]) {
  return scopes.includes(GMAIL_READONLY_SCOPE);
}

function hasGmailSendScope(scopes: string[]) {
  return scopes.includes(GMAIL_SEND_SCOPE);
}

async function markUserGmailNeedsReconnect(userId: number) {
  const connection = await getInboxConnection(userId);

  if (connection) {
    await markInboxNeedsReconnect(connection.id);
  }
}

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

async function exchangeCodeForTokens(code: string, request: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = getRedirectUri(request);

  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth credentials are not configured.");
  }

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  const data = (await response.json()) as GoogleTokenResponse;

  if (!response.ok || data.error || !data.access_token) {
    throw new Error(data.error_description ?? data.error ?? "Google token exchange failed.");
  }

  return data;
}

async function getGoogleAccountEmail(accessToken: string) {
  const response = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as GoogleUserInfo;
  return data.email ?? null;
}

export async function GET(request: Request) {
  const user = await getCurrentMailodiUser();
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");
  const state = url.searchParams.get("state");
  const cookieStore = await cookies();

  if (!user) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  const rateLimit = await enforceRateLimit({
    request,
    scope: "gmail-callback",
    userId: user.id,
    limit: 10,
    windowSeconds: 60 * 10,
  });

  if (!rateLimit.allowed) {
    return NextResponse.redirect(new URL("/dashboard?gmail=rate-limited", request.url));
  }

  if (!isValidGmailOAuthState(state, cookieStore.get(GMAIL_OAUTH_STATE_COOKIE)?.value)) {
    return NextResponse.redirect(new URL("/dashboard?gmail=invalid-oauth-state", request.url));
  }
  cookieStore.delete(GMAIL_OAUTH_STATE_COOKIE);

  if (error) {
    const reason = error === "access_denied" ? "Gmail reconnect was cancelled." : "Google could not complete Gmail authorization.";
    return NextResponse.redirect(new URL(`/dashboard?gmail=error&reason=${encodeURIComponent(reason)}`, request.url));
  }

  if (!code) {
    return NextResponse.redirect(new URL("/dashboard?gmail=missing-code", request.url));
  }

  try {
    const tokens = await exchangeCodeForTokens(code, request);
    const grantedScopes = getGrantedScopes(tokens.scope);

    if (!hasGmailReadonlyScope(grantedScopes) || !hasGmailSendScope(grantedScopes)) {
      await markUserGmailNeedsReconnect(user.id);
      return NextResponse.redirect(
        new URL(
          `/dashboard?gmail=error&reason=${encodeURIComponent("Google did not grant the required Gmail permissions. Reconnect Gmail and approve read and send access.")}`,
          request.url,
        ),
      );
    }

    const providerAccountEmail = ((await getGoogleAccountEmail(tokens.access_token!)) ?? user.email).toLowerCase();

    if (providerAccountEmail !== user.email.toLowerCase()) {
      return NextResponse.redirect(
        new URL(
          `/dashboard?gmail=error&reason=${encodeURIComponent("Please connect the same Gmail you used to sign in.")}`,
          request.url,
        ),
      );
    }

    const tokenExpiresAt = tokens.expires_in
      ? new Date(Date.now() + tokens.expires_in * 1000)
      : null;

    const connection = await markInboxConnectionConnected({
      userId: user.id,
      providerAccountEmail,
      scopes: grantedScopes,
      accessTokenEncrypted: encryptSecret(tokens.access_token!),
      refreshTokenEncrypted: tokens.refresh_token ? encryptSecret(tokens.refresh_token) : null,
      tokenExpiresAt,
    });

    try {
      const syncResult = await syncGmailConnection({ user, connection });
      return NextResponse.redirect(
        new URL(
          `/dashboard?gmail=connected-synced&count=${syncResult.savedCount}&new=${syncResult.newMessageCount}`,
          request.url,
        ),
      );
    } catch (syncError) {
      const syncMessage = syncError instanceof Error ? syncError.message : "Initial Gmail sync failed.";

      if (isGmailReconnectRequiredError(syncError)) {
        await markInboxNeedsReconnect(connection.id);
        return NextResponse.redirect(
          new URL(`/dashboard?gmail=error&reason=${encodeURIComponent("Gmail permission is incomplete. Reconnect Gmail and approve the requested Gmail permissions.")}`, request.url),
        );
      }

      return NextResponse.redirect(
        new URL(`/dashboard?gmail=connected-sync-error&reason=${encodeURIComponent(syncMessage)}`, request.url),
      );
    }
  } catch (callbackError) {
    const message = callbackError instanceof Error ? callbackError.message : "Gmail callback failed.";
    return NextResponse.redirect(
      new URL(`/dashboard?gmail=error&reason=${encodeURIComponent(message)}`, request.url),
    );
  }
}
