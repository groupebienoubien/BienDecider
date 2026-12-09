"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

export type FormState = {
  version: number;
  values?: Record<string, string>;
  errors?: Record<string, string>;
  message?: string;
  statusMessage?: string;
  saved?: boolean;
};

export const initialFormState: FormState = { version: 0 };

// Remounting on each answer restores the preserved values that React resets after an action.
export function AccountForm({ action, state, children, label }: {
  action: (formData: FormData) => void;
  state: FormState;
  children: ReactNode;
  label?: string;
}) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state.version) return;
    const invalid = form.current?.querySelector<HTMLElement>("[aria-invalid='true']");
    (invalid ?? form.current?.querySelector<HTMLElement>("[data-form-message]"))?.focus();
  }, [state]);
  return (
    <form
      action={action}
      aria-label={label}
      className="mt-6 space-y-5 rounded-lg border border-line-2 bg-surface p-5 sm:p-8"
      key={state.version}
      noValidate
      ref={form}
    >
      {state.message && (
        <p className="rounded-md bg-danger-100 p-3 text-sm text-danger" data-form-message role="alert" tabIndex={-1}>
          {state.message}
        </p>
      )}
      {state.saved && !state.statusMessage && <p className="web-tag ok" role="status">Enregistré</p>}
      {state.statusMessage && <p className="web-tag ok" role="status">{state.statusMessage}</p>}
      {children}
    </form>
  );
}

export function Field({ name, label, state, type = "text", autoComplete, hint, required = true, defaultValue }: {
  name: string;
  label: string;
  state: FormState;
  type?: string;
  autoComplete?: string;
  hint?: string;
  required?: boolean;
  defaultValue?: string;
}) {
  const error = state.errors?.[name];
  const id = useId();
  const described = [hint && `${id}-aide`, error && `${id}-erreur`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="grid gap-1.5">
      <label className="font-semibold text-ink" htmlFor={id}>{label}</label>
      {hint && <small className="text-ink-3" id={`${id}-aide`}>{hint}</small>}
      <input
        aria-describedby={described}
        aria-invalid={error ? true : undefined}
        autoComplete={autoComplete}
        className="min-h-11 rounded-md border border-line-2 bg-white px-3 aria-[invalid=true]:border-danger"
        defaultValue={type === "password" ? undefined : state.values?.[name] ?? defaultValue}
        id={id}
        name={name}
        required={required}
        type={type}
      />
      {error && <small className="text-danger" id={`${id}-erreur`}>{error}</small>}
    </div>
  );
}

export function Submit({ children, variant = "primary", disabled = false }: {
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger";
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  const styles = {
    primary: "bg-forest text-white",
    secondary: "border border-line-2 bg-surface text-forest",
    danger: "bg-danger text-white",
  }[variant];
  return (
    <button className={`min-h-11 rounded-full px-5 font-semibold disabled:opacity-60 ${styles}`} disabled={pending || disabled}>
      {children}
    </button>
  );
}
