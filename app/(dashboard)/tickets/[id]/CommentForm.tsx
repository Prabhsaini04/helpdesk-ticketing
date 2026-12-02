"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/primitives";

export function CommentForm({ ticketId, canPostInternal }: { ticketId: string; canPostInternal: boolean }) {
  const router = useRouter();
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const filesRef = useRef<HTMLInputElement>(null);
  const [visibility, setVisibility] = useState<"PUBLIC" | "INTERNAL">("PUBLIC");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const body = bodyRef.current?.value.trim();
    if (!body) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/tickets/${ticketId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body, visibility }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(payload.error ?? "Could not post comment");
        setSubmitting(false);
        return;
      }

      const files = filesRef.current?.files;
      if (files && files.length > 0) {
        const formData = new FormData();
        Array.from(files).forEach((f) => formData.append("files", f));
        const uploadRes = await fetch(`/api/tickets/${ticketId}/comments/${payload.comment.id}/attachments`, {
          method: "POST",
          body: formData,
        });
        if (!uploadRes.ok) {
          const uploadBody = await uploadRes.json().catch(() => ({}));
          setError(`Comment posted, but attachment upload failed: ${uploadBody.error ?? "unknown error"}`);
        }
      }

      if (bodyRef.current) bodyRef.current.value = "";
      if (filesRef.current) filesRef.current.value = "";
      router.refresh();
    } catch {
      setError("Network error — please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 border-t border-border pt-4">
      <textarea
        ref={bodyRef}
        placeholder="Write a reply…"
        rows={3}
        required
        className="w-full rounded border border-border px-3 py-2 text-sm"
      />
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {canPostInternal && (
            <label className="flex items-center gap-1.5 text-xs text-foreground/70">
              <input
                type="checkbox"
                checked={visibility === "INTERNAL"}
                onChange={(e) => setVisibility(e.target.checked ? "INTERNAL" : "PUBLIC")}
              />
              Internal note (technicians/admins only)
            </label>
          )}
          <input ref={filesRef} type="file" multiple accept="image/png,image/jpeg,image/webp,application/pdf,text/plain,text/csv,application/zip" className="text-xs" />
        </div>
        <Button type="submit" disabled={submitting}>
          {submitting ? "Posting…" : "Post"}
        </Button>
      </div>
      {error && <p className="text-sm text-accent">{error}</p>}
    </form>
  );
}
