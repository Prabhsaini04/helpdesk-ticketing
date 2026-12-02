import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/primitives";
import { UsersClient } from "./UsersClient";

export default async function UsersPage() {
  const session = await auth();
  if (session?.user.role !== "ADMIN") redirect("/tickets");

  return (
    <div>
      <PageHeader title="Users" />
      <UsersClient />
    </div>
  );
}
