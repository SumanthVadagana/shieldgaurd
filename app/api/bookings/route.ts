import { randomInt, randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { buildPropertyLabel, ENVIRONMENTS } from "@/lib/pest-data";
import { calculateEstimate } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";
import { uploadPestPhotoToStorage } from "@/lib/supabase/storage";

const DetectionInputSchema = z.object({
  id: z.string(),
  pestName: z.string(),
  pestCategory: z.string(),
  confidence: z.number(),
  urgency: z.enum(["Low", "Medium", "High"]),
  alternatives: z
    .array(z.object({ name: z.string(), confidence: z.number() }))
    .default([]),
  isUserAdded: z.boolean().optional(),
});

const CreateBookingSchema = z.object({
  environment: z.enum(["home", "campus", "farm", "commercial"]),
  cropType: z.string().trim().max(120).nullable().optional(),
  propertyLabel: z.string().trim().max(120).optional(),
  pestName: z.string().trim().min(2).max(160),
  pestCategory: z.string().trim().max(60).optional(),
  urgency: z.enum(["Low", "Medium", "High"]),
  propertySize: z.string().trim().min(2).max(80),
  severity: z.enum(["Mild", "Moderate", "Severe"]),
  customerName: z.string().trim().min(2, "Enter your full name.").max(120),
  customerPhone: z
    .string()
    .trim()
    .regex(/^[+]?\d[\d\s-]{8,13}$/, "Enter a valid phone number."),
  area: z.string().trim().min(2, "Enter your area or locality.").max(200),
  preferredDate: z.string().trim().min(2).max(60),
  timeSlot: z.string().trim().min(2, "Choose a preferred time slot.").max(60),
  preferAfterHours: z.boolean().optional().default(false),
  notes: z.string().trim().max(1000).nullable().optional(),
  affectedZones: z.array(z.string().trim().max(80)).max(10).optional(),
  detections: z.array(DetectionInputSchema).max(6).optional(),
  prepTips: z.array(z.string().trim().max(300)).max(5).optional(),
  imageBase64: z.string().max(4_000_000).nullable().optional(),
  mimeType: z.string().max(60).nullable().optional(),
  photoDataUrl: z.string().max(4_000_000).nullable().optional(),
});

const PatchBookingSchema = z.object({
  id: z.string().uuid("Invalid booking ID."),
  status: z
    .enum(["Confirmed", "En Route", "Completed", "Cancelled"])
    .optional(),
  preferredDate: z.string().trim().min(2).max(60).optional(),
  timeSlot: z.string().trim().min(2).max(60).optional(),
});

function generateBookingCode() {
  return `SG-${randomInt(1000, 9999)}`;
}

function buildWhatsappUrl(payload: {
  bookingCode: string;
  environment: "home" | "campus" | "farm" | "commercial";
  cropType?: string | null;
  pestName: string;
  detectionsSummary?: string;
  propertySize: string;
  severity: string;
  priceRange: string;
  preferredDate: string;
  timeSlot: string;
  preferAfterHours: boolean;
  area: string;
  customerName: string;
  customerPhone: string;
  affectedZones?: string[];
  notes?: string | null;
}) {
  const businessWa = (
    process.env.NEXT_PUBLIC_BUSINESS_WHATSAPP || "919876543210"
  ).replace(/[^\d]/g, "");

  const lines = [
    `ShieldGuard Pest AI Booking (${payload.bookingCode})`,
    `Environment: ${ENVIRONMENTS[payload.environment].label}`,
    payload.cropType ? `Crop Type: ${payload.cropType}` : "",
    `Detected Pests: ${payload.detectionsSummary || payload.pestName}`,
    `Property Size: ${payload.propertySize}`,
    `Severity: ${payload.severity}`,
    payload.affectedZones && payload.affectedZones.length > 0
      ? `Affected Zones: ${payload.affectedZones.join(", ")}`
      : "",
    `Estimate: ${payload.priceRange}`,
    `When: ${payload.preferredDate}, ${payload.timeSlot}`,
    payload.preferAfterHours
      ? "Visit window: Weekend / after-hours (no students present)"
      : "",
    `Name: ${payload.customerName} (${payload.customerPhone})`,
    `${payload.environment === "farm" ? "Location" : "Area"}: ${payload.area}`,
    payload.notes ? `Notes: ${payload.notes}` : "",
  ].filter(Boolean);

  return `https://wa.me/${businessWa}?text=${encodeURIComponent(
    lines.join("\n")
  )}`;
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in to view your bookings." },
        { status: 401 }
      );
    }

    const { data, error } = await supabase
      .from("bookings")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: "Failed to load bookings." },
        { status: 500 }
      );
    }

    return NextResponse.json({ bookings: data ?? [] });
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

    const parsed = CreateBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Invalid booking details.",
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const detections = input.detections ?? [];
    const pestCount = Math.max(1, detections.length);
    const estimate = calculateEstimate(
      input.environment,
      input.pestCategory || detections[0]?.pestCategory || input.pestName,
      input.propertySize,
      input.severity,
      pestCount
    );

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const imageInput = input.imageBase64 || input.photoDataUrl || null;
    const imageUrl = imageInput
      ? await uploadPestPhotoToStorage(
          supabase,
          imageInput,
          input.mimeType || undefined,
          "initial"
        )
      : null;

    const propertyLabel =
      input.propertyLabel ||
      buildPropertyLabel(input.environment, input.propertySize, input.cropType);
    const affectedZones = input.affectedZones ?? [];

    let createdRecord: Record<string, unknown> | null = null;
    let lastError: { message: string; code?: string } | null = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      const id = randomUUID();
      const booking_code = generateBookingCode();
      const row = {
        id,
        booking_code,
        user_id: user?.id ?? null,
        environment: input.environment,
        crop_type: input.environment === "farm" ? input.cropType || null : null,
        property_label: propertyLabel,
        property_size: input.propertySize,
        severity: input.severity,
        affected_zones: affectedZones,
        detections,
        pest_name: input.pestName,
        urgency: input.urgency,
        price_range: estimate.formatted,
        image_url: imageUrl,
        prep_tips: input.prepTips ?? [],
        customer_name: input.customerName,
        customer_phone: input.customerPhone,
        area: input.area,
        preferred_date: input.preferredDate,
        time_slot: input.timeSlot,
        prefer_after_hours:
          input.environment === "campus" && Boolean(input.preferAfterHours),
        notes: input.notes || null,
        status: "Confirmed" as const,
      };

      const { error } = await supabase.from("bookings").insert(row);
      if (!error) {
        createdRecord = {
          ...row,
          created_at: new Date().toISOString(),
        };
        break;
      }

      lastError = error;
      if (error.code !== "23505") {
        break;
      }
    }

    if (!createdRecord) {
      return NextResponse.json(
        { error: lastError?.message || "Failed to save booking." },
        { status: 500 }
      );
    }

    // Auto-populate the first two ShieldGuard Pest Passport timeline milestones
    const pestNamesText =
      detections.length > 0
        ? detections
            .map((d) => `${d.pestName} (${d.confidence}%)`)
            .join(", ")
        : input.pestName;
    const zonesText =
      affectedZones.length > 0
        ? `Zones: ${affectedZones.join(", ")}`
        : `Area: ${input.area}`;

    const initialDetectionEvent = {
      id: randomUUID(),
      booking_id: String(createdRecord.id),
      user_id: user?.id ?? null,
      property_label: propertyLabel,
      event_type: "initial_detection",
      title: "Initial Detection",
      summary: `${pestNamesText} • ${zonesText}`,
      activity_status: null,
      photo_url: imageUrl,
    };

    const inspectionBookedEvent = {
      id: randomUUID(),
      booking_id: String(createdRecord.id),
      user_id: user?.id ?? null,
      property_label: propertyLabel,
      event_type: "inspection_booked",
      title: "Inspection Booked",
      summary: `Booking ${String(createdRecord.booking_code)} scheduled for ${input.preferredDate}, ${input.timeSlot} (${estimate.formatted})`,
      activity_status: null,
      photo_url: null,
    };

    // Insert sequentially so created_at preserves exact chronological order
    await supabase.from("passport_events").insert(initialDetectionEvent);
    await supabase.from("passport_events").insert(inspectionBookedEvent);

    const whatsappUrl = buildWhatsappUrl({
      bookingCode: String(createdRecord.booking_code),
      environment: input.environment,
      cropType: input.cropType,
      pestName: input.pestName,
      detectionsSummary: pestNamesText,
      propertySize: input.propertySize,
      severity: input.severity,
      priceRange: estimate.formatted,
      preferredDate: input.preferredDate,
      timeSlot: input.timeSlot,
      preferAfterHours: Boolean(createdRecord.prefer_after_hours),
      area: input.area,
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      affectedZones,
      notes: input.notes,
    });

    return NextResponse.json(
      {
        booking: createdRecord,
        passportEvents: [initialDetectionEvent, inspectionBookedEvent],
        whatsappUrl,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to create booking right now." },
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

    const parsed = PatchBookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid update payload.",
        },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in to modify a booking." },
        { status: 401 }
      );
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.status) updates.status = parsed.data.status;
    if (parsed.data.preferredDate)
      updates.preferred_date = parsed.data.preferredDate;
    if (parsed.data.timeSlot) updates.time_slot = parsed.data.timeSlot;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No update fields provided." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("bookings")
      .update(updates)
      .eq("id", parsed.data.id)
      .eq("user_id", user.id)
      .select("*")
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: "Failed to update booking." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Booking not found or access denied." },
        { status: 404 }
      );
    }

    return NextResponse.json({ booking: data });
  } catch {
    return NextResponse.json(
      { error: "Unable to update booking right now." },
      { status: 503 }
    );
  }
}

export async function DELETE() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in to clear booking history." },
        { status: 401 }
      );
    }

    const { error } = await supabase
      .from("bookings")
      .delete()
      .eq("user_id", user.id)
      .neq("status", "Confirmed");

    if (error) {
      return NextResponse.json(
        { error: "Failed to clear booking history." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to clear history right now." },
      { status: 503 }
    );
  }
}
