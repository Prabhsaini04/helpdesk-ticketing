import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { listMyAssets } from "@/lib/services/assets";
import { PageHeader, Card, StatusPill, EmptyState } from "@/components/ui/primitives";

export default async function MyAssetsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const assets = await listMyAssets(session.user.id);

  return (
    <div>
      <PageHeader title="My Assets" />
      {assets.length === 0 ? (
        <EmptyState message="No hardware is currently assigned to you." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {assets.map((asset) => (
            <Card key={asset.id}>
              <p className="font-heading font-semibold text-foreground">{asset.assetTag}</p>
              <p className="text-sm text-foreground/70">
                {asset.brand} {asset.model}
              </p>
              <p className="mt-2 text-xs text-foreground/60">Serial: {asset.serialNumber}</p>
              {asset.warrantyExpiry && (
                <p className="text-xs text-foreground/60">
                  Warranty until {asset.warrantyExpiry.toISOString().slice(0, 10)}
                </p>
              )}
              <div className="mt-3">
                <StatusPill value={asset.status} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
