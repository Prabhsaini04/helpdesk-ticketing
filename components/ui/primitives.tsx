import type { ReactNode } from "react";

/**
 * Minimal shared UI primitives for the "Monochrome Signal" design (REQ-025):
 * white/near-black neutrals, a single warm accent (#d2461f), small 4px
 * radius, Archivo headings + Work Sans body (wired in app/layout.tsx).
 * Hand-built against Tailwind utilities rather than a component library —
 * this MVP's UI surface is small enough that shadcn/ui's generator
 * scaffolding wasn't worth the extra dependency surface; documented as a
 * scope simplification, not a design regression.
 */

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded border border-border bg-background p-5 ${className}`}>{children}</div>
  );
}

export function SummaryCard({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <p className="text-xs font-medium uppercase tracking-wide text-foreground/60">{label}</p>
      <p className="mt-2 font-heading text-2xl font-semibold text-foreground">{value}</p>
    </Card>
  );
}

const STATUS_STYLES: Record<string, string> = {
  OPEN: "bg-zinc-100 text-zinc-800",
  IN_PROGRESS: "bg-accent/10 text-accent",
  WAITING_ON_USER: "bg-amber-100 text-amber-800",
  RESOLVED: "bg-emerald-100 text-emerald-800",
  CLOSED: "bg-zinc-200 text-zinc-600",
  IN_STOCK: "bg-zinc-100 text-zinc-800",
  ASSIGNED: "bg-accent/10 text-accent",
  UNDER_REPAIR: "bg-amber-100 text-amber-800",
  RETIRED: "bg-zinc-200 text-zinc-600",
  HIGH: "bg-accent/10 text-accent",
  MEDIUM: "bg-amber-100 text-amber-800",
  LOW: "bg-zinc-100 text-zinc-800",
};

export function StatusPill({ value }: { value: string }) {
  const style = STATUS_STYLES[value] ?? "bg-zinc-100 text-zinc-800";
  return (
    <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${style}`}>
      {value.replaceAll("_", " ")}
    </span>
  );
}

export function Button({
  children,
  variant = "primary",
  className = "",
  ...rest
}: {
  children: ReactNode;
  variant?: "primary" | "secondary" | "ghost";
  className?: string;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const base = "rounded px-4 py-2 text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed";
  const variants = {
    primary: "bg-foreground text-background hover:opacity-90",
    secondary: "border border-border bg-background text-foreground hover:bg-surface",
    ghost: "text-foreground hover:bg-surface",
  };
  return (
    <button className={`${base} ${variants[variant]} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function PageHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex items-center justify-between">
      <h1 className="font-heading text-xl font-semibold text-foreground">{title}</h1>
      {actions}
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded border border-dashed border-border p-8 text-center text-sm text-foreground/60">
      {message}
    </div>
  );
}
