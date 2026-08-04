"use client";

import { useFormStatus } from "react-dom";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export function PendingSubmitButton({
  children,
  pendingText,
  controlledPending,
  disabledWhilePending,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  pendingText: string;
  controlledPending?: boolean;
  disabledWhilePending?: boolean;
}) {
  const { data, pending } = useFormStatus();
  const isNativeActiveSubmitter = pending && (
    !props.name
    || data?.get(props.name) === String(props.value ?? "")
  );
  const isActiveSubmitter = controlledPending ?? isNativeActiveSubmitter;
  const isDisabled = pending || disabledWhilePending || props.disabled;

  return (
    <button {...props} disabled={isDisabled} aria-busy={isActiveSubmitter}>
      <span className="pendingButtonContent">
        {isActiveSubmitter ? <span className="mailodiSpinner readerActionSpinner" aria-hidden="true" /> : null}
        <span>{children}</span>
      </span>
      <span className="srOnly" aria-live="polite">{isActiveSubmitter ? pendingText : ""}</span>
    </button>
  );
}
