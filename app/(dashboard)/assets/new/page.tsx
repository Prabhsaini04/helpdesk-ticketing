import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PageHeader, Card } from "@/components/ui/primitives";
import { JsonForm, Field } from "@/components/ui/JsonForm";

export default async function NewAssetPage() {
  const session = await auth();
  if (session?.user.role !== "ADMIN") redirect("/assets");

  return (
    <div>
      <PageHeader title="New Asset" />
      <Card className="max-w-xl">
        <JsonForm action="/api/assets" redirectTo="/assets" submitLabel="Create Asset">
          <Field label="Asset Tag" name="assetTag" required />
          <Field label="Category" name="category" required>
            <select
              id="category"
              name="category"
              required
              className="mt-1 w-full rounded border border-border px-3 py-2 text-sm"
            >
              <option value="LAPTOP">Laptop</option>
              <option value="DESKTOP">Desktop</option>
              <option value="MONITOR">Monitor</option>
              <option value="MOBILE">Mobile</option>
              <option value="NETWORKING">Networking</option>
              <option value="ACCESSORY">Accessory</option>
              <option value="SOFTWARE_LICENSE">Software License</option>
            </select>
          </Field>
          <Field label="Brand" name="brand" required />
          <Field label="Model" name="model" required />
          <Field label="Serial Number" name="serialNumber" required />
          <Field label="Specs" name="specs" />
          <Field label="Purchase Date" name="purchaseDate" type="date" />
          <Field label="Warranty Expiry" name="warrantyExpiry" type="date" />
        </JsonForm>
      </Card>
    </div>
  );
}
