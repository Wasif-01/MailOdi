"use client";

import { FormEvent, useState } from "react";

type Status = "idle" | "loading" | "success" | "duplicate" | "error";

export default function WaitlistForm() {
  const [email, setEmail] = useState("");
  const [savedEmail, setSavedEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextEmail = email.trim();
    if (!nextEmail) return;

    setStatus("loading");
    setMessage("");

    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: nextEmail }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Something went wrong.");
      }

      setSavedEmail(data.email ?? nextEmail);
      setStatus(data.duplicate ? "duplicate" : "success");
      setEmail("");
    } catch (error) {
      setStatus("error");
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not join the waitlist. Please try again.",
      );
    }
  }

  if (status === "success" || status === "duplicate") {
    return (
      <div className="ctaSuccess" role="status">
        {status === "duplicate"
          ? `${savedEmail} is already on the list.`
          : `You are on the list. We will send early access details to ${savedEmail}.`}
      </div>
    );
  }

  return (
    <form className="ctaForm" onSubmit={handleSubmit}>
      <input
        type="email"
        placeholder="your@email.com"
        aria-label="Email address"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        disabled={status === "loading"}
        required
      />
      <button type="submit" disabled={status === "loading"}>
        {status === "loading" ? "Joining..." : "Get Early Access"}
      </button>
      {status === "error" ? <p className="ctaError">{message}</p> : null}
    </form>
  );
}
