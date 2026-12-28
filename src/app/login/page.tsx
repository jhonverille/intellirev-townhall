"use client";

import React, { useEffect, useState } from "react";
import { sendPasswordReset, supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Lock, Mail, User, ChevronRight } from "lucide-react";

import { explain, notify } from "@/lib/notify";

const INACTIVE_MESSAGE = "Your account isn't active. If you just signed up, an admin needs to approve it first.";

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
    fullName: "",
  });

  useEffect(() => {
    // useSession sends people here with ?reason=inactive when it signs them out.
    if (new URLSearchParams(window.location.search).get("reason") === "inactive") setError(INACTIVE_MESSAGE);
    // Someone who is still signed in does not need this page.
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      const { data: isActive } = await supabase.rpc("is_active_user");
      if (isActive) router.replace("/");
    })();
  }, [router]);

  const handleForgotPassword = async () => {
    const email = formData.email.trim();
    if (!email) {
      setError("Enter your email address first, then click “Forgot password?”.");
      return;
    }
    setLoading(true);
    setError(null);
    const { error } = await sendPasswordReset(email);
    setLoading(false);
    if (error) setError(sentence(explain(error)));
    else notify(`If an account exists for ${email}, a reset link is on its way.`, "info");
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    const fullName = formData.fullName.trim();
    if (!isLogin && !fullName) return setError("Enter your full name.");
    if (!isLogin && formData.password.length < 8) return setError("Use a password of at least 8 characters.");
    setLoading(true);
    setError(null);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email: formData.email,
          password: formData.password,
        });
        if (error) throw error;
        const { data: isActive } = await supabase.rpc("is_active_user");
        if (isActive === false) {
          await supabase.auth.signOut();
          throw new Error(INACTIVE_MESSAGE);
        }
        router.push("/");
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: formData.email,
          password: formData.password,
          options: {
            data: {
              full_name: fullName,
            },
          },
        });
        if (error) throw error;
        // With email confirmation off, signing up also signs you in; the account isn't active yet.
        if (data.session) await supabase.auth.signOut();
        notify(
          data.session
            ? "Account created. You can sign in once an admin approves it."
            : "Account created. Confirm your email, then wait for an admin to approve it."
        );
        setIsLogin(true);
      }
    } catch (err: any) {
      setError(sentence(explain(err)));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative grid min-h-screen bg-canvas lg:grid-cols-2">
      <div className="bg-brand hidden border-r border-edge lg:block" aria-hidden />
      <ThemeToggle className="absolute right-4 top-4" />
      <div className="m-auto w-full max-w-md px-4 py-16">
        {/* Logo Section */}
        <div className="mb-8">
          <h1 className="text-7xl text-fg sm:text-8xl">Townhall</h1>
          <p className="eyebrow mt-2 text-primary-600">
            {isLogin ? "Welcome back to your workspace" : "Join your company's internal network"}
          </p>
        </div>

        {/* Auth Card */}
        <div className="bg-surface rounded border border-edge overflow-hidden">
          <div className="p-6 sm:p-8">
            <form onSubmit={handleAuth} className="space-y-5">
              {!isLogin && (
                <>
                  <div>
                    <label htmlFor="full-name" className="block text-xs font-medium text-muted mb-2">Full Name</label>
                    <div className="relative group">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted group-focus-within:text-primary-500 transition-colors" />
                      <input
                        id="full-name"
                        type="text"
                        required
                        maxLength={100}
                        autoComplete="name"
                        placeholder="John Doe"
                        className="w-full bg-canvas border border-edge rounded-xl py-3 pl-11 pr-4 text-sm text-fg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all"
                        value={formData.fullName}
                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label htmlFor="email" className="block text-xs font-medium text-muted mb-2">Email Address</label>
                <div className="relative group">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted group-focus-within:text-primary-500 transition-colors" />
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="name@company.com"
                    className="w-full bg-canvas border border-edge rounded-xl py-3 pl-11 pr-4 text-sm text-fg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label htmlFor="password" className="block text-xs font-medium text-muted">Password{!isLogin && " (at least 8 characters)"}</label>
                  {isLogin && (
                    <button type="button" onClick={handleForgotPassword} disabled={loading} className="text-xs font-medium text-primary-600 hover:underline disabled:opacity-50">
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative group">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted group-focus-within:text-primary-500 transition-colors" />
                  <input
                    id="password"
                    type="password"
                    required
                    autoComplete={isLogin ? "current-password" : "new-password"}
                    placeholder="••••••••"
                    className="w-full bg-canvas border border-edge rounded-xl py-3 pl-11 pr-4 text-sm text-fg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-all"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  />
                </div>
              </div>

              {error && (
                <div role="alert" className="bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 p-3 rounded-xl text-xs font-medium border border-red-100 dark:border-red-500/30 italic">
                  ⚠ {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-ink hover:bg-primary-600 text-ink-fg py-4 rounded-xl text-sm font-medium uppercase tracking-wider flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-70"
              >
                {loading ? "Authenticating..." : (isLogin ? "Sign In" : "Create Account")}
                <ChevronRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          <div className="bg-canvas p-6 border-t border-edge-soft text-center">
            <p className="text-sm text-muted">
              {isLogin ? "New to the platform?" : "Already have an account?"}
              <button
                type="button"
                onClick={() => { setIsLogin(!isLogin); setError(null); }}
                className="ml-2 text-primary-600 font-semibold hover:underline"
              >
                {isLogin ? "Sign Up" : "Log In"}
              </button>
            </p>
          </div>
        </div>

        {/* Footer info */}
        <p className="text-muted text-xs mt-6">
          By continuing, you agree to our Internal Network Guidelines.
        </p>
      </div>
    </div>
  );
}
