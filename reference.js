import refs from "./references.json" with { type: "json" };
// Opaque model pixels only. Ignore the map, especially along the sprite edges.
import db from "./db.json" with { type: "json" };
const bank = refs.map(([name, skin, encoded]) => {
  const v = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  const top = v[1],
    mid = top + 9;
  const subsets = [[], [], []];
  for (let i = 0; i < v.length; i += 5) {
    const x = v[i],
      y = v[i + 1];
    for (const [index, limit] of [25, mid + 5, mid].entries()) {
      if (y >= limit) continue;
      subsets[index].push(x, y, v[i + 2], v[i + 3], v[i + 4]);
    }
  }
  return { name, skin, parts: subsets.map((part) => Uint8Array.from(part)) };
});
function score(sample, v, base, flip, step, cap) {
  let sum = 0,
    n = 0;
  for (let k = 0; k < v.length; k += step) {
    const j = base + 4 * ((flip ? 19 - v[k] : v[k]) + v[k + 1] * 30);
    const d =
      Math.abs(sample[j] - v[k + 2]) +
      Math.abs(sample[j + 1] - v[k + 3]) +
      Math.abs(sample[j + 2] - v[k + 4]);
    sum += Math.min(236, d);
    n++;
    if (sum >= cap) return Infinity;
  }
  return sum / (n * 3);
}
function visibleRows(sample) {
  // Exclude horizontal overlays and uniform bars that hide the lower body.
  for (let row = 11; row < 24; row++) {
    let edge = 0;
    for (let y = row; y < row + 3; y++)
      for (let x = 7; x < 23; x++) {
        const i = 4 * (y * 30 + x);
        edge +=
          Math.abs(sample[i] - sample[i - 4]) +
          Math.abs(sample[i + 1] - sample[i - 3]) +
          Math.abs(sample[i + 2] - sample[i - 2]);
      }
    if (edge < 300) return row;
  }
  return 34;
}
function croppedScore(sample, v, x, y, flip, step, rows) {
  let sum = 0,
    n = 0;
  for (let k = 0; k < v.length; k += step) {
    const sy = 5 + y + v[k + 1];
    if (sy >= rows) break;
    const j = 4 * (30 * sy + 5 + x + (flip ? 19 - v[k] : v[k]));
    const d =
      Math.abs(sample[j] - v[k + 2]) +
      Math.abs(sample[j + 1] - v[k + 3]) +
      Math.abs(sample[j + 2] - v[k + 4]);
    sum += Math.min(d, 236);
    n++;
  }
  if (n * step < 140) return Infinity;
  return sum / (3 * n) + Math.max(0, 75 - (n * step) / 5) * 0.19;
}
// Keep only template computations. Ownership, confidence and active covenants
// are recalculated on every scan, even if the sprite pixels did not change.
const cache = new Map();
export function candidates(sample, tier, rows, front=false, strict=false) {
  const key = [tier,rows,front,strict].join("/") + ":" + String.fromCharCode(...sample);
  if (cache.has(key)) return cache.get(key);
  const result = matchCandidates(sample,tier,rows,front,strict);
  if (cache.size >= 128) cache.delete(cache.keys().next().value);
  cache.set(key,result);
  return result;
}
function matchCandidates(
  sample,
  tier,
  rows = visibleRows(sample),
  front = false,
  strict = false,
) {
  const partial = rows < 30;
  const shortlist = [];
  for (const t of bank) {
    if (strict && tier !== db.o[t.name][0]) continue;
    if (front && t.skin.includes("背面")) continue;
    let loss = Infinity,
      best;
    for (let flip = 0; flip < 2; flip++)
      for (let x = -3; x <= 3; x++)
        for (let y = -4; y <= 4; y++) {
          const v = t.parts[0];
          if (y + 5 + v[1] > 14) continue;
          const d = partial
            ? croppedScore(sample, v, x, y, flip, 15, rows)
            : score(
                sample,
                v,
                ((y + 5) * 30 + 5 + x) * 4,
                flip,
                25,
                loss * Math.ceil(v.length / 25) * 3,
              );
          if (d < loss) {
            loss = d;
            best = { t, x, y, flip, loss };
          }
        }
    if (best) {
      best.loss += tier && tier !== db.o[t.name][0] ? 9 : 0;
      shortlist.push(best);
    }
  }
  const labels = new Map();
  for (const { t, x, y, flip } of shortlist
    .sort((a, b) => a.loss - b.loss)
    .slice(0, 45)) {
    for (let i = x - 1; i <= x + 1; i++)
      for (let j = y - 1; j <= y + 1; j++) {
        if (j + 5 + t.parts[0][1] > 14) continue;
        for (let part = 0; part < 3; part++) {
          const v = t.parts[part];
          if (v.length < 175) continue;
          const loss = partial
            ? (tier && tier !== db.o[t.name][0] ? 9 : 0) +
              croppedScore(sample, v, i, j, flip, 5, rows)
            : (tier && tier !== db.o[t.name][0] ? 7 : 0) +
              score(sample, v, ((j + 5) * 30 + 5 + i) * 4, flip, 5, Infinity) +
              part * 2.3 +
              Math.max(0, 110 - v.length / 5) * 0.11;
          if (loss < (labels.get(t.name)?.loss ?? Infinity))
            labels.set(t.name, {
              name: t.name,
              skin: t.skin,
              loss,
              origin: j + 5 + t.parts[0][1],
              part,
              partial,
            });
        }
      }
  }
  return [...labels.values()].sort((a, b) => a.loss - b.loss).slice(0, 3);
}
