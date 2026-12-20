import { candidates as match } from "./reference.js";
function distance(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++)
    sum += Math.min(90, Math.abs(a.charCodeAt(i) - b.charCodeAt(i)));
  return sum / a.length;
}
import db from "./db.json" with { type: "json" };

// A beacon is lower than an operator head. Check its small red light and
// the narrow, neutral metal body underneath, allowing either facing.
function isMarker(p) {
  if (p.zone !== "field" || p.tier !== 3) return false;
  const rgb = p.sample;
  for (let cy = 16; cy <= 22; cy++)
    for (let cx = 12; cx <= 19; cx++) {
      let red = 0,
        metal = 0,
        dark = 0;
      for (let y = cy - 1; y <= cy + 1; y++)
        for (let x = cx - 1; x <= cx + 1; x++) {
          const i = (30 * y + x) * 4,
            r = rgb[i];
          if (r > 85 && r > rgb[i + 1] * 1.65 && r > rgb[i + 2] * 1.55) red++;
        }
      if (red < 6) continue;
      for (let y = cy + 3; y <= cy + 8; y++)
        for (let x = cx - 2; x <= cx + 2; x++) {
          const i = (y * 30 + x) * 4,
            r = rgb[i],
            g = rgb[i + 1],
            b = rgb[i + 2];
          if (Math.max(r, g, b) - Math.min(r, g, b) < 35) {
            metal++;
            if (g < 95) dark++;
          }
        }
      if (metal >= 25 && dark >= 10 && dark < 29) return true;
    }
  return false;
}
function rescale(sample, factor) {
  const out = sample.slice();
  for (let y = 0; y < 34; y++)
    for (let x = 0; x < 30; x++) {
      const X = Math.min(28.99, Math.max(0, 15 + (x - 15) * factor)),
        Y = Math.min(32.99, Math.max(0, 18 + (y - 18) * factor));
      const u = X % 1,
        v = Y % 1,
        i = (Math.floor(Y) * 30 + Math.floor(X)) * 4;
      for (let k = 0; k < 3; k++)
        out[4 * (y * 30 + x) + k] =
          (1 - v) * (sample[i + k] * (1 - u) + sample[i + k + 4] * u) +
          v * (sample[i + k + 120] * (1 - u) + sample[i + k + 124] * u);
    }
  return out;
}
export function identify(spots, known, layers = {}) {
  const library = known
    .filter((k) => typeof k.fp === "string")
    .map((k) => ({ ...k, data: atob(k.fp) }));
  const matches = spots.map((p) => {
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
    const reserve = p.zone === "bench";
    // When model and rank agree, search the same tier first. An uncertain
    // or conflicting rank still uses the full reference library.
    const confirmedTier = p.prediction?.probability >= .65 &&
      db.o[p.prediction.name]?.[0] === p.tier;
    const candidates = (pixels,tier,rows,front=false) => match(pixels,tier,rows,front,confirmedTier);
    const full = candidates(sample, p.tier, undefined, reserve);
    // Require independent agreement with the upper part of the crop. A neighbour
    // in front can be a perfect match for the wrong operator below the badge.
    const head = candidates(sample, p.tier, 14, reserve);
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
    let auto =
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
    const prediction = p.prediction;
    const modelOperator = prediction && db.o[prediction.name]?.[0] === p.tier;
    // An overlapping red costume can look like the lamp on a beacon.
    if (!learned && isMarker(p) && !(modelOperator &&
        (prediction.probability >= .75 || (prediction.name===first?.name && agree))))
      return {
        ...p,
        choices,
        covered,
        standard: choices,
        auto: "-",
        marker: true,
      };
    if (!auto && first && !p.low && !first.partial) {
      const resized = candidates(
        rescale(sample, reserve ? 1.22 : 1.08),
        p.tier,
        undefined,
        reserve,
      );
      const mid = candidates(sample, p.tier, 18, reserve);
      const scores = new Map();
      for (const [list, weight] of [
        [full, 1],
        [resized, reserve ? 1.5 : 1],
        [mid, 0.7],
        [head, 0.4],
      ]) {
        list.forEach((c, i) => {
          const item = scores.get(c.name) || { ...c, support: 0, weight: 0 };
          item.support += Number(i === 0);
          item.weight += weight * [1, 0.38, 0.16][i];
          scores.set(c.name, item);
        });
      }
      for (const item of scores.values()) {
        const [tier, tags] = db.o[item.name];
        if (p.tier && tier !== p.tier) item.weight -= 0.65;
        if (!reserve && tags.some((k) => layers[k] > 0)) item.weight += 0.22;
      }
      choices = [...scores.values()]
        .sort((a, b) => b.weight - a.weight)
        .slice(0, 3);

      const [best, runner] = choices;
      const margin = best.weight - (runner?.weight || 0);
      const same = resized[0]?.name === best.name;
      const crisp =
        same && resized[0].loss < 30 && resized[1]?.loss - resized[0].loss > 6;
      const stable = reserve
        ? crisp
        : full[0].name === best.name &&
          full[0].origin < 12 &&
          full[0].loss > 8 &&
          Math.abs(full[0].origin - mid[0].origin) < 3 &&
          full[1].loss - full[0].loss > 5 &&
          resized[1].loss - resized[0].loss > 3 &&
          mid[0]?.name === best.name &&
          mid[0].loss < 30;
      if (
        stable &&
        (!p.tier || db.o[best.name][0] === p.tier) &&
        ((best.support >= 3 &&
          same &&
          margin > 1.15 &&
          resized[0].loss < 35 &&
          first.loss < 36) ||
          (reserve && crisp && best.support >= 2 && margin > 0.7) ||
          (!reserve &&
            crisp &&
            best.support >= 2 &&
            first.name === best.name &&
            margin > 1.45))
      )
        auto = best.name;
    }
    // The top overlay darkens faces but not the feet. Check two exposure
    // levels and leave ambiguous matches editable, including rear views.
    if (p.y < 190 && !learned) {
      const compare = (g) =>
        candidates(
          sample.map((value, i) =>
            Math.min(255, value * (i < 16 * 30 * 4 ? g : 1)),
          ),
          p.tier,
          22,
        );
      const light = compare(1.25),
        bright = compare(1.45);
      const consistent = light[0]?.name === bright[0]?.name;
      if (!consistent) auto = "";
      if (
        consistent ||
        bright[0]?.loss < choices[0]?.loss - 3 ||
        (light[0]?.origin < 2 && bright[0]?.part === 0 && bright[0]?.loss < 28)
      ) {
        const winner = consistent ? light[0] : bright[0];
        if (auto !== winner.name) auto = "";
        choices = [
          winner,
          ...choices.filter((c) => c.name !== winner.name),
        ].slice(0, 3);
        if (
          consistent &&
          winner.loss < 28 &&
          bright[0].loss < 30 &&
          ((light[1]?.loss - winner.loss > 5 &&
            bright[1]?.loss - bright[0].loss > 3) ||
            (winner.loss < 24 &&
              full[0]?.name === winner.name &&
              light[1]?.loss - winner.loss > 5))
        )
          auto = winner.name;
      }
    }
    // The model never replaces a user correction or decides an identity alone.
    const best = choices[0];
    if (!auto && best && prediction?.name === best.name &&
        db.o[best.name][0] === p.tier && best.loss < 40) {
      const linked = !reserve && db.o[best.name][1].some(tag => layers[tag] > 0);
      const threshold = p.low ? .93 : linked ? .65 : .70;
      if (prediction.probability >= threshold) auto = best.name;
    }
    // Rear-facing poses can hide the face completely. Require two active
    // covenants plus a stable template vote or corroborated model match.
    if (!auto && !reserve && !p.low && !p.supplemental && p.y >= 190) {
      const linked = n => db.o[n][1].filter(k => layers[k] > 0).length >= 2;
      const modelHit = modelOperator && prediction.probability >= .99 &&
        choices.find(c => c.name === prediction.name && c.loss < 40);
      if (modelHit && linked(modelHit.name)) auto = modelHit.name;
      else if (best?.support >= 3 && best.loss < 34 &&
          best.weight - (choices[1]?.weight ?? 0) > 1.5 &&
          covered[0]?.name === best.name && db.o[best.name][0] === p.tier &&
          linked(best.name)) auto = best.name;
    }
    if (p.supplemental && !learned &&
        (prediction?.name !== auto || prediction.probability < .93)) auto = "";
    // A strong conflicting prediction is useful for review, never for auto-approval.
    if (!auto && modelOperator && prediction.probability >= .95 && best?.name !== prediction.name) {
      const candidate = choices.find(c => c.name === prediction.name) || { name: prediction.name };
      choices = [candidate, ...choices.filter(c => c.name !== prediction.name)].slice(0, 3);
    }
    return { ...p, choices, covered, standard: choices, auto, learned };
  });
  const bench = new Set(
    matches.filter((p) => p.zone === "bench" && p.auto).map((p) => p.auto),
  );
  for (const p of matches) {
    const choice = p.choices[0];
    if (
      !p.auto && !p.supplemental &&
      p.y < 190 &&
      choice?.part === 0 &&
      choice.loss < 27 &&
      choice.origin >= 3 &&
      bench.has(choice.name) &&
      db.o[choice.name][0] === p.tier
    )
      p.auto = choice.name;
  }
  return matches;
}
