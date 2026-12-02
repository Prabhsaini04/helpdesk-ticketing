"use client";

import { useEffect, useState } from "react";
import { SummaryCard, Card } from "@/components/ui/primitives";

interface Summary {
  totalOpen: number;
  highPriority: number;
  unassigned: number;
  resolvedToday: number;
  activeOrUnderRepairAssets: number;
}

interface CategoryCount {
  category: string;
  count: number;
}

interface TrendPoint {
  date: string;
  count: number;
}

const POLL_INTERVAL_MS = 30_000; // implementation default (REQ-017 doesn't specify a mechanism)

export function DashboardClient() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [byCategory, setByCategory] = useState<CategoryCount[]>([]);
  const [resolvedTrend, setResolvedTrend] = useState<TrendPoint[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const res = await fetch("/api/dashboard/summary");
      if (!res.ok || cancelled) return;
      const data = await res.json();
      setSummary(data.summary);
      setByCategory(data.byCategory ?? []);
      setResolvedTrend(data.resolvedTrend ?? []);
    }
    load();
    const interval = setInterval(load, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  if (!summary) return <p className="text-sm text-foreground/60">Loading…</p>;

  const maxCategoryCount = Math.max(1, ...byCategory.map((c) => c.count));
  const maxTrendCount = Math.max(1, ...resolvedTrend.map((t) => t.count));

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <SummaryCard label="Total Open" value={summary.totalOpen} />
        <SummaryCard label="High Priority" value={summary.highPriority} />
        <SummaryCard label="Unassigned" value={summary.unassigned} />
        <SummaryCard label="Resolved Today" value={summary.resolvedToday} />
        <SummaryCard label="Active / Under Repair Assets" value={summary.activeOrUnderRepairAssets} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="font-heading text-sm font-semibold text-foreground">Tickets by Category</h2>
          <div className="mt-4 flex flex-col gap-2">
            {byCategory.map((c) => (
              <div key={c.category} className="flex items-center gap-2">
                <span className="w-32 shrink-0 text-xs text-foreground/60">{c.category.replaceAll("_", " ")}</span>
                <div className="h-3 flex-1 rounded bg-surface">
                  <div
                    className="h-3 rounded bg-accent"
                    style={{ width: `${(c.count / maxCategoryCount) * 100}%` }}
                  />
                </div>
                <span className="w-6 text-right text-xs text-foreground/60">{c.count}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="font-heading text-sm font-semibold text-foreground">Resolved — Last 7 Days</h2>
          <div className="mt-4 flex h-24 items-end gap-2">
            {resolvedTrend.map((point) => (
              <div key={point.date} className="flex flex-1 flex-col items-center gap-1">
                <div
                  className="w-full rounded bg-accent"
                  style={{ height: `${Math.max(4, (point.count / maxTrendCount) * 80)}px` }}
                  title={`${point.date}: ${point.count}`}
                />
                <span className="text-[10px] text-foreground/50">{point.date.slice(5)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
