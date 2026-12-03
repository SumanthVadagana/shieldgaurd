"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useShieldGuard } from "@/components/ShieldGuardProvider";
import {
  ENVIRONMENTS,
  formatDayLabel,
  getPestIcon,
  URGENCY_COLORS,
  type BookingRecord,
  type BookingStatus,
} from "@/lib/pest-data";

const TECH_STATUSES: Array<"Confirmed" | "En Route" | "Completed"> = [
  "Confirmed",
  "En Route",
  "Completed",
];

interface TechKpis {
  todayJobs: number;
  highUrgency: number;
  pending: number;
  completed: number;
}

export default function TechnicianDashboardPage() {
  const {
    localBookings,
    syncLocalBookings,
    updateLocalBookingStatus,
    toast,
  } = useShieldGuard();

  const [serverBookings, setServerBookings] = useState<BookingRecord[]>([]);
  const [serverKpis, setServerKpis] = useState<TechKpis | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<"ALL" | BookingStatus>(
    "ALL"
  );

  const loadTechnicianQueue = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/technician/bookings", {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        const list = (data.bookings || []) as BookingRecord[];
        setServerBookings(list);
        setServerKpis(data.kpis || null);
        if (list.length > 0) syncLocalBookings(list);
      }
    } catch {
      // Fallback to local mirror if offline
    } finally {
      setLoading(false);
    }
  }, [syncLocalBookings]);

  useEffect(() => {
    loadTechnicianQueue();
  }, [loadTechnicianQueue]);

  const jobs = useMemo(() => {
    const map = new Map<string, BookingRecord>();
    for (const b of serverBookings) map.set(b.id, b);
    for (const lb of localBookings) {
      if (!map.has(lb.id)) map.set(lb.id, lb);
    }
    return Array.from(map.values()).sort((a, b) =>
      b.created_at.localeCompare(a.created_at)
    );
  }, [localBookings, serverBookings]);

  const filteredJobs =
    filterStatus === "ALL"
      ? jobs
      : jobs.filter((j) => j.status === filterStatus);

  const kpis = useMemo(() => {
    if (serverKpis && serverBookings.length === jobs.length) {
      return serverKpis;
    }
    const todayIso = new Date().toISOString().slice(0, 10);
    return {
      todayJobs: jobs.filter(
        (j) =>
          j.preferred_date === todayIso ||
          j.created_at.slice(0, 10) === todayIso
      ).length,
      highUrgency: jobs.filter(
        (j) => j.urgency === "High" && j.status !== "Cancelled"
      ).length,
      pending: jobs.filter((j) => j.status === "Confirmed").length,
      completed: jobs.filter((j) => j.status === "Completed").length,
    };
  }, [jobs, serverBookings.length, serverKpis]);

  const handleStatusChange = async (
    bookingId: string,
    nextStatus: "Confirmed" | "En Route" | "Completed"
  ) => {
    setUpdatingId(bookingId);
    try {
      const res = await fetch("/api/technician/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, status: nextStatus }),
      });

      if (res.ok) {
        const data = await res.json();
        setServerBookings((prev) =>
          prev.map((b) => (b.id === bookingId ? data.booking : b))
        );
      } else {
        const errData = await res.json().catch(() => ({}));
        if (res.status !== 404) {
          throw new Error(errData.error || "Failed to update status.");
        }
      }

      updateLocalBookingStatus(bookingId, nextStatus);
      toast(
        nextStatus === "Completed"
          ? "Marked Completed & added to customer Pest Passport."
          : `Job marked as ${nextStatus}.`
      );
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Could not update job status.",
        true
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <section className="w" style={{ maxWidth: 1020, paddingBlock: 32 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <span className="mb" style={{ marginBottom: 6 }}>
            🛡️ ShieldGuard Technician Portal
          </span>
          <h1 style={{ fontSize: 30 }}>Field Dispatch &amp; Leads</h1>
        </div>
        <div className="pills">
          <button
            type="button"
            className="btn bs"
            onClick={loadTechnicianQueue}
          >
            ↻ Refresh
          </button>
          <Link href="/bookings" className="btn bs">
            Customer Bookings View →
          </Link>
        </div>
      </div>

      {/* Top KPI Strip */}
      <div className="kpi-strip">
        <div className="card kpi-card">
          <div className="sm mut">Today&apos;s Jobs</div>
          <div className="kpi-val">{kpis.todayJobs}</div>
        </div>
        <div className="card kpi-card">
          <div className="sm mut">High Urgency</div>
          <div className="kpi-val" style={{ color: "#B93815" }}>
            {kpis.highUrgency}
          </div>
        </div>
        <div className="card kpi-card">
          <div className="sm mut">Pending Confirmation</div>
          <div className="kpi-val">{kpis.pending}</div>
        </div>
        <div className="card kpi-card">
          <div className="sm mut">Completed</div>
          <div className="kpi-val">{kpis.completed}</div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="pills" style={{ marginBottom: 20 }}>
        {(
          ["ALL", "Confirmed", "En Route", "Completed", "Cancelled"] as const
        ).map((st) => (
          <button
            key={st}
            type="button"
            className={`pill${filterStatus === st ? " on" : ""}`}
            onClick={() => setFilterStatus(st)}
          >
            {st === "ALL" ? `All Jobs (${jobs.length})` : st}
          </button>
        ))}
      </div>

      {/* Incoming Leads & Jobs List */}
      {loading && jobs.length === 0 ? (
        <div className="card" style={{ textAlign: "center" }}>
          <p className="mut sm">Loading technician dispatch queue...</p>
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="card" style={{ textAlign: "center" }}>
          <h3>No inspection jobs yet</h3>
          <p className="mut sm">
            Bookings submitted from the ShieldGuard AI scan flow appear here in
            real time.
          </p>
          <Link href="/" className="btn bp" style={{ marginTop: 10 }}>
            Create Test Scan &amp; Booking
          </Link>
        </div>
      ) : (
        <div className="grid" style={{ gap: 16 }}>
          {filteredJobs.map((job) => {
            const cleanPhone = job.customer_phone.replace(/[^\d+]/g, "");
            const waPhone = job.customer_phone.replace(/[^\d]/g, "");
            const waText = encodeURIComponent(
              `Hello ${job.customer_name}, this is ShieldGuard Pest AI regarding your ${job.pest_name} inspection (${job.booking_code}) at ${job.area}.`
            );

            return (
              <div key={job.id} className="card" style={{ padding: 20 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 16,
                    flexWrap: "wrap",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      gap: 16,
                      alignItems: "flex-start",
                      flex: 1,
                      minWidth: 260,
                    }}
                  >
                    <div
                      className="th"
                      style={{ width: 72, height: 72, fontSize: 30 }}
                    >
                      {job.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={job.image_url} alt={job.pest_name} />
                      ) : (
                        getPestIcon(job.pest_name)
                      )}
                    </div>

                    <div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          flexWrap: "wrap",
                        }}
                      >
                        <b style={{ fontSize: 17 }}>{job.pest_name}</b>
                        <span
                          className="badge"
                          style={{ background: URGENCY_COLORS[job.urgency] }}
                        >
                          {job.urgency} Urgency
                        </span>
                        <span className={`st ${job.status}`}>{job.status}</span>
                      </div>

                      <div className="sm mut" style={{ marginTop: 4 }}>
                        <b>{job.booking_code}</b> ·{" "}
                        {ENVIRONMENTS[job.environment]?.label ||
                          job.environment}
                        {job.crop_type ? ` • ${job.crop_type}` : ""} ·{" "}
                        {job.property_size} · {job.severity}
                      </div>

                      <div className="sm mut" style={{ marginTop: 2 }}>
                        Affected Zones:{" "}
                        {job.affected_zones && job.affected_zones.length > 0
                          ? job.affected_zones.join(", ")
                          : "Whole Premises"}
                      </div>

                      {job.detections && job.detections.length > 1 && (
                        <div className="sm mut" style={{ marginTop: 2 }}>
                          Detections:{" "}
                          {job.detections
                            .map((d) => `${d.pestName} (${d.confidence}%)`)
                            .join(" · ")}
                        </div>
                      )}

                      <div className="sm" style={{ marginTop: 6 }}>
                        <b>{job.customer_name}</b> · {job.customer_phone} ·{" "}
                        {job.area}
                      </div>

                      <div className="sm mut" style={{ marginTop: 2 }}>
                        Slot: {formatDayLabel(job.preferred_date)},{" "}
                        {job.time_slot}
                        {job.prefer_after_hours
                          ? " (After-hours / weekend)"
                          : ""}
                      </div>

                      <div
                        style={{
                          marginTop: 6,
                          fontWeight: 700,
                          color: "var(--g)",
                        }}
                      >
                        Estimated Quote: {job.price_range}
                      </div>
                    </div>
                  </div>

                  {/* Dispatch Actions & Status Switcher */}
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      minWidth: 220,
                    }}
                  >
                    <div className="sm mut" style={{ fontWeight: 600 }}>
                      Update Job Status
                    </div>
                    <div className="pills">
                      {TECH_STATUSES.map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={updatingId === job.id}
                          className={`pill${job.status === st ? " on" : ""}`}
                          style={{
                            minHeight: 36,
                            padding: "0 12px",
                            fontSize: 13,
                          }}
                          onClick={() => handleStatusChange(job.id, st)}
                        >
                          {st}
                        </button>
                      ))}
                    </div>

                    <div className="pills" style={{ marginTop: 4 }}>
                      <a
                        className="btn bs"
                        style={{ minHeight: 38, fontSize: 13, flex: 1 }}
                        href={`tel:${cleanPhone}`}
                      >
                        📞 Call
                      </a>
                      <a
                        className="btn bp"
                        style={{ minHeight: 38, fontSize: 13, flex: 1 }}
                        href={`https://wa.me/${waPhone}?text=${waText}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        💬 WhatsApp
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
