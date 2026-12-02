"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/primitives";

const NEXT_STATUS_OPTIONS: Record<string, string[]> = {
  OPEN: ["IN_PROGRESS", "RESOLVED"],
  IN_PROGRESS: ["WAITING_ON_USER", "RESOLVED"],
  WAITING_ON_USER: ["RESOLVED"],
  RESOLVED: ["CLOSED"],
  CLOSED: [],
};

export function StatusActions({ ticketId, status }: { ticketId: string; status: string }) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const options = NEXT_STATUS_OPTIONS[status] ?? [];

  async function move(nextStatus: string) {
    setSubmitting(true);
    setError(null);
    const res = await fetch(`/api/tickets/${ticketId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    setSubmitting(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Could not update status");
      return;
    }
    router.refresh();
  }

  if (options.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <Button key={opt} variant="secondary" disabled={submitting} onClick={() => move(opt)}>
            Move to {opt.replaceAll("_", " ")}
          </Button>
        ))}
      </div>
      {error && <p className="text-sm text-accent">{error}</p>}
    </div>
  );
}
