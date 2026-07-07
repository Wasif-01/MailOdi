import { scoreSender } from "./rules/sender-score";

export type SenderTrustResult = {
  senderTrustScore: number;
  senderTrustLabel: "trusted" | "verify" | "risky";
  senderTrustReason: string;
};

type SenderTrustInput = {
  fromEmail: string | null;
  replyToEmail?: string | null;
  fromName: string | null;
  subject: string | null;
  snippet: string | null;
  currentUserEmail: string;
};

export function assessSenderTrust(input: SenderTrustInput): SenderTrustResult {
  const result = scoreSender({
    subject: input.subject,
    fromEmail: input.fromEmail,
    fromName: input.fromName,
    snippet: input.snippet,
    labelIds: [],
    replyToEmail: input.replyToEmail,
    currentUserEmail: input.currentUserEmail,
  });

  return {
    senderTrustScore: result.senderTrustScore,
    senderTrustLabel: result.senderTrustLabel,
    senderTrustReason: result.senderTrustReason,
  };
}