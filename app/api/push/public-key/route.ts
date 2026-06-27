import { getWebPushPublicKey } from "@/lib/push-notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const publicKey = getWebPushPublicKey();

  if (!publicKey) {
    return Response.json({ error: "WEB_PUSH_PUBLIC_KEY is not configured." }, { status: 503 });
  }

  return Response.json({ publicKey });
}
