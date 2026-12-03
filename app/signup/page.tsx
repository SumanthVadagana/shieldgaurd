"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useShieldGuard } from "@/components/ShieldGuardProvider";
import { createClient, getSupabaseConfig } from "@/lib/supabase/client";

export default function SignupPage() {
  const router = useRouter();
  const { setModal, toast } = useShieldGuard();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [terms, setTerms] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSignup = async (ev: FormEvent) => {
    ev.preventDefault();

    if (fullName.trim().length < 2) {
      toast("Enter your full name.", true);
      return;
    }
    if (!/^[+]?\d[\d\s-]{8,13}$/.test(phone.trim())) {
      toast("Enter a valid phone number.", true);
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      toast("Enter a valid email address.", true);
      return;
    }
    if (password.length < 6) {
      toast("Password must be at least 6 characters.", true);
      return;
    }
    if (password !== confirmPw) {
      toast("Passwords do not match.", true);
      return;
    }
    if (!terms) {
      toast("Accept the Terms and Privacy Policy.", true);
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
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            full_name: fullName.trim(),
            phone: phone.trim(),
          },
        },
      });
      if (error) throw error;

      if (data.user && data.session) {
        await supabase.from("profiles").upsert({
          id: data.user.id,
          full_name: fullName.trim(),
          phone: phone.trim(),
        });
        toast("Account created. Welcome to ShieldGuard.");
        router.push("/");
        router.refresh();
      } else {
        toast("Account created! Please check your email to confirm.");
        router.push("/login");
      }
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Could not create account.",
        true
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="w" style={{ maxWidth: 440, paddingBlock: 40 }}>
      <div className="card">
        <h2>Create your account</h2>
        <form className="grid" style={{ gap: 16 }} onSubmit={handleSignup}>
          <input
            className="in"
            placeholder="Full Name"
            aria-label="Full Name"
            value={fullName}
            onChange={(ev) => setFullName(ev.target.value)}
          />
          <input
            className="in"
            placeholder="Phone / WhatsApp Number"
            aria-label="Phone / WhatsApp Number"
            inputMode="tel"
            value={phone}
            onChange={(ev) => setPhone(ev.target.value)}
          />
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
              autoComplete="new-password"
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

          <input
            className="in"
            type={showPw ? "text" : "password"}
            placeholder="Confirm Password"
            aria-label="Confirm Password"
            autoComplete="new-password"
            value={confirmPw}
            onChange={(ev) => setConfirmPw(ev.target.value)}
          />

          <label className="sm mut" style={{ display: "flex", gap: 8 }}>
            <input
              type="checkbox"
              checked={terms}
              onChange={(ev) => setTerms(ev.target.checked)}
            />
            <span>
              I agree to the{" "}
              <button
                type="button"
                className="lnk"
                style={{ minHeight: 0, padding: 0, fontSize: 14 }}
                onClick={(ev) => {
                  ev.preventDefault();
                  setModal({ type: "terms" });
                }}
              >
                Terms of Service
              </button>{" "}
              and{" "}
              <button
                type="button"
                className="lnk"
                style={{ minHeight: 0, padding: 0, fontSize: 14 }}
                onClick={(ev) => {
                  ev.preventDefault();
                  setModal({ type: "privacy" });
                }}
              >
                Privacy Policy
              </button>
              .
            </span>
          </label>

          <button type="submit" className="btn bp bw" disabled={submitting}>
            {submitting ? "Creating account..." : "Create Account"}
          </button>

          <p className="sm mut" style={{ textAlign: "center", margin: 0 }}>
            Already registered?{" "}
            <Link
              href="/login"
              style={{ color: "var(--g)", fontWeight: 600 }}
            >
              Log In
            </Link>
          </p>
        </form>
      </div>
    </section>
  );
}
