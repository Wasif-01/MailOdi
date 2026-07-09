import { ThrowTestErrorButton } from "./throw-test-error-button";

export default function SentryTestPage() {
  return (
    <main
      style={{
        alignItems: "center",
        background: "#f6f4ef",
        display: "flex",
        minHeight: "100vh",
        justifyContent: "center",
        padding: "24px",
      }}
    >
      <ThrowTestErrorButton />
    </main>
  );
}
