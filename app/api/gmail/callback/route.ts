import { encryptSecret } from "@/lib/crypto";
import { syncGmailConnection } from "@/lib/gmail-sync";
import { markInboxConnectionConnected } from "@/lib/inboxes";
import { getCurrentMailodiUser } from "@/lib/users";
import { NextResponse } from "next/server";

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

  if (!user) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  if (error) {
    return NextResponse.redirect(new URL(`/dashboard?gmail=error&reason=${encodeURIComponent(error)}`, request.url));
  }

  if (!code) {
    return NextResponse.redirect(new URL("/dashboard?gmail=missing-code", request.url));
  }

  try {
    const tokens = await exchangeCodeForTokens(code, request);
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
      scopes: tokens.scope?.split(" ") ?? [],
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


