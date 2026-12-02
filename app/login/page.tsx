import { signIn } from "@/auth";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;

  return (
    <main className="flex flex-1 items-center justify-center bg-surface px-4">
      <div className="w-full max-w-sm rounded border border-border bg-background p-8 text-center shadow-sm">
        <h1 className="font-heading text-xl font-semibold text-foreground">Orion Helpdesk</h1>
        <p className="mt-2 text-sm text-foreground/70">
          Sign in with your @orionesolutions.in Microsoft account.
        </p>
        <form
          action={async () => {
            "use server";
            await signIn("microsoft-entra-id", { redirectTo: callbackUrl || "/" });
          }}
        >
          <button
            type="submit"
            className="mt-6 w-full rounded bg-foreground px-4 py-2.5 text-sm font-medium text-background transition hover:opacity-90"
          >
            Sign in with Microsoft
          </button>
        </form>
      </div>
    </main>
  );
}
