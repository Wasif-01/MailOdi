import { currentUser } from "@clerk/nextjs/server";

export type AdminAccess = {
  allowed: boolean;
  via: "clerk" | "secret" | "none";
  email: string | null;
};

function getAllowedAdminEmails() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export async function getAdminAccess(key?: string | null): Promise<AdminAccess> {
  const clerkUser = await currentUser();
  const primaryEmail = clerkUser?.emailAddresses.find(
    (email) => email.id === clerkUser.primaryEmailAddressId,
  )?.emailAddress ?? clerkUser?.emailAddresses[0]?.emailAddress ?? null;
  const email = primaryEmail?.toLowerCase() ?? null;
  const allowedAdminEmails = getAllowedAdminEmails();

  if (email && allowedAdminEmails.includes(email)) {
    return { allowed: true, via: "clerk", email };
  }

  const adminSecret = process.env.ADMIN_SECRET;

  if (adminSecret && key && key === adminSecret) {
    return { allowed: true, via: "secret", email };
  }

  return { allowed: false, via: "none", email };
}

export function getAdminLink(path: string, access: AdminAccess, key?: string | null) {
  if (access.via === "secret" && key) {
    return `${path}?key=${encodeURIComponent(key)}`;
  }

  return path;
}
