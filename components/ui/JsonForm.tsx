"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "./primitives";

/**
 * Small client-side helper: serializes a form's fields to JSON, POSTs/
 * PATCHes it, then redirects/refreshes. Used for every create/update form
 * in this app rather than hand-rolling fetch+state per page.
 */
export function JsonForm({
  action,
  method = "POST",
  redirectTo,
  submitLabel = "Save",
  children,
  transform,
}: {
  action: string;
  method?: "POST" | "PATCH";
  redirectTo?: string;
  submitLabel?: string;
  children: ReactNode;
  transform?: (data: Record<string, string>) => Record<string, unknown>;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const formData = new FormData(e.currentTarget);
    const raw: Record<string, string> = {};
    formData.forEach((value, key) => {
      if (typeof value === "string" && value !== "") raw[key] = value;
    });
    const payload = transform ? transform(raw) : raw;

    try {
      const res = await fetch(action, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? `Request failed (${res.status})`);
        setSubmitting(false);
        return;
      }
      if (redirectTo) {
        router.push(redirectTo);
        router.refresh();
      } else {
        router.refresh();
      }
    } catch {
      setError("Network error — please try again.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {children}
      {error && <p className="text-sm text-accent">{error}</p>}
      <Button type="submit" disabled={submitting}>
        {submitting ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}

export function Field({
  label,
  name,
  type = "text",
  required,
  children,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  children?: ReactNode;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-foreground/60" htmlFor={name}>
        {label}
      </label>
      {children ?? (
        <input
          id={name}
          name={name}
          type={type}
          required={required}
          className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
        />
      )}
    </div>
  );
}
