"use client";

import { useEffect, useState } from "react";
import { Button, Card } from "@/components/ui/primitives";

const CATEGORIES = ["HARDWARE", "SOFTWARE_ACCESS", "NETWORK_VPN", "EMAIL_M365", "OTHER"];

interface Rule {
  id: string;
  category: string;
  technician: { id: string; fullName: string };
}

interface Technician {
  id: string;
  fullName: string;
}

export function RoutingRulesClient() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [technicianId, setTechnicianId] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const [rulesRes, techRes] = await Promise.all([
      fetch("/api/admin/routing-rules").then((r) => r.json()),
      fetch("/api/technicians").then((r) => r.json()),
    ]);
    setRules(rulesRes.rules ?? []);
    setTechnicians(techRes.technicians ?? []);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deliberate fetch-on-mount; `load` is also reused after mutations below, not effect-only
    load();
  }, []);

  async function handleSave() {
    if (!technicianId) return;
    setError(null);
    const res = await fetch("/api/admin/routing-rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category, technicianId }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Could not save rule");
      return;
    }
    await load();
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/admin/routing-rules/${id}`, { method: "DELETE" });
    if (res.ok) await load();
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <h2 className="font-heading text-sm font-semibold text-foreground">Add / Update Mapping</h2>
        <div className="mt-3 flex items-end gap-3">
          <div>
            <label className="block text-xs font-medium text-foreground/60">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 rounded border border-border px-2 py-1.5 text-sm">
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-foreground/60">Technician</label>
            <select value={technicianId} onChange={(e) => setTechnicianId(e.target.value)} className="mt-1 rounded border border-border px-2 py-1.5 text-sm">
              <option value="">Select…</option>
              {technicians.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName}
                </option>
              ))}
            </select>
          </div>
          <Button onClick={handleSave}>Save</Button>
        </div>
        {error && <p className="mt-2 text-sm text-accent">{error}</p>}
      </Card>

      <Card className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="border-b border-border text-left text-xs uppercase text-foreground/60">
            <tr>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Technician</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {rules.map((rule) => (
              <tr key={rule.id} className="border-b border-border last:border-0">
                <td className="px-4 py-3">{rule.category.replaceAll("_", " ")}</td>
                <td className="px-4 py-3">{rule.technician.fullName}</td>
                <td className="px-4 py-3 text-right">
                  <Button variant="ghost" onClick={() => handleDelete(rule.id)}>
                    Remove
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
