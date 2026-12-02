"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/primitives";

interface Technician {
  id: string;
  fullName: string;
}

export function ReassignForm({ ticketId, currentTechnicianId }: { ticketId: string; currentTechnicianId: string | null }) {
  const router = useRouter();
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [selected, setSelected] = useState(currentTechnicianId ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/technicians")
      .then((res) => res.json())
      .then((data) => setTechnicians(data.technicians ?? []))
      .catch(() => setTechnicians([]));
  }, []);

  async function handleSubmit() {
    if (!selected) return;
    setSubmitting(true);
    setError(null);
    const res = await fetch(`/api/tickets/${ticketId}/reassign`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ technicianId: selected }),
    });
    setSubmitting(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Could not reassign");
      return;
    }
    router.refresh();
  }

  return (
    <div className="flex items-end gap-2">
      <div className="flex-1">
        <label className="block text-xs font-medium text-foreground/60">Assigned technician</label>
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="mt-1 w-full rounded border border-border px-2 py-1.5 text-sm"
        >
          <option value="">Unassigned</option>
          {technicians.map((t) => (
            <option key={t.id} value={t.id}>
              {t.fullName}
            </option>
          ))}
        </select>
      </div>
      <Button variant="secondary" disabled={submitting || !selected} onClick={handleSubmit}>
        Reassign
      </Button>
      {error && <p className="text-sm text-accent">{error}</p>}
    </div>
  );
}
