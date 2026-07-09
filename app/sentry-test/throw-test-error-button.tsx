"use client";

export function ThrowTestErrorButton() {
  return (
    <button
      type="button"
      onClick={() => {
        throw new Error("MailOdi Sentry Test");
      }}
      style={{
        border: "0",
        borderRadius: "999px",
        background: "#0f0f0f",
        color: "#ffffff",
        cursor: "pointer",
        fontSize: "16px",
        fontWeight: 700,
        padding: "14px 22px",
      }}
    >
      Throw Test Error
    </button>
  );
}
