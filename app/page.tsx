"use client";

import { useRef, useState } from "react";
import { EnvironmentSelector } from "@/components/EnvironmentSelector";
import { useShieldGuard } from "@/components/ShieldGuardProvider";
import {
  CROP_OPTIONS,
  ENVIRONMENTS,
  PEST_ICONS,
  PEST_URGENCY,
  PESTS_BY_ENV,
  stripPestParens,
} from "@/lib/pest-data";
import { formatInr, getStartingPriceInr } from "@/lib/pricing";

export default function HomePage() {
  const {
    environment,
    cropType,
    setCropType,
    analyzePhoto,
    selectQuickPest,
    setModal,
    analyzing,
  } = useShieldGuard();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const envPests = PESTS_BY_ENV[environment];
  const marqueeText = Array(6)
    .fill(
      envPests
        .map((p) => `${PEST_ICONS[stripPestParens(p)] || "🛡️"} ${p} control`)
        .join("   ·   ")
    )
    .join("   ·   ");

  return (
    <>
      <section className="hero">
        <div className="w grid g12">
          <div>
            <span className="chip">★ Trusted by 12,000+ households</span>
            <h1>Instant AI Pest Identification &amp; Safe Inspection Booking</h1>
            <p
              className="mut"
              style={{ fontSize: 18, maxWidth: 480, margin: "16px 0 24px" }}
            >
              Identify pests instantly with our AI technology and schedule
              safe, professional inspections.
            </p>
            <div className="pills">
              <button
                type="button"
                className="btn bp"
                disabled={analyzing}
                onClick={() => fileInputRef.current?.click()}
              >
                📷 {analyzing ? "Analyzing..." : "Scan / Upload Pest Photo"}
              </button>
              <button
                type="button"
                className="btn bs"
                onClick={() => setModal({ type: "describe" })}
              >
                Describe Problem
              </button>
            </div>
            <div
              className="pills sm mut"
              style={{ gap: "12px 24px", marginTop: 32, fontWeight: 500 }}
            >
              <span>✔ Licensed Technicians</span>
              <span>✔ Safe Prep Guidance</span>
              <span>✔ Instant Estimate</span>
            </div>
          </div>

          <div>
            <EnvironmentSelector />
            <div className="card">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                onChange={(ev) => {
                  const file = ev.target.files?.[0];
                  if (file) analyzePhoto(file);
                  ev.target.value = "";
                }}
              />

              <div
                className={`drop${dragging ? " d" : ""}`}
                onDragOver={(ev) => {
                  ev.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(ev) => {
                  ev.preventDefault();
                  setDragging(false);
                  const file = ev.dataTransfer.files?.[0];
                  if (file) analyzePhoto(file);
                }}
              >
                <div>
                  <div style={{ fontSize: 28 }}>⬆️</div>
                  <p className="sm" style={{ fontWeight: 500, margin: "6px 0 0" }}>
                    Drag &amp; drop pest or damage photo here
                  </p>
                  <button
                    type="button"
                    className="lnk"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Browse Files
                  </button>
                </div>
              </div>

              {environment === "farm" && (
                <div>
                  <p
                    className="sm mut"
                    style={{ fontWeight: 500, margin: "20px 0 8px" }}
                  >
                    Crop Type{" "}
                    <span style={{ fontWeight: 400 }}>(optional)</span>
                  </p>
                  <select
                    className="in"
                    aria-label="Crop Type"
                    value={cropType}
                    onChange={(ev) => setCropType(ev.target.value)}
                  >
                    <option value="">Select crop</option>
                    {CROP_OPTIONS.map((crop) => (
                      <option key={crop} value={crop}>
                        {crop}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <p
                className="sm mut"
                style={{ fontWeight: 500, margin: "20px 0 8px" }}
              >
                Quick-select
              </p>
              <div className="pills">
                {envPests.map((pest) => (
                  <button
                    key={pest}
                    type="button"
                    className="pill"
                    onClick={() => selectQuickPest(pest)}
                  >
                    {pest}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="steps">
        <div className="w">
          <ol>
            {["Upload Photo", "AI Triage & Quote", "Book Technician"].map(
              (label, i) => (
                <li key={label}>
                  <span className="num">{i + 1}</span>
                  {label}
                  {i < 2 && (
                    <span className="mut" style={{ marginLeft: 8 }}>
                      →
                    </span>
                  )}
                </li>
              )
            )}
          </ol>
        </div>
      </section>

      <section className="mq" aria-hidden="true">
        <div>{marqueeText}</div>
      </section>

      <section className="w" style={{ paddingTop: 64 }}>
        <h2 style={{ fontSize: 32, textAlign: "center", margin: "0 0 8px" }}>
          Pests we handle
        </h2>
        <p className="mut" style={{ textAlign: "center", margin: "0 0 36px" }}>
          Showing {ENVIRONMENTS[environment].label} pests. Switch mode above to
          see others.
        </p>
        <div className="f4">
          {envPests.map((pest) => {
            const base = stripPestParens(pest);
            const urgency = PEST_URGENCY[base] || "Medium";
            const startingPrice = getStartingPriceInr(environment, pest);
            return (
              <div key={pest} className="card">
                <div className="med">{PEST_ICONS[base] || "🛡️"}</div>
                <h3 style={{ marginTop: 16 }}>{pest}</h3>
                <p className="mut sm" style={{ margin: "0 0 16px" }}>
                  Urgency: {urgency} · from {formatInr(startingPrice)}
                </p>
                <button
                  type="button"
                  className="btn bs bw"
                  onClick={() => selectQuickPest(pest)}
                >
                  Get Instant Estimate
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="w" style={{ paddingBlock: 64 }}>
        <h2 style={{ fontSize: 32, textAlign: "center", margin: "0 0 8px" }}>
          Pest control you can trust
        </h2>
        <p
          className="mut"
          style={{
            textAlign: "center",
            maxWidth: 520,
            margin: "0 auto 36px",
          }}
        >
          From first photo to final treatment, every step is clear, safe and
          supervised by licensed professionals.
        </p>
        <div className="f3">
          {[
            [
              "🔍",
              "Identify in seconds",
              "Upload a photo and our AI matches the pest, rates urgency and gives safe prep steps instantly.",
            ],
            [
              "🛡️",
              "Safe by design",
              "Child- and pet-safe products, clear re-entry times and no chemical mixing advice, ever.",
            ],
            [
              "💰",
              "Fair, upfront pricing",
              "See a live ballpark in rupees before you book. Pay only after the service is done.",
            ],
          ].map(([icon, title, copy]) => (
            <div key={title} className="card">
              <div className="med">{icon}</div>
              <h3 style={{ marginTop: 16 }}>{title}</h3>
              <p className="mut sm" style={{ margin: 0 }}>
                {copy}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="band">
        <div
          className="w grid"
          style={{
            gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))",
            paddingBlock: 48,
            textAlign: "center",
            gap: 28,
          }}
        >
          {[
            ["12,400+", "Homes protected"],
            ["98%", "Customer satisfaction"],
            ["45 min", "Average response time"],
            ["320+", "Licensed technicians"],
          ].map(([num, label]) => (
            <div key={label}>
              <div className="big">{num}</div>
              <div className="sm">{label}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="w" style={{ paddingBlock: 64 }}>
        <h2 style={{ fontSize: 32, textAlign: "center", margin: "0 0 36px" }}>
          Families who sleep easier
        </h2>
        <div className="f3">
          {[
            [
              "Priya S.",
              "Bengaluru",
              "Sent a photo at night and had a technician the next morning. Clear price, no surprises.",
            ],
            [
              "Rahul M.",
              "Hyderabad",
              "The prep tips were practical and safe for my toddler. A very professional team.",
            ],
            [
              "Anita K.",
              "Chennai",
              "Booking took two minutes and the estimate was spot on after the inspection.",
            ],
          ].map(([name, city, quote]) => (
            <div key={name} className="card">
              <div style={{ color: "#B8892B", letterSpacing: 2 }}>★★★★★</div>
              <p
                style={{
                  margin: "12px 0 16px",
                  fontFamily: "var(--font-playfair), Georgia, serif",
                  fontSize: 17,
                  lineHeight: 1.5,
                }}
              >
                “{quote}”
              </p>
              <b className="sm">{name}</b>
              <span className="mut sm"> · {city}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="w" style={{ paddingBottom: 24 }}>
        <div className="cta">
          <div>
            <h2 style={{ fontSize: 30, margin: "0 0 8px", color: "#fff" }}>
              Ready to protect your home?
            </h2>
            <p style={{ margin: "0 0 20px", color: "#C9D8CE" }}>
              Scan a photo now and get your instant estimate in under a minute.
            </p>
            <button
              type="button"
              className="btn bp"
              style={{ background: "#D4AF5A", color: "#0B2E22" }}
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            >
              Start your free scan
            </button>
          </div>
          <svg
            width="130"
            height="130"
            viewBox="0 0 120 120"
            aria-hidden="true"
          >
            <defs>
              <path
                id="cp"
                d="M60,60 m-46,0 a46,46 0 1,1 92,0 a46,46 0 1,1 -92,0"
              />
            </defs>
            <circle
              cx="60"
              cy="60"
              r="57"
              fill="#0B2E22"
              stroke="#D4AF5A"
              strokeWidth="3"
            />
            <g className="spin">
              <text fontSize="8" fill="#F3E3B3" letterSpacing="1.4">
                <textPath href="#cp">
                  LICENSED · INSURED · CERTIFIED · TRUSTED ·
                </textPath>
              </text>
            </g>
            <path
              d="M60 38l16 6v12c0 10-7 16-16 19-9-3-16-9-16-19V44z"
              fill="none"
              stroke="#D4AF5A"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path
              d="M52 57l6 6 11-12"
              fill="none"
              stroke="#D4AF5A"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </section>
    </>
  );
}
