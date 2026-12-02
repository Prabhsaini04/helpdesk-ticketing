import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";

const NAV = [
  { href: "/tickets", label: "Tickets", roles: ["EMPLOYEE", "TECHNICIAN", "ADMIN"] },
  { href: "/assets", label: "Assets", roles: ["TECHNICIAN", "ADMIN"] },
  { href: "/assets/mine", label: "My Assets", roles: ["EMPLOYEE"] },
  { href: "/admin/dashboard", label: "Dashboard", roles: ["ADMIN"] },
  { href: "/admin/routing-rules", label: "Routing Rules", roles: ["ADMIN"] },
  { href: "/admin/users", label: "Users", roles: ["ADMIN"] },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }
  const role = session.user.role;
  const items = NAV.filter((item) => item.roles.includes(role));

  return (
    <div className="flex min-h-full flex-1">
      <aside className="flex w-60 flex-col justify-between bg-sidebar px-4 py-6 text-sidebar-foreground">
        <div>
          <div className="mb-8 flex items-center gap-2 px-2">
            <span className="flex h-7 w-7 items-center justify-center rounded bg-white text-xs font-bold text-sidebar">
              OE
            </span>
            <span className="font-heading text-sm font-semibold">Orion Helpdesk</span>
          </div>
          <nav className="flex flex-col gap-1">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded px-3 py-2 text-sm font-medium text-sidebar-foreground/80 transition hover:bg-white/10 hover:text-sidebar-foreground"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="px-2">
          <p className="truncate text-xs text-sidebar-foreground/60">{session.user.email}</p>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <button className="mt-2 text-xs font-medium text-sidebar-foreground/80 hover:text-sidebar-foreground">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto bg-surface p-8">{children}</main>
    </div>
  );
}
