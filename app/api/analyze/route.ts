import { GoogleGenAI, Type } from "@google/genai";
import { NextResponse } from "next/server";
import { z } from "zod";
import { type DetectedPest } from "@/lib/pest-data";
import {
  calculateEstimate,
  PROPERTY_SIZES,
  type EnvironmentMode,
  type SeverityLevel,
} from "@/lib/pricing";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

const AnalyzeRequestSchema = z
  .object({
    imageBase64: z.string().optional(),
    mimeType: z.string().optional(),
    description: z.string().trim().max(2000).optional(),
    environment: z.enum(["home", "campus", "farm", "commercial"]).default("home"),
    cropType: z.string().trim().max(120).optional(),
  })
  .refine(
    (data) =>
      Boolean(data.imageBase64 && data.imageBase64.length > 0) ||
      Boolean(data.description && data.description.length >= 3),
    {
      message: "Provide either a pest image or a problem description.",
    }
  );

const PestCategoryEnum = z.enum([
  "termites",
  "cockroaches",
  "bed_bugs",
  "rodents",
  "mosquitoes",
  "crop_pest",
  "general",
  "emergency",
]);

const UrgencyEnum = z.enum(["Low", "Medium", "High"]);

const DetectionSchema = z.object({
  pestName: z.string().min(2).max(120),
  pestCategory: PestCategoryEnum,
  confidence: z.number().min(0).max(100),
  urgency: UrgencyEnum,
  alternatives: z
    .array(
      z.object({
        name: z.string().min(2).max(80),
        confidence: z.number().min(1).max(60),
      })
    )
    .max(3)
    .default([]),
});

const GeminiAnalysisSchema = z.object({
  detections: z.array(DetectionSchema).min(1).max(3),
  isEmergency: z.boolean(),
  emergencyMessage: z.string().nullable(),
  prepTips: z.tuple([z.string().min(5), z.string().min(5), z.string().min(5)]),
});

const ENVIRONMENT_GUIDANCE: Record<EnvironmentMode, string> = {
  home: "Tailor all 3 prepTips to a residential home or hostel: strictly family-safe, child-safe, and pet-safe non-chemical preparation steps.",
  campus:
    "Tailor all 3 prepTips to a school, college, library, canteen, or hostel campus: emphasize odorless protocols, student safety, and after-hours/weekend scheduling.",
  farm: "Tailor all 3 prepTips to an agricultural field or farm: focus strictly on safe Integrated Pest Management (IPM), field scouting, pheromone/light traps, sanitation, and biological/cultural practices.",
  commercial:
    "Tailor all 3 prepTips to a commercial shop, restaurant, office, or warehouse: emphasize low-disruption sanitation, inventory/food isolation, and inspection access.",
};

function stripDataUrlPrefix(base64: string, fallbackMime?: string) {
  const match = /^data:([^;]+);base64,(.+)$/i.exec(base64.trim());
  if (match) {
    return { mimeType: match[1].toLowerCase(), data: match[2] };
  }
  return {
    mimeType: (fallbackMime || "image/jpeg").toLowerCase(),
    data: base64.trim(),
  };
}

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "GEMINI_API_KEY is not configured on the server. Add it to .env.local.",
        },
        { status: 503 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const parsedInput = AnalyzeRequestSchema.safeParse(body);
    if (!parsedInput.success) {
      return NextResponse.json(
        {
          error:
            parsedInput.error.issues[0]?.message ||
            "Invalid analysis request payload.",
        },
        { status: 400 }
      );
    }

    const { imageBase64, mimeType, description, environment, cropType } =
      parsedInput.data;

    let cleanImageData: string | null = null;
    let resolvedMimeType = (mimeType || "image/jpeg").toLowerCase();

    if (imageBase64) {
      const stripped = stripDataUrlPrefix(imageBase64, mimeType);
      cleanImageData = stripped.data;
      resolvedMimeType = stripped.mimeType;

      if (!ALLOWED_MIME_TYPES.has(resolvedMimeType)) {
        return NextResponse.json(
          {
            error:
              "Unsupported image format. Please upload a JPEG, PNG, or WebP photo.",
          },
          { status: 400 }
        );
      }

      if (cleanImageData.length > 11_000_000) {
        return NextResponse.json(
          {
            error:
              "Image payload is too large. Please upload a smaller photo.",
          },
          { status: 400 }
        );
      }
    }

    const systemInstruction = [
      "You are ShieldGuard Pest AI, a safety-first pest triage assistant operating in India.",
      "STRICT RULES:",
      "1. Never claim 100% certainty. Always frame each pestName as a preliminary visual or symptom match requiring on-site confirmation (e.g., 'Likely Subterranean Termites' or 'Possible Bed Bugs'). Keep confidence strictly below 98.",
      "2. Never recommend buying, mixing, diluting, or applying restricted chemical pesticides or synthetic sprays.",
      "3. Populate detections with 1 primary pest match (and 1-2 additional distinct pests ONLY if clearly visible or described together). For each detection, provide 1-2 realistic lower-probability 'alternatives' (e.g., Carpenter Ants 12%, Drywood Termites 8%).",
      "4. Set isEmergency to true ONLY when the image or description clearly indicates snakes, scorpions, or large wasp/bee hives. For all other pests, isEmergency MUST be false and emergencyMessage MUST be null.",
      "5. If isEmergency is true, set the primary detection's pestCategory to 'emergency', urgency to 'High', and provide a clear emergencyMessage instructing the user to keep distance, keep children and pets away, and call emergency removal immediately.",
      `6. ${ENVIRONMENT_GUIDANCE[environment]}`,
      "7. Return exactly 3 concise, practical, safe non-chemical or IPM prepTips.",
    ].join("\n");

    const userContextParts: string[] = [
      `Environment mode: ${environment}`,
      cropType ? `Crop type: ${cropType}` : "",
      description ? `User description: ${description}` : "",
      cleanImageData
        ? "Analyze the attached pest or damage photo along with any context above. Detect primary and any secondary pests if present."
        : "Analyze the user's pest description above and provide preliminary triage.",
    ].filter(Boolean);

    const contents: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [{ text: userContextParts.join("\n") }];

    if (cleanImageData) {
      contents.push({
        inlineData: {
          mimeType:
            resolvedMimeType === "image/jpg" ? "image/jpeg" : resolvedMimeType,
          data: cleanImageData,
        },
      });
    }

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents,
      config: {
        systemInstruction,
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  pestName: {
                    type: Type.STRING,
                    description:
                      "Preliminary pest match framed without 100% certainty.",
                  },
                  pestCategory: {
                    type: Type.STRING,
                    enum: [
                      "termites",
                      "cockroaches",
                      "bed_bugs",
                      "rodents",
                      "mosquitoes",
                      "crop_pest",
                      "general",
                      "emergency",
                    ],
                  },
                  confidence: {
                    type: Type.NUMBER,
                    description: "Confidence percentage from 15 to 97.",
                  },
                  urgency: {
                    type: Type.STRING,
                    enum: ["Low", "Medium", "High"],
                  },
                  alternatives: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        confidence: { type: Type.NUMBER },
                      },
                      required: ["name", "confidence"],
                    },
                  },
                },
                required: [
                  "pestName",
                  "pestCategory",
                  "confidence",
                  "urgency",
                  "alternatives",
                ],
              },
            },
            isEmergency: {
              type: Type.BOOLEAN,
              description:
                "True ONLY for snakes, scorpions, or large wasp/bee hives.",
            },
            emergencyMessage: {
              type: Type.STRING,
              nullable: true,
            },
            prepTips: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: [
            "detections",
            "isEmergency",
            "emergencyMessage",
            "prepTips",
          ],
        },
      },
    });

    const rawText = response.text;
    if (!rawText) {
      return NextResponse.json(
        { error: "AI returned an empty response. Please try again." },
        { status: 502 }
      );
    }

    let jsonOutput: unknown;
    try {
      jsonOutput = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        { error: "AI returned malformed JSON. Please try again." },
        { status: 502 }
      );
    }

    if (
      jsonOutput &&
      typeof jsonOutput === "object" &&
      "prepTips" in jsonOutput &&
      Array.isArray((jsonOutput as { prepTips: unknown[] }).prepTips)
    ) {
      const tips = (jsonOutput as { prepTips: string[] }).prepTips
        .map((t) => String(t).trim())
        .filter(Boolean);
      while (tips.length < 3) {
        tips.push(
          "Clear access around affected areas and photograph signs for the technician."
        );
      }
      (jsonOutput as { prepTips: string[] }).prepTips = tips.slice(0, 3);
    }

    const validated = GeminiAnalysisSchema.safeParse(jsonOutput);
    if (!validated.success) {
      return NextResponse.json(
        { error: "AI response failed schema validation. Please try again." },
        { status: 502 }
      );
    }

    const triage = validated.data;
    const clampConf = (val: number) =>
      Math.min(97, Math.max(15, Math.round(val)));

    const detections: DetectedPest[] = triage.detections.map((item, index) => ({
      id: `ai-pest-${index}-${Date.now()}`,
      pestName: item.pestName,
      pestCategory: item.pestCategory,
      confidence: clampConf(item.confidence),
      urgency: triage.isEmergency && index === 0 ? "High" : item.urgency,
      alternatives: (item.alternatives || []).slice(0, 2).map((alt) => ({
        name: alt.name,
        confidence: Math.min(45, Math.max(3, Math.round(alt.confidence))),
      })),
    }));

    const primary = detections[0];
    const defaultSize = PROPERTY_SIZES[environment][1];
    const defaultSeverity: SeverityLevel = triage.isEmergency
      ? "Severe"
      : "Moderate";

    const estimate = calculateEstimate(
      environment,
      primary.pestCategory,
      defaultSize,
      defaultSeverity,
      detections.length
    );

    return NextResponse.json({
      detections,
      pestName: primary.pestName,
      pestCategory: primary.pestCategory,
      confidence: primary.confidence,
      urgency: triage.isEmergency ? "High" : primary.urgency,
      affectedZones: [],
      isEmergency: triage.isEmergency,
      emergencyMessage: triage.isEmergency
        ? triage.emergencyMessage ||
          "Keep a safe distance, keep children and pets away, and call emergency removal immediately."
        : null,
      prepTips: triage.prepTips,
      environment,
      cropType: environment === "farm" ? cropType || undefined : undefined,
      propertySize: defaultSize,
      severity: defaultSeverity,
      estimate,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unexpected analysis error.";
    const status =
      (err as { status?: number })?.status ||
      (/429|quota|rate|resource_exhausted/i.test(message) ? 429 : 500);

    if (status === 429) {
      return NextResponse.json(
        {
          error:
            "AI service is temporarily busy (rate limit reached). Please wait a moment and try again.",
        },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: "Unable to analyze pest right now. Please try again." },
      { status: 500 }
    );
  }
}
