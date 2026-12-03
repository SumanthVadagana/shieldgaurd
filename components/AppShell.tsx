"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { MoonIcon, ScanIcon, ShieldIcon, SunIcon } from "./Icons";
import {
  useShieldGuard,
  type ThemePreference,
} from "./ShieldGuardProvider";
import { ThreeStage } from "./ThreeStage";

const BUSINESS_WHATSAPP = (
  process.env.NEXT_PUBLIC_BUSINESS_WHATSAPP || "919876543210"
).replace(/[^\d]/g, "");

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    profile,
    effectiveTheme,
    theme,
    setThemePref,
    toggleTheme,
    modal,
    setModal,
    analyzeDescription,
    updateProfile,
    signOut,
    toasts,
    toast,
  } = useShieldGuard();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showBackTop, setShowBackTop] = useState(false);
  const [descText, setDescText] = useState("");
  const [profName, setProfName] = useState("");
  const [profPhone, setProfPhone] = useState("");
  const [profArea, setProfArea] = useState("");
  const [savingProf, setSavingProf] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 400);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setModal(null);
        setDropdownOpen(false);
      }
    };
    const onClick = (ev: MouseEvent) => {
      if (
        dropdownOpen &&
        dropdownRef.current &&
        !dropdownRef.current.contains(ev.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("click", onClick);
    };
  }, [dropdownOpen, setModal]);

  useEffect(() => {
    setDropdownOpen(false);
  }, [pathname]);

  const openProfileModal = () => {
    if (!user) {
      router.push("/login");
      return;
    }
    setDropdownOpen(false);
    setProfName(
      profile?.full_name ||
        String(user.user_metadata?.full_name || user.user_metadata?.name || "")
    );
    setProfPhone(profile?.phone || String(user.user_metadata?.phone || ""));
    setProfArea(profile?.area || "");
    setModal({ type: "profile" });
  };

  const handleSaveProfile = async () => {
    if (profName.trim().length < 2) {
      toast("Enter your full name.", true);
      return;
    }
    if (
      profPhone.trim() &&
      !/^[+]?\d[\d\s-]{8,13}$/.test(profPhone.trim())
    ) {
      toast("Enter a valid phone number.", true);
      return;
    }
    setSavingProf(true);
    const ok = await updateProfile({
      full_name: profName,
      phone: profPhone,
      area: profArea,
    });
    setSavingProf(false);
    if (ok) setModal(null);
  };

  const displayName =
    profile?.full_name ||
    String(user?.user_metadata?.full_name || user?.user_metadata?.name || "") ||
    user?.email?.split("@")[0] ||
    "Account";
  const firstName = displayName.split(" ")[0];

  const navItems = [
    { href: "/", label: "Home" },
    { href: "/pricing", label: "Pricing" },
    { href: "/bookings", label: "My Bookings" },
    { href: "/help", label: "Help & Safety" },
  ];

  return (
    <>
      <ThreeStage />
      <div id="app-root">
        <header>
          <div className="w">
            <Link
              href="/"
              className="logo"
              aria-label="ShieldGuard Pest AI home"
            >
              <i>
                <ShieldIcon />
              </i>
              ShieldGuard Pest AI
            </Link>

            <nav className="dn" aria-label="Main navigation">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={pathname === item.href ? "on" : ""}
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="hr">
              <button
                type="button"
                className="ico"
                onClick={toggleTheme}
                aria-label={`Switch to ${
                  effectiveTheme === "dark" ? "light" : "dark"
                } mode`}
                title="Toggle theme"
              >
                {effectiveTheme === "dark" ? <SunIcon /> : <MoonIcon />}
              </button>

              <div
                className="dr"
                ref={dropdownRef}
                style={{ position: "relative" }}
              >
                {user ? (
                  <>
                    <button
                      type="button"
                      className="btn bs"
                      onClick={() => setDropdownOpen((v) => !v)}
                    >
                      {firstName} ▾
                    </button>
                    {dropdownOpen && (
                      <div className="dd">
                        <button
                          type="button"
                          onClick={() => {
                            setDropdownOpen(false);
                            router.push("/bookings");
                          }}
                        >
                          My Bookings
                        </button>
                        <button type="button" onClick={openProfileModal}>
                          Settings
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDropdownOpen(false);
                            router.push("/technician");
                          }}
                        >
                          Technician Portal
                        </button>
                        <button
                          type="button"
                          style={{ color: "#DC2626" }}
                          onClick={() => signOut()}
                        >
                          Log Out
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <Link
                      href="/login"
                      className="btn"
                      style={{ background: "none" }}
                    >
                      Log In
                    </Link>
                    <Link href="/signup" className="btn bs">
                      Sign Up
                    </Link>
                  </>
                )}

                <Link href="/" className="btn bp">
                  Book Inspection
                </Link>
              </div>
            </div>
          </div>
        </header>

        <main className="pg">{children}</main>

        <footer className="ft">
          <div className="w">
            <div className="fg">
              <div>
                <h4>ShieldGuard Pest AI</h4>
                <p>
                  AI-assisted pest identification with safe, professional
                  inspections for homes, campuses, farms and businesses.
                </p>
              </div>
              <div>
                <h4>Explore</h4>
                <Link className="fk" href="/">
                  Home
                </Link>
                <Link className="fk" href="/pricing">
                  Pricing
                </Link>
                <Link className="fk" href="/bookings">
                  My Bookings
                </Link>
                <Link className="fk" href="/help">
                  Help &amp; Safety
                </Link>
                <Link className="fk" href="/technician">
                  Technician Portal
                </Link>
              </div>
              <div>
                <h4>Contact</h4>
                <a className="fk" href="tel:+919876543210">
                  📞 +91 98765 43210
                </a>
                <a className="fk" href="mailto:support@shieldguardpest.in">
                  ✉️ support@shieldguardpest.in
                </a>
                <a
                  className="fk"
                  href={`https://wa.me/${BUSINESS_WHATSAPP}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  💬 WhatsApp
                </a>
              </div>
              <div>
                <h4>Legal</h4>
                <button
                  type="button"
                  className="fk"
                  onClick={() => setModal({ type: "terms" })}
                >
                  Terms of Service
                </button>
                <button
                  type="button"
                  className="fk"
                  onClick={() => setModal({ type: "privacy" })}
                >
                  Privacy Policy
                </button>
                <button type="button" className="fk" onClick={toggleTheme}>
                  Switch theme
                </button>
              </div>
            </div>

            <div
              style={{
                borderTop: "1px solid rgba(255,255,255,.14)",
                paddingTop: 16,
                display: "flex",
                flexWrap: "wrap",
                gap: "8px 16px",
                justifyContent: "space-between",
              }}
            >
              <span>© 2026 ShieldGuard Pest AI</span>
              <span>
                Preliminary AI guidance only. Confirmed on-site by a licensed
                professional.
              </span>
            </div>
          </div>
        </footer>

        <div className="fl">
          {showBackTop && (
            <button
              type="button"
              className="fb"
              aria-label="Back to top"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            >
              ↑
            </button>
          )}
          <a
            className="fb wa"
            href={`https://wa.me/${BUSINESS_WHATSAPP}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat on WhatsApp"
          >
            💬
          </a>
        </div>

        <nav className="tabs" aria-label="Mobile navigation">
          <div>
            <Link href="/" className={`tab${pathname === "/" ? " on" : ""}`}>
              <span style={{ fontSize: 20 }}>🏠</span>Home
            </Link>
            <Link href="/" className="tab fab" aria-label="Scan">
              <i>
                <ScanIcon />
              </i>
              <span>Scan</span>
            </Link>
            <Link
              href="/bookings"
              className={`tab${pathname === "/bookings" ? " on" : ""}`}
            >
              <span style={{ fontSize: 20 }}>📅</span>Bookings
            </Link>
            <Link
              href="/help"
              className={`tab${pathname === "/help" ? " on" : ""}`}
            >
              <span style={{ fontSize: 20 }}>🛟</span>Help
            </Link>
            {user ? (
              <button
                type="button"
                className="tab"
                onClick={openProfileModal}
              >
                <span style={{ fontSize: 20 }}>👤</span>Profile
              </button>
            ) : (
              <Link
                href="/login"
                className={`tab${pathname === "/login" ? " on" : ""}`}
              >
                <span style={{ fontSize: 20 }}>👤</span>Profile
              </Link>
            )}
          </div>
        </nav>

        {modal && (
          <div className="ov" onClick={() => setModal(null)}>
            <div
              className="sh"
              role="dialog"
              aria-modal="true"
              onClick={(ev) => ev.stopPropagation()}
            >
              <div className="hd">
                <h2>
                  {modal.type === "describe" && "Describe the problem"}
                  {modal.type === "terms" && "Terms of Service"}
                  {modal.type === "privacy" && "Privacy Policy"}
                  {modal.type === "profile" && "Profile & Settings"}
                </h2>
                <button
                  type="button"
                  className="x"
                  aria-label="Close"
                  onClick={() => setModal(null)}
                >
                  ✕
                </button>
              </div>

              {modal.type === "describe" && (
                <div>
                  <textarea
                    className="in"
                    placeholder="What do you see, where, and for how long?"
                    aria-label="Describe the pest problem"
                    value={descText}
                    onChange={(ev) => setDescText(ev.target.value)}
                  />
                  <button
                    type="button"
                    className="btn bp bw"
                    style={{ marginTop: 16 }}
                    onClick={() => {
                      const text = descText;
                      setDescText("");
                      analyzeDescription(text);
                    }}
                  >
                    Analyse Description
                  </button>
                </div>
              )}

              {modal.type === "terms" && (
                <div>
                  {[
                    "ShieldGuard Pest AI gives AI-based preliminary pest identification and ballpark estimates. They are guidance only and are confirmed on-site by a licensed technician or agri-expert.",
                    "The final quote is shared after inspection. No payment is due before the service is completed.",
                    "You can cancel or reschedule a booking free of charge before your slot from My Bookings.",
                    "Please provide accurate contact and location details so the team can reach you.",
                    "For emergencies such as snakes, scorpions or wasp hives, call us directly.",
                  ].map((paragraph, i) => (
                    <p
                      key={i}
                      className="sm mut"
                      style={{ margin: "0 0 12px" }}
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>
              )}

              {modal.type === "privacy" && (
                <div>
                  {[
                    "We collect your name, phone, email, location and uploaded photos only to identify pests, give estimates and schedule visits.",
                    "Bookings and profile details are stored securely in Supabase PostgreSQL with Row Level Security.",
                    "Uploaded photos are sent directly for instant AI triage and are not sold or shared outside your inspection request.",
                  ].map((paragraph, i) => (
                    <p
                      key={i}
                      className="sm mut"
                      style={{ margin: "0 0 12px" }}
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>
              )}

              {modal.type === "profile" && user && (
                <div>
                  <div className="grid" style={{ gap: 12 }}>
                    <input
                      className="in"
                      aria-label="Profile Name"
                      placeholder="Full Name"
                      value={profName}
                      onChange={(ev) => setProfName(ev.target.value)}
                    />
                    <input
                      className="in"
                      aria-label="Profile Phone"
                      placeholder="Phone / WhatsApp"
                      inputMode="tel"
                      value={profPhone}
                      onChange={(ev) => setProfPhone(ev.target.value)}
                    />
                    <input
                      className="in"
                      aria-label="Default Area"
                      placeholder="Area / Locality (optional)"
                      value={profArea}
                      onChange={(ev) => setProfArea(ev.target.value)}
                    />
                    <p className="sm mut" style={{ margin: 0 }}>
                      {user.email}
                    </p>
                    <button
                      type="button"
                      className="btn bp bw"
                      disabled={savingProf}
                      onClick={handleSaveProfile}
                    >
                      {savingProf ? "Saving..." : "Save Changes"}
                    </button>
                  </div>

                  <p
                    className="sm mut"
                    style={{ fontWeight: 500, margin: "20px 0 8px" }}
                  >
                    Appearance
                  </p>
                  <div className="pills">
                    {(["light", "dark", "system"] as ThemePreference[]).map(
                      (pref) => (
                        <button
                          key={pref}
                          type="button"
                          className={`pill${theme === pref ? " on" : ""}`}
                          onClick={() => setThemePref(pref)}
                        >
                          {pref.charAt(0).toUpperCase() + pref.slice(1)}
                        </button>
                      )
                    )}
                  </div>

                  <div className="grid" style={{ gap: 12, marginTop: 20 }}>
                    <button
                      type="button"
                      className="btn bs bw"
                      onClick={() => {
                        setModal(null);
                        router.push("/bookings");
                      }}
                    >
                      My Bookings
                    </button>
                    <button
                      type="button"
                      className="btn bs bw dg"
                      onClick={() => signOut()}
                    >
                      Log Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="toasts" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`t${t.isError ? " e" : ""}`}>
              {t.message}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
