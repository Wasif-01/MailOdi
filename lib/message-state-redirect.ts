export function getMessageStateRedirect({
  redirectTo,
  state,
  messageId,
}: {
  redirectTo: string;
  state: "reviewed" | "resolved" | "active";
  messageId: number;
}) {
  const safeRedirect = redirectTo.startsWith("/dashboard") ? redirectTo : "/dashboard?view=priorities#priorities";
  const target = state === "active" && safeRedirect.includes("view=resolved")
    ? `/dashboard#message-${messageId}`
    : safeRedirect;
  const [basePath, fragment] = target.split("#");
  const separator = basePath.includes("?") ? "&" : "?";
  const nextPath = `${basePath}${separator}state=${state}`;

  return fragment ? `${nextPath}#${fragment}` : nextPath;
}
