"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

type ConfirmSubmitButtonProps = {
  className?: string;
  confirmMessage: string;
  children: ReactNode;
  pendingText?: string;
};

export function ConfirmSubmitButton({ className, confirmMessage, children, pendingText = "Working…" }: ConfirmSubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      aria-busy={pending}
      onClick={(event) => {
        if (!window.confirm(confirmMessage)) {
          event.preventDefault();
        }
      }}
    >
      <span className="pendingButtonContent">{pending ? pendingText : children}</span>
      <span className="mailodiSpinner actionSpinner" aria-hidden="true" />
      <span className="srOnly" aria-live="polite">{pending ? pendingText : ""}</span>
    </button>
  );
}
