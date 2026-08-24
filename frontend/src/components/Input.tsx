import React, { forwardRef } from "react";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
  wrapperClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    id,
    label,
    helperText,
    error,
    iconLeft,
    iconRight,
    disabled,
    className = "",
    wrapperClassName = "",
    ...props
  },
  ref,
) {
  const inputId =
    id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);

  return (
    <div className={`flex flex-col gap-1.5 w-full ${wrapperClassName}`.trim()}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-xs font-semibold text-text-primary uppercase tracking-wider"
        >
          {label}
        </label>
      )}

      <div className="relative flex items-center w-full">
        {iconLeft && (
          <div className="absolute left-3 flex items-center pointer-events-none text-text-secondary">
            {iconLeft}
          </div>
        )}

        <input
          ref={ref}
          id={inputId}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error
              ? `${inputId}-error`
              : helperText
                ? `${inputId}-helper`
                : undefined
          }
          className={`w-full rounded-md border bg-base px-3.5 py-2 text-sm text-text-primary placeholder:text-text-secondary/60 transition-all outline-none disabled:opacity-50 disabled:cursor-not-allowed ${
            iconLeft ? "pl-9" : ""
          } ${iconRight ? "pr-9" : ""} ${
            error
              ? "border-loss focus:ring-2 focus:ring-loss/30"
              : "border-border focus:border-accent focus:ring-2 focus:ring-accent/20"
          } ${className}`.trim()}
          {...props}
        />

        {iconRight && (
          <div className="absolute right-3 flex items-center pointer-events-none text-text-secondary">
            {iconRight}
          </div>
        )}
      </div>

      {error ? (
        <p id={`${inputId}-error`} role="alert" className="text-xs text-loss">
          {error}
        </p>
      ) : helperText ? (
        <p id={`${inputId}-helper`} className="text-xs text-text-secondary">
          {helperText}
        </p>
      ) : null}
    </div>
  );
});
