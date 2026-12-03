"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useShieldGuard } from "@/components/ShieldGuardProvider";
import { createClient, getSupabaseConfig } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const { toast } = useShieldGuard();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleReset = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      toast("Enter a valid email address.", true);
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
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${window.location.origin}/auth/callback?next=/login`,
        }
      );
      if (error) throw error;
      setSent(true);
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Failed to send reset link.",
        true
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="w" style={{ maxWidth: 440, paddingBlock: 40 }}>
      <div className="card">
        <h2>Reset password</h2>
        {sent ? (
          <div className="grid" style={{ gap: 16 }}>
            <p className="mut sm" style={{ textAlign: "center", margin: 0 }}>
              If an account exists for {email}, a reset link is on its way.
            </p>
            <Link href="/login" className="btn bs bw">
              Back to Log In
            </Link>
          </div>
        ) : (
          <form className="grid" style={{ gap: 16 }} onSubmit={handleReset}>
            <input
              className="in"
              type="email"
              placeholder="Email address"
              aria-label="Email address"
              value={email}
              onChange={(ev) => setEmail(ev.target.value)}
            />
            <button type="submit" className="btn bp bw" disabled={submitting}>
              {submitting ? "Sending..." : "Send Reset Link"}
            </button>
            <Link
              href="/login"
              className="sm"
              style={{
                textAlign: "center",
                color: "var(--g)",
                fontWeight: 600,
              }}
            >
              Back to Log In
            </Link>
          </form>
        )}
      </div>
    </section>
  );
}
