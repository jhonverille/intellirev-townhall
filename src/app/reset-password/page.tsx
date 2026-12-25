"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, CircleCheck } from "lucide-react";
import { explain } from "@/lib/notify";
import { createResetClient, supabase } from "@/lib/supabase";
import { ThemeToggle } from "@/components/ThemeToggle";

type Status = "checking" | "ready" | "invalid" | "saving" | "done";

/**
 * Landing page for the password-recovery email. Supabase signs the user in from
 * the link; this page then lets them choose a new password.
 */
export default function ResetPasswordPage() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("checking");
  const [email, setEmail] = useState<string>(); // whose password this changes
  const [client, setClient] = useState(supabase); // signed in as that person
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let settled = false;
    const settle = (ok: boolean) => {
      if (settled) return;
      settled = true;
      setStatus(ok ? "ready" : "invalid");
    };
    const link = new URLSearchParams(window.location.hash.slice(1));
    const access_token = link.get("access_token");
    const refresh_token = link.get("refresh_token");
    const isRecovery = !!access_token && !!refresh_token && link.get("type") === "recovery";
    const hasError = link.has("error") || new URLSearchParams(window.location.search).has("error");

    if (hasError) return settle(false);
    if (isRecovery) {
      const recovery = createResetClient();
      recovery.auth.setSession({ access_token, refresh_token }).then(({ data, error }) => {
        window.history.replaceState(null, "", window.location.pathname); // the link must not stay in the history
        setEmail(data.user?.email);
        setClient(recovery);
        settle(!error);
      });
      return;
    }
    // No link, or an older kind that the normal client has read by the time this first fires.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setEmail(session?.user.email);
      settle(!!session);
    });
    const timer = window.setTimeout(() => settle(false), 10000);
    return () => {
      sub.subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirm) return setError("The two passwords don’t match.");
    setStatus("saving");
    const { error } = await client.auth.updateUser({ password });
    if (error) {
      const reason = explain(error);
      setError(reason.charAt(0).toUpperCase() + reason.slice(1));
      setStatus("ready");
      return;
    }
    // Whoever knew the old password should not stay signed in with it.
    await client.auth.signOut({ scope: "others" });
    const { data: { session } } = await client.auth.getSession();
    if (client !== supabase && session) await supabase.auth.setSession(session);
    setStatus("done");
    window.setTimeout(() => router.push("/"), 1500);
  };

  const inputClass =
    "w-full rounded-xl border border-edge bg-canvas py-3 pl-11 pr-4 text-sm text-fg placeholder:text-faint transition-all focus:border-primary-300 focus:bg-surface focus:outline-none focus:ring-4 focus:ring-primary-500/15";

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-canvas p-4">
      <ThemeToggle className="absolute right-4 top-4" />
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-600 text-2xl font-semibold text-white shadow-md">T</div>
          <h1 className="text-2xl font-semibold tracking-tight text-fg">Choose a new password</h1>
          <p className="mt-1 text-sm text-muted">{email && status !== "invalid" ? <>For <strong className="font-semibold text-fg">{email}</strong></> : "For your Townhall account"}</p>
        </div>

        <div className="rounded-2xl border border-edge bg-surface p-8 shadow-lg">
          {status === "checking" && <p className="text-center text-sm text-muted">Checking your reset link…</p>}

          {status === "invalid" && (
            <div className="space-y-4 text-center">
              <p className="text-sm text-fg">This reset link is invalid or has expired.</p>
              <button onClick={() => router.push("/login")} className="text-sm font-semibold text-primary-600 hover:underline">
                Back to sign in
              </button>
            </div>
          )}

          {status === "done" && (
            <div className="flex flex-col items-center gap-3 text-center">
              <CircleCheck className="h-10 w-10 text-emerald-500" aria-hidden />
              <p className="text-sm text-fg">Password updated. Taking you to Townhall…</p>
            </div>
          )}

          {(status === "ready" || status === "saving") && (
            <form onSubmit={submit} className="space-y-5">
              <div>
                <label htmlFor="new-password" className="mb-2 block text-xs font-medium text-muted">New password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                  <input id="new-password" type="password" required minLength={8} autoComplete="new-password" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
              </div>
              <div>
                <label htmlFor="confirm-password" className="mb-2 block text-xs font-medium text-muted">Confirm password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                  <input id="confirm-password" type="password" required minLength={8} autoComplete="new-password" className={inputClass} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
                </div>
              </div>
              {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
              <button
                type="submit"
                disabled={status === "saving"}
                className="w-full rounded-xl bg-primary-600 py-3 text-sm font-semibold text-white shadow-md transition-all hover:bg-primary-700 active:scale-[0.99] disabled:opacity-60"
              >
                {status === "saving" ? "Saving…" : "Update password"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
