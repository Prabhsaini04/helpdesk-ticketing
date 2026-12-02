import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/primitives";
import { DashboardClient } from "./DashboardClient";

export default async function AdminDashboardPage() {
  const session = await auth();
  if (session?.user.role !== "ADMIN") redirect("/tickets");

  return (
    <div>
      <PageHeader title="Dashboard" />
      <DashboardClient />
    </div>
  );
}
