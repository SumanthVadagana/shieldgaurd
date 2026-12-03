"use client";

import { useEffect } from "react";
import {
  ENVIRONMENTS,
  URGENCY_COLORS,
  type DetectedPest,
  type UrgencyLevel,
} from "@/lib/pest-data";
import type { EnvironmentMode } from "@/lib/pricing";

export interface InspectionReportData {
  reportId: string;
  reportDate: string;
  environment: EnvironmentMode;
  cropType?: string | null;
  propertySize: string;
  severity: string;
  affectedZones: string[];
  detections: DetectedPest[];
  primaryPestName: string;
  confidence: number;
  urgency: UrgencyLevel;
  prepTips: string[];
  estimateFormatted: string;
  imageUrl?: string | null;
  customerName?: string;
  area?: string;
}

export function InspectionReportModal({
  report,
  onClose,
}: {
  report: InspectionReportData;
  onClose: () => void;
}) {
  useEffect(() => {
    document.body.classList.add("printing-report");
    return () => {
      document.body.classList.remove("printing-report");
    };
  }, []);

  const envLabel = ENVIRONMENTS[report.environment]?.label || report.environment;

  return (
    <div className="ov report-overlay" onClick={onClose}>
      <div
        className="sh report-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="ShieldGuard Official Preliminary Inspection Report"
        onClick={(ev) => ev.stopPropagation()}
      >
        <div className="hd no-print">
          <h2>Official Inspection Report</h2>
          <button
            type="button"
            className="x"
            aria-label="Close report"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="report-header">
          <div>
            <div
              style={{
                fontWeight: 800,
                fontSize: 18,
                color: "var(--g)",
                fontFamily: "var(--font-playfair), Georgia, serif",
              }}
            >
              🛡️ ShieldGuard Pest AI
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
              Official Preliminary Inspection Report
            </div>
          </div>
          <div style={{ textAlign: "right", fontSize: 12 }}>
            <div>
              <b>Report ID:</b> {report.reportId}
            </div>
            <div>
              <b>Date:</b> {report.reportDate}
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: 16,
            alignItems: "center",
            flexWrap: "wrap",
            marginBottom: 14,
          }}
        >
          {report.imageUrl && (
            <div
              style={{
                width: 96,
                height: 96,
                borderRadius: 12,
                overflow: "hidden",
                border: "1px solid var(--bd)",
                flex: "none",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={report.imageUrl}
                alt="Pest inspection photo"
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </div>
          )}

          <div style={{ flex: 1, minWidth: 220 }}>
            <div className="sm mut">Primary Preliminary Match</div>
            <div style={{ fontSize: 20, fontWeight: 700 }}>
              {report.primaryPestName}
            </div>
            <div
              style={{
                display: "flex",
                gap: 8,
                alignItems: "center",
                flexWrap: "wrap",
                marginTop: 6,
              }}
            >
              <span
                className="badge"
                style={{ background: URGENCY_COLORS[report.urgency] }}
              >
                Urgency: {report.urgency}
              </span>
              <span className="sm mut">
                {report.confidence}% Preliminary Confidence
              </span>
            </div>
          </div>
        </div>

        <div className="report-grid">
          <div className="report-box">
            <div className="sm mut">Environment &amp; Premises</div>
            <div style={{ fontWeight: 700, marginTop: 4 }}>
              {envLabel} · {report.propertySize}
            </div>
            {report.cropType && (
              <div className="sm mut" style={{ marginTop: 2 }}>
                Crop: {report.cropType}
              </div>
            )}
            <div className="sm mut" style={{ marginTop: 2 }}>
              Severity: {report.severity}
            </div>
          </div>

          <div className="report-box">
            <div className="sm mut">Affected Zones</div>
            <div style={{ fontWeight: 600, marginTop: 4, fontSize: 14 }}>
              {report.affectedZones.length > 0
                ? report.affectedZones.join(", ")
                : "General / Whole Premises"}
            </div>
            {report.area && (
              <div className="sm mut" style={{ marginTop: 2 }}>
                Location: {report.area}
              </div>
            )}
          </div>

          <div className="report-box">
            <div className="sm mut">Deterministic INR Estimate</div>
            <div
              style={{
                fontWeight: 800,
                fontSize: 18,
                color: "var(--g)",
                marginTop: 4,
              }}
            >
              {report.estimateFormatted}
            </div>
            <div className="sm mut" style={{ marginTop: 2 }}>
              Zero upfront payment · Pay after service
            </div>
          </div>
        </div>

        {report.detections.length > 0 && (
          <div className="report-box" style={{ marginBottom: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>
              Detected Pest(s) &amp; Differential Matches
            </div>
            {report.detections.map((p) => (
              <div
                key={p.id}
                style={{
                  fontSize: 13,
                  padding: "4px 0",
                  borderTop: "1px solid var(--bd)",
                }}
              >
                <b>{p.pestName}</b> — {p.confidence}% confidence ({p.urgency}{" "}
                urgency)
                {p.alternatives.length > 0 && (
                  <span className="mut">
                    {" "}
                    · Also consider:{" "}
                    {p.alternatives
                      .map((a) => `${a.name} (${a.confidence}%)`)
                      .join(", ")}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="report-box" style={{ marginBottom: 14 }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
            Recommended Safe Non-Chemical Prep / IPM Steps
          </div>
          {report.prepTips.map((tip, i) => (
            <div key={i} className="tick" style={{ marginBottom: 6 }}>
              <b>✔</b>
              <span>{tip}</span>
            </div>
          ))}
        </div>

        <div
          style={{
            fontSize: 12,
            color: "var(--mut)",
            borderTop: "1px solid var(--bd)",
            paddingTop: 10,
          }}
        >
          <b>Disclaimer:</b> This report provides AI-assisted preliminary
          identification and deterministic ballpark pricing only. Final pest
          species confirmation, treatment scope, and final quote are verified
          on-site by a licensed ShieldGuard technician or agri-expert. Never mix
          or apply restricted chemical pesticides independently.
        </div>

        <div className="pills no-print" style={{ marginTop: 18 }}>
          <button
            type="button"
            className="btn bp"
            style={{ flex: 1 }}
            onClick={() => window.print()}
          >
            🖨️ Print / Save as PDF
          </button>
          <button type="button" className="btn bs" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
