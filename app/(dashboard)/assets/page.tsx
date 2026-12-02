import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { listAssets } from "@/lib/services/assets";
import { PageHeader, Button, StatusPill, EmptyState, Card } from "@/components/ui/primitives";
import { CsvImportForm } from "@/components/ui/CsvImportForm";

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; category?: string; q?: string }>;
}) {
  const session = await auth();
  if (!session?.user || session.user.role === "EMPLOYEE") {
    redirect("/assets/mine");
  }
  const params = await searchParams;
  const assets = await listAssets(params);
  const isAdmin = session.user.role === "ADMIN";

  return (
    <div>
      <PageHeader
        title="Asset Inventory"
        actions={
          isAdmin ? (
            <div className="flex gap-2">
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- file download endpoint, not a page route */}
              <a href="/api/assets/export">
                <Button variant="secondary">Export CSV</Button>
              </a>
              <Link href="/assets/new">
                <Button>New Asset</Button>
              </Link>
            </div>
          ) : undefined
        }
      />
      {isAdmin && (
        <Card className="mb-4">
          <CsvImportForm action="/api/assets/import" />
        </Card>
      )}
      <Card className="mb-4">
        <form className="flex flex-wrap items-end gap-3" method="get">
          <div>
            <label className="block text-xs font-medium text-foreground/60">Status</label>
            <select name="status" defaultValue={params.status ?? ""} className="mt-1 rounded border border-border px-2 py-1 text-sm">
              <option value="">All</option>
              <option value="IN_STOCK">In Stock</option>
              <option value="ASSIGNED">Assigned</option>
              <option value="UNDER_REPAIR">Under Repair</option>
              <option value="RETIRED">Retired</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-foreground/60">Search</label>
            <input
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Tag, serial, brand, model"
              className="mt-1 rounded border border-border px-2 py-1 text-sm"
            />
          </div>
          <Button variant="secondary" type="submit">
            Filter
          </Button>
        </form>
      </Card>

      {assets.length === 0 ? (
        <EmptyState message="No assets match these filters." />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs uppercase text-foreground/60">
              <tr>
                <th className="px-4 py-3">Asset Tag</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Brand / Model</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Custodian</th>
              </tr>
            </thead>
            <tbody>
              {assets.map((asset) => (
                <tr key={asset.id} className="border-b border-border last:border-0 hover:bg-surface">
                  <td className="px-4 py-3">
                    <Link href={`/assets/${asset.id}`} className="font-medium text-foreground hover:underline">
                      {asset.assetTag}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{asset.category.replaceAll("_", " ")}</td>
                  <td className="px-4 py-3">
                    {asset.brand} {asset.model}
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill value={asset.status} />
                  </td>
                  <td className="px-4 py-3">{asset.currentCustodian?.fullName ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
