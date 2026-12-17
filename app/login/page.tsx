import { SignInWithMicrosoftButton } from "./SignInWithMicrosoftButton";
import { DevPreviewForm } from "./DevPreviewForm";

const DEV_PREVIEW_LOGIN_ENABLED = process.env.ENABLE_DEV_PREVIEW_LOGIN === "true";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;
  const resolvedCallbackUrl = callbackUrl || "/";

  return (
    <main className="flex flex-1 items-center justify-center bg-surface px-4">
      <div className="w-full max-w-sm rounded border border-border bg-background p-8 text-center shadow-sm">
        <h1 className="font-heading text-xl font-semibold text-foreground">Orion Helpdesk</h1>
        <p className="mt-2 text-sm text-foreground/70">
          Sign in with your @orionesolutions.in Microsoft account.
        </p>
        <SignInWithMicrosoftButton callbackUrl={resolvedCallbackUrl} />

        {DEV_PREVIEW_LOGIN_ENABLED && (
          <div className="mt-6 rounded border border-dashed border-accent/50 bg-accent/5 p-4 text-left">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">
              Local preview mode — not for real use
            </p>
            <p className="mt-1 text-xs text-foreground/60">
              Sign in as a placeholder seed account, no Entra ID needed.
            </p>
            <DevPreviewForm callbackUrl={resolvedCallbackUrl} />
          </div>
        )}
      </div>
    </main>
  );
}
