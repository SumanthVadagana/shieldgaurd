import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ACTIVITY_STATUS_LABELS,
  type PassportEvent,
} from "@/lib/pest-data";
import { createClient } from "@/lib/supabase/server";
import { uploadPestPhotoToStorage } from "@/lib/supabase/storage";

const FollowUpBodySchema = z.object({
  bookingId: z.string().uuid("Invalid booking ID."),
  propertyLabel: z.string().trim().min(2).max(120),
  activityStatus: z.enum(["resolved", "reduced", "still_active"]),
  notes: z.string().trim().max(800).optional(),
  imageBase64: z.string().max(4_000_000).nullable().optional(),
  mimeType: z.string().max(60).nullable().optional(),
});

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in to view your Pest Passport." },
        { status: 401 }
      );
    }

    const { data, error } = await supabase
      .from("passport_events")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json(
        { error: "Failed to load Pest Passport events." },
        { status: 500 }
      );
    }

    const events = (data ?? []) as PassportEvent[];
    const grouped: Record<string, PassportEvent[]> = {};
    for (const ev of events) {
      const key = ev.property_label || "Property";
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(ev);
    }

    return NextResponse.json({ events, grouped });
  } catch {
    return NextResponse.json(
      { error: "Supabase is not configured or unavailable." },
      { status: 503 }
    );
  }
}

export async function POST(request: Request) {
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

    const parsed = FollowUpBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Invalid follow-up payload.",
        },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { bookingId, propertyLabel, activityStatus, notes, imageBase64, mimeType } =
      parsed.data;

    const photoUrl = imageBase64
      ? await uploadPestPhotoToStorage(
          supabase,
          imageBase64,
          mimeType || undefined,
          "followup"
        )
      : null;

    const statusLabel = ACTIVITY_STATUS_LABELS[activityStatus];
    const summary = notes
      ? `${statusLabel} — ${notes}`
      : `Post-treatment check: ${statusLabel}`;

    const newRow = {
      id: randomUUID(),
      booking_id: bookingId,
      user_id: user?.id ?? null,
      property_label: propertyLabel,
      event_type: "follow_up" as const,
      title: "Follow-Up Check",
      summary,
      activity_status: activityStatus,
      photo_url: photoUrl,
    };

    const { error: insertError } = await supabase
      .from("passport_events")
      .insert(newRow);

    if (insertError) {
      return NextResponse.json(
        { error: insertError.message || "Failed to log follow-up." },
        { status: 500 }
      );
    }

    let updatedTimeline: PassportEvent[] = [
      { ...newRow, created_at: new Date().toISOString() },
    ];
    if (user) {
      const { data: eventsData } = await supabase
        .from("passport_events")
        .select("*")
        .eq("user_id", user.id)
        .eq("booking_id", bookingId)
        .order("created_at", { ascending: true });
      if (eventsData) {
        updatedTimeline = eventsData as PassportEvent[];
      }
    }

    return NextResponse.json(
      {
        event: { ...newRow, created_at: new Date().toISOString() },
        timeline: updatedTimeline,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to save follow-up right now." },
      { status: 503 }
    );
  }
}
