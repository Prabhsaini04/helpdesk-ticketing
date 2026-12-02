import { PageHeader, Card } from "@/components/ui/primitives";
import { NewTicketForm } from "./NewTicketForm";

export default function NewTicketPage() {
  return (
    <div>
      <PageHeader title="New Ticket" />
      <Card className="max-w-xl">
        <NewTicketForm />
      </Card>
    </div>
  );
}
