import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/primitives";
import { RoutingRulesClient } from "./RoutingRulesClient";

export default async function RoutingRulesPage() {
  const session = await auth();
  if (session?.user.role !== "ADMIN") redirect("/tickets");

  return (
    <div>
      <PageHeader title="Routing Rules" />
      <RoutingRulesClient />
    </div>
  );
}
