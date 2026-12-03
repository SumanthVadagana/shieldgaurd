import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

const MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

function parseBase64Input(input: string, fallbackMime = "image/jpeg") {
  const match = /^data:([^;]+);base64,(.+)$/i.exec(input.trim());
  if (match) {
    return { mimeType: match[1].toLowerCase(), base64: match[2] };
  }
  return { mimeType: fallbackMime.toLowerCase(), base64: input.trim() };
}

/**
 * Uploads a base64 or data-URL pest photo to the `pest-photos` Supabase Storage
 * bucket and returns its public URL. Returns null gracefully if upload fails.
 */
export async function uploadPestPhotoToStorage(
  supabase: SupabaseClient,
  imageInput: string | null | undefined,
  mimeType?: string,
  folder: "initial" | "followup" = "initial"
): Promise<string | null> {
  if (!imageInput || imageInput.length < 32) return null;

  try {
    const parsed = parseBase64Input(imageInput, mimeType || "image/jpeg");
    const ext = MIME_EXT[parsed.mimeType] || "jpg";
    const filePath = `${folder}/${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${ext}`;
    const bytes = Buffer.from(parsed.base64, "base64");

    if (bytes.length === 0 || bytes.length > 8 * 1024 * 1024) {
      return null;
    }

    const { error } = await supabase.storage
      .from("pest-photos")
      .upload(filePath, bytes, {
        contentType:
          parsed.mimeType === "image/jpg" ? "image/jpeg" : parsed.mimeType,
        upsert: false,
      });

    if (error) {
      return null;
    }

    const { data } = supabase.storage.from("pest-photos").getPublicUrl(filePath);
    return data?.publicUrl || null;
  } catch {
    return null;
  }
}
