import { NextResponse } from "next/server";
import { decryptSecret } from "@/lib/crypto";
import { disconnectInboxConnection, getInboxConnection, type InboxConnection } from "@/lib/inboxes";
import { getCurrentMailodiUser } from "@/lib/users";

async function revokeGoogleToken(connection: InboxConnection) {
  const encryptedToken = connection.refresh_token_encrypted ?? connection.access_token_encrypted;

  if (!encryptedToken) {
    return;
  }

  try {
    await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: decryptSecret(encryptedToken) }),
    });
  } catch (error) {
    console.error("Google token revoke failed during Gmail disconnect", error);
  }
}

export async function POST(request: Request) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  const connection = await getInboxConnection(user.id);

  if (!connection) {
    return NextResponse.redirect(new URL("/settings?gmail=not-connected#gmail", request.url));
  }

  await revokeGoogleToken(connection);
  await disconnectInboxConnection(user.id);

  return NextResponse.redirect(new URL("/settings?gmail=disconnected#gmail", request.url));
}
