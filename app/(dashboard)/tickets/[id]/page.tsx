import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import { getTicketById } from "@/lib/services/tickets";
import { listComments } from "@/lib/services/comments";
import { canViewTicket, isTechnicianOrAdmin } from "@/lib/auth/authorize";
import { Card, PageHeader, StatusPill, EmptyState } from "@/components/ui/primitives";
import { StatusActions } from "./StatusActions";
import { CommentForm } from "./CommentForm";
import { ReassignForm } from "./ReassignForm";

export default async function TicketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { id } = await params;
  const ticket = await getTicketById(id);
  if (!ticket || !canViewTicket(session.user, ticket)) notFound();

  const sessionUser = { id: session.user.id, role: session.user.role, email: session.user.email };
  const comments = await listComments(id, sessionUser);
  const canManage = isTechnicianOrAdmin(sessionUser);

  return (
    <div>
      <PageHeader title={`${ticket.ticketNumber} — ${ticket.title}`} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill value={ticket.status} />
              <StatusPill value={ticket.urgency} />
              <span className="text-sm text-foreground/60">{ticket.category.replaceAll("_", " ")}</span>
            </div>
            <p className="mt-4 whitespace-pre-wrap text-sm text-foreground">{ticket.description}</p>
          </Card>

          <Card className="mt-6">
            <h2 className="font-heading text-sm font-semibold text-foreground">Activity</h2>
            {comments.length === 0 ? (
              <EmptyState message="No replies yet." />
            ) : (
              <ul className="mt-3 flex flex-col gap-4">
                {comments.map((comment) => (
                  <li key={comment.id} className={comment.visibility === "INTERNAL" ? "rounded bg-amber-50 p-3" : "border-b border-border pb-4 last:border-0"}>
                    <div className="flex items-center justify-between text-xs text-foreground/60">
                      <span className="font-medium text-foreground">{comment.author.fullName}</span>
                      <span>
                        {comment.visibility === "INTERNAL" ? "Internal Note · " : ""}
                        {comment.createdAt.toISOString().slice(0, 16).replace("T", " ")}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-foreground">{comment.body}</p>
                    {comment.attachments.length > 0 && (
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {comment.attachments.map((att) => (
                          <li key={att.id}>
                            <a
                              href={`/api/attachments/${att.id}/download`}
                              className="rounded border border-border px-2 py-1 text-xs text-foreground hover:bg-surface"
                            >
                              {att.originalFilename}
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4">
              <CommentForm ticketId={ticket.id} canPostInternal={canManage} />
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <h2 className="font-heading text-sm font-semibold text-foreground">Requester</h2>
            <p className="mt-2 text-sm">{ticket.requester.fullName}</p>
            <p className="text-xs text-foreground/60">{ticket.requester.department ?? "No department on file"}</p>
          </Card>

          <Card>
            <h2 className="font-heading text-sm font-semibold text-foreground">Linked Asset</h2>
            {ticket.linkedAsset ? (
              <div className="mt-2 text-sm">
                <Link href={`/assets/${ticket.linkedAsset.id}`} className="font-medium hover:underline">
                  {ticket.linkedAsset.assetTag}
                </Link>
                <p className="text-xs text-foreground/60">
                  {ticket.linkedAsset.brand} {ticket.linkedAsset.model}
                </p>
                <p className="text-xs text-foreground/60">
                  Warranty: {ticket.linkedAsset.warrantyExpiry ? ticket.linkedAsset.warrantyExpiry.toISOString().slice(0, 10) : "—"}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-sm text-foreground/60">No asset linked</p>
            )}
          </Card>

          {canManage && (
            <Card>
              <h2 className="font-heading text-sm font-semibold text-foreground">Manage</h2>
              <div className="mt-3 flex flex-col gap-4">
                <StatusActions ticketId={ticket.id} status={ticket.status} />
                <ReassignForm ticketId={ticket.id} currentTechnicianId={ticket.assignedTechnicianId} />
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
