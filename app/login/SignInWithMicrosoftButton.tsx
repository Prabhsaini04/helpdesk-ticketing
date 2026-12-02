"use client";

import { signIn } from "next-auth/react";

/**
 * Client-triggered sign-in (next-auth/react), not a Server Action. A
 * Server Action's redirect can resolve as a client-side soft navigation
 * in this Next.js version, which left the next page visually unstyled
 * (found via a real browser session). next-auth/react's signIn performs
 * a real browser navigation (window.location), which always re-fetches
 * the document and its stylesheet fresh — matching what a plain HTML
 * form POST does.
 */
export function SignInWithMicrosoftButton({ callbackUrl }: { callbackUrl: string }) {
  return (
    <button
      type="button"
      onClick={() => signIn("microsoft-entra-id", { callbackUrl })}
      className="mt-6 w-full rounded bg-foreground px-4 py-2.5 text-sm font-medium text-background transition hover:opacity-90"
    >
      Sign in with Microsoft
    </button>
  );
}
