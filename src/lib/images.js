// Phone photos are 5-12 MB. They are made smaller in the browser before the upload,
// so the site stays fast. Throws when the browser cannot read the file (HEIC, for example).
const MAX_SIDE = 2000;
const SMALL_ENOUGH = 500 * 1024;

const toBlob = (canvas, type, quality) =>
  new Promise((resolve) => canvas.toBlob(resolve, type, quality));

export async function prepareImage(file, { maxSide = MAX_SIDE, keepAlpha = false } = {}) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const { width, height } = bitmap;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  if (file.type === "image/gif" || (scale === 1 && file.size <= SMALL_ENOUGH)) {
    bitmap.close?.();
    return { blob: file, ext: (file.name.split(".").pop() || "jpg").toLowerCase() };
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  let blob = await toBlob(canvas, "image/webp", 0.86);
  // Safari cannot write webp and silently returns png
  if (blob?.type !== "image/webp" && !keepAlpha) blob = await toBlob(canvas, "image/jpeg", 0.88);
  if (!blob) throw new Error("image encode failed");
  return { blob, ext: { "image/webp": "webp", "image/png": "png" }[blob.type] || "jpg" };
}
