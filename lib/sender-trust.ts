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

const freeEmailDomains = new Set([
  "gmail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "proton.me",
  "protonmail.com",
  "icloud.com",
  "aol.com",
  "rediffmail.com",
]);

const distressTerms = [
  "help me",
  "please help",
  "in trouble",
  "trapped",
  "stranded",
  "emergency",
  "danger",
  "unsafe",
];

const riskyTerms = [
  "casino",
  "roulette",
  "bet",
  "winner",
  "claim now",
  "crypto wallet",
  "seed phrase",
  "wire transfer",
  "gift card",
  "bank account",
  "password reset",
  "verify your password",
  "act now",
  "limited time",
  "million dollars",
  "crore",
  "guaranteed job",
  "work for them",
  "too good to be true",
  "send otp",
  "share otp",
  "send code",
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
  "acquisition",
  "cap table",
];

const trustedProviderDomains = [
  "google.com",
  "clerk.dev",
  "clerk.com",
  "github.com",
  "vercel.com",
  "neon.tech",
];

const impersonationNames = [
  "google",
  "gmail",
  "clerk",
  "github",
  "vercel",
  "neon",
  "bank",
  "support",
  "security",
  "admin",
];

function includesAny(text: string, terms: string[]) {
  return terms.some((term) => text.includes(term));
}

function getDomain(email: string | null) {
  const domain = email?.split("@")[1]?.toLowerCase().trim();
  return domain || null;
}

function isTrustedProviderDomain(domain: string | null) {
  return Boolean(domain && trustedProviderDomains.some((trustedDomain) => domain === trustedDomain || domain.endsWith(`.${trustedDomain}`)));
}

function isSameDomain(first: string | null, second: string | null) {
  return Boolean(first && second && first === second);
}

export function assessSenderTrust(input: SenderTrustInput): SenderTrustResult {
  const fromEmail = input.fromEmail?.toLowerCase().trim() ?? null;
  const replyToEmail = input.replyToEmail?.toLowerCase().trim() ?? null;
  const fromDomain = getDomain(fromEmail);
  const replyToDomain = getDomain(replyToEmail);
  const currentUserEmail = input.currentUserEmail.toLowerCase();
  const text = `${input.subject ?? ""} ${input.snippet ?? ""} ${input.fromName ?? ""} ${fromEmail ?? ""}`.toLowerCase();
  const isOwnEmail = Boolean(fromEmail && fromEmail === currentUserEmail);
  const hasSensitiveBusinessTerms = includesAny(text, sensitiveBusinessTerms);
  const hasDistressTerms = includesAny(text, distressTerms);
  const hasRiskyTerms = includesAny(text, riskyTerms);
  const isFreeEmail = Boolean(fromDomain && freeEmailDomains.has(fromDomain));
  const nameLooksOfficial = includesAny(`${input.fromName ?? ""}`.toLowerCase(), impersonationNames);
  const fromTrustedProvider = isTrustedProviderDomain(fromDomain);

  if (!fromEmail || !fromDomain) {
    return {
      senderTrustScore: 30,
      senderTrustLabel: "verify",
      senderTrustReason: "sender identity is incomplete, verify before acting",
    };
  }

  if (replyToDomain && !isSameDomain(fromDomain, replyToDomain) && !isOwnEmail) {
    return {
      senderTrustScore: 20,
      senderTrustLabel: "risky",
      senderTrustReason: "reply-to domain does not match the sender domain",
    };
  }

  if (nameLooksOfficial && !fromTrustedProvider && !isOwnEmail) {
    return {
      senderTrustScore: 20,
      senderTrustLabel: "risky",
      senderTrustReason: "sender name looks official but the domain is not verified",
    };
  }

  if (hasRiskyTerms && !fromTrustedProvider && !isOwnEmail) {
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

  if (fromTrustedProvider) {
    return {
      senderTrustScore: 85,
      senderTrustLabel: "trusted",
      senderTrustReason: "sender domain matches a known trusted provider",
    };
  }

  if (hasDistressTerms && isFreeEmail) {
    return {
      senderTrustScore: 45,
      senderTrustLabel: "verify",
      senderTrustReason: "distress message came from a free email address; verify identity before sending money or sensitive help",
    };
  }

  if (hasDistressTerms) {
    return {
      senderTrustScore: 55,
      senderTrustLabel: "verify",
      senderTrustReason: "distress message needs sender verification before acting",
    };
  }

  if (hasSensitiveBusinessTerms && isFreeEmail) {
    return {
      senderTrustScore: 35,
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

