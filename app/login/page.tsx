"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useShieldGuard } from "@/components/ShieldGuardProvider";
import { createClient, getSupabaseConfig } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useShieldGuard();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!email.trim() || !password) {
      toast("Enter your email and password.", true);
      return;
    }

    const { url, key } = getSupabaseConfig();
    if (!url || !key) {
      toast("Supabase is not configured in .env.local yet.", true);
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;

      const firstName =
        String(
          data.user?.user_metadata?.full_name ||
            data.user?.email?.split("@")[0] ||
            ""
        ).split(" ")[0] || "back";
      toast(`Welcome back, ${firstName}.`);
      router.push("/");
      router.refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to log in.", true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    const { url, key } = getSupabaseConfig();
    if (!url || !key) {
      toast("Supabase is not configured in .env.local yet.", true);
      return;
    }

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) throw error;
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Google sign-in failed.",
        true
      );
    }
  };

  return (
    <section className="w" style={{ maxWidth: 440, paddingBlock: 40 }}>
      <div className="card">
        <h2>Log in</h2>
        <form className="grid" style={{ gap: 16 }} onSubmit={handleLogin}>
          <input
            className="in"
            type="email"
            placeholder="Email"
            aria-label="Email"
            autoComplete="email"
            value={email}
            onChange={(ev) => setEmail(ev.target.value)}
          />

          <div style={{ position: "relative" }}>
            <input
              className="in"
              type={showPw ? "text" : "password"}
              placeholder="Password"
              aria-label="Password"
              autoComplete="current-password"
              value={password}
              onChange={(ev) => setPassword(ev.target.value)}
            />
            <button
              type="button"
              className="x"
              aria-label="Show or hide password"
              style={{ position: "absolute", right: 0, top: 0, fontSize: 16 }}
              onClick={() => setShowPw((v) => !v)}
            >
              {showPw ? "🙈" : "👁"}
            </button>
          </div>

          <div
            className="sm"
            style={{ display: "flex", justifyContent: "space-between" }}
          >
            <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input type="checkbox" defaultChecked /> Remember Me
            </label>
            <Link
              href="/forgot-password"
              style={{ color: "var(--g)", fontWeight: 600 }}
            >
              Forgot Password?
            </Link>
          </div>

          <button type="submit" className="btn bp bw" disabled={submitting}>
            {submitting ? "Logging in..." : "Log In"}
          </button>

          <p className="sm mut" style={{ textAlign: "center", margin: 0 }}>
            or
          </p>

          <button
            type="button"
            className="btn bs bw"
            onClick={handleGoogleLogin}
          >
            Continue with Google
          </button>

          <p className="sm mut" style={{ textAlign: "center", margin: 0 }}>
            New here?{" "}
            <Link
              href="/signup"
              style={{ color: "var(--g)", fontWeight: 600 }}
            >
              Sign Up
            </Link>
          </p>
        </form>
      </div>
    </section>
  );
}
