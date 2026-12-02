import { SignInWithMicrosoftButton } from "./SignInWithMicrosoftButton";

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
      </div>
    </main>
  );
}
