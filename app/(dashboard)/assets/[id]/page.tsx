import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { getAssetById } from "@/lib/services/assets";
import { canViewAsset } from "@/lib/auth/authorize";
import { Card, PageHeader, StatusPill, EmptyState } from "@/components/ui/primitives";
import { JsonForm, Field } from "@/components/ui/JsonForm";

export default async function AssetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { id } = await params;
  const asset = await getAssetById(id);
  if (!asset) notFound();
  if (!canViewAsset(session.user, asset)) notFound();

  const isAdmin = session.user.role === "ADMIN";
  const isAssignable = !asset.currentCustodianId;

  return (
    <div>
      <PageHeader title={asset.assetTag} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-foreground/60">Category</dt>
              <dd>{asset.category.replaceAll("_", " ")}</dd>
            </div>
            <div>
              <dt className="text-foreground/60">Status</dt>
              <dd>
                <StatusPill value={asset.status} />
              </dd>
            </div>
            <div>
              <dt className="text-foreground/60">Brand / Model</dt>
              <dd>
                {asset.brand} {asset.model}
              </dd>
            </div>
            <div>
              <dt className="text-foreground/60">Serial Number</dt>
              <dd>{asset.serialNumber}</dd>
            </div>
            <div>
              <dt className="text-foreground/60">Current Custodian</dt>
              <dd>{asset.currentCustodian?.fullName ?? "Unassigned"}</dd>
            </div>
            <div>
              <dt className="text-foreground/60">Warranty Expiry</dt>
              <dd>{asset.warrantyExpiry ? asset.warrantyExpiry.toISOString().slice(0, 10) : "—"}</dd>
            </div>
            {asset.specs && (
              <div className="col-span-2">
                <dt className="text-foreground/60">Specs</dt>
                <dd>{asset.specs}</dd>
              </div>
            )}
          </dl>

          <h2 className="mt-6 font-heading text-sm font-semibold text-foreground">Custody History</h2>
          {asset.custodyLog.length === 0 ? (
            <EmptyState message="No custody history yet." />
          ) : (
            <ul className="mt-2 divide-y divide-border text-sm">
              {asset.custodyLog.map((entry) => (
                <li key={entry.id} className="py-2">
                  <span className="font-medium">{entry.user.fullName}</span> —{" "}
                  {entry.checkedOutAt.toISOString().slice(0, 10)}
                  {entry.checkedInAt ? ` to ${entry.checkedInAt.toISOString().slice(0, 10)}` : " (current)"}
                </li>
              ))}
            </ul>
          )}
        </Card>

        {isAdmin && (
          <Card>
            <h2 className="font-heading text-sm font-semibold text-foreground">Actions</h2>
            {isAssignable ? (
              <div className="mt-3">
                <JsonForm action={`/api/assets/${asset.id}/assign`} submitLabel="Assign">
                  <Field label="Assign to (email)" name="userEmail" required />
                </JsonForm>
              </div>
            ) : (
              <div className="mt-3">
                <JsonForm action={`/api/assets/${asset.id}/checkin`} submitLabel="Check In">
                  <Field label="Next status" name="nextStatus">
                    <select
                      id="nextStatus"
                      name="nextStatus"
                      className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
                    >
                      <option value="IN_STOCK">In Stock</option>
                      <option value="UNDER_REPAIR">Under Repair</option>
                      <option value="RETIRED">Retired</option>
                    </select>
                  </Field>
                </JsonForm>
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
