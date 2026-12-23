import * as React from "react";

import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = "text", label, helperText, error, id, ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const helperId = `${inputId}-helper`;
    const errorId = `${inputId}-error`;
    const describedBy =
      [helperText ? helperId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;

    const inputElement = (
      <input
        id={inputId}
        type={type}
        ref={ref}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          "flex min-h-11 w-full rounded-md border bg-surface px-3.5 py-2 font-body text-base text-ink transition-[border-color,box-shadow] duration-150 ease-out placeholder:text-ink-muted hover:border-ink/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:bg-ice/40 disabled:opacity-60 motion-reduce:transition-none",
          error ? "border-danger focus-visible:outline-danger" : "border-ice",
          className,
        )}
        {...props}
      />
    );

    if (!label && !helperText && !error) {
      return inputElement;
    }

    return (
      <div className="flex w-full flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="type-small font-medium text-ink">
            {label}
          </label>
        )}
        {inputElement}
        {helperText && !error && (
          <p id={helperId} className="text-xs leading-snug text-ink-muted">
            {helperText}
          </p>
        )}
        {error && (
          <p
            id={errorId}
            role="alert"
            aria-live="polite"
            className="text-xs leading-snug font-medium text-danger"
          >
            {error}
          </p>
        )}
      </div>
    );
  },
);
Input.displayName = "Input";

export { Input };
