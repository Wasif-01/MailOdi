"use client";

import { useFormStatus } from "react-dom";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export function PendingSubmitButton({
  children,
  pendingText,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  pendingText: string;
}) {
  const { data, pending } = useFormStatus();
  const isActiveSubmitter = pending && (
    !props.name
    || data?.get(props.name) === String(props.value ?? "")
  );

  return (
    <button {...props} disabled={pending || props.disabled} aria-busy={isActiveSubmitter}>
      <span className="pendingButtonContent">{isActiveSubmitter ? pendingText : children}</span>
      <span className="mailodiSpinner actionSpinner" aria-hidden="true" />
      <span className="srOnly" aria-live="polite">{isActiveSubmitter ? pendingText : ""}</span>
    </button>
  );
}
