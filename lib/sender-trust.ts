export type SenderTrustResult = {
  senderTrustScore: number;
  senderTrustLabel: "trusted" | "verify" | "risky";
  senderTrustReason: string;
};

type SenderTrustInput = {
  fromEmail: string | null;
  fromName: string | null;
  subject: string | null;
  snippet: string | null;
  currentUserEmail: string;
};

const freeEmailDomains = new Set([
  "gmail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "proton.me",
  "protonmail.com",
  "icloud.com",
]);

const riskyTerms = [
  "casino",
  "roulette",
  "bet",
  "winner",
  "claim now",
  "crypto wallet",
  "seed phrase",
  "password",
  "bank account",
  "wire transfer",
];

const sensitiveBusinessTerms = [
  "shares",
  "shareholding",
  "equity",
  "stake",
  "ownership",
  "investor",
  "investors",
  "valuation",
  "partnership",
  "deal",
  "contract",
  "payment",
  "invoice",
];

function includesAny(text: string, terms: string[]) {
  return terms.some((term) => text.includes(term));
}

function getDomain(email: string | null) {
  const domain = email?.split("@")[1]?.toLowerCase().trim();
  return domain || null;
}

function isTrustedProviderDomain(domain: string | null) {
  return Boolean(
    domain &&
      (domain === "google.com" ||
        domain.endsWith(".google.com") ||
        domain === "clerk.dev" ||
        domain.endsWith(".clerk.dev")),
  );
}

export function assessSenderTrust(input: SenderTrustInput): SenderTrustResult {
  const fromEmail = input.fromEmail?.toLowerCase().trim() ?? null;
  const domain = getDomain(fromEmail);
  const text = `${input.subject ?? ""} ${input.snippet ?? ""} ${input.fromName ?? ""} ${fromEmail ?? ""}`.toLowerCase();
  const isOwnEmail = Boolean(fromEmail && fromEmail === input.currentUserEmail.toLowerCase());
  const hasSensitiveBusinessTerms = includesAny(text, sensitiveBusinessTerms);
  const hasRiskyTerms = includesAny(text, riskyTerms);
  const isFreeEmail = Boolean(domain && freeEmailDomains.has(domain));

  if (!fromEmail || !domain) {
    return {
      senderTrustScore: 35,
      senderTrustLabel: "verify",
      senderTrustReason: "sender identity is incomplete, verify before acting",
    };
  }

  if (hasRiskyTerms && !isTrustedProviderDomain(domain)) {
    return {
      senderTrustScore: 15,
      senderTrustLabel: "risky",
      senderTrustReason: "message contains scam-prone language from an unverified sender",
    };
  }

  if (isOwnEmail) {
    return {
      senderTrustScore: 95,
      senderTrustLabel: "trusted",
      senderTrustReason: "sender matches your connected Gmail account",
    };
  }

  if (isTrustedProviderDomain(domain)) {
    return {
      senderTrustScore: 85,
      senderTrustLabel: "trusted",
      senderTrustReason: "sender domain matches a known trusted provider",
    };
  }

  if (hasSensitiveBusinessTerms && isFreeEmail) {
    return {
      senderTrustScore: 40,
      senderTrustLabel: "verify",
      senderTrustReason: "business-sensitive terms came from a free email address",
    };
  }

  if (hasSensitiveBusinessTerms) {
    return {
      senderTrustScore: 55,
      senderTrustLabel: "verify",
      senderTrustReason: "business-sensitive terms need sender verification",
    };
  }

  if (isFreeEmail) {
    return {
      senderTrustScore: 60,
      senderTrustLabel: "verify",
      senderTrustReason: "free email sender, verify if money or business terms are involved",
    };
  }

  return {
    senderTrustScore: 70,
    senderTrustLabel: "trusted",
    senderTrustReason: "sender uses a dedicated domain with no obvious risk signals",
  };
}
