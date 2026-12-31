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

// Takes the white around a logo away, so that it can lie on the dark site. White inside the
// logo stays. Returns the plate that suits it: "dark" when the logo is readable on black,
// "light" when it is not (dark letters) or when that is not certain.
export function cutBackground(canvas) {
  const { width, height } = canvas;
  const size = width * height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;
  const empty = new Uint8Array(size); // 1 = white or transparent
  for (let i = 0; i < size; i += 1) {
    const p = i * 4;
    if (data[p + 3] < 40 || (data[p] > 236 && data[p + 1] > 236 && data[p + 2] > 236)) empty[i] = 1;
  }
  const stack = new Int32Array(size);
  const flood = (start, mark) => {
    let count = 0;
    let top = 0;
    for (const i of start) {
      if (empty[i] !== 1) continue;
      empty[i] = mark;
      stack[top] = i;
      top += 1;
    }
    while (top > 0) {
      top -= 1;
      const i = stack[top];
      count += 1;
      const x = i % width;
      for (const n of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (n < 0 || n >= size || empty[n] !== 1) continue;
        empty[n] = mark;
        stack[top] = n;
        top += 1;
      }
    }
    return count;
  };
  const border = [];
  for (let x = 0; x < width; x += 1) border.push(x, size - 1 - x);
  for (let y = 0; y < height; y += 1) border.push(y * width, y * width + width - 1);
  const outside = flood(border, 2);
  if (outside < size * 0.01) return "dark"; // a full picture: nothing to cut

  let inside = 0;
  let largest = 0;
  for (let i = 0; i < size; i += 1) {
    if (empty[i] !== 1) continue;
    const area = flood([i], 3);
    inside += area;
    largest = Math.max(largest, area);
  }

  // The edge pixels are a mix of the logo and white: take the white out of them.
  let edge = 0;
  let dark = 0;
  for (let i = 0; i < size; i += 1) {
    const p = i * 4;
    if (empty[i] === 2) {
      data[p + 3] = 0;
      continue;
    }
    const x = i % width;
    let near = 0;
    for (let step = 1; step <= 2 && !near; step += 1) {
      const beyond = x < step || x >= width - step || i < step * width || i >= size - step * width;
      if (beyond || empty[i - step] === 2 || empty[i + step] === 2 || empty[i - step * width] === 2 || empty[i + step * width] === 2) near = step;
    }
    if (!near) continue;
    const alpha = Math.min(1, (255 - Math.min(data[p], data[p + 1], data[p + 2])) / 190);
    if (alpha < 1) {
      for (let c = 0; c < 3; c += 1) data[p + c] = Math.max(0, Math.min(255, (data[p + c] - 255 * (1 - alpha)) / Math.max(alpha, 0.05)));
      data[p + 3] = Math.round(data[p + 3] * alpha);
    }
    if (near === 2) {
      edge += 1;
      if (data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114 < 62) dark += 1;
    }
  }
  ctx.putImageData(image, 0, 0);
  const body = size - outside;
  const holes = inside > body * 0.01 && largest < body * 0.08; // open letters such as O and e
  return holes || dark > edge * 0.25 ? "light" : "dark";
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
  const plate = logo ? cutBackground(canvas) : undefined;
  let blob = await toBlob(canvas, "image/webp", logo ? 0.92 : 0.86);
  // Safari cannot write webp and silently returns png
  if (blob?.type !== "image/webp" && !logo) blob = await toBlob(canvas, "image/jpeg", 0.88);
  if (!blob) throw new Error("image encode failed");
  return { blob, ext: { "image/webp": "webp", "image/png": "png" }[blob.type] || "jpg", plate };
}

// A photo of an album in two sizes. Drawing it again also removes the hidden data of the phone,
// such as the place where the photo was made.
export async function prepareAlbumPhoto(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const draw = (source, width, height, maxSide) => {
    const scale = Math.min(1, maxSide / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const pen = canvas.getContext("2d");
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.imageSmoothingQuality = "high";
    pen.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
  };
  const large = draw(bitmap, bitmap.width, bitmap.height, 1600);
  bitmap.close?.();
  const small = draw(large, large.width, large.height, 640);
  let type = "image/webp";
  let big = await toBlob(large, type, 0.82);
  if (big?.type !== type) {
    type = "image/jpeg"; // Safari cannot write webp
    big = await toBlob(large, type, 0.82);
  }
  const thumb = await toBlob(small, type, 0.78);
  if (!big || !thumb) throw new Error("image encode failed");
  return { big, thumb, width: large.width, height: large.height, ext: type === "image/webp" ? "webp" : "jpg" };
}
