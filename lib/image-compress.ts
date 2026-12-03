export interface CompressedImage {
  imageBase64: string;
  mimeType: "image/jpeg";
  dataUrl: string;
}

/**
 * Compresses an uploaded image file on an offscreen <canvas>
 * to a maximum width of 1024px at JPEG quality 0.8 before sending to /api/analyze.
 */
export async function compressImageToJpeg(
  file: File,
  maxWidth = 1024,
  quality = 0.8
): Promise<CompressedImage> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Upload an image file (JPG, PNG, or WebP).");
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error("Could not read this image file."));
      image.src = objectUrl;
    });

    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas image compression is unavailable.");
    }

    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    const commaIdx = dataUrl.indexOf(",");
    const imageBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

    return {
      imageBase64,
      mimeType: "image/jpeg",
      dataUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
