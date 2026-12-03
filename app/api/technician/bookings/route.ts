import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { buildPropertyLabel, type BookingRecord } from "@/lib/pest-data";
import { getTechnicianClient } from "@/lib/supabase/admin";

const PatchTechnicianSchema = z.object({
  bookingId: z.string().uuid("Invalid booking ID."),
  status: z.enum(["Confirmed", "En Route", "Completed"]),
});

export async function GET() {
  try {
    const { client, isAdmin } = await getTechnicianClient();

    if (!isAdmin) {
      const {
        data: { user },
      } = await client.auth.getUser();
      if (!user) {
        return NextResponse.json({
          bookings: [],
          kpis: { todayJobs: 0, highUrgency: 0, pending: 0, completed: 0 },
        });
      }
    }

    const { data, error } = await client
      .from("bookings")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: "Failed to load technician bookings." },
        { status: 500 }
      );
    }

    const bookings = (data ?? []) as BookingRecord[];
    const todayIso = new Date().toISOString().slice(0, 10);

    const kpis = {
      todayJobs: bookings.filter(
        (b) =>
          b.preferred_date === todayIso ||
          b.created_at.slice(0, 10) === todayIso
      ).length,
      highUrgency: bookings.filter(
        (b) => b.urgency === "High" && b.status !== "Cancelled"
      ).length,
      pending: bookings.filter((b) => b.status === "Confirmed").length,
      completed: bookings.filter((b) => b.status === "Completed").length,
    };

    return NextResponse.json({ bookings, kpis });
  } catch {
    return NextResponse.json(
      { error: "Unable to load technician queue." },
      { status: 503 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const parsed = PatchTechnicianSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Invalid technician status update.",
        },
        { status: 400 }
      );
    }

    const { bookingId, status } = parsed.data;
    const { client } = await getTechnicianClient();

    const { data: updated, error } = await client
      .from("bookings")
      .update({ status })
      .eq("id", bookingId)
      .select("*")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "Failed to update booking status." },
        { status: 500 }
      );
    }

    if (!updated) {
      return NextResponse.json(
        { error: "Booking not found or access denied." },
        { status: 404 }
      );
    }

    const booking = updated as BookingRecord;

    // Automatically insert treatment_completed milestone into passport_events
    if (status === "Completed") {
      const { data: existingCompleted } = await client
        .from("passport_events")
        .select("id")
        .eq("booking_id", booking.id)
        .eq("event_type", "treatment_completed")
        .maybeSingle();

      if (!existingCompleted) {
        const propertyLabel =
          booking.property_label ||
          buildPropertyLabel(
            booking.environment,
            booking.property_size,
            booking.crop_type
          );

        await client.from("passport_events").insert({
          id: randomUUID(),
          booking_id: booking.id,
          user_id: booking.user_id,
          property_label: propertyLabel,
          event_type: "treatment_completed",
          title: "Treatment Completed",
          summary: `${booking.pest_name} (${booking.severity} protocol) completed · ${booking.price_range}`,
          activity_status: null,
          photo_url: booking.image_url ?? null,
        });
      }
    }

    return NextResponse.json({ booking });
  } catch {
    return NextResponse.json(
      { error: "Unable to update booking status right now." },
      { status: 503 }
    );
  }
}
