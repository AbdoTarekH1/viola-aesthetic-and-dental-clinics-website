// One-off helper: print oklch() for a list of hex colours so tokens.css uses measured values.
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

function toOklch(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
  const [l_, m_, s_] = [l, m, s].map((v) => Math.cbrt(v));
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;
  const C = Math.hypot(A, B);
  let H = (Math.atan2(B, A) * 180) / Math.PI;
  if (H < 0) H += 360;
  return `oklch(${(L * 100).toFixed(1)}% ${(C * 100).toFixed(1)}% ${H.toFixed(1)})`;
}

const colours = {
  'violet (brand)': '#6747AA',
  'violet deep': '#4B2F7F',
  'violet press': '#3A2263',
  bone: '#F7F2EC',
  'bone light': '#FCFAF6',
  'bone shade': '#EDE3D6',
  ink: '#1C1522',
  'ink soft': '#4A4152',
}

for (const [name, hex] of Object.entries(colours)) console.log(hex.padEnd(9), name.padEnd(15), toOklch(hex));
