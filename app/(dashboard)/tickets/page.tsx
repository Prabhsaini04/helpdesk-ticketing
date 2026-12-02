import Link from "next/link";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { listTickets } from "@/lib/services/tickets";
import { PageHeader, Button, StatusPill, EmptyState, Card } from "@/components/ui/primitives";

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; category?: string; urgency?: string; q?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const params = await searchParams;
  const tickets = await listTickets(params, {
    id: session.user.id,
    role: session.user.role,
    email: session.user.email,
  });

  return (
    <div>
      <PageHeader
        title={session.user.role === "EMPLOYEE" ? "My Tickets" : "Ticket Queue"}
        actions={
          <Link href="/tickets/new">
            <Button>New Ticket</Button>
          </Link>
        }
      />

      <Card className="mb-4">
        <form className="flex flex-wrap items-end gap-3" method="get">
          <div>
            <label className="block text-xs font-medium text-foreground/60">Status</label>
            <select name="status" defaultValue={params.status ?? ""} className="mt-1 rounded border border-border px-2 py-1 text-sm">
              <option value="">All</option>
              <option value="OPEN">Open</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="WAITING_ON_USER">Waiting on User</option>
              <option value="RESOLVED">Resolved</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-foreground/60">Urgency</label>
            <select name="urgency" defaultValue={params.urgency ?? ""} className="mt-1 rounded border border-border px-2 py-1 text-sm">
              <option value="">All</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-foreground/60">Search</label>
            <input
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Ticket #, title, asset tag"
              className="mt-1 rounded border border-border px-2 py-1 text-sm"
            />
          </div>
          <Button variant="secondary" type="submit">
            Filter
          </Button>
        </form>
      </Card>

      {tickets.length === 0 ? (
        <EmptyState message="No tickets match these filters." />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs uppercase text-foreground/60">
              <tr>
                <th className="px-4 py-3">Ticket</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Urgency</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Assignee</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((ticket) => (
                <tr key={ticket.id} className="border-b border-border last:border-0 hover:bg-surface">
                  <td className="px-4 py-3">
                    <Link href={`/tickets/${ticket.id}`} className="font-medium text-foreground hover:underline">
                      {ticket.ticketNumber}
                    </Link>
                    <p className="text-xs text-foreground/60">{ticket.title}</p>
                  </td>
                  <td className="px-4 py-3">{ticket.category.replaceAll("_", " ")}</td>
                  <td className="px-4 py-3">
                    <StatusPill value={ticket.urgency} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill value={ticket.status} />
                  </td>
                  <td className="px-4 py-3">{ticket.assignedTechnician?.fullName ?? "Unassigned"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
