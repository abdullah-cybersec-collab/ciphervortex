import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset password | Endpoint Threat Hunter" },
      {
        name: "description",
        content: "Set a new password for your Endpoint Threat Hunter account.",
      },
      { property: "og:title", content: "Reset password | Endpoint Threat Hunter" },
      {
        property: "og:description",
        content: "Recover access to your Endpoint Threat Hunter account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery")
      setRecovery(true);
  }, []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const verified = await supabase.auth.getUser();
      if (verified.error || !verified.data.user) {
        setError("This reset link has expired. Request a new link from Log in.");
        return;
      }
      const result = await supabase.auth.updateUser({ password });
      if (result.error) throw result.error;
      setPassword("");
      setDone(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Password could not be updated.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6 font-mono">
      <section className="hunter-enter w-full max-w-sm space-y-5">
        <p className="text-xs text-muted-foreground">Endpoint Threat Hunter</p>
        <h1 className="text-xl text-primary">Reset password</h1>
        {done ? (
          <p role="status">Your password has been updated.</p>
        ) : recovery ? (
          <form onSubmit={submit} className="grid gap-3">
            <label htmlFor="new-password">New password</label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={busy}
            />
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button disabled={busy} type="submit">
              {busy ? "Updating…" : "Update password"}
            </Button>
          </form>
        ) : (
          <p className="text-sm text-muted-foreground">
            Open the password reset link from your email to set a new password.
          </p>
        )}
        <Button asChild variant="outline">
          <Link to="/">Back to console</Link>
        </Button>
      </section>
    </main>
  );
}
