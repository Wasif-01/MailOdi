import { redirect } from "next/navigation";
import { NextRequest } from "next/server";
import { createManualCommitment, parseCommitmentDueDate, type CommitmentKind } from "@/lib/commitments";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getCurrentMailodiUser } from "@/lib/users";

const allowedKinds = new Set<CommitmentKind>(["user_owes", "waiting_on_other"]);

function getSafeRedirect(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value.startsWith("/")) {
    return "/commitments";
  }

  return value;
}

export async function POST(request: NextRequest) {
  const user = await getCurrentMailodiUser();

  if (!user) {
    redirect("/sign-in");
  }

  const rateLimit = await enforceRateLimit({
    request,
    scope: "commitment-create",
    userId: user.id,
    limit: 60,
    windowSeconds: 60 * 60,
  });

  const formData = await request.formData();
  const redirectTo = getSafeRedirect(formData.get("redirectTo"));

  if (!rateLimit.allowed) {
    redirect(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}commitment=rate-limited`);
  }

  const title = formData.get("title");
  const kind = formData.get("kind");
  const counterparty = formData.get("counterparty");
  const dueDate = formData.get("dueDate");
  const note = formData.get("note");

  if (typeof title !== "string" || !title.trim() || typeof kind !== "string" || !allowedKinds.has(kind as CommitmentKind)) {
    redirect(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}commitment=invalid`);
  }

  const commitment = await createManualCommitment({
    userId: user.id,
    kind: kind as CommitmentKind,
    title,
    counterparty: typeof counterparty === "string" ? counterparty : null,
    dueDate: typeof dueDate === "string" ? parseCommitmentDueDate(dueDate) : null,
    sourceSnippet: typeof note === "string" ? note : null,
  });

  redirect(`${redirectTo}${redirectTo.includes("?") ? "&" : "?"}commitment=${commitment ? "created" : "invalid"}`);
}