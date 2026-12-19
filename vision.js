import { candidates } from "./reference.js";
function distance(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++)
    sum += Math.min(90, Math.abs(a.charCodeAt(i) - b.charCodeAt(i)));
  return sum / a.length;
}
export function identify(spots, known) {
  const library = known
    .filter((k) => typeof k.fp === "string")
    .map((k) => ({ ...k, data: atob(k.fp) }));
  return spots.map((p) => {
    const scores = new Map();
    for (const fp of p.fp.map((v) => atob(v)))
      for (const k of library) {
        const d = distance(fp, k.data);
        scores.set(k.name, Math.min(scores.get(k.name) ?? Infinity, d));
      }
    const ranked = [...scores].sort((a, b) => a[1] - b[1]);
    const learned =
      ranked[0]?.[1] < 17 && (ranked[1]?.[1] ?? 100) - ranked[0][1] > 5
        ? ranked[0][0]
        : "";
    const sample = Uint8Array.from(p.sample);
    const full = candidates(sample, p.tier);
    // Require independent agreement with the upper part of the crop. A neighbour
    // in front can be a perfect match for the wrong operator below the badge.
    const head = candidates(sample, p.tier, 14);
    const agree = full[0]?.name === head[0]?.name;
    // A full-body match can actually be the sprite in front. If the two
    // regions disagree, rank by the upper region, rewarding shared evidence.
    let choices = full;
    if (!agree && head.length) {
      const mid = candidates(sample, p.tier, 18);
      const votes = new Map();
      for (const [list, weight] of [
        [head, 1],
        [mid, 0.6],
        [full, 0.48],
      ]) {
        list.forEach((c, i) => {
          const item = votes.get(c.name) || { ...c, vote: 0 };
          item.vote += weight * [1, 0.41, 0.18][i];
          votes.set(c.name, item);
        });
      }
      choices = [...votes.values()].sort((a, b) => b.vote - a.vote).slice(0, 3);
    }
    const covered = choices;
    choices = full.slice();
    if (!agree && head.length && !choices.some((c) => c.name === head[0].name))
      choices.splice(2, 1, head[0]);
    const [first, next] = choices;
    const auto =
      learned ||
      (first &&
      (!p.low || first.loss < 34) &&
      !first.partial &&
      agree &&
      first.origin < 12 &&
      Math.abs(first.origin - head[0].origin) <= 3 &&
      first.loss < 39 &&
      (next?.loss ?? 100) - first.loss > 5
        ? first.name
        : "");
    return { ...p, choices, covered, standard: choices, auto, learned };
  });
}
