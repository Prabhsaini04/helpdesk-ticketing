"use client";

import { useEffect, useState } from "react";
import { JsonForm, Field } from "@/components/ui/JsonForm";

interface MyAsset {
  id: string;
  assetTag: string;
  brand: string;
  model: string;
}

export function NewTicketForm() {
  const [assets, setAssets] = useState<MyAsset[]>([]);

  useEffect(() => {
    fetch("/api/assets/mine")
      .then((res) => res.json())
      .then((data) => setAssets(data.assets ?? []))
      .catch(() => setAssets([]));
  }, []);

  return (
    <JsonForm action="/api/tickets" redirectTo="/tickets" submitLabel="Submit Ticket">
      <Field label="Title" name="title" required />
      <Field label="Description" name="description">
        <textarea
          id="description"
          name="description"
          required
          rows={4}
          className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
        />
      </Field>
      <Field label="Category" name="category">
        <select id="category" name="category" required className="mt-1 w-full rounded border border-border px-3 py-2 text-sm">
          <option value="HARDWARE">Hardware</option>
          <option value="SOFTWARE_ACCESS">Software &amp; Access</option>
          <option value="NETWORK_VPN">Network &amp; VPN</option>
          <option value="EMAIL_M365">Email &amp; M365</option>
          <option value="OTHER">Other</option>
        </select>
      </Field>
      <Field label="Urgency" name="urgency">
        <select id="urgency" name="urgency" required className="mt-1 w-full rounded border border-border px-3 py-2 text-sm">
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
        </select>
      </Field>
      {assets.length > 0 && (
        <Field label="Linked Asset (optional)" name="linkedAssetId">
          <select id="linkedAssetId" name="linkedAssetId" className="mt-1 w-full rounded border border-border px-3 py-2 text-sm">
            <option value="">No asset linked</option>
            {assets.map((asset) => (
              <option key={asset.id} value={asset.id}>
                {asset.assetTag} — {asset.brand} {asset.model}
              </option>
            ))}
          </select>
        </Field>
      )}
    </JsonForm>
  );
}
