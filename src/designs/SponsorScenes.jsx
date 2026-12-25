// Drawings that show where a sponsor's name appears. They use the name the visitor typed.
import React, { useId } from "react";
import { photoProps } from "../lib/sitePhotos";

const RED = "#d9291d";
const DARK_RED = "#a81b12";

// The club logo as shapes, so that it can lie on a shirt or a flag. 448 x 260 units.
function Mark({ x, y, width, white = "#fff", red = "#e62b26" }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${width / 448})`}>
      <path fill={white} d="M8 0L104.5 0L76.8 140L44 190L122.5 118.5L155.8 168L189.5 0L248 0L232.7 77L173 155.8L263.5 73L329.8 73L211.8 182.5L203 226.5L164.3 260.5L142.8 260.5L106.2 202.3L47.5 260.5L26.5 260.5L0.2 226.5L37.5 40.5Z" />
      <path fill={red} d="M300.5 0L448 0L408 57.3L256.8 57.3L261.3 32.5ZM336.3 107L427.5 107L404 226.3L363.5 260.5L247.8 260.5L222.3 228.5L229.8 188L304 119.5L287.2 203.7L350.8 203.7L359.1 161L325.5 161Z" />
    </g>
  );
}

// The name in one or two lines, as large as the box allows.
function Name({ text, cx, cy, width, height, fill = "#fff" }) {
  const words = text.toUpperCase().split(/\s+/).filter(Boolean);
  const size = (lines) => Math.min((height / lines.length) * 0.98, width / (Math.max(...lines.map((l) => l.length)) * 0.47));
  let best = [words.join(" ")];
  for (let i = 1; i < words.length; i += 1) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    if (size(lines) > size(best)) best = lines;
  }
  const font = size(best);
  return (
    <text className="sp-ink" textAnchor="middle" fontSize={font} fill={fill}>
      {best.map((line, i) => (
        <tspan key={i} x={cx} y={cy + font * 0.35 + (i - (best.length - 1) / 2) * font * 0.94}>{line}</tspan>
      ))}
    </text>
  );
}

export function Singlet({ name }) {
  const id = useId().replace(/:/g, "");
  const body = "M112 14 L160 10 C160 92 176 146 210 146 C244 146 260 92 260 10 L308 14 C308 96 316 146 344 178 C332 236 330 282 336 322 C346 380 352 440 354 520 C318 534 268 536 226 526 C224 484 218 446 210 414 C202 446 196 484 194 526 C152 536 102 534 66 520 C68 440 74 380 84 322 C90 282 88 236 76 178 C104 146 112 96 112 14 Z";
  return (
    <svg viewBox="40 0 340 548" className="sp-singlet" aria-hidden="true">
      <defs>
        <clipPath id={`c${id}`}><path d={body} /></clipPath>
        <linearGradient id={`l${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".55" /><stop offset=".2" stopColor="#000" stopOpacity="0" />
          <stop offset=".42" stopColor="#fff" stopOpacity=".1" /><stop offset=".78" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".6" />
        </linearGradient>
      </defs>
      <path d="M114 16 L158 12 C166 60 184 84 210 84 C236 84 254 60 262 12 L306 16 C304 60 300 120 260 150 L160 150 C120 120 116 60 114 16 Z" fill="#050506" />
      <path d={body} fill="#17171a" />
      <g clipPath={`url(#c${id})`}>
        <path d="M40 392 L380 338 L380 548 L40 548 Z" fill={RED} />
        <path d="M40 378 L380 324 L380 333 L40 387 Z" fill="#fff" />
        <path d="M210 400 L200 548 L222 548 Z" fill={DARK_RED} opacity=".7" />
        <rect x="40" width="340" height="548" fill={`url(#l${id})`} />
        <g fill="none" stroke="#000" strokeLinecap="round" opacity=".32" strokeWidth="5">
          <path d="M98 196 C112 226 116 262 110 300" /><path d="M322 196 C308 226 304 262 310 300" />
          <path d="M196 418 C170 426 140 424 112 412" /><path d="M224 418 C250 426 280 424 308 412" />
          <path d="M100 470 C120 480 146 482 168 476" /><path d="M320 470 C300 480 274 482 252 476" />
        </g>
        <path d="M66 508 C104 522 152 524 194 514 M354 508 C316 522 268 524 226 514" fill="none" stroke="#17171a" strokeWidth="7" />
      </g>
      <path d="M160 10 C160 92 176 146 210 146 C244 146 260 92 260 10 M112 14 C112 96 104 146 76 178 M308 14 C308 96 316 146 344 178" fill="none" stroke={RED} strokeWidth="6" />
      <Mark x={164} y={172} width={92} />
      <Name text={name} cx={210} cy={286} width={196} height={82} />
    </svg>
  );
}

function Shirt({ name }) {
  const id = useId().replace(/:/g, "");
  const body = "M176 44 C196 66 244 66 264 44 L318 62 L396 138 L342 188 L316 164 C312 226 314 290 318 350 C254 360 186 360 122 350 C126 290 128 226 124 164 L98 188 L44 138 L122 62 Z";
  return (
    <svg viewBox="0 0 440 380" aria-hidden="true">
      <defs>
        <linearGradient id={`l${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".5" /><stop offset=".3" stopColor="#fff" stopOpacity=".06" />
          <stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".5" />
        </linearGradient>
      </defs>
      <path d={body} fill={RED} />
      <path d={body} fill={`url(#l${id})`} />
      <path d="M122 62 L44 138 L98 188 L124 164 Z M318 62 L396 138 L342 188 L316 164 Z" fill="#000" opacity=".1" />
      <path d="M176 44 C196 66 244 66 264 44 L272 47 C250 78 190 78 168 47 Z" fill="#0d0d0f" />
      <g fill="none" stroke="#000" strokeWidth="4" strokeLinecap="round" opacity=".22">
        <path d="M136 206 C150 230 150 262 142 292" /><path d="M304 206 C290 230 290 262 298 292" /><path d="M150 326 C180 336 206 336 226 330" />
      </g>
      <Mark x={175} y={104} width={90} red="#0a0a0a" />
      <Name text={name} cx={220} cy={212} width={150} height={64} />
    </svg>
  );
}

function Banner({ name }) {
  return (
    <svg viewBox="0 0 440 380" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="440" height="380" fill="#26272b" />
      <g stroke="#1c1d20" strokeWidth="2">
        {[44, 88, 132, 176, 220].map((y) => <path key={y} d={`M0 ${y}H440`} />)}
        {[0, 1, 2, 3, 4, 5].flatMap((r) => [0, 1, 2, 3, 4].map((c) => <path key={`${r}-${c}`} d={`M${c * 110 + (r % 2 ? 55 : 0)} ${r * 44}v44`} />))}
      </g>
      <rect y="252" width="440" height="128" fill="#3a2a1e" />
      <path d="M96 268 H344 L430 380 H10 Z" fill={RED} />
      <ellipse cx="220" cy="330" rx="132" ry="42" fill="none" stroke="#fff" strokeWidth="7" />
      <ellipse cx="220" cy="330" rx="26" ry="8" fill="none" stroke="#fff" strokeWidth="5" />
      <path d="M58 0 V58 M382 0 V58" stroke="#0a0a0a" strokeWidth="4" />
      <path d="M34 62 H414 V212 H34 Z" fill="#000" opacity=".35" />
      <rect x="28" y="54" width="384" height="150" fill="#0a0a0a" />
      <path d="M176 54 H412 V204 H146 Z" fill="#fff" />
      <Mark x={44} y={98} width={104} />
      <Name text={name} cx={286} cy={129} width={196} height={98} fill="#0a0a0a" />
      <g fill="#8a8d94"><circle cx="38" cy="64" r="4" /><circle cx="402" cy="64" r="4" /><circle cx="38" cy="194" r="4" /><circle cx="402" cy="194" r="4" /></g>
    </svg>
  );
}

function Flag({ name }) {
  const id = useId().replace(/:/g, "");
  const cloth = "M70 56 C130 26 176 86 242 62 C304 40 346 44 410 72 V268 C346 240 304 236 242 258 C176 282 130 222 70 252 Z";
  return (
    <svg viewBox="0 0 440 380" aria-hidden="true">
      <defs>
        <clipPath id={`c${id}`}><path d={cloth} /></clipPath>
        <linearGradient id={`l${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".35" /><stop offset=".2" stopColor="#fff" stopOpacity=".14" /><stop offset=".42" stopColor="#000" stopOpacity=".34" />
          <stop offset=".66" stopColor="#fff" stopOpacity=".12" /><stop offset="1" stopColor="#000" stopOpacity=".3" />
        </linearGradient>
      </defs>
      <rect x="56" y="22" width="12" height="358" fill="#9b9ea6" /><rect x="56" y="22" width="4" height="358" fill="#d6d8dd" /><circle cx="62" cy="18" r="11" fill="#f0c04a" />
      <g clipPath={`url(#c${id})`}>
        <rect x="70" y="20" width="340" height="270" fill="#0f0f11" />
        <path d="M70 176 L410 150 V300 H70 Z" fill={RED} />
        <Mark x={172} y={76} width={128} />
        <Name text={name} cx={240} cy={206} width={272} height={62} />
        <rect x="70" y="20" width="340" height="270" fill={`url(#l${id})`} />
      </g>
    </svg>
  );
}

function Post({ name, photos, thanks }) {
  const { src, style } = photoProps(photos, "headSponsors");
  return (
    <div className="sp-phone" aria-hidden="true">
      <div className="sp-phone-top"><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="30" fill="#0a0a0a" /><Mark x={11} y={19} width={38} /></svg><b>wrestling_gym</b></div>
      <img src={src} style={style} alt="" loading="lazy" />
      <p><b>wrestling_gym</b> {thanks} <mark>{name}</mark></p>
    </div>
  );
}

export const SCENES = { flag: Flag, shirt: Shirt, banner: Banner, post: Post };
