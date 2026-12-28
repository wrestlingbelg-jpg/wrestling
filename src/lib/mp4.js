// Browsers record MP4 in fragments: without the total length, and some players cannot move
// through such a file. This rewrites it as an ordinary MP4 with the index at the front.
// The picture and the sound themselves are copied as they are.
const name4 = (b, p) => String.fromCharCode(b[p], b[p + 1], b[p + 2], b[p + 3]);
const u32 = (b, p) => ((b[p] << 24) | (b[p + 1] << 16) | (b[p + 2] << 8) | b[p + 3]) >>> 0;
const u64 = (b, p) => u32(b, p) * 4294967296 + u32(b, p + 4);

function boxes(b, from, to) {
  const list = [];
  for (let p = from; p + 8 <= to; ) {
    let size = u32(b, p);
    let head = 8;
    if (size === 1) {
      size = u64(b, p + 8);
      head = 16;
    } else if (size === 0) size = to - p;
    if (size < head || p + size > to) throw new Error("mp4: broken box");
    list.push({ name: name4(b, p + 4), at: p, body: p + head, end: p + size });
    p += size;
  }
  return list;
}
const inside = (b, box) => boxes(b, box.body, box.end);
const find = (list, name) => {
  const box = list.find((item) => item.name === name);
  if (!box) throw new Error(`mp4: no ${name}`);
  return box;
};

const join = (parts) => {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let p = 0;
  for (const part of parts) {
    out.set(part, p);
    p += part.length;
  }
  return out;
};
const num = (...values) => {
  const out = new Uint8Array(values.length * 4);
  const view = new DataView(out.buffer);
  values.forEach((value, i) => (value < 0 ? view.setInt32(i * 4, value) : view.setUint32(i * 4, value)));
  return out;
};
const box = (name, ...parts) => {
  const body = join(parts);
  return join([num(body.length + 8), Uint8Array.from(name, (c) => c.charCodeAt(0)), body]);
};
// [1,1,1,2] -> [[3,1],[1,2]]
const runs = (values) => {
  const list = [];
  for (const value of values) {
    const last = list[list.length - 1];
    if (last && last[1] === value) last[0] += 1;
    else list.push([1, value]);
  }
  return list;
};
const table = (name, version, rows) => box(name, num(version * 16777216, rows.length), num(...rows.flat()));

function withDuration(b, item, places, value) {
  const copy = b.slice(item.at, item.end);
  const long = copy[8] === 1;
  const p = long ? places[1] : places[0];
  const view = new DataView(copy.buffer);
  if (long) {
    view.setUint32(p, Math.floor(value / 4294967296));
    view.setUint32(p + 4, value >>> 0);
  } else view.setUint32(p, value);
  return copy;
}

export function plainMp4(buffer) {
  const b = new Uint8Array(buffer);
  const top = boxes(b, 0, b.length);
  const moov = inside(b, find(top, "moov"));
  const mvhd = find(moov, "mvhd");
  const movieScale = u32(b, mvhd.body + (b[mvhd.body] === 1 ? 20 : 12));

  const defaults = {};
  for (const trex of inside(b, find(moov, "mvex")).filter((item) => item.name === "trex")) {
    const p = trex.body + 4;
    defaults[u32(b, p)] = { duration: u32(b, p + 8), size: u32(b, p + 12), flags: u32(b, p + 16) };
  }
  const tracks = moov.filter((item) => item.name === "trak").map((trak) => {
    const parts = inside(b, trak);
    const tkhd = find(parts, "tkhd");
    const mdia = inside(b, find(parts, "mdia"));
    const mdhd = find(mdia, "mdhd");
    const minf = inside(b, find(mdia, "minf"));
    return {
      id: u32(b, tkhd.body + (b[tkhd.body] === 1 ? 20 : 12)),
      scale: u32(b, mdhd.body + (b[mdhd.body] === 1 ? 20 : 12)),
      video: name4(b, find(mdia, "hdlr").body + 8) === "vide",
      parts, tkhd, mdia, mdhd, minf,
      stsd: find(inside(b, find(minf, "stbl")), "stsd"),
      start: null, time: 0, samples: [], chunks: [],
    };
  });

  const pieces = []; // picture and sound, in the order of the file
  let written = 0;
  for (const moof of top.filter((item) => item.name === "moof")) {
    let follow = moof.at;
    for (const traf of inside(b, moof).filter((item) => item.name === "traf")) {
      const parts = inside(b, traf);
      const tfhd = find(parts, "tfhd");
      const flags = u32(b, tfhd.body) & 0xffffff;
      let p = tfhd.body + 4;
      const track = tracks.find((item) => item.id === u32(b, p));
      const base = { ...defaults[track.id] };
      p += 4;
      let origin = flags & 0x20000 ? moof.at : follow;
      if (flags & 1) { origin = u64(b, p); p += 8; }
      if (flags & 2) p += 4;
      if (flags & 8) { base.duration = u32(b, p); p += 4; }
      if (flags & 0x10) { base.size = u32(b, p); p += 4; }
      if (flags & 0x20) base.flags = u32(b, p);

      const tfdt = parts.find((item) => item.name === "tfdt");
      if (tfdt) {
        const time = b[tfdt.body] === 1 ? u64(b, tfdt.body + 4) : u32(b, tfdt.body + 4);
        if (track.start === null) track.start = time;
        else if (time > track.time && track.samples.length) track.samples[track.samples.length - 1].duration += time - track.time;
        track.time = Math.max(time, track.time);
      }
      let at = origin;
      for (const trun of parts.filter((item) => item.name === "trun")) {
        const f = u32(b, trun.body) & 0xffffff;
        const signed = b[trun.body] === 1;
        const count = u32(b, trun.body + 4);
        let q = trun.body + 8;
        if (f & 1) { at = origin + (u32(b, q) | 0); q += 4; }
        let first = null;
        if (f & 4) { first = u32(b, q); q += 4; }
        const from = at;
        for (let i = 0; i < count; i += 1) {
          const sample = { duration: base.duration, size: base.size, offset: 0 };
          let sampleFlags = i === 0 && first !== null ? first : base.flags;
          if (f & 0x100) { sample.duration = u32(b, q); q += 4; }
          if (f & 0x200) { sample.size = u32(b, q); q += 4; }
          if (f & 0x400) { sampleFlags = u32(b, q); q += 4; }
          if (f & 0x800) { sample.offset = signed ? u32(b, q) | 0 : u32(b, q); q += 4; }
          sample.key = !(sampleFlags & 0x10000);
          track.samples.push(sample);
          track.time += sample.duration;
          at += sample.size;
        }
        if (at > b.length) throw new Error("mp4: samples outside the file");
        if (count) {
          track.chunks.push([written, count]);
          pieces.push(b.subarray(from, at));
          written += at - from;
        }
      }
      follow = at;
    }
  }
  const used = tracks.filter((track) => track.samples.length);
  if (!used.some((track) => track.video)) throw new Error("mp4: no picture");
  const zero = Math.min(...used.map((track) => (track.start || 0) / track.scale));

  const length = (track) => track.samples.reduce((sum, sample) => sum + sample.duration, 0);
  const wait = (track) => Math.round(((track.start || 0) / track.scale - zero) * movieScale);
  const shown = (track) => wait(track) + Math.round((length(track) / track.scale) * movieScale);
  const copy = (item) => b.slice(item.at, item.end);

  const buildMoov = (dataAt) => box("moov",
    withDuration(b, mvhd, [24, 32], Math.max(...used.map(shown))),
    ...used.map((track) => {
      const { samples, chunks } = track;
      const keys = samples.flatMap((sample, i) => (sample.key ? [[i + 1]] : []));
      const perChunk = [];
      chunks.forEach(([, count], i) => {
        if (!perChunk.length || perChunk[perChunk.length - 1][1] !== count) perChunk.push([i + 1, count, 1]);
      });
      const stbl = box("stbl",
        copy(track.stsd),
        table("stts", 0, runs(samples.map((sample) => sample.duration))),
        ...(samples.some((sample) => sample.offset) ? [table("ctts", 1, runs(samples.map((sample) => sample.offset)))] : []),
        ...(track.video && keys.length && keys.length < samples.length ? [table("stss", 0, keys)] : []),
        table("stsc", 0, perChunk),
        box("stsz", num(0, 0, samples.length), num(...samples.map((sample) => sample.size))),
        table("stco", 0, chunks.map(([at]) => [dataAt + at])));
      const minf = box("minf", ...track.minf.map((item) => (item.name === "stbl" ? stbl : copy(item))));
      const mdia = box("mdia", ...track.mdia.map((item) =>
        item.name === "minf" ? minf : item.name === "mdhd" ? withDuration(b, item, [24, 32], length(track)) : copy(item)));
      const gap = wait(track);
      const edts = gap > 0 ? [box("edts", table("elst", 0, [[gap, -1, 65536], [shown(track) - gap, 0, 65536]]))] : [];
      return box("trak", withDuration(b, track.tkhd, [28, 36], shown(track)), ...edts, mdia);
    }));

  const ftyp = box("ftyp", Uint8Array.from("isom\0\0\x02\0isomiso2avc1mp41", (c) => c.charCodeAt(0)));
  const dataAt = ftyp.length + buildMoov(0).length + 8;
  return new Blob([ftyp, buildMoov(dataAt), num(written + 8), Uint8Array.from("mdat", (c) => c.charCodeAt(0)), ...pieces], { type: "video/mp4" });
}
