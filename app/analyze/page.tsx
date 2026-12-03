"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type CSSProperties } from "react";
import {
  InspectionReportModal,
  type InspectionReportData,
} from "@/components/InspectionReportModal";
import { useShieldGuard } from "@/components/ShieldGuardProvider";
import {
  buildInfestationSummaryPill,
  ENVIRONMENTS,
  getPestIcon,
  PESTS_BY_ENV,
  SEVERITY_OPTIONS,
  URGENCY_COLORS,
  ZONES_BY_ENV,
} from "@/lib/pest-data";
import { PROPERTY_SIZES } from "@/lib/pricing";

const BUSINESS_WHATSAPP = (
  process.env.NEXT_PUBLIC_BUSINESS_WHATSAPP || "919876543210"
).replace(/[^\d]/g, "");

export default function AnalyzePage() {
  const router = useRouter();
  const {
    scan,
    analyzing,
    updateScanSelection,
    toggleZone,
    addDetectedPest,
    removeDetectedPest,
    toast,
  } = useShieldGuard();

  const [addingPest, setAddingPest] = useState(false);
  const [customPest, setCustomPest] = useState("");
  const [showReport, setShowReport] = useState(false);

  if (!scan) {
    return (
      <section className="w" style={{ maxWidth: 640, paddingBlock: 48 }}>
        <div className="card" style={{ textAlign: "center" }}>
          <h2>No active pest scan</h2>
          <p className="mut sm">
            Upload a pest photo or describe what you see to get an AI triage
            match and instant estimate.
          </p>
          <Link href="/" className="btn bp" style={{ marginTop: 12 }}>
            ← Back to Scan
          </Link>
        </div>
      </section>
    );
  }

  const env = scan.environment;
  const sizes = PROPERTY_SIZES[env];
  const activeSize = sizes.includes(scan.propertySize)
    ? scan.propertySize
    : sizes[1];
  const envZones = ZONES_BY_ENV[env];
  const envPests = PESTS_BY_ENV[env];

  const detectedList =
    scan.detections && scan.detections.length > 0
      ? scan.detections
      : [
          {
            id: "primary",
            pestName: scan.pestName,
            pestCategory: scan.pestCategory,
            confidence: scan.confidence,
            urgency: scan.urgency,
            alternatives: [],
          },
        ];

  const modeBadge =
    "Mode: " +
    ENVIRONMENTS[env].label +
    (env === "farm" && scan.cropType
      ? ` • ${scan.cropType.split(" /")[0]}`
      : "");

  const tipHeading =
    env === "farm"
      ? "Safe IPM & Preventive Field Tips"
      : env === "campus"
        ? "After-Hours Prep Tips"
        : "Immediate Safe Prep Tips";

  const sizeLabel = {
    farm: "Field Size",
    commercial: "Premises",
    campus: "Campus Area",
    home: "Property Size",
  }[env];

  const included =
    env === "farm"
      ? [
          "Field visit & crop scouting",
          "IPM-based treatment plan",
          "Organic-first advice",
        ]
      : env === "campus"
        ? [
            "Campus inspection",
            "Odorless initial treatment",
            "After-hours scheduling",
          ]
        : [
            "Inspection on-site",
            "Initial treatment",
            "Eco-friendly prep check",
          ];

  const summaryPillText = buildInfestationSummaryPill(
    scan.affectedZones || [],
    scan.severity
  );

  const reportData: InspectionReportData = {
    reportId: `RPT-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}`,
    reportDate: new Date().toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
    environment: env,
    cropType: scan.cropType,
    propertySize: activeSize,
    severity: scan.severity,
    affectedZones: scan.affectedZones || [],
    detections: detectedList,
    primaryPestName: scan.pestName,
    confidence: scan.confidence,
    urgency: scan.urgency,
    prepTips: scan.prepTips,
    estimateFormatted: scan.estimate.formatted,
    imageUrl: scan.photoDataUrl,
  };

  const handleShare = async () => {
    const summaryText = [
      "ShieldGuard Pest AI",
      `Mode: ${ENVIRONMENTS[env].label}`,
      `Detected pests: ${detectedList.map((d) => `${d.pestName} (${d.confidence}%)`).join(", ")}`,
      scan.affectedZones?.length
        ? `Affected Zones: ${scan.affectedZones.join(", ")}`
        : "",
      `Size: ${activeSize}`,
      `Severity: ${scan.severity}`,
      `Estimate: ${scan.estimate.formatted}`,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      if (navigator.share) {
        await navigator.share({
          title: "ShieldGuard Pest AI estimate",
          text: summaryText,
        });
        return;
      }
      await navigator.clipboard.writeText(summaryText);
      toast("Estimate copied to clipboard.");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      toast("Could not share. Use WhatsApp on the booking page.", true);
    }
  };

  return (
    <>
      <section className="w grid g12" style={{ paddingBlock: 32 }}>
        <div className="grid" style={{ alignContent: "start" }}>
          <button
            type="button"
            className="lnk"
            style={{ justifySelf: "start" }}
            onClick={() => router.push("/")}
          >
            ← Back
          </button>

          <div
            id="stage"
            data-o="pest"
            className="stg hud"
            style={{ height: 280 }}
          >
            <span className="hl">
              {analyzing ? "AI scan in progress…" : "Scan complete"}
            </span>
            {!analyzing && (
              <div
                className="cr"
                style={{ "--p": scan.confidence } as CSSProperties}
              >
                <b>{scan.confidence}%</b>
              </div>
            )}
          </div>

          {!analyzing && scan.isEmergency && (
            <div className="alert-emergency" role="alert">
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                <span style={{ fontSize: 28, lineHeight: 1 }}>🚨</span>
                <div>
                  <h3 style={{ margin: "0 0 6px", color: "inherit" }}>
                    Emergency Wildlife / Hazard Alert
                  </h3>
                  <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5 }}>
                    {scan.emergencyMessage ||
                      "Keep a safe distance, keep children and pets indoors, do not attempt to handle or disturb it, and call emergency removal immediately."}
                  </p>
                </div>
              </div>
              <div className="pills">
                <a className="btn bp" href="tel:+919876543210">
                  📞 Call Emergency Removal (+91 98765 43210)
                </a>
                <a
                  className="btn bs"
                  href={`https://wa.me/${BUSINESS_WHATSAPP}?text=${encodeURIComponent(
                    `EMERGENCY PEST ALERT: ${scan.pestName} (${ENVIRONMENTS[env].label}). Need immediate removal.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  💬 Emergency WhatsApp
                </a>
              </div>
            </div>
          )}

          {/* Identification Card with Multi-Pest Detection, Confidence & Alternatives */}
          <div className="card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 8,
                marginBottom: 12,
              }}
            >
              <span className="mb" style={{ marginBottom: 0 }}>
                {modeBadge}
              </span>
              {!analyzing && (
                <span className="summary-pill">{summaryPillText}</span>
              )}
            </div>

            <div style={{ display: "flex", gap: 20, alignItems: "center" }}>
              <div className={`th${analyzing ? " sc" : ""}`}>
                {scan.photoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={scan.photoDataUrl} alt="Uploaded pest photo" />
                ) : (
                  getPestIcon(scan.pestName || scan.pestCategory)
                )}
                {analyzing && (
                  <>
                    <div className="shim" />
                    <div className="laser" />
                  </>
                )}
              </div>

              {analyzing ? (
                <div>
                  <b style={{ color: "var(--g)" }}>
                    Scanning image with Gemini AI…
                  </b>
                  <p className="sm mut" style={{ margin: "4px 0 0" }}>
                    Matching visual features &amp; checking for multiple pests
                  </p>
                </div>
              ) : (
                <div className="pg" style={{ flex: 1 }}>
                  <div className="sm mut">
                    AI Identification ({detectedList.length}{" "}
                    {detectedList.length === 1 ? "Match" : "Matches"})
                  </div>
                  <div style={{ fontSize: 13, marginTop: 2 }} className="mut">
                    Preliminary visual triage — confirmed on-site by a licensed
                    technician
                  </div>
                </div>
              )}
            </div>

            {!analyzing && (
              <div style={{ marginTop: 14 }}>
                {detectedList.map((pest, idx) => (
                  <div key={pest.id} className="pest-item">
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                        flexWrap: "wrap",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          flexWrap: "wrap",
                        }}
                      >
                        <span style={{ fontSize: 18 }}>
                          {getPestIcon(pest.pestName)}
                        </span>
                        <span style={{ fontSize: 19, fontWeight: 700 }}>
                          {pest.pestName}
                        </span>
                        {idx === 0 && detectedList.length > 1 && (
                          <span className="alt-chip">Primary</span>
                        )}
                        {pest.isUserAdded && (
                          <span className="alt-chip">Added by you</span>
                        )}
                      </div>

                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <span
                          className="badge"
                          style={{ background: URGENCY_COLORS[pest.urgency] }}
                        >
                          Urgency: {pest.urgency}
                        </span>
                        {detectedList.length > 1 && (
                          <button
                            type="button"
                            className="lnk"
                            style={{
                              minHeight: 28,
                              fontSize: 12,
                              color: "#DC2626",
                            }}
                            onClick={() => removeDetectedPest(pest.id)}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="conf-row">
                      <span>Match Confidence</span>
                      <b style={{ color: "var(--g)" }}>
                        {pest.confidence}% Confidence
                      </b>
                    </div>
                    <div
                      className="conf-track"
                      role="progressbar"
                      aria-valuenow={pest.confidence}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="conf-fill"
                        style={{ width: `${pest.confidence}%` }}
                      />
                    </div>

                    {pest.alternatives && pest.alternatives.length > 0 && (
                      <div className="alt-row">
                        <span className="sm mut" style={{ fontSize: 12 }}>
                          Also consider:
                        </span>
                        {pest.alternatives.map((alt) => (
                          <span key={alt.name} className="alt-chip">
                            {alt.name} ({alt.confidence}%)
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                <div style={{ marginTop: 10 }}>
                  {!addingPest ? (
                    <button
                      type="button"
                      className="btn bs"
                      style={{ minHeight: 38, fontSize: 13 }}
                      onClick={() => setAddingPest(true)}
                    >
                      + Add Another Pest
                    </button>
                  ) : (
                    <div className="report-box" style={{ marginTop: 8 }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 8,
                        }}
                      >
                        <b className="sm">Spotted another pest nearby?</b>
                        <button
                          type="button"
                          className="lnk"
                          style={{ minHeight: 28, fontSize: 12 }}
                          onClick={() => setAddingPest(false)}
                        >
                          Cancel
                        </button>
                      </div>
                      <div className="pills" style={{ marginBottom: 10 }}>
                        {envPests.map((p) => (
                          <button
                            key={p}
                            type="button"
                            className="pill"
                            style={{ minHeight: 36, fontSize: 13 }}
                            onClick={() => {
                              addDetectedPest(p);
                              setAddingPest(false);
                            }}
                          >
                            + {p}
                          </button>
                        ))}
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <input
                          className="in"
                          placeholder="Or type another pest (e.g., Silverfish)"
                          aria-label="Additional pest name"
                          value={customPest}
                          onChange={(ev) => setCustomPest(ev.target.value)}
                        />
                        <button
                          type="button"
                          className="btn bp"
                          onClick={() => {
                            if (customPest.trim().length < 2) return;
                            addDetectedPest(customPest);
                            setCustomPest("");
                            setAddingPest(false);
                          }}
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Infestation Zone Selector */}
          {!analyzing && (
            <div className="card pg">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 8,
                  marginBottom: 12,
                }}
              >
                <h3 style={{ margin: 0 }}>Where was it spotted?</h3>
                <span className="summary-pill">{summaryPillText}</span>
              </div>
              <p className="sm mut" style={{ margin: "0 0 12px" }}>
                Select all affected areas in your{" "}
                {ENVIRONMENTS[env].shortLabel.toLowerCase()} so the technician
                prepares targeted treatment.
              </p>
              <div className="pills">
                {envZones.map((zone) => {
                  const selected = (scan.affectedZones || []).includes(zone);
                  return (
                    <button
                      key={zone}
                      type="button"
                      className={`pill${selected ? " on" : ""}`}
                      aria-pressed={selected}
                      onClick={() => toggleZone(zone)}
                    >
                      {selected ? "✔ " : ""}
                      {zone}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {!analyzing && (
            <>
              {env === "campus" && (
                <div className="safe pg">
                  🛡️ Strict Student-Safe &amp; Odorless Protocol Recommended
                </div>
              )}

              <div className="card pg">
                <h3>{tipHeading}</h3>
                {scan.prepTips.map((tip, index) => (
                  <div key={index} className="tick">
                    <b>✔</b>
                    <span>{tip}</span>
                  </div>
                ))}
              </div>

              <div className="disc pg">
                Preliminary AI guidance only. Final confirmation is performed
                on-site by{" "}
                {env === "farm" ? "an agri-expert" : "a licensed technician"}.
              </div>
            </>
          )}
        </div>

        {/* Quote Card + Actions */}
        <div className="card" style={{ alignSelf: "start" }}>
          <h3>Instant Ballpark Estimate</h3>
          <div
            style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              marginBottom: 12,
            }}
          >
            <span className="summary-pill">{summaryPillText}</span>
            {detectedList.length > 1 && (
              <span className="alt-chip">+15% multi-pest adjustment</span>
            )}
          </div>

          <p className="sm mut" style={{ fontWeight: 500, margin: "16px 0 8px" }}>
            {sizeLabel}
          </p>
          <div className="pills">
            {sizes.map((size) => (
              <button
                key={size}
                type="button"
                className={`pill${activeSize === size ? " on" : ""}`}
                aria-pressed={activeSize === size}
                onClick={() => updateScanSelection({ propertySize: size })}
              >
                {size}
              </button>
            ))}
          </div>

          <p className="sm mut" style={{ fontWeight: 500, margin: "20px 0 8px" }}>
            Severity
          </p>
          <div className="pills">
            {SEVERITY_OPTIONS.map((sev) => (
              <button
                key={sev}
                type="button"
                className={`pill${scan.severity === sev ? " on" : ""}`}
                aria-pressed={scan.severity === sev}
                onClick={() => updateScanSelection({ severity: sev })}
              >
                {sev}
              </button>
            ))}
          </div>

          <div className="est" aria-live="polite">
            <p className="sm mut">Estimated cost</p>
            <p className="pr" key={scan.estimate.formatted}>
              {scan.estimate.formatted}
            </p>
          </div>

          {included.map((item) => (
            <div key={item} className="tick" style={{ color: "var(--fg)" }}>
              <b>✔</b>
              <span>{item}</span>
            </div>
          ))}

          {scan.severity === "Severe" && (
            <div className="alert" style={{ marginTop: 12 }}>
              <span style={{ fontSize: 20 }}>⚠️</span>
              <p style={{ margin: 0 }}>
                Severe cases spread fast. Call for priority scheduling:{" "}
                <a
                  href="tel:+919876543210"
                  style={{ textDecoration: "underline" }}
                >
                  <b>+91 98765 43210</b>
                </a>
              </p>
            </div>
          )}

          <button
            type="button"
            className="btn bp bw"
            style={{ marginTop: 12 }}
            disabled={analyzing}
            onClick={() => router.push("/book")}
          >
            Proceed to Book {env === "farm" ? "Field Visit" : "Inspection"} →
          </button>
          <button
            type="button"
            className="btn bs bw"
            style={{ marginTop: 12 }}
            disabled={analyzing}
            onClick={() => setShowReport(true)}
          >
            📄 Download Inspection Report (PDF)
          </button>
          <button
            type="button"
            className="btn bs bw"
            style={{ marginTop: 12 }}
            onClick={() => router.push("/")}
          >
            Upload Another Photo
          </button>
          <button
            type="button"
            className="btn bs bw"
            style={{ marginTop: 12 }}
            onClick={handleShare}
          >
            🔗 Share Estimate
          </button>
          <a
            className="btn bs bw"
            style={{ marginTop: 12 }}
            href="tel:+919876543210"
          >
            📞 Call a Technician
          </a>
        </div>
      </section>

      {showReport && (
        <InspectionReportModal
          report={reportData}
          onClose={() => setShowReport(false)}
        />
      )}
    </>
  );
}
