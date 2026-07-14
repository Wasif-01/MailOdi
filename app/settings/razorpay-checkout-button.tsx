"use client";

import { useState } from "react";

type RazorpayCheckoutResponse = {
  ok: boolean;
  checkout?: {
    keyId: string;
    subscriptionId: string;
    name: string;
    email: string;
    description: string;
    testMode: true;
  };
  error?: string;
  message?: string;
  reason?: string;
};

type RazorpayCheckoutOptions = {
  key: string;
  subscription_id: string;
  name: string;
  description: string;
  prefill: { email: string };
  theme: { color: string };
  handler: () => void;
  modal: { ondismiss: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => { open: () => void };
  }
}

function loadRazorpayCheckout() {
  return new Promise<void>((resolve, reject) => {
    if (window.Razorpay) {
      resolve();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Could not load Razorpay Checkout.")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load Razorpay Checkout."));
    document.body.appendChild(script);
  });
}

export function RazorpayStandardCheckoutButton() {
  const [state, setState] = useState<"idle" | "loading" | "processing" | "error">("idle");
  const [message, setMessage] = useState("Standard access starts only after Razorpay sends a verified webhook.");

  async function startCheckout() {
    setState("loading");
    setMessage("Opening Razorpay Test Mode checkout...");

    try {
      const response = await fetch("/api/billing/standard/checkout", { method: "POST" });
      const contentType = response.headers.get("content-type") ?? "";
      const data = contentType.includes("application/json")
        ? ((await response.json().catch(() => null)) as RazorpayCheckoutResponse | null)
        : null;

      if (!response.ok || !data?.ok || !data.checkout) {
        throw new Error(data?.error ?? data?.message ?? `Could not start checkout. Server returned ${response.status}.`);
      }

      await loadRazorpayCheckout();

      if (!window.Razorpay) {
        throw new Error("Razorpay Checkout did not load.");
      }

      const checkout = data.checkout;
      const razorpay = new window.Razorpay({
        key: checkout.keyId,
        subscription_id: checkout.subscriptionId,
        name: checkout.name,
        description: checkout.description,
        prefill: { email: checkout.email },
        theme: { color: "#f36b21" },
        handler: () => {
          setState("processing");
          setMessage("Payment received in Test Mode. Waiting for webhook confirmation before Standard activates.");
          window.location.href = "/settings?billing=processing#plan";
        },
        modal: {
          ondismiss: () => {
            setState("idle");
            setMessage("Checkout closed. No plan change happens until a verified webhook is received.");
          },
        },
      });

      razorpay.open();
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Could not start Razorpay checkout.");
    }
  }

  return (
    <div className="billingCheckoutBox">
      <button type="button" className="connectButton" onClick={startCheckout} disabled={state === "loading" || state === "processing"}>
        {state === "loading" ? "Opening checkout..." : state === "processing" ? "Payment processing" : "Upgrade to Standard - Test Mode"}
      </button>
      <small>{message}</small>
    </div>
  );
}
