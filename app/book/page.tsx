"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useShieldGuard } from "@/components/ShieldGuardProvider";
import {
  buildInfestationSummaryPill,
  buildPropertyLabel,
  ENVIRONMENTS,
  formatDayLabel,
  getDayList,
  TIME_SLOTS,
  type BookingRecord,
  type PassportEvent,
} from "@/lib/pest-data";

const BUSINESS_WHATSAPP = (
  process.env.NEXT_PUBLIC_BUSINESS_WHATSAPP || "919876543210"
).replace(/[^\d]/g, "");

function downloadCalendarIcs(booking: BookingRecord) {
  const slotHours: Record<string, [number, number]> = {
    "Morning 9–12": [9, 12],
    "Afternoon 12–4": [12, 16],
    "Evening 4–7": [16, 19],
  };
  const hours = slotHours[booking.time_slot] || [9, 12];
  const datePart = /^\d{4}-\d{2}-\d{2}$/.test(booking.preferred_date)
    ? booking.preferred_date.replace(/-/g, "")
    : getDayList()[0].iso.replace(/-/g, "");
  const pad = (n: number) => String(n).padStart(2, "0");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ShieldGuard Pest AI//EN",
    "BEGIN:VEVENT",
    `UID:${booking.booking_code}@shieldguardpest.in`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART:${datePart}T${pad(hours[0])}0000`,
    `DTEND:${datePart}T${pad(hours[1])}0000`,
    `SUMMARY:ShieldGuard ${booking.pest_name} inspection`,
    `LOCATION:${booking.area.replace(/[,;]/g, " ")}`,
    `DESCRIPTION:Booking ${booking.booking_code} / ${ENVIRONMENTS[booking.environment].label} / ${booking.price_range}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `shieldguard-${booking.booking_code}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function BookPage() {
  const router = useRouter();
  const { scan, user, profile, recordBookingLocally, toast } = useShieldGuard();

  const days = getDayList();
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [area, setArea] = useState("");
  const [notes, setNotes] = useState("");
  const [preferredDate, setPreferredDate] = useState(
    days[1]?.iso || days[0].iso
  );
  const [timeSlot, setTimeSlot] = useState("");
  const [preferAfterHours, setPreferAfterHours] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<{
    booking: BookingRecord;
    whatsappUrl: string;
  } | null>(null);

  useEffect(() => {
    if (profile) {
      setCustomerName((prev) => prev || profile.full_name || "");
      setCustomerPhone((prev) => prev || profile.phone || "");
      setArea((prev) => prev || profile.area || "");
    } else if (user) {
      const meta = user.user_metadata || {};
      setCustomerName((prev) =>
        prev || String(meta.full_name || meta.name || "")
      );
      setCustomerPhone((prev) => prev || String(meta.phone || ""));
    }
  }, [profile, user]);

  if (!scan) {
    return (
      <section className="w" style={{ maxWidth: 640, paddingBlock: 48 }}>
        <div className="card" style={{ textAlign: "center" }}>
          <h2>Select a pest first</h2>
          <p className="mut sm">
            Upload a pest photo or pick a pest mode to generate an estimate
            before booking.
          </p>
          <Link href="/" className="btn bp" style={{ marginTop: 12 }}>
            ← Go to Home
          </Link>
        </div>
      </section>
    );
  }

  const env = scan.environment;
  const heading = {
    home: "Schedule On-Site Inspection",
    commercial: "Schedule On-Site Inspection",
    campus: "Schedule Campus Inspection",
    farm: "Request Field Visit / Agri-Expert",
  }[env];

  const ctaLabel = {
    home: "Confirm Inspection Booking",
    commercial: "Confirm Inspection Booking",
    campus: "Confirm Campus Inspection",
    farm: "Confirm Field Visit Request",
  }[env];

  const areaPlaceholder =
    env === "farm" ? "Village / Mandal / District" : "Area / Locality";

  const sizeLabel = {
    farm: "Field Size",
    commercial: "Premises",
    campus: "Campus Area",
    home: "Property Size",
  }[env];

  const dayDisplay = formatDayLabel(preferredDate);
  const affectedZones = scan.affectedZones || [];
  const summaryPill = buildInfestationSummaryPill(affectedZones, scan.severity);
  const propertyLabel = buildPropertyLabel(
    env,
    scan.propertySize,
    scan.cropType
  );

  const previewWa = `https://wa.me/${BUSINESS_WHATSAPP}?text=${encodeURIComponent(
    [
      "ShieldGuard Pest AI inspection",
      `Environment: ${ENVIRONMENTS[env].label}`,
      scan.cropType ? `Crop Type: ${scan.cropType}` : "",
      `Pest: ${scan.pestName}`,
      `${sizeLabel}: ${scan.propertySize}`,
      `Severity: ${scan.severity}`,
      affectedZones.length > 0
        ? `Affected Zones: ${affectedZones.join(", ")}`
        : "",
      `Estimate: ${scan.estimate.formatted}`,
      `When: ${dayDisplay}${timeSlot ? `, ${timeSlot}` : ""}`,
      env === "campus" && preferAfterHours
        ? "Visit window: Weekend / after-hours (no students present)"
        : "",
      `${env === "farm" ? "Location" : "Area"}: ${area || "-"}`,
      notes ? `Notes: ${notes}` : "",
    ]
      .filter(Boolean)
      .join("\n")
  )}`;

  const summaryRows: Array<[string, string]> = [
    ["Environment", ENVIRONMENTS[env].label],
    ...(scan.cropType
      ? [["Crop Type", scan.cropType] as [string, string]]
      : []),
    ["Likely Pest", scan.pestName],
    [sizeLabel, scan.propertySize],
    ["Severity", scan.severity],
    ...(affectedZones.length > 0
      ? [["Affected Zones", affectedZones.join(", ")] as [string, string]]
      : []),
    ["Estimated Range", scan.estimate.formatted],
    ["Preferred Slot", `${dayDisplay}${timeSlot ? `, ${timeSlot}` : ""}`],
    ...(env === "campus" && preferAfterHours
      ? [["Visit Window", "After-hours / weekend"] as [string, string]]
      : []),
  ];

  const handleConfirm = async () => {
    if (customerName.trim().length < 2) {
      toast("Enter your full name.", true);
      return;
    }
    if (!/^[+]?\d[\d\s-]{8,13}$/.test(customerPhone.trim())) {
      toast("Enter a valid phone number.", true);
      return;
    }
    if (area.trim().length < 2) {
      toast(
        env === "farm"
          ? "Enter your village / mandal / district."
          : "Enter your area or locality.",
        true
      );
      return;
    }
    if (!timeSlot) {
      toast("Choose a preferred time slot.", true);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        environment: env,
        cropType: env === "farm" ? scan.cropType || null : null,
        propertyLabel,
        pestName: scan.pestName,
        pestCategory: scan.pestCategory,
        urgency: scan.urgency,
        propertySize: scan.propertySize,
        severity: scan.severity,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        area: area.trim(),
        preferredDate,
        timeSlot,
        preferAfterHours: env === "campus" && preferAfterHours,
        notes: notes.trim() || null,
        affectedZones,
        detections: scan.detections || [],
        prepTips: scan.prepTips || [],
        imageBase64: scan.photoDataUrl || null,
        mimeType: scan.photoDataUrl ? "image/jpeg" : null,
      };

      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Could not create booking.");
      }

      const savedBooking: BookingRecord = {
        ...data.booking,
        image_url: data.booking.image_url || scan.photoDataUrl || null,
      };
      const events = (data.passportEvents || []) as PassportEvent[];
      recordBookingLocally(savedBooking, events);
      setConfirmed({
        booking: savedBooking,
        whatsappUrl: data.whatsappUrl || previewWa,
      });
      toast(`Booking ${savedBooking.booking_code} confirmed.`);
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Failed to save booking.",
        true
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="w grid g12" style={{ paddingBlock: 32 }}>
      <div className="card">
        <button
          type="button"
          className="lnk"
          onClick={() => router.push("/analyze")}
        >
          ← Back to estimate
        </button>
        <h2>{heading}</h2>

        <div className="grid" style={{ gap: 16 }}>
          <input
            className="in"
            placeholder="Full Name"
            aria-label="Full Name"
            value={customerName}
            onChange={(ev) => setCustomerName(ev.target.value)}
          />
          <input
            className="in"
            placeholder="Phone / WhatsApp Number"
            aria-label="Phone"
            inputMode="tel"
            value={customerPhone}
            onChange={(ev) => setCustomerPhone(ev.target.value)}
          />
          <input
            className="in"
            placeholder={areaPlaceholder}
            aria-label="Area"
            value={area}
            onChange={(ev) => setArea(ev.target.value)}
          />
          <textarea
            className="in"
            placeholder="Notes for the visit (optional)"
            aria-label="Notes"
            style={{ height: 90 }}
            value={notes}
            onChange={(ev) => setNotes(ev.target.value)}
          />

          <div>
            <p className="sm mut" style={{ fontWeight: 500, margin: "0 0 8px" }}>
              Preferred Date
            </p>
            <div className="pills">
              {days.map((d) => (
                <button
                  key={d.iso}
                  type="button"
                  className={`pill${preferredDate === d.iso ? " on" : ""}`}
                  aria-pressed={preferredDate === d.iso}
                  onClick={() => setPreferredDate(d.iso)}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="sm mut" style={{ fontWeight: 500, margin: "0 0 8px" }}>
              Preferred Time
            </p>
            <div
              className="grid"
              style={{
                gap: 8,
                gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))",
              }}
            >
              {TIME_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  className={`slot${timeSlot === slot ? " on" : ""}`}
                  aria-pressed={timeSlot === slot}
                  onClick={() => setTimeSlot(slot)}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>

          {env === "campus" && (
            <label
              className="sm"
              style={{
                display: "flex",
                gap: 10,
                alignItems: "flex-start",
                minHeight: 44,
              }}
            >
              <input
                type="checkbox"
                checked={preferAfterHours}
                onChange={(ev) => setPreferAfterHours(ev.target.checked)}
              />
              <span>
                Prefer Weekend / After-Hours Visit (No Students Present)
              </span>
            </label>
          )}
        </div>

        <button
          type="button"
          className="btn bp bw"
          style={{ marginTop: 24 }}
          disabled={submitting}
          onClick={handleConfirm}
        >
          {submitting ? "Confirming Booking..." : ctaLabel}
        </button>
      </div>

      <div>
        <div className="sum">
          <div
            id="stage"
            data-o="cal"
            className="stg"
            style={{ height: 150, marginBottom: 16 }}
          />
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
            <h3 style={{ margin: 0 }}>Booking summary</h3>
            <span className="summary-pill">{summaryPill}</span>
          </div>

          {summaryRows.map(([k, v]) => (
            <div key={k} className="row">
              <span className="mut">{k}</span>
              <b style={{ textAlign: "right" }}>{v}</b>
            </div>
          ))}
          <div className="trust">Zero Upfront Payment – Pay After Service</div>
          <a
            className="btn bs bw"
            href={previewWa}
            target="_blank"
            rel="noopener noreferrer"
          >
            💬 Send Details via WhatsApp
          </a>
          <a
            className="btn bs bw"
            style={{ marginTop: 12 }}
            href="tel:+919876543210"
          >
            📞 Call to Book
          </a>
        </div>
      </div>

      {confirmed && (
        <div className="ov" onClick={() => setConfirmed(null)}>
          <div
            className="sh"
            role="dialog"
            aria-modal="true"
            aria-label="Booking Confirmed"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="hd">
              <h2>Booking Confirmed</h2>
              <button
                type="button"
                className="x"
                aria-label="Close"
                onClick={() => setConfirmed(null)}
              >
                ✕
              </button>
            </div>
            <div style={{ textAlign: "center" }}>
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: "50%",
                  background: "var(--mint)",
                  color: "var(--g)",
                  display: "grid",
                  placeItems: "center",
                  margin: "0 auto 12px",
                  fontSize: 26,
                }}
              >
                ✔
              </div>
              <p className="sm mut" style={{ margin: 0 }}>
                Booking Code
              </p>
              <p style={{ fontSize: 26, fontWeight: 800, margin: "4px 0" }}>
                {confirmed.booking.booking_code}
              </p>
              <p className="sm mut">
                {formatDayLabel(confirmed.booking.preferred_date)},{" "}
                {confirmed.booking.time_slot}
                <br />
                {confirmed.booking.area}
                <br />
                <b>{confirmed.booking.price_range}</b>
              </p>
              <a
                className="btn bp bw"
                style={{ marginTop: 16 }}
                href={confirmed.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                💬 Share Booking on WhatsApp
              </a>
              <button
                type="button"
                className="btn bs bw"
                style={{ marginTop: 12 }}
                onClick={() => {
                  setConfirmed(null);
                  router.push("/bookings");
                }}
              >
                View My Bookings
              </button>
              <button
                type="button"
                className="btn bs bw"
                style={{ marginTop: 12 }}
                onClick={() => {
                  downloadCalendarIcs(confirmed.booking);
                  toast("Calendar file downloaded.");
                }}
              >
                📅 Add to Calendar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
