import { redirect } from "next/navigation";
import { NextRequest } from "next/server";
import { updateCommitmentStatus, type CommitmentStatus } from "@/lib/commitments";
import { getCurrentMailodiUser } from "@/lib/users";

const allowedStatuses = new Set<CommitmentStatus>(["open", "waiting", "completed", "dismissed"]);

function getSafeRedirect(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value.startsWith("/")) {
    return "/commitments";
  }

  return value;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    redirect("/sign-in");
  }

  const { id } = await params;
  const commitmentId = Number.parseInt(id, 10);
  const formData = await request.formData();
  const status = formData.get("status");
  const redirectTo = getSafeRedirect(formData.get("redirectTo"));

  if (!Number.isFinite(commitmentId) || typeof status !== "string" || !allowedStatuses.has(status as CommitmentStatus)) {
    redirect(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}commitment=invalid`);
  }

  const commitment = await updateCommitmentStatus(user.id, commitmentId, status as CommitmentStatus);

  if (!commitment) {
    redirect(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}commitment=missing`);
  }

  redirect(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}commitment=${status}`);
}

