import {
  type EnvironmentMode,
  type PestCategory,
  type SeverityLevel,
  PROPERTY_SIZES,
  normalizePestCategory,
} from "./pricing";

export type UrgencyLevel = "Low" | "Medium" | "High";

export type BookingStatus =
  | "Confirmed"
  | "En Route"
  | "Completed"
  | "Cancelled";

export type ActivityStatusCode = "resolved" | "reduced" | "still_active";

export type PassportEventType =
  | "initial_detection"
  | "inspection_booked"
  | "treatment_completed"
  | "follow_up";

export interface PestAlternative {
  name: string;
  confidence: number;
}

export interface DetectedPest {
  id: string;
  pestName: string;
  pestCategory: PestCategory;
  confidence: number;
  urgency: UrgencyLevel;
  alternatives: PestAlternative[];
  isUserAdded?: boolean;
}

export interface PassportEvent {
  id: string;
  booking_id: string;
  user_id: string | null;
  property_label: string;
  event_type: PassportEventType;
  title: string;
  summary: string;
  activity_status: ActivityStatusCode | null;
  photo_url: string | null;
  created_at: string;
}

export interface AnalysisResult {
  pestName: string;
  pestCategory: PestCategory;
  confidence: number;
  urgency: UrgencyLevel;
  detections: DetectedPest[];
  affectedZones: string[];
  isEmergency: boolean;
  emergencyMessage: string | null;
  prepTips: [string, string, string];
  environment: EnvironmentMode;
  cropType?: string;
  propertySize: string;
  severity: SeverityLevel;
  estimate: {
    minInr: number;
    maxInr: number;
    formatted: string;
  };
  photoDataUrl?: string | null;
}

export interface BookingRecord {
  id: string;
  booking_code: string;
  user_id: string | null;
  environment: EnvironmentMode;
  crop_type: string | null;
  property_label: string;
  property_size: string;
  severity: SeverityLevel;
  affected_zones: string[];
  detections: DetectedPest[];
  pest_name: string;
  urgency: UrgencyLevel;
  price_range: string;
  image_url: string | null;
  prep_tips?: string[];
  customer_name: string;
  customer_phone: string;
  area: string;
  preferred_date: string;
  time_slot: string;
  prefer_after_hours: boolean;
  notes?: string | null;
  status: BookingStatus;
  created_at: string;
}

export const ENVIRONMENTS: Record<
  EnvironmentMode,
  { label: string; shortLabel: string }
> = {
  home: { label: "Home / Hostel", shortLabel: "Home" },
  campus: { label: "School / College", shortLabel: "Campus" },
  farm: { label: "Farm / Field", shortLabel: "Farm" },
  commercial: { label: "Commercial", shortLabel: "Commercial" },
};

export const PESTS_BY_ENV: Record<EnvironmentMode, readonly string[]> = {
  home: ["Termites", "Cockroaches", "Bed Bugs", "Rodents"],
  campus: [
    "Rodents (Canteen)",
    "Termites (Library)",
    "Bed Bugs (Hostel)",
    "Mosquitoes",
  ],
  farm: ["Stem Borers", "Aphids", "Armyworms", "Bollworms"],
  commercial: ["Rodents", "Cockroaches", "Stored-Grain Pests", "Termites"],
};

export const ZONES_BY_ENV: Record<EnvironmentMode, readonly string[]> = {
  home: ["Kitchen", "Bedroom", "Bathroom", "Living Room", "Storage / Balcony"],
  campus: ["Canteen", "Classrooms", "Library", "Hostel Rooms", "Washrooms"],
  farm: [
    "North Plot",
    "South Plot",
    "Field Borders",
    "Center Crop",
    "Storage Shed",
  ],
  commercial: [
    "Main Floor",
    "Kitchen / Pantry",
    "Warehouse",
    "Restrooms",
    "Server / Utility Room",
  ],
};

export const CROP_OPTIONS = [
  "Paddy / Rice",
  "Cotton",
  "Vegetables",
  "Fruits / Orchard",
  "Other",
] as const;

export const SEVERITY_OPTIONS: readonly SeverityLevel[] = [
  "Mild",
  "Moderate",
  "Severe",
];

export const TIME_SLOTS = [
  "Morning 9–12",
  "Afternoon 12–4",
  "Evening 4–7",
] as const;

export const ACTIVITY_STATUS_LABELS: Record<ActivityStatusCode, string> = {
  resolved: "No Activity / Resolved",
  reduced: "Reduced Activity",
  still_active: "Still Active — Need Re-Inspection",
};

export const stripPestParens = (pest: string) =>
  String(pest).replace(/\s*\(.*\)\s*$/, "");

export function buildPropertyLabel(
  environment: EnvironmentMode,
  propertySize: string,
  cropType?: string | null
): string {
  const short = ENVIRONMENTS[environment]?.shortLabel || environment;
  if (environment === "farm" && cropType) {
    return `${short} • ${cropType.split(" /")[0]}`;
  }
  return `${short} • ${propertySize}`;
}

export const PEST_URGENCY: Record<string, UrgencyLevel> = {
  Termites: "High",
  Cockroaches: "Medium",
  "Bed Bugs": "Medium",
  Rodents: "Low",
  Mosquitoes: "Medium",
  "Stem Borers": "High",
  Aphids: "Medium",
  Armyworms: "High",
  Bollworms: "High",
  "Stored-Grain Pests": "Medium",
};

export const URGENCY_COLORS: Record<UrgencyLevel, string> = {
  High: "#B93815",
  Medium: "#D97706",
  Low: "#059669",
};

export const PEST_ICONS: Record<string, string> = {
  Termites: "🐜",
  Cockroaches: "🪳",
  "Bed Bugs": "🛏️",
  Rodents: "🐀",
  Mosquitoes: "🦟",
  "Stem Borers": "🐛",
  Aphids: "🪲",
  Armyworms: "🐛",
  Bollworms: "🐛",
  "Stored-Grain Pests": "🌾",
  Emergency: "⚠️",
  General: "🛡️",
};

export const PEST_CONFIDENCE: Record<string, number> = {
  Termites: 94,
  Cockroaches: 91,
  "Bed Bugs": 88,
  Rodents: 90,
  Mosquitoes: 92,
  "Stem Borers": 89,
  Aphids: 90,
  Armyworms: 87,
  Bollworms: 88,
  "Stored-Grain Pests": 86,
};

export const PEST_ALTERNATIVES: Record<string, PestAlternative[]> = {
  Termites: [
    { name: "Carpenter Ants", confidence: 12 },
    { name: "Drywood Termites", confidence: 8 },
  ],
  Cockroaches: [
    { name: "Oriental Waterbugs", confidence: 11 },
    { name: "House Crickets", confidence: 6 },
  ],
  "Bed Bugs": [
    { name: "Carpet Beetles", confidence: 10 },
    { name: "Flea Bites", confidence: 8 },
  ],
  Rodents: [
    { name: "House Shrews", confidence: 13 },
    { name: "Roof Rats", confidence: 9 },
  ],
  Mosquitoes: [
    { name: "Drain Flies", confidence: 11 },
    { name: "Fungus Gnats", confidence: 7 },
  ],
  "Stem Borers": [
    { name: "Leaf Folders", confidence: 12 },
    { name: "Gall Midges", confidence: 8 },
  ],
  Aphids: [
    { name: "Whiteflies", confidence: 14 },
    { name: "Mealybugs", confidence: 9 },
  ],
  Armyworms: [
    { name: "Cutworms", confidence: 13 },
    { name: "Pod Borers", confidence: 8 },
  ],
  Bollworms: [
    { name: "Spotted Bollworms", confidence: 12 },
    { name: "Leaf Rollers", confidence: 7 },
  ],
  "Stored-Grain Pests": [
    { name: "Flour Beetles", confidence: 13 },
    { name: "Rice Weevils", confidence: 9 },
  ],
};

export const MESH_FALLBACK: Record<string, string> = {
  Mosquitoes: "Bed Bugs",
  "Stem Borers": "Termites",
  Aphids: "Bed Bugs",
  Armyworms: "Termites",
  Bollworms: "Termites",
  "Stored-Grain Pests": "Cockroaches",
};

export const PREP_TIPS_DEFAULT: Record<string, [string, string, string]> = {
  Termites: [
    "Move wooden furniture 30 cm away from affected walls.",
    "Fix leaking taps or pipes to keep the area dry.",
    "Photograph mud tubes or damaged wood for the technician.",
  ],
  Cockroaches: [
    "Store food in sealed containers and clear counters.",
    "Wipe grease and crumbs from the stove, sink and floor.",
    "Empty cabinets under the sink before the visit.",
  ],
  "Bed Bugs": [
    "Wash bedding in hot water and dry on high heat.",
    "Vacuum mattress seams, then seal the bag outside.",
    "Avoid moving items between rooms.",
  ],
  Rodents: [
    "Keep food and pet feed in sealed metal or glass containers.",
    "Note droppings but never touch them bare-handed.",
    "Seal visible gaps near pipes with steel wool.",
  ],
  Mosquitoes: [
    "Drain stagnant water from buckets, coolers, planters and tanks.",
    "Cover water storage and clean coolers weekly.",
    "Photograph breeding spots for the technician.",
  ],
  "Stored-Grain Pests": [
    "Clear spilled grain and dust from floors, racks and corners.",
    "Keep sacks off the floor on pallets and rotate stock first-in, first-out.",
    "Note affected lots and isolate them for the technician.",
  ],
};

export const PREP_TIPS_CAMPUS: Record<string, [string, string, string]> = {
  Rodents: [
    "Ask the canteen to seal waste bins and keep food in closed containers.",
    "Plan treatment after hours or at weekends when students are away.",
    "Keep storerooms and ceiling access clear for the technician.",
  ],
  Termites: [
    "Move books and wooden shelves 30 cm from affected walls before the visit.",
    "Schedule treatment after hours using odorless, student-safe products.",
    "Report leaking taps or damp patches near the library or labs.",
  ],
  "Bed Bugs": [
    "Plan hostel-room treatment for a weekend or break when residents are away.",
    "Ask residents to bag clothes and wash bedding hot, drying on high heat.",
    "Do not move mattresses or bedding between rooms.",
  ],
  Mosquitoes: [
    "Drain stagnant water from coolers, buckets, planters and roof tanks.",
    "Cover water storage and clean coolers every week.",
    "Schedule fogging or larvicide visits after hours as advised.",
  ],
};

export const PREP_TIPS_FARM: Record<string, [string, string, string]> = {
  "Stem Borers": [
    "Scout 20 plants across the field for dead hearts and white ears, and note the count.",
    "Use pheromone and light traps to track moth activity.",
    "Remove and destroy affected stubble and avoid excess nitrogen.",
  ],
  Aphids: [
    "Check the underside of young leaves and shoot tips for colonies.",
    "Protect ladybirds and lacewings; avoid broad-spectrum sprays that kill them.",
    "Remove heavily infested shoots and nearby weeds that host aphids.",
  ],
  Armyworms: [
    "Scout early morning or evening, when larvae are feeding.",
    "Hand-pick egg masses and young larvae; use pheromone traps for moths.",
    "Wait for the agri-expert's integrated field plan before applying treatments.",
  ],
  Bollworms: [
    "Install pheromone traps and note weekly moth catches.",
    "Pick and destroy damaged squares, flowers and bolls.",
    "Remove alternate host weeds and rotate the crop next season.",
  ],
};

export const FAQ_ITEMS: ReadonlyArray<readonly [string, string]> = [
  [
    "How accurate is the AI identification?",
    "The AI gives a preliminary match. A licensed technician confirms the pest on-site before treatment.",
  ],
  [
    "Is treatment safe for children and pets?",
    "Yes. Technicians use approved products and give clear prep steps and re-entry times.",
  ],
  [
    "How is pricing decided?",
    "The estimate uses pest, property size and severity. The final quote is confirmed after inspection.",
  ],
  [
    "What is the cancellation policy?",
    "Cancel free of charge from My Bookings before your slot.",
  ],
];

export function getQuickSelectResult(
  pestLabel: string,
  environment: EnvironmentMode,
  cropType?: string
): Omit<AnalysisResult, "estimate"> {
  const base = stripPestParens(pestLabel);
  const category = normalizePestCategory(base);
  const urgency = PEST_URGENCY[base] ?? "Medium";
  const confidence = PEST_CONFIDENCE[base] ?? 89;
  const alternatives = PEST_ALTERNATIVES[base] ?? [
    { name: "General Household Pest", confidence: 11 },
  ];
  const tips =
    (environment === "campus"
      ? PREP_TIPS_CAMPUS[base]
      : environment === "farm"
        ? PREP_TIPS_FARM[base]
        : null) ??
    PREP_TIPS_DEFAULT[base] ??
    PREP_TIPS_DEFAULT.Cockroaches;

  const primaryPest: DetectedPest = {
    id: `pest-${base.toLowerCase().replace(/\s+/g, "-")}`,
    pestName: `Likely ${pestLabel}`,
    pestCategory: category,
    confidence,
    urgency,
    alternatives,
  };

  return {
    pestName: primaryPest.pestName,
    pestCategory: category,
    confidence,
    urgency,
    detections: [primaryPest],
    affectedZones: [ZONES_BY_ENV[environment][0]],
    isEmergency: false,
    emergencyMessage: null,
    prepTips: tips,
    environment,
    cropType: environment === "farm" ? cropType : undefined,
    propertySize: PROPERTY_SIZES[environment][1],
    severity: "Moderate",
    photoDataUrl: null,
  };
}

export function getPestIcon(pestNameOrCategory: string): string {
  const clean = stripPestParens(
    pestNameOrCategory.replace(/^Likely\s+/i, "")
  ).trim();
  if (PEST_ICONS[clean]) return PEST_ICONS[clean];

  const cat = normalizePestCategory(clean);
  const map: Record<PestCategory, string> = {
    termites: "🐜",
    cockroaches: "🪳",
    bed_bugs: "🛏️",
    rodents: "🐀",
    mosquitoes: "🦟",
    crop_pest: "🐛",
    general: "🛡️",
    emergency: "⚠️",
  };
  return map[cat] ?? "🛡️";
}

export function getMeshKey(pestNameOrCategory: string): string {
  const clean = stripPestParens(
    pestNameOrCategory.replace(/^Likely\s+/i, "")
  ).trim();
  if (MESH_FALLBACK[clean]) return MESH_FALLBACK[clean];
  if (
    clean === "Termites" ||
    clean === "Cockroaches" ||
    clean === "Bed Bugs" ||
    clean === "Rodents"
  ) {
    return clean;
  }
  const cat = normalizePestCategory(clean);
  const map: Record<PestCategory, string> = {
    termites: "Termites",
    cockroaches: "Cockroaches",
    bed_bugs: "Bed Bugs",
    rodents: "Rodents",
    mosquitoes: "Bed Bugs",
    crop_pest: "Termites",
    general: "Cockroaches",
    emergency: "Termites",
  };
  return map[cat];
}

export function getDayList() {
  return [0, 1, 2, 3, 4].map((offset) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(d.getDate()).padStart(2, "0")}`;
    return { iso, label: formatDayLabel(iso) };
  });
}

export function formatDayLabel(isoOrLabel: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoOrLabel)) return isoOrLabel;
  const d = new Date(`${isoOrLabel}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((d.getTime() - today.getTime()) / 86400000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  return d.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function buildInfestationSummaryPill(
  zones: string[],
  severity: SeverityLevel
): string {
  const count = zones.length;
  const zonePart =
    count === 0
      ? "No Zones Selected"
      : `${count} Zone${count > 1 ? "s" : ""} Selected`;
  return `${zonePart} • ${severity} Severity`;
}
