"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { compressImageToJpeg } from "@/lib/image-compress";
import {
  getQuickSelectResult,
  PEST_ALTERNATIVES,
  PEST_URGENCY,
  stripPestParens,
  type AnalysisResult,
  type BookingRecord,
  type BookingStatus,
  type DetectedPest,
  type PassportEvent,
} from "@/lib/pest-data";
import {
  calculateEstimate,
  normalizePestCategory,
  PROPERTY_SIZES,
  type EnvironmentMode,
} from "@/lib/pricing";
import { createClient, getSupabaseConfig } from "@/lib/supabase/client";

export type ThemePreference = "light" | "dark" | "system";

export interface UserProfile {
  id: string;
  full_name: string;
  phone: string;
  area: string;
}

export type ActiveModal =
  | null
  | { type: "describe" }
  | { type: "terms" }
  | { type: "privacy" }
  | { type: "profile" };

interface ToastItem {
  id: number;
  message: string;
  isError: boolean;
}

interface ShieldGuardContextValue {
  environment: EnvironmentMode;
  setEnvironment: (env: EnvironmentMode) => void;
  cropType: string;
  setCropType: (crop: string) => void;
  theme: ThemePreference;
  effectiveTheme: "light" | "dark";
  setThemePref: (pref: ThemePreference) => void;
  toggleTheme: () => void;
  scan: AnalysisResult | null;
  analyzing: boolean;
  updateScanSelection: (
    patch: Partial<Pick<AnalysisResult, "propertySize" | "severity">>
  ) => void;
  toggleZone: (zone: string) => void;
  addDetectedPest: (pestLabel: string) => void;
  removeDetectedPest: (pestId: string) => void;
  setScanResult: (result: AnalysisResult | null) => void;
  analyzePhoto: (file: File) => Promise<void>;
  analyzeDescription: (description: string) => Promise<void>;
  selectQuickPest: (pestLabel: string) => void;
  localBookings: BookingRecord[];
  localPassportEvents: PassportEvent[];
  recordBookingLocally: (
    booking: BookingRecord,
    passportEvents?: PassportEvent[]
  ) => void;
  syncLocalBookings: (serverBookings: BookingRecord[]) => void;
  updateLocalBookingStatus: (id: string, status: BookingStatus) => void;
  appendLocalPassportEvent: (event: PassportEvent) => void;
  user: User | null;
  profile: UserProfile | null;
  authLoading: boolean;
  refreshProfile: () => Promise<void>;
  updateProfile: (data: {
    full_name: string;
    phone: string;
    area?: string;
  }) => Promise<boolean>;
  signOut: () => Promise<void>;
  modal: ActiveModal;
  setModal: (m: ActiveModal) => void;
  toast: (message: string, isError?: boolean) => void;
  toasts: ToastItem[];
}

const ShieldGuardContext = createContext<ShieldGuardContextValue | null>(null);

const SCAN_STORAGE_KEY = "sg_active_scan";
const ENV_STORAGE_KEY = "sg_env";
const CROP_STORAGE_KEY = "sg_crop";
const THEME_STORAGE_KEY = "sg_theme";
const BOOKINGS_MIRROR_KEY = "sg_bookings_mirror";
const PASSPORT_MIRROR_KEY = "sg_passport_mirror";

function readStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorageJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function ShieldGuardProvider({ children }: { children: ReactNode }) {
  const router = useRouter();

  const [environment, setEnvState] = useState<EnvironmentMode>("home");
  const [cropType, setCropState] = useState<string>("");
  const [theme, setThemeState] = useState<ThemePreference>("system");
  const [effectiveTheme, setEffectiveTheme] = useState<"light" | "dark">(
    "light"
  );
  const [scan, setScanState] = useState<AnalysisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [localBookings, setLocalBookings] = useState<BookingRecord[]>([]);
  const [localPassportEvents, setLocalPassportEvents] = useState<
    PassportEvent[]
  >([]);

  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [modal, setModal] = useState<ActiveModal>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toast = useCallback((message: string, isError = false) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, isError }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  const applyEffectiveTheme = useCallback((pref: ThemePreference) => {
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    const resolved: "light" | "dark" =
      pref === "system" ? (prefersDark ? "dark" : "light") : pref;
    setEffectiveTheme(resolved);
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", resolved);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute("content", resolved === "dark" ? "#0A130F" : "#0F3D2E");
      }
    }
  }, []);

  useEffect(() => {
    try {
      const savedEnv = sessionStorage.getItem(
        ENV_STORAGE_KEY
      ) as EnvironmentMode | null;
      if (
        savedEnv === "home" ||
        savedEnv === "campus" ||
        savedEnv === "farm" ||
        savedEnv === "commercial"
      ) {
        setEnvState(savedEnv);
      }
      const savedCrop = sessionStorage.getItem(CROP_STORAGE_KEY);
      if (savedCrop) setCropState(savedCrop);

      const savedScan = sessionStorage.getItem(SCAN_STORAGE_KEY);
      if (savedScan) {
        const parsed = JSON.parse(savedScan) as AnalysisResult;
        if (!parsed.detections) parsed.detections = [];
        if (!parsed.affectedZones) parsed.affectedZones = [];
        setScanState(parsed);
      }

      setLocalBookings(
        readStorageJson<BookingRecord[]>(BOOKINGS_MIRROR_KEY, [])
      );
      setLocalPassportEvents(
        readStorageJson<PassportEvent[]>(PASSPORT_MIRROR_KEY, [])
      );

      const savedTheme = localStorage.getItem(
        THEME_STORAGE_KEY
      ) as ThemePreference | null;
      const initialTheme: ThemePreference =
        savedTheme === "light" ||
        savedTheme === "dark" ||
        savedTheme === "system"
          ? savedTheme
          : "system";
      setThemeState(initialTheme);
      applyEffectiveTheme(initialTheme);
    } catch {
      applyEffectiveTheme("system");
    }
  }, [applyEffectiveTheme]);

  useEffect(() => {
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => {
      if (theme === "system") applyEffectiveTheme("system");
    };
    mql.addEventListener("change", listener);
    return () => mql.removeEventListener("change", listener);
  }, [theme, applyEffectiveTheme]);

  const loadUserProfile = useCallback(async (authUser: User | null) => {
    if (!authUser) {
      setProfile(null);
      return;
    }
    try {
      const supabase = createClient();
      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, phone, area")
        .eq("id", authUser.id)
        .maybeSingle();

      if (data) {
        setProfile(data);
      } else {
        const meta = authUser.user_metadata || {};
        setProfile({
          id: authUser.id,
          full_name: String(meta.full_name || meta.name || ""),
          phone: String(meta.phone || ""),
          area: String(meta.area || ""),
        });
      }
    } catch {
      const meta = authUser.user_metadata || {};
      setProfile({
        id: authUser.id,
        full_name: String(meta.full_name || meta.name || ""),
        phone: String(meta.phone || ""),
        area: String(meta.area || ""),
      });
    }
  }, []);

  useEffect(() => {
    const { url, key } = getSupabaseConfig();
    if (!url || !key) {
      setAuthLoading(false);
      return;
    }

    const supabase = createClient();
    let active = true;

    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!active) return;
        setUser(data.user ?? null);
        loadUserProfile(data.user ?? null);
        setAuthLoading(false);
      })
      .catch(() => {
        if (active) setAuthLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      loadUserProfile(nextUser);
      setAuthLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadUserProfile]);

  const setEnvironment = useCallback((env: EnvironmentMode) => {
    setEnvState(env);
    try {
      sessionStorage.setItem(ENV_STORAGE_KEY, env);
    } catch {}
  }, []);

  const setCropType = useCallback((crop: string) => {
    setCropState(crop);
    try {
      sessionStorage.setItem(CROP_STORAGE_KEY, crop);
    } catch {}
  }, []);

  const setThemePref = useCallback(
    (pref: ThemePreference) => {
      setThemeState(pref);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, pref);
      } catch {}
      applyEffectiveTheme(pref);
    },
    [applyEffectiveTheme]
  );

  const toggleTheme = useCallback(() => {
    setThemePref(effectiveTheme === "dark" ? "light" : "dark");
  }, [effectiveTheme, setThemePref]);

  const setScanResult = useCallback((result: AnalysisResult | null) => {
    setScanState(result);
    try {
      if (result) {
        sessionStorage.setItem(SCAN_STORAGE_KEY, JSON.stringify(result));
      } else {
        sessionStorage.removeItem(SCAN_STORAGE_KEY);
      }
    } catch {}
  }, []);

  const persistScanUpdate = useCallback(
    (updater: (prev: AnalysisResult) => AnalysisResult) => {
      setScanState((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        try {
          sessionStorage.setItem(SCAN_STORAGE_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    []
  );

  const updateScanSelection = useCallback(
    (patch: Partial<Pick<AnalysisResult, "propertySize" | "severity">>) => {
      persistScanUpdate((prev) => {
        const propertySize = patch.propertySize ?? prev.propertySize;
        const severity = patch.severity ?? prev.severity;
        const pestCount = Math.max(1, prev.detections?.length || 1);
        const estimate = calculateEstimate(
          prev.environment,
          prev.pestCategory || prev.pestName,
          propertySize,
          severity,
          pestCount
        );
        return {
          ...prev,
          propertySize,
          severity,
          estimate,
        };
      });
    },
    [persistScanUpdate]
  );

  const toggleZone = useCallback(
    (zone: string) => {
      persistScanUpdate((prev) => {
        const exists = prev.affectedZones.includes(zone);
        const affectedZones = exists
          ? prev.affectedZones.filter((z) => z !== zone)
          : [...prev.affectedZones, zone];
        return { ...prev, affectedZones };
      });
    },
    [persistScanUpdate]
  );

  const addDetectedPest = useCallback(
    (pestLabel: string) => {
      const clean = pestLabel.trim();
      if (clean.length < 2) return;
      const base = stripPestParens(clean);
      const category = normalizePestCategory(base);
      const urgency = PEST_URGENCY[base] ?? "Medium";
      const alternatives = PEST_ALTERNATIVES[base] ?? [];

      persistScanUpdate((prev) => {
        const alreadyPresent = prev.detections.some(
          (p) =>
            p.pestName.toLowerCase().includes(base.toLowerCase()) ||
            base.toLowerCase().includes(p.pestName.toLowerCase())
        );
        if (alreadyPresent) return prev;

        const added: DetectedPest = {
          id: `user-pest-${Date.now()}`,
          pestName: clean.startsWith("Likely ") ? clean : `Spotted ${clean}`,
          pestCategory: category,
          confidence: 80,
          urgency,
          alternatives,
          isUserAdded: true,
        };
        const detections = [...prev.detections, added];
        const combinedNames = detections
          .map((p) => p.pestName.replace(/^Likely\s+|^Spotted\s+/i, ""))
          .join(" + ");
        const estimate = calculateEstimate(
          prev.environment,
          prev.pestCategory || prev.pestName,
          prev.propertySize,
          prev.severity,
          detections.length
        );
        return {
          ...prev,
          pestName: detections.length > 1 ? combinedNames : added.pestName,
          detections,
          estimate,
        };
      });
      toast(`Added ${clean} to this inspection.`);
    },
    [persistScanUpdate, toast]
  );

  const removeDetectedPest = useCallback(
    (pestId: string) => {
      persistScanUpdate((prev) => {
        if (prev.detections.length <= 1) return prev;
        const detections = prev.detections.filter((p) => p.id !== pestId);
        const primary = detections[0];
        const combinedNames =
          detections.length > 1
            ? detections
                .map((p) => p.pestName.replace(/^Likely\s+|^Spotted\s+/i, ""))
                .join(" + ")
            : primary.pestName;
        const estimate = calculateEstimate(
          prev.environment,
          primary.pestCategory,
          prev.propertySize,
          prev.severity,
          detections.length
        );
        return {
          ...prev,
          pestName: combinedNames,
          pestCategory: primary.pestCategory,
          confidence: primary.confidence,
          urgency: primary.urgency,
          detections,
          estimate,
        };
      });
    },
    [persistScanUpdate]
  );

  const analyzePhoto = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        toast("Upload an image file (JPG, PNG, or WebP).", true);
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        toast("Image is too large. Please use a photo under 15 MB.", true);
        return;
      }

      setAnalyzing(true);
      try {
        const compressed = await compressImageToJpeg(file, 1024, 0.8);
        const placeholderSize = PROPERTY_SIZES[environment][1];
        const placeholder: AnalysisResult = {
          pestName: "Scanning photo...",
          pestCategory: "general",
          confidence: 0,
          urgency: "Medium",
          detections: [],
          affectedZones: [],
          isEmergency: false,
          emergencyMessage: null,
          prepTips: [
            "Analyzing pest visual indicators...",
            "Checking environment safety protocol...",
            "Calculating transparent INR estimate...",
          ],
          environment,
          cropType: environment === "farm" ? cropType || undefined : undefined,
          propertySize: placeholderSize,
          severity: "Moderate",
          estimate: calculateEstimate(
            environment,
            "general",
            placeholderSize,
            "Moderate",
            1
          ),
          photoDataUrl: compressed.dataUrl,
        };
        setScanResult(placeholder);
        router.push("/analyze");

        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: compressed.imageBase64,
            mimeType: compressed.mimeType,
            environment,
            cropType:
              environment === "farm" ? cropType || undefined : undefined,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to analyze photo.");
        }

        setScanResult({
          ...data,
          detections: data.detections || [],
          affectedZones: data.affectedZones || [],
          photoDataUrl: compressed.dataUrl,
        });
      } catch (err) {
        toast(
          err instanceof Error ? err.message : "Could not analyze image.",
          true
        );
        setScanResult(null);
        router.push("/");
      } finally {
        setAnalyzing(false);
      }
    },
    [cropType, environment, router, setScanResult, toast]
  );

  const analyzeDescription = useCallback(
    async (description: string) => {
      const trimmed = description.trim();
      if (trimmed.length < 10) {
        toast("Describe the problem in at least 10 characters.", true);
        return;
      }

      setModal(null);
      setAnalyzing(true);
      const placeholderSize = PROPERTY_SIZES[environment][1];
      setScanResult({
        pestName: "Analyzing description...",
        pestCategory: "general",
        confidence: 0,
        urgency: "Medium",
        detections: [],
        affectedZones: [],
        isEmergency: false,
        emergencyMessage: null,
        prepTips: [
          "Reviewing pest symptoms...",
          "Checking environment safety protocol...",
          "Calculating transparent INR estimate...",
        ],
        environment,
        cropType: environment === "farm" ? cropType || undefined : undefined,
        propertySize: placeholderSize,
        severity: "Moderate",
        estimate: calculateEstimate(
          environment,
          "general",
          placeholderSize,
          "Moderate",
          1
        ),
        photoDataUrl: null,
      });
      router.push("/analyze");

      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            description: trimmed,
            environment,
            cropType:
              environment === "farm" ? cropType || undefined : undefined,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to analyze description.");
        }

        setScanResult({
          ...data,
          detections: data.detections || [],
          affectedZones: data.affectedZones || [],
          photoDataUrl: null,
        });
      } catch (err) {
        toast(
          err instanceof Error
            ? err.message
            : "Could not analyze description.",
          true
        );
        setScanResult(null);
        router.push("/");
      } finally {
        setAnalyzing(false);
      }
    },
    [cropType, environment, router, setScanResult, toast]
  );

  const selectQuickPest = useCallback(
    (pestLabel: string) => {
      const base = getQuickSelectResult(
        pestLabel,
        environment,
        environment === "farm" ? cropType || undefined : undefined
      );
      const estimate = calculateEstimate(
        environment,
        pestLabel,
        base.propertySize,
        base.severity,
        base.detections.length
      );
      setScanResult({ ...base, estimate });
      router.push("/analyze");
    },
    [cropType, environment, router, setScanResult]
  );

  const recordBookingLocally = useCallback(
    (booking: BookingRecord, passportEvents?: PassportEvent[]) => {
      setLocalBookings((prev) => {
        const next = [booking, ...prev.filter((b) => b.id !== booking.id)];
        writeStorageJson(BOOKINGS_MIRROR_KEY, next);
        return next;
      });
      if (passportEvents && passportEvents.length > 0) {
        setLocalPassportEvents((prev) => {
          const ids = new Set(prev.map((e) => e.id));
          const merged = [
            ...prev,
            ...passportEvents.filter((e) => !ids.has(e.id)),
          ];
          writeStorageJson(PASSPORT_MIRROR_KEY, merged);
          return merged;
        });
      }
    },
    []
  );

  const syncLocalBookings = useCallback((serverBookings: BookingRecord[]) => {
    setLocalBookings((prev) => {
      const serverIds = new Set(serverBookings.map((b) => b.id));
      const guestOnly = prev.filter((b) => !serverIds.has(b.id) && !b.user_id);
      const merged = [...serverBookings, ...guestOnly].sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      );
      writeStorageJson(BOOKINGS_MIRROR_KEY, merged);
      return merged;
    });
  }, []);

  const updateLocalBookingStatus = useCallback(
    (id: string, status: BookingStatus) => {
      setLocalBookings((prev) => {
        const next = prev.map((b) => (b.id === id ? { ...b, status } : b));
        writeStorageJson(BOOKINGS_MIRROR_KEY, next);
        return next;
      });
    },
    []
  );

  const appendLocalPassportEvent = useCallback((event: PassportEvent) => {
    setLocalPassportEvents((prev) => {
      const next = [...prev.filter((e) => e.id !== event.id), event];
      writeStorageJson(PASSPORT_MIRROR_KEY, next);
      return next;
    });
  }, []);

  const refreshProfile = useCallback(async () => {
    await loadUserProfile(user);
  }, [loadUserProfile, user]);

  const updateProfile = useCallback(
    async (data: { full_name: string; phone: string; area?: string }) => {
      if (!user) {
        toast("Please log in first.", true);
        return false;
      }
      try {
        const supabase = createClient();
        const payload = {
          id: user.id,
          full_name: data.full_name.trim(),
          phone: data.phone.trim(),
          area: (data.area ?? profile?.area ?? "").trim(),
        };
        const { error } = await supabase.from("profiles").upsert(payload);
        if (error) throw error;
        await supabase.auth.updateUser({
          data: {
            full_name: payload.full_name,
            phone: payload.phone,
          },
        });
        setProfile(payload);
        toast("Profile updated.");
        return true;
      } catch (err) {
        toast(
          err instanceof Error ? err.message : "Failed to update profile.",
          true
        );
        return false;
      }
    },
    [profile?.area, toast, user]
  );

  const signOut = useCallback(async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      setUser(null);
      setProfile(null);
      setModal(null);
      toast("You have been logged out.");
      router.push("/");
    } catch {
      toast("Failed to log out.", true);
    }
  }, [router, toast]);

  return (
    <ShieldGuardContext.Provider
      value={{
        environment,
        setEnvironment,
        cropType,
        setCropType,
        theme,
        effectiveTheme,
        setThemePref,
        toggleTheme,
        scan,
        analyzing,
        updateScanSelection,
        toggleZone,
        addDetectedPest,
        removeDetectedPest,
        setScanResult,
        analyzePhoto,
        analyzeDescription,
        selectQuickPest,
        localBookings,
        localPassportEvents,
        recordBookingLocally,
        syncLocalBookings,
        updateLocalBookingStatus,
        appendLocalPassportEvent,
        user,
        profile,
        authLoading,
        refreshProfile,
        updateProfile,
        signOut,
        modal,
        setModal,
        toast,
        toasts,
      }}
    >
      {children}
    </ShieldGuardContext.Provider>
  );
}

export function useShieldGuard() {
  const ctx = useContext(ShieldGuardContext);
  if (!ctx) {
    throw new Error("useShieldGuard must be used inside ShieldGuardProvider");
  }
  return ctx;
}
