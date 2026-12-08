import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, LoaderCircle, LogIn, LogOut, UserRound } from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAccount } from "./AccountProvider";

type Mode = "login" | "signup" | "forgot" | "profile";

export function AccountControls() {
  const { user, loading, displayName } = useAccount();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  function switchMode(next: Mode) {
    setMode(next);
    setError("");
    setNotice("");
    setPassword("");
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "profile") {
        if (!user) return;
        const result = await supabase
          .from("profiles")
          .update({ display_name: name.trim() })
          .eq("id", user.id)
          .select("display_name")
          .single();
        if (result.error) throw result.error;
        await queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
        setNotice("Profile saved.");
      } else if (mode === "forgot") {
        const result = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (result.error) throw result.error;
        setNotice("Check your email for a password reset link.");
      } else if (mode === "signup") {
        const result = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin, data: { display_name: name.trim() } },
        });
        if (result.error) throw result.error;
        setPassword("");
        if (result.data.session) setOpen(false);
        else setNotice("Check your email to confirm your account, then log in.");
      } else {
        const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (result.error) throw result.error;
        setPassword("");
        setOpen(false);
      }
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Unable to complete this request. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function social(provider: "google" | "lovable") {
    setBusy(true);
    setError("");
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });
      if (result.error) {
        setError(result.error.message);
        return;
      }
      if (!result.redirected) setOpen(false);
    } catch {
      setError("Sign-in could not be completed. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    setBusy(true);
    setError("");
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      const { error: failure } = await supabase.auth.signOut();
      if (failure) throw failure;
      setOpen(false);
      setPassword("");
    } catch {
      setError("Could not sign out. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const title =
    mode === "signup"
      ? "Create account"
      : mode === "forgot"
        ? "Reset password"
        : mode === "profile"
          ? "Your account"
          : "Log in";
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setPassword("");
      }}
    >
      <Button
        size="sm"
        variant="outline"
        disabled={loading}
        className="ml-auto max-w-48 shrink-0"
        onClick={() => {
          switchMode(user ? "profile" : "login");
          setName(displayName);
          setOpen(true);
        }}
      >
        {user ? <UserRound /> : <LogIn />}
        <span className="truncate">
          {loading ? "Account" : user ? displayName || "Account" : "Log in / Sign up"}
        </span>
      </Button>
      <DialogContent className="account-dialog max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-md bg-card font-mono">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-primary">
            <UserRound className="size-5" />
            {title}
          </DialogTitle>
          <DialogDescription>
            {mode === "profile" ? user?.email : "Endpoint Threat Hunter"}
          </DialogDescription>
        </DialogHeader>
        {mode !== "profile" && mode !== "forgot" && (
          <div className="flex border-b border-border">
            <Button
              variant="ghost"
              className={`flex-1 rounded-none border-b-2 ${mode === "login" ? "border-primary text-primary" : "border-transparent"}`}
              onClick={() => switchMode("login")}
              disabled={busy}
            >
              Log in
            </Button>
            <Button
              variant="ghost"
              className={`flex-1 rounded-none border-b-2 ${mode === "signup" ? "border-primary text-primary" : "border-transparent"}`}
              onClick={() => switchMode("signup")}
              disabled={busy}
            >
              Sign up
            </Button>
          </div>
        )}
        <form onSubmit={submit} className="grid gap-4">
          {(mode === "signup" || mode === "profile") && (
            <div className="grid gap-2">
              <label htmlFor="account-name" className="text-xs">
                Display name
              </label>
              <Input
                id="account-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                required
                autoComplete="nickname"
                disabled={busy}
              />
            </div>
          )}
          {mode !== "profile" && (
            <div className="grid gap-2">
              <label htmlFor="account-email" className="text-xs">
                Email
              </label>
              <Input
                id="account-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={busy}
              />
            </div>
          )}
          {(mode === "login" || mode === "signup") && (
            <div className="grid gap-2">
              <label htmlFor="account-password" className="text-xs">
                Password
              </label>
              <div className="relative">
                <Input
                  id="account-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="pr-10"
                  disabled={busy}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-0 top-0"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </Button>
              </div>
            </div>
          )}
          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="text-xs text-primary">
              {notice}
            </p>
          )}
          <Button type="submit" disabled={busy}>
            {busy && <LoaderCircle className="motion-safe:animate-spin" />}
            {mode === "profile" ? "Save profile" : mode === "forgot" ? "Send reset link" : title}
          </Button>
        </form>
        {mode === "login" && (
          <Button variant="link" size="sm" onClick={() => switchMode("forgot")} disabled={busy}>
            Forgot password?
          </Button>
        )}
        {mode === "forgot" && (
          <Button variant="ghost" onClick={() => switchMode("login")} disabled={busy}>
            Back to login
          </Button>
        )}
        {(mode === "login" || mode === "signup") && (
          <div className="grid gap-2 border-t border-border pt-4">
            <Button
              variant="outline"
              className="google-sign-in"
              onClick={() => social("google")}
              disabled={busy}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                />
              </svg>
              Continue with Google
            </Button>
            <Button variant="outline" onClick={() => social("lovable")} disabled={busy}>
              <LovableMark />
              Continue with Lovable
            </Button>
          </div>
        )}
        {mode === "profile" && (
          <Button variant="outline" onClick={signOut} disabled={busy}>
            <LogOut />
            Sign out
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
