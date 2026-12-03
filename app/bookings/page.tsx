"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  InspectionReportModal,
  type InspectionReportData,
} from "@/components/InspectionReportModal";
import { useShieldGuard } from "@/components/ShieldGuardProvider";
import { compressImageToJpeg } from "@/lib/image-compress";
import {
  ACTIVITY_STATUS_LABELS,
  buildPropertyLabel,
  ENVIRONMENTS,
  formatDayLabel,
  getDayList,
  getPestIcon,
  getQuickSelectResult,
  PREP_TIPS_DEFAULT,
  stripPestParens,
  TIME_SLOTS,
  type ActivityStatusCode,
  type BookingRecord,
  type PassportEvent,
} from "@/lib/pest-data";
import { calculateEstimate, normalizePestCategory } from "@/lib/pricing";

const FOLLOW_UP_OPTIONS: ActivityStatusCode[] = [
  "resolved",
  "reduced",
  "still_active",
];

function downloadIcs(booking: BookingRecord) {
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

function bookingToReport(b: BookingRecord): InspectionReportData {
  const base = stripPestParens(b.pest_name.replace(/^Likely\s+/i, ""));
  const tips =
    b.prep_tips && b.prep_tips.length > 0
      ? b.prep_tips
      : PREP_TIPS_DEFAULT[base] || PREP_TIPS_DEFAULT.Cockroaches;

  return {
    reportId: `RPT-${b.booking_code}`,
    reportDate: new Date(b.created_at).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
    environment: b.environment,
    cropType: b.crop_type,
    propertySize: b.property_size,
    severity: b.severity,
    affectedZones: b.affected_zones || [],
    detections:
      b.detections && b.detections.length > 0
        ? b.detections
        : [
            {
              id: b.id,
              pestName: b.pest_name,
              pestCategory: normalizePestCategory(b.pest_name),
              confidence: 90,
              urgency: b.urgency,
              alternatives: [],
            },
          ],
    primaryPestName: b.pest_name,
    confidence: b.detections?.[0]?.confidence ?? 90,
    urgency: b.urgency,
    prepTips: tips,
    estimateFormatted: b.price_range,
    imageUrl: b.image_url,
    customerName: b.customer_name,
    area: b.area,
  };
}

export default function BookingsPage() {
  const router = useRouter();
  const {
    user,
    authLoading,
    localBookings,
    localPassportEvents,
    syncLocalBookings,
    updateLocalBookingStatus,
    appendLocalPassportEvent,
    setEnvironment,
    setScanResult,
    toast,
  } = useShieldGuard();

  const [tabView, setTabView] = useState<"active" | "passport">("active");
  const [serverBookings, setServerBookings] = useState<BookingRecord[]>([]);
  const [serverEvents, setServerEvents] = useState<PassportEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const [cancelTarget, setCancelTarget] = useState<BookingRecord | null>(null);
  const [reschedTarget, setReschedTarget] = useState<{
    booking: BookingRecord;
    preferredDate: string;
    timeSlot: string;
  } | null>(null);
  const [reportTarget, setReportTarget] = useState<BookingRecord | null>(null);
  const [followUpTarget, setFollowUpTarget] = useState<BookingRecord | null>(
    null
  );
  const [followUpStatus, setFollowUpStatus] =
    useState<ActivityStatusCode>("resolved");
  const [followUpNotes, setFollowUpNotes] = useState("");
  const [followUpImageBase64, setFollowUpImageBase64] = useState<string | null>(
    null
  );
  const [followUpPreviewUrl, setFollowUpPreviewUrl] = useState<string | null>(
    null
  );
  const followUpFileRef = useRef<HTMLInputElement>(null);

  const [clearPrompt, setClearPrompt] = useState(false);
  const [mutating, setMutating] = useState(false);

  const fetchAll = useCallback(async () => {
    if (!user) {
      setServerBookings([]);
      setServerEvents([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const [bookingsRes, passportRes] = await Promise.all([
        fetch("/api/bookings", { cache: "no-store" }),
        fetch("/api/passport", { cache: "no-store" }),
      ]);

      const bookingsData = await bookingsRes.json();
      if (!bookingsRes.ok) {
        throw new Error(bookingsData.error || "Failed to load bookings.");
      }
      const list = (bookingsData.bookings || []) as BookingRecord[];
      setServerBookings(list);
      syncLocalBookings(list);

      if (passportRes.ok) {
        const passportData = await passportRes.json();
        setServerEvents((passportData.events || []) as PassportEvent[]);
      }
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Could not load bookings.",
        true
      );
    } finally {
      setLoading(false);
    }
  }, [syncLocalBookings, toast, user]);

  useEffect(() => {
    if (!authLoading) {
      fetchAll();
    }
  }, [authLoading, fetchAll]);

  const bookings = useMemo(() => {
    if (!user) {
      return localBookings.filter((b) => !b.user_id);
    }
    const map = new Map<string, BookingRecord>();
    for (const b of serverBookings) map.set(b.id, b);
    for (const lb of localBookings) {
      if (!map.has(lb.id) && (!lb.user_id || lb.user_id === user.id)) {
        map.set(lb.id, lb);
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      b.created_at.localeCompare(a.created_at)
    );
  }, [localBookings, serverBookings, user]);

  const passportEvents = useMemo(() => {
    if (!user) {
      const guestIds = new Set(bookings.map((b) => b.id));
      return localPassportEvents.filter((e) => guestIds.has(e.booking_id));
    }
    const map = new Map<string, PassportEvent>();
    for (const ev of serverEvents) map.set(ev.id, ev);
    for (const le of localPassportEvents) {
      if (!map.has(le.id) && (!le.user_id || le.user_id === user.id)) {
        map.set(le.id, le);
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.created_at.localeCompare(b.created_at)
    );
  }, [bookings, localPassportEvents, serverEvents, user]);

  const handleCancelBooking = async () => {
    if (!cancelTarget) return;
    setMutating(true);
    try {
      if (user) {
        const res = await fetch("/api/bookings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: cancelTarget.id, status: "Cancelled" }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to cancel booking.");
        }
        setServerBookings((prev) =>
          prev.map((b) => (b.id === cancelTarget.id ? data.booking : b))
        );
      }
      updateLocalBookingStatus(cancelTarget.id, "Cancelled");
      setCancelTarget(null);
      toast("Booking cancelled.");
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Unable to cancel booking.",
        true
      );
    } finally {
      setMutating(false);
    }
  };

  const handleReschedule = async () => {
    if (!reschedTarget) return;
    setMutating(true);
    try {
      if (user) {
        const res = await fetch("/api/bookings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: reschedTarget.booking.id,
            preferredDate: reschedTarget.preferredDate,
            timeSlot: reschedTarget.timeSlot,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to reschedule booking.");
        }
        setServerBookings((prev) =>
          prev.map((b) =>
            b.id === reschedTarget.booking.id ? data.booking : b
          )
        );
      }
      setReschedTarget(null);
      toast("Booking rescheduled.");
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Unable to reschedule booking.",
        true
      );
    } finally {
      setMutating(false);
    }
  };

  const handleClearHistory = async () => {
    setMutating(true);
    try {
      if (user) {
        const res = await fetch("/api/bookings", { method: "DELETE" });
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Failed to clear history.");
        }
        setServerBookings((prev) =>
          prev.filter((b) => b.status === "Confirmed" || b.status === "En Route")
        );
      }
      setClearPrompt(false);
      toast("Past booking history cleared.");
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Unable to clear history.",
        true
      );
    } finally {
      setMutating(false);
    }
  };

  const handleBookAgain = (booking: BookingRecord) => {
    setEnvironment(booking.environment);
    const base = getQuickSelectResult(
      booking.pest_name.replace(/^Likely\s+/i, ""),
      booking.environment,
      booking.crop_type || undefined
    );
    const detections =
      booking.detections && booking.detections.length > 0
        ? booking.detections
        : base.detections;
    const estimate = calculateEstimate(
      booking.environment,
      base.pestCategory,
      booking.property_size,
      booking.severity,
      detections.length
    );
    setScanResult({
      ...base,
      pestName: booking.pest_name,
      detections,
      affectedZones: booking.affected_zones || base.affectedZones,
      propertySize: booking.property_size,
      severity: booking.severity,
      estimate,
    });
    router.push("/book");
  };

  const handleFollowUpPhoto = async (file: File) => {
    try {
      const compressed = await compressImageToJpeg(file, 900, 0.78);
      setFollowUpImageBase64(compressed.imageBase64);
      setFollowUpPreviewUrl(compressed.dataUrl);
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Could not process photo.",
        true
      );
    }
  };

  const handleSubmitFollowUp = async () => {
    if (!followUpTarget) return;
    setMutating(true);
    const propertyLabel =
      followUpTarget.property_label ||
      buildPropertyLabel(
        followUpTarget.environment,
        followUpTarget.property_size,
        followUpTarget.crop_type
      );

    try {
      const res = await fetch("/api/passport", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: followUpTarget.id,
          propertyLabel,
          activityStatus: followUpStatus,
          notes: followUpNotes.trim() || undefined,
          imageBase64: followUpImageBase64,
          mimeType: followUpImageBase64 ? "image/jpeg" : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to log follow-up.");
      }

      if (data.event) {
        setServerEvents((prev) => [...prev, data.event as PassportEvent]);
        appendLocalPassportEvent(data.event as PassportEvent);
      }

      const target = followUpTarget;
      const needReinspect = followUpStatus === "still_active";
      setFollowUpTarget(null);
      setFollowUpNotes("");
      setFollowUpImageBase64(null);
      setFollowUpPreviewUrl(null);
      toast("Follow-up logged to Pest Passport.");
      if (needReinspect) {
        handleBookAgain(target);
      }
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Could not log follow-up.",
        true
      );
    } finally {
      setMutating(false);
    }
  };

  const upcoming = bookings.filter(
    (b) => b.status === "Confirmed" || b.status === "En Route"
  );
  const past = bookings.filter(
    (b) => b.status === "Completed" || b.status === "Cancelled"
  );
  const days = getDayList();

  // Group passport_events by property_label
  const passportGroups = useMemo(() => {
    const groups = new Map<
      string,
      { events: PassportEvent[]; bookings: BookingRecord[] }
    >();

    for (const b of bookings) {
      const label =
        b.property_label ||
        buildPropertyLabel(b.environment, b.property_size, b.crop_type);
      if (!groups.has(label)) {
        groups.set(label, { events: [], bookings: [] });
      }
      groups.get(label)!.bookings.push(b);
    }

    for (const ev of passportEvents) {
      const label = ev.property_label || "Property";
      if (!groups.has(label)) {
        groups.set(label, { events: [], bookings: [] });
      }
      groups.get(label)!.events.push(ev);
    }

    return Array.from(groups.entries());
  }, [bookings, passportEvents]);

  const renderBookingCard = (b: BookingRecord) => {
    const isActive = b.status === "Confirmed" || b.status === "En Route";
    return (
      <div key={b.id} className="card" style={{ padding: 20 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
            <div className="th" style={{ width: 64, height: 64, fontSize: 26 }}>
              {b.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={b.image_url} alt={b.pest_name} />
              ) : (
                getPestIcon(b.pest_name)
              )}
            </div>
            <div>
              <b>
                {b.pest_name} · {b.property_size}
              </b>
              <div className="sm mut">
                {formatDayLabel(b.preferred_date)}, {b.time_slot}
              </div>
              <div className="sm mut">
                {ENVIRONMENTS[b.environment]?.label || b.environment}
                {b.crop_type ? ` • ${b.crop_type}` : ""} · {b.area}
              </div>
              {b.affected_zones && b.affected_zones.length > 0 && (
                <div className="sm mut">
                  Zones: {b.affected_zones.join(", ")}
                </div>
              )}
              <div className="sm mut">
                {b.price_range} · {b.booking_code}
              </div>
              {b.prefer_after_hours && (
                <div className="sm mut">After-hours / weekend visit</div>
              )}
              {b.notes && <div className="sm mut">Note: {b.notes}</div>}
            </div>
          </div>

          <span className={`st ${b.status}`} style={{ height: "fit-content" }}>
            {b.status}
          </span>
        </div>

        <div className="pills" style={{ marginTop: 14 }}>
          {isActive && (
            <>
              <button
                type="button"
                className="btn bs"
                onClick={() =>
                  setReschedTarget({
                    booking: b,
                    preferredDate: /^\d{4}-\d{2}-\d{2}$/.test(b.preferred_date)
                      ? b.preferred_date
                      : days[0].iso,
                    timeSlot: b.time_slot,
                  })
                }
              >
                Reschedule
              </button>
              <button
                type="button"
                className="btn bs"
                onClick={() => {
                  downloadIcs(b);
                  toast("Calendar file downloaded.");
                }}
              >
                📅 Add to Calendar
              </button>
              <button
                type="button"
                className="btn bs dg"
                onClick={() => setCancelTarget(b)}
              >
                Cancel Booking
              </button>
            </>
          )}

          {b.status === "Completed" && (
            <button
              type="button"
              className="btn bp"
              onClick={() => {
                setFollowUpTarget(b);
                setFollowUpStatus("resolved");
                setFollowUpNotes("");
                setFollowUpImageBase64(null);
                setFollowUpPreviewUrl(null);
              }}
            >
              🩺 Log Follow-Up / Re-Inspect
            </button>
          )}

          {!isActive && (
            <button
              type="button"
              className="btn bs"
              onClick={() => handleBookAgain(b)}
            >
              Book Again
            </button>
          )}

          <button
            type="button"
            className="btn bs"
            onClick={() => setReportTarget(b)}
          >
            📄 Download Inspection Report (PDF)
          </button>
        </div>
      </div>
    );
  };

  return (
    <section className="w" style={{ maxWidth: 820, paddingBlock: 32 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <h1 style={{ fontSize: 28 }}>My Bookings</h1>
        <div
          className="seg-toggle"
          role="tablist"
          aria-label="Bookings view mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tabView === "active"}
            className={`seg-btn${tabView === "active" ? " on" : ""}`}
            onClick={() => setTabView("active")}
          >
            Active Bookings
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tabView === "passport"}
            className={`seg-btn${tabView === "passport" ? " on" : ""}`}
            onClick={() => setTabView("passport")}
          >
            Pest Passport
          </button>
        </div>
      </div>

      {!user && !authLoading && (
        <div
          className="card"
          style={{
            marginTop: 16,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            padding: 18,
          }}
        >
          <div>
            <b>Sync bookings across devices</b>
            <p className="mut sm" style={{ margin: "2px 0 0" }}>
              Log in to view your permanent booking history and Pest Passport.
            </p>
          </div>
          <div className="pills">
            <Link href="/login" className="btn bp">
              Log In
            </Link>
            <Link href="/signup" className="btn bs">
              Sign Up
            </Link>
          </div>
        </div>
      )}

      {loading || authLoading ? (
        <div className="card" style={{ marginTop: 24, textAlign: "center" }}>
          <p className="mut sm">Loading your bookings...</p>
        </div>
      ) : bookings.length === 0 ? (
        <div className="card" style={{ textAlign: "center", marginTop: 24 }}>
          <p className="mut">
            No inspections yet. Scan a pest to get an estimate and book.
          </p>
          <Link href="/" className="btn bp">
            Scan a Pest
          </Link>
        </div>
      ) : tabView === "active" ? (
        <>
          {upcoming.length > 0 && (
            <div style={{ marginTop: 24 }}>
              <h3>Upcoming &amp; In Progress</h3>
              <div className="grid" style={{ gap: 12, marginTop: 12 }}>
                {upcoming.map(renderBookingCard)}
              </div>
            </div>
          )}

          {past.length > 0 && (
            <div style={{ marginTop: 32 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <h3 style={{ margin: 0 }}>Past</h3>
                <button
                  type="button"
                  className="lnk"
                  style={{ fontSize: 14 }}
                  onClick={() => setClearPrompt(true)}
                >
                  Clear history
                </button>
              </div>
              <div className="grid" style={{ gap: 12, marginTop: 12 }}>
                {past.map(renderBookingCard)}
              </div>
            </div>
          )}
        </>
      ) : (
        /* Pest Passport View */
        <div className="grid" style={{ gap: 20, marginTop: 24 }}>
          {passportGroups.map(([propertyLabel, group]) => {
            const completedBookings = group.bookings.filter(
              (b) => b.status === "Completed"
            );
            const latestBooking = group.bookings[0];

            return (
              <div key={propertyLabel} className="card">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 8,
                    marginBottom: 8,
                  }}
                >
                  <span className="mb" style={{ marginBottom: 0 }}>
                    🛡️ Property Health Passport · {propertyLabel}
                  </span>
                  <span className="sm mut">
                    {group.bookings.length}{" "}
                    {group.bookings.length === 1 ? "Inspection" : "Inspections"}
                  </span>
                </div>

                <div className="passport-timeline">
                  {group.events.length > 0 ? (
                    group.events.map((ev) => {
                      const dotIcon =
                        ev.event_type === "initial_detection"
                          ? "1"
                          : ev.event_type === "inspection_booked"
                            ? "2"
                            : ev.event_type === "treatment_completed"
                              ? "✓"
                              : "🩺";
                      return (
                        <div key={ev.id} className="passport-step">
                          <span className="passport-dot done">{dotIcon}</span>
                          <div
                            style={{
                              display: "flex",
                              gap: 12,
                              alignItems: "flex-start",
                            }}
                          >
                            {ev.photo_url && (
                              <div
                                className="th"
                                style={{ width: 52, height: 52, fontSize: 20 }}
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={ev.photo_url} alt={ev.title} />
                              </div>
                            )}
                            <div>
                              <div style={{ fontWeight: 600, fontSize: 14 }}>
                                {ev.title}
                              </div>
                              <div className="sm mut">{ev.summary}</div>
                              <div
                                className="sm mut"
                                style={{ fontSize: 12, marginTop: 2 }}
                              >
                                {new Date(ev.created_at).toLocaleDateString(
                                  "en-IN",
                                  {
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                  }
                                )}
                                {ev.activity_status && (
                                  <>
                                    {" "}
                                    ·{" "}
                                    <b>
                                      {ACTIVITY_STATUS_LABELS[ev.activity_status]}
                                    </b>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    /* Fallback synthesis if booking predates passport_events */
                    group.bookings.map((b) => (
                      <div key={b.id} className="passport-step">
                        <span className="passport-dot done">✓</span>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>
                          {b.pest_name} ({b.booking_code})
                        </div>
                        <div className="sm mut">
                          {formatDayLabel(b.preferred_date)}, {b.time_slot} ·{" "}
                          {b.status}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="pills" style={{ marginTop: 14 }}>
                  {completedBookings.length > 0 && (
                    <button
                      type="button"
                      className="btn bp"
                      style={{ minHeight: 38, fontSize: 13 }}
                      onClick={() => {
                        setFollowUpTarget(completedBookings[0]);
                        setFollowUpStatus("resolved");
                        setFollowUpNotes("");
                        setFollowUpImageBase64(null);
                        setFollowUpPreviewUrl(null);
                      }}
                    >
                      🩺 Log Follow-Up / Re-Inspect
                    </button>
                  )}
                  {latestBooking && (
                    <button
                      type="button"
                      className="btn bs"
                      style={{ minHeight: 38, fontSize: 13 }}
                      onClick={() => setReportTarget(latestBooking)}
                    >
                      📄 Official PDF Report
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Cancel Modal */}
      {cancelTarget && (
        <div className="ov" onClick={() => setCancelTarget(null)}>
          <div
            className="sh"
            role="dialog"
            aria-modal="true"
            aria-label="Cancel this booking?"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="hd">
              <h2>Cancel this booking?</h2>
              <button
                type="button"
                className="x"
                aria-label="Close"
                onClick={() => setCancelTarget(null)}
              >
                ✕
              </button>
            </div>
            <p className="sm mut" style={{ margin: "0 0 16px" }}>
              Booking {cancelTarget.booking_code} will be cancelled. This is
              free of charge.
            </p>
            <div className="grid" style={{ gap: 12 }}>
              <button
                type="button"
                className="btn bp bw"
                onClick={() => setCancelTarget(null)}
              >
                Keep Booking
              </button>
              <button
                type="button"
                className="btn bs bw dg"
                disabled={mutating}
                onClick={handleCancelBooking}
              >
                {mutating ? "Cancelling..." : "Yes, Cancel Booking"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {reschedTarget && (
        <div className="ov" onClick={() => setReschedTarget(null)}>
          <div
            className="sh"
            role="dialog"
            aria-modal="true"
            aria-label="Reschedule inspection"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="hd">
              <h2>Reschedule inspection</h2>
              <button
                type="button"
                className="x"
                aria-label="Close"
                onClick={() => setReschedTarget(null)}
              >
                ✕
              </button>
            </div>
            <p className="sm mut" style={{ fontWeight: 500, margin: "0 0 8px" }}>
              New date
            </p>
            <div className="pills">
              {days.map((d) => (
                <button
                  key={d.iso}
                  type="button"
                  className={`pill${
                    reschedTarget.preferredDate === d.iso ? " on" : ""
                  }`}
                  onClick={() =>
                    setReschedTarget((prev) =>
                      prev ? { ...prev, preferredDate: d.iso } : prev
                    )
                  }
                >
                  {d.label}
                </button>
              ))}
            </div>
            <p
              className="sm mut"
              style={{ fontWeight: 500, margin: "20px 0 8px" }}
            >
              New time
            </p>
            <div className="grid" style={{ gap: 8 }}>
              {TIME_SLOTS.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  className={`slot${
                    reschedTarget.timeSlot === slot ? " on" : ""
                  }`}
                  onClick={() =>
                    setReschedTarget((prev) =>
                      prev ? { ...prev, timeSlot: slot } : prev
                    )
                  }
                >
                  {slot}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn bp bw"
              style={{ marginTop: 20 }}
              disabled={mutating}
              onClick={handleReschedule}
            >
              {mutating ? "Saving..." : "Save New Time"}
            </button>
          </div>
        </div>
      )}

      {/* Follow-Up / Re-Inspect Modal */}
      {followUpTarget && (
        <div className="ov" onClick={() => setFollowUpTarget(null)}>
          <div
            className="sh"
            role="dialog"
            aria-modal="true"
            aria-label="Log Treatment Follow-Up"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="hd">
              <h2>Log Follow-Up Check</h2>
              <button
                type="button"
                className="x"
                aria-label="Close"
                onClick={() => setFollowUpTarget(null)}
              >
                ✕
              </button>
            </div>

            <p className="sm mut" style={{ margin: "0 0 12px" }}>
              Update post-treatment status for{" "}
              <b>
                {followUpTarget.pest_name} ({followUpTarget.booking_code})
              </b>
            </p>

            <p className="sm mut" style={{ fontWeight: 500, margin: "0 0 8px" }}>
              Current Activity Status
            </p>
            <div className="grid" style={{ gap: 8, marginBottom: 16 }}>
              {FOLLOW_UP_OPTIONS.map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`slot${followUpStatus === code ? " on" : ""}`}
                  onClick={() => setFollowUpStatus(code)}
                >
                  {ACTIVITY_STATUS_LABELS[code]}
                </button>
              ))}
            </div>

            <input
              ref={followUpFileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(ev) => {
                const file = ev.target.files?.[0];
                if (file) handleFollowUpPhoto(file);
                ev.target.value = "";
              }}
            />

            <div style={{ marginBottom: 14 }}>
              <button
                type="button"
                className="btn bs bw"
                onClick={() => followUpFileRef.current?.click()}
              >
                📷{" "}
                {followUpPreviewUrl
                  ? "Replace Follow-Up Photo"
                  : "Upload Follow-Up Photo (Optional)"}
              </button>
              {followUpPreviewUrl && (
                <div style={{ marginTop: 10, display: "flex", gap: 10 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={followUpPreviewUrl}
                    alt="Follow-up preview"
                    style={{
                      width: 68,
                      height: 68,
                      borderRadius: 10,
                      objectFit: "cover",
                      border: "1px solid var(--bd)",
                    }}
                  />
                  <button
                    type="button"
                    className="lnk"
                    onClick={() => {
                      setFollowUpImageBase64(null);
                      setFollowUpPreviewUrl(null);
                    }}
                  >
                    Remove photo
                  </button>
                </div>
              )}
            </div>

            <textarea
              className="in"
              placeholder="Observations or follow-up notes (optional)"
              aria-label="Follow-up notes"
              style={{ height: 80 }}
              value={followUpNotes}
              onChange={(ev) => setFollowUpNotes(ev.target.value)}
            />

            <button
              type="button"
              className="btn bp bw"
              style={{ marginTop: 16 }}
              disabled={mutating}
              onClick={handleSubmitFollowUp}
            >
              {mutating
                ? "Saving..."
                : followUpStatus === "still_active"
                  ? "Save & Book Follow-Up Visit →"
                  : "Save to Pest Passport"}
            </button>
          </div>
        </div>
      )}

      {/* Clear History Modal */}
      {clearPrompt && (
        <div className="ov" onClick={() => setClearPrompt(false)}>
          <div
            className="sh"
            role="dialog"
            aria-modal="true"
            aria-label="Clear booking history?"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="hd">
              <h2>Clear booking history?</h2>
              <button
                type="button"
                className="x"
                aria-label="Close"
                onClick={() => setClearPrompt(false)}
              >
                ✕
              </button>
            </div>
            <p className="sm mut" style={{ margin: "0 0 16px" }}>
              Cancelled and completed bookings will be removed from your
              account.
            </p>
            <div className="grid" style={{ gap: 12 }}>
              <button
                type="button"
                className="btn bp bw"
                onClick={() => setClearPrompt(false)}
              >
                Keep History
              </button>
              <button
                type="button"
                className="btn bs bw dg"
                disabled={mutating}
                onClick={handleClearHistory}
              >
                {mutating ? "Clearing..." : "Clear History"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Official PDF / Print Inspection Report Modal */}
      {reportTarget && (
        <InspectionReportModal
          report={bookingToReport(reportTarget)}
          onClose={() => setReportTarget(null)}
        />
      )}
    </section>
  );
}
