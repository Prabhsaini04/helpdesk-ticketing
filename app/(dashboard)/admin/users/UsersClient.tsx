"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/primitives";

interface UserRow {
  id: string;
  fullName: string;
  email: string;
  department: string | null;
  role: "EMPLOYEE" | "TECHNICIAN" | "ADMIN";
}

const ROLES = ["EMPLOYEE", "TECHNICIAN", "ADMIN"] as const;

export function UsersClient() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/admin/users");
    const data = await res.json();
    setUsers(data.users ?? []);
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deliberate fetch-on-mount; `load` is also reused after mutations below, not effect-only
    load();
  }, []);

  async function handleRoleChange(id: string, role: string) {
    setError(null);
    const res = await fetch(`/api/admin/users/${id}/role`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Could not change role");
      return;
    }
    await load();
  }

  return (
    <Card className="overflow-x-auto p-0">
      {error && <p className="p-4 text-sm text-accent">{error}</p>}
      <table className="w-full text-sm">
        <thead className="border-b border-border text-left text-xs uppercase text-foreground/60">
          <tr>
            <th className="px-4 py-3">Name</th>
            <th className="px-4 py-3">Email</th>
            <th className="px-4 py-3">Department</th>
            <th className="px-4 py-3">Role</th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id} className="border-b border-border last:border-0">
              <td className="px-4 py-3">{user.fullName}</td>
              <td className="px-4 py-3">{user.email}</td>
              <td className="px-4 py-3">{user.department ?? "—"}</td>
              <td className="px-4 py-3">
                <select
                  defaultValue={user.role}
                  onChange={(e) => handleRoleChange(user.id, e.target.value)}
                  className="rounded border border-border px-2 py-1 text-sm"
                >
                  {ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
