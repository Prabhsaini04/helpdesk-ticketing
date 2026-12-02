"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "./primitives";

interface ImportRowResult {
  row: number;
  assetTag?: string;
  status: "created" | "rejected";
  error?: string;
}

export function CsvImportForm({ action }: { action: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [summary, setSummary] = useState<{ createdCount: number; rejectedCount: number; results: ImportRowResult[] } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleUpload() {
    const file = inputRef.current?.files?.[0];
    if (!file) return;
    setSubmitting(true);
    setError(null);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch(action, { method: "POST", body: formData });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error ?? "Import failed");
      } else {
        setSummary(body);
        router.refresh();
      }
    } catch {
      setError("Network error — please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <input ref={inputRef} type="file" accept=".csv,text/csv" className="text-sm" />
        <Button variant="secondary" type="button" disabled={submitting} onClick={handleUpload}>
          {submitting ? "Importing…" : "Import CSV"}
        </Button>
      </div>
      {error && <p className="text-sm text-accent">{error}</p>}
      {summary && (
        <p className="text-sm text-foreground/70">
          {summary.createdCount} created, {summary.rejectedCount} rejected.
          {summary.results.some((r) => r.status === "rejected") && (
            <span>
              {" "}
              Rejected rows:{" "}
              {summary.results
                .filter((r) => r.status === "rejected")
                .map((r) => `#${r.row} (${r.error})`)
                .join("; ")}
            </span>
          )}
        </p>
      )}
    </div>
  );
}
