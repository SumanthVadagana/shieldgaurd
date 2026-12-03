export type EnvironmentMode = "home" | "campus" | "farm" | "commercial";

export type PestCategory =
  | "termites"
  | "cockroaches"
  | "bed_bugs"
  | "rodents"
  | "mosquitoes"
  | "crop_pest"
  | "general"
  | "emergency";

export type SeverityLevel = "Mild" | "Moderate" | "Severe";

export interface PriceEstimate {
  minInr: number;
  maxInr: number;
  formatted: string;
}

export const PROPERTY_SIZES: Record<EnvironmentMode, readonly string[]> = {
  home: ["Hostel Room", "1BHK", "2BHK", "3BHK"],
  campus: ["1–5 Rooms", "Single Block", "Hostel Wing", "Full Campus"],
  farm: ["Under 2 Acres", "2–5 Acres", "5–10 Acres", "10+ Acres"],
  commercial: [
    "Small Shop/Office",
    "Restaurant/Kitchen",
    "Large Office",
    "Warehouse",
  ],
};

export const SEVERITY_MULTIPLIERS: Record<SeverityLevel, number> = {
  Mild: 1.0,
  Moderate: 1.25,
  Severe: 1.6,
};

type PriceTuple = readonly [number, number, number, number];

const CATEGORY_PRICE_MATRIX: Record<
  EnvironmentMode,
  Record<PestCategory, PriceTuple>
> = {
  home: {
    termites: [2500, 4000, 6500, 9000],
    cockroaches: [900, 1200, 1800, 2500],
    bed_bugs: [1500, 1800, 2800, 3800],
    rodents: [1200, 1500, 2200, 3000],
    mosquitoes: [900, 1200, 1800, 2400],
    crop_pest: [1000, 1400, 2000, 2800],
    general: [700, 1000, 1500, 2200],
    emergency: [1800, 2200, 3000, 4000],
  },
  campus: {
    rodents: [8000, 15000, 28000, 60000],
    termites: [9000, 18000, 35000, 80000],
    bed_bugs: [6000, 12000, 22000, 50000],
    mosquitoes: [5000, 10000, 18000, 40000],
    cockroaches: [6000, 12000, 20000, 45000],
    crop_pest: [5000, 10000, 18000, 40000],
    general: [6000, 12000, 20000, 45000],
    emergency: [4500, 8000, 14000, 25000],
  },
  farm: {
    crop_pest: [3000, 7500, 15000, 28000],
    termites: [3500, 8000, 16000, 30000],
    rodents: [2500, 6000, 12000, 22000],
    mosquitoes: [2500, 6000, 12000, 22000],
    cockroaches: [2500, 5500, 11000, 20000],
    bed_bugs: [2500, 5500, 11000, 20000],
    general: [2000, 5000, 9000, 16000],
    emergency: [3000, 5000, 8000, 14000],
  },
  commercial: {
    rodents: [2500, 5000, 7000, 12000],
    cockroaches: [2500, 5000, 6500, 9000],
    termites: [6000, 9000, 14000, 25000],
    bed_bugs: [3500, 6000, 9000, 16000],
    mosquitoes: [2500, 4500, 7000, 12000],
    crop_pest: [4000, 6000, 8000, 18000],
    general: [2000, 4000, 6000, 12000],
    emergency: [3000, 5000, 8000, 14000],
  },
};

const SPECIFIC_FARM_PRICES: Record<string, PriceTuple> = {
  "stem borers": [3000, 7500, 15000, 28000],
  aphids: [2500, 6000, 12000, 22000],
  armyworms: [3000, 7000, 14000, 26000],
  bollworms: [3500, 8500, 17000, 32000],
};

const SPECIFIC_COMMERCIAL_PRICES: Record<string, PriceTuple> = {
  "stored-grain pests": [4000, 6000, 8000, 18000],
};

export function normalizePestCategory(pestOrCategory: string): PestCategory {
  const s = pestOrCategory.toLowerCase().trim();
  if (
    s === "termites" ||
    s === "cockroaches" ||
    s === "bed_bugs" ||
    s === "rodents" ||
    s === "mosquitoes" ||
    s === "crop_pest" ||
    s === "general" ||
    s === "emergency"
  ) {
    return s;
  }
  if (/snake|scorpion|wasp|hornet|bee hive|beehive|emergency/.test(s)) {
    return "emergency";
  }
  if (/termite|mud tube/.test(s)) return "termites";
  if (/bed\s?bug/.test(s)) return "bed_bugs";
  if (/rodent|rat|mouse|mice/.test(s)) return "rodents";
  if (/mosquito/.test(s)) return "mosquitoes";
  if (/cockroach|roach/.test(s)) return "cockroaches";
  if (/borer|aphid|armyworm|bollworm|grain|weevil|crop|caterpillar/.test(s)) {
    return "crop_pest";
  }
  return "general";
}

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function getStartingPriceInr(
  environment: EnvironmentMode,
  pestOrCategory: string
): number {
  return calculateEstimate(
    environment,
    pestOrCategory,
    PROPERTY_SIZES[environment][0],
    "Mild",
    1
  ).minInr;
}

export function calculateEstimate(
  environment: EnvironmentMode,
  pestCategory: string,
  propertySize: string,
  severity: SeverityLevel,
  pestCount = 1
): PriceEstimate {
  const env: EnvironmentMode =
    environment in PROPERTY_SIZES ? environment : "home";
  const sizes = PROPERTY_SIZES[env];
  const sizeIndex = Math.max(
    0,
    sizes.findIndex(
      (z) => z.toLowerCase() === propertySize.toLowerCase().trim()
    )
  );
  const severityMultiplier = SEVERITY_MULTIPLIERS[severity] ?? 1.0;
  const multiPestMultiplier = pestCount > 1 ? 1.15 : 1.0;

  const normalizedKey = pestCategory
    .toLowerCase()
    .replace(/\s*\(.*\)\s*$/, "")
    .trim();

  let tuple: PriceTuple | undefined;
  if (env === "farm" && SPECIFIC_FARM_PRICES[normalizedKey]) {
    tuple = SPECIFIC_FARM_PRICES[normalizedKey];
  } else if (
    env === "commercial" &&
    SPECIFIC_COMMERCIAL_PRICES[normalizedKey]
  ) {
    tuple = SPECIFIC_COMMERCIAL_PRICES[normalizedKey];
  } else {
    const category = normalizePestCategory(pestCategory);
    tuple = CATEGORY_PRICE_MATRIX[env][category];
  }

  const base = tuple[sizeIndex] ?? tuple[0];
  const scaled = base * severityMultiplier * multiPestMultiplier;
  const minInr = Math.round(scaled / 100) * 100;
  const maxInr = Math.round((scaled * 1.6) / 100) * 100;

  return {
    minInr,
    maxInr,
    formatted: `${formatInr(minInr)} – ${formatInr(maxInr)}`,
  };
}
