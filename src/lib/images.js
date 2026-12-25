// Phone photos are 5-12 MB. They are made smaller in the browser before the upload,
// so the site stays fast. Throws when the browser cannot read the file (HEIC, for example).
const MAX_SIDE = 2000;
const SMALL_ENOUGH = 500 * 1024;

const toBlob = (canvas, type, quality) =>
  new Promise((resolve) => canvas.toBlob(resolve, type, quality));

// Cuts empty (transparent or white) margins off a logo, so that it is not shown too small.
function trimMargins(canvas) {
  const { width, height } = canvas;
  const { data } = canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, width, height);
  const isEmpty = (x, y) => {
    const i = (y * width + x) * 4;
    return data[i + 3] < 12 || (data[i] > 244 && data[i + 1] > 244 && data[i + 2] > 244);
  };
  let left = width;
  let right = -1;
  let top = height;
  let bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (isEmpty(x, y)) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  const w = right - left + 1;
  const h = bottom - top + 1;
  if (w < 8 || h < 8 || (w === width && h === height)) return canvas;
  const cut = document.createElement("canvas");
  cut.width = w;
  cut.height = h;
  cut.getContext("2d").drawImage(canvas, left, top, w, h, 0, 0, w, h);
  return cut;
}

export async function prepareImage(file, { maxSide = MAX_SIDE, logo = false } = {}) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const { width, height } = bitmap;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  if (!logo && (file.type === "image/gif" || (scale === 1 && file.size <= SMALL_ENOUGH))) {
    bitmap.close?.();
    return { blob: file, ext: (file.name.split(".").pop() || "jpg").toLowerCase() };
  }
  let canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  if (logo) canvas = trimMargins(canvas);
  let blob = await toBlob(canvas, "image/webp", 0.86);
  // Safari cannot write webp and silently returns png
  if (blob?.type !== "image/webp" && !logo) blob = await toBlob(canvas, "image/jpeg", 0.88);
  if (!blob) throw new Error("image encode failed");
  return { blob, ext: { "image/webp": "webp", "image/png": "png" }[blob.type] || "jpg" };
}
