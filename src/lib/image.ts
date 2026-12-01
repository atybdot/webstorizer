export const MAX_EDGE = 1600;
export const MAX_BYTES = 25 * 1024 * 1024;

const ACCEPTED_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif", "image/bmp"]);

export interface PreparedImage {
  name: string;
  bytes: ArrayBuffer;
  blob: Blob;
  url: string;
  width: number;
  height: number;
  sourceWidth: number;
  sourceHeight: number;
  scaled: boolean;
}

export function isSupportedType(type: string): boolean {
  return ACCEPTED_TYPES.has(type);
}

export async function prepareImage(file: File): Promise<PreparedImage> {
  if (file.type === "image/svg+xml") {
    throw new Error("That is already an SVG. Drop a PNG, JPEG, WebP, GIF or BMP.");
  }
  if (!isSupportedType(file.type)) {
    throw new Error("That file is not an image this tool can read.");
  }
  if (file.size > MAX_BYTES) {
    throw new Error("That file is over 25 MB. Try a smaller one.");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This image could not be decoded. Try PNG, JPEG, WebP, GIF or BMP.");
  }

  try {
    const longest = Math.max(bitmap.width, bitmap.height);
    const scale = Math.min(1, MAX_EDGE / longest);
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const scaled = scale < 1;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("This browser could not open a drawing surface.");
    }
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, width, height);

    const lossless =
      file.type === "image/png" || file.type === "image/gif" || file.type === "image/bmp";
    const keepPng = lossless && width * height <= 4_000_000;
    const type = keepPng ? "image/png" : "image/webp";
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, type, 0.94);
    });

    if (!blob) {
      throw new Error("This image could not be prepared for tracing.");
    }

    return {
      name: file.name || "image",
      bytes: await blob.arrayBuffer(),
      blob,
      url: URL.createObjectURL(blob),
      width,
      height,
      sourceWidth: bitmap.width,
      sourceHeight: bitmap.height,
      scaled,
    };
  } finally {
    bitmap.close();
  }
}

export function downloadSvg(svg: string, sourceName: string): void {
  const base = sourceName.replace(/\.[^.]+$/, "") || "vector";
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${base}.svg`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
