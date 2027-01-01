// Own clips of the club. A phone films 60-130 MB a minute, while the free storage takes files up
// to 50 MB, and iPhones film in a format that many computers cannot play. So a heavy clip or one
// in another format is played once in the browser and recorded again as a light MP4 (H.264).
import { plainMp4 } from "./mp4";

// All own clips together. The free storage has 1000 MB, and the photos of the site need room too.
export const MAX_TOTAL_MB = 500;
export const MAX_SECONDS = 120;
const MAX_BYTES = 48 * 1024 * 1024;
const MAX_SIDE = 1280;
const LIGHT = 3_000_000; // bits per second: such a clip is not recorded again
const RECORDER_TYPES = ["video/mp4;codecs=avc1.4D401F,mp4a.40.2", "video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4;codecs=avc1.4D401F,opus"];

const fail = (code) => Object.assign(new Error(code), { code });
const once = (target, good, bad = "error", ms = 20000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(fail("format")), ms);
    target.addEventListener(good, () => { clearTimeout(timer); resolve(); }, { once: true });
    target.addEventListener(bad, () => { clearTimeout(timer); reject(fail("format")); }, { once: true });
  });

// Finds the part of the MP4/MOV file that describes it and reads the kind of picture from there.
export async function pictureFormat(file) {
  let at = 0;
  for (let step = 0; step < 200 && at + 8 <= file.size; step += 1) {
    const head = new DataView(await file.slice(at, at + 16).arrayBuffer());
    let size = head.getUint32(0);
    const name = String.fromCharCode(...[4, 5, 6, 7].map((i) => head.getUint8(i)));
    if (size === 1 && head.byteLength >= 16) size = Number(head.getBigUint64(8));
    else if (size === 0) size = file.size - at;
    if (size < 8) return "other";
    if (name === "moov") {
      const text = new TextDecoder("latin1").decode(await file.slice(at, at + Math.min(size, 20_000_000)).arrayBuffer());
      if (/hvc1|hev1|dvh1|dvhe/.test(text)) return "hevc";
      return /avc1|avc3/.test(text) ? "h264" : "other";
    }
    at += size;
  }
  return "other";
}

const recorderType = () =>
  typeof MediaRecorder === "undefined" || !HTMLCanvasElement.prototype.captureStream
    ? null
    : RECORDER_TYPES.find((type) => MediaRecorder.isTypeSupported(type)) || null;

function grab(video, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round((video.videoWidth * scale) / 2) * 2;
  canvas.height = Math.round((video.videoHeight * scale) / 2) * 2;
  return canvas;
}

async function seek(video, time) {
  if (Math.abs(video.currentTime - time) < 0.01 && video.readyState >= 2) return;
  const done = once(video, "seeked");
  video.currentTime = time;
  await done;
}

// Reads the chosen file: length, size, cover picture and whether it must be made lighter.
// Throws an error with the code "format", "long", "big" or "browser".
export async function readClip(file, { maxSeconds = MAX_SECONDS, maxBytes = MAX_BYTES, light = LIGHT } = {}) {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  try {
    const ready = once(video, "loadeddata");
    video.src = url;
    await ready;
    if (!video.videoWidth) throw fail("format");
    let seconds = video.duration;
    if (!Number.isFinite(seconds)) {
      await seek(video, 1e7); // some recorders do not write the length
      seconds = video.currentTime;
    }
    if (seconds > maxSeconds + 1) throw fail("long");

    await seek(video, Math.min(1, seconds / 3));
    const canvas = grab(video, MAX_SIDE);
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    const poster = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    if (!poster) throw fail("format");

    const h264 = (await pictureFormat(file)) === "h264";
    const heavy = file.size > maxBytes || (file.size * 8) / seconds > light;
    const convert = (!h264 || heavy) && Boolean(recorderType());
    if (!convert && !h264) throw fail("browser");
    if (!convert && file.size > maxBytes) throw fail("big");
    return { file, url, poster, seconds, convert, tall: video.videoHeight > video.videoWidth };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  } finally {
    video.removeAttribute("src");
    video.load();
  }
}

// Must be called straight from a click: otherwise the browser does not let the sound play.
// The sound goes only into the recording, not to the speakers; with sound: false it is left out.
export async function makeLight(clip, onProgress, signal, { sound: withSound = true, maxBytes = MAX_BYTES, rate: top = 1_900_000 } = {}) {
  const video = document.createElement("video");
  video.playsInline = true;
  video.src = clip.url;
  video.muted = !withSound;
  const audio = withSound ? new (window.AudioContext || window.webkitAudioContext)() : null;
  const sound = audio?.createMediaStreamDestination();
  if (audio) audio.createMediaElementSource(video).connect(sound);
  const awake = audio?.resume();
  const allowed = video.play();
  let recorder;
  let frame = 0;
  let onHide;
  let watch;
  try {
    await allowed;
    video.pause();
    await awake;
    await seek(video, 0);

    const canvas = grab(video, MAX_SIDE);
    const pen = canvas.getContext("2d", { alpha: false });
    const draw = () => pen.drawImage(video, 0, 0, canvas.width, canvas.height);
    draw();
    const stream = canvas.captureStream(30);
    sound?.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
    const rate = Math.min(top, Math.floor((maxBytes * 8 * 0.85) / clip.seconds) - 128_000);
    recorder = new MediaRecorder(stream, { mimeType: withSound ? recorderType() : recorderType().split(",")[0], videoBitsPerSecond: rate, audioBitsPerSecond: 128_000 });
    const parts = [];
    recorder.ondataavailable = (event) => event.data.size && parts.push(event.data);

    const blob = await new Promise((resolve, reject) => {
      const stop = (code) => reject(fail(code));
      const loop = () => {
        draw();
        onProgress(Math.min(1, video.currentTime / clip.seconds));
        frame = requestAnimationFrame(loop);
      };
      // Another tab in front stops the picture, so the recording waits too.
      onHide = () => {
        if (document.hidden) {
          video.pause();
          if (recorder.state === "recording") recorder.pause();
        } else if (!video.ended) {
          if (recorder.state === "paused") recorder.resume();
          video.play().catch(() => stop("convert"));
        }
      };
      let last = -1;
      let still = 0;
      watch = setInterval(() => {
        still = document.hidden || video.currentTime !== last ? 0 : still + 1;
        last = video.currentTime;
        if (still >= 15) stop("convert");
      }, 1000);
      signal?.addEventListener("abort", () => stop("abort"), { once: true });
      document.addEventListener("visibilitychange", onHide);
      video.addEventListener("error", () => stop("convert"), { once: true });
      video.addEventListener("ended", () => { draw(); setTimeout(() => recorder.state !== "inactive" && recorder.stop(), 120); }, { once: true });
      recorder.onerror = () => stop("convert");
      recorder.onstop = () => resolve(new Blob(parts, { type: "video/mp4" }));
      recorder.start();
      frame = requestAnimationFrame(loop);
      video.play().catch(() => stop("convert"));
      onHide();
    });
    if (blob.size < 1000) throw fail("convert");
    if (blob.size > maxBytes) throw fail("big");
    try {
      return plainMp4(await blob.arrayBuffer());
    } catch (_err) {
      return blob; // plays too, only without a fixed length
    }
  } catch (error) {
    throw error.code && typeof error.code === "string" ? error : fail("convert");
  } finally {
    cancelAnimationFrame(frame);
    clearInterval(watch);
    if (onHide) document.removeEventListener("visibilitychange", onHide);
    if (recorder) {
      recorder.onstop = null;
      if (recorder.state !== "inactive") recorder.stop();
    }
    video.pause();
    video.removeAttribute("src");
    video.load();
    audio?.close();
  }
}
