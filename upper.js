import ranks from "./ranks.json" with { type: "json" };
const refs = ranks
  .slice(0, 3)
  .map((s) => Uint8Array.from(atob(s), (k) => k.charCodeAt(0)));
export function upper(px, wide) {
  const y0 = wide ? 142 : 155,
    w = wide ? 40 : 37;
  const results = [];
  for (let x = 460; x < 1440; x++)
    for (let y = y0 - 3; y <= y0 + 3; y++) {
      const at = (u, v) => 4 * ((y + v) * 2000 + x + u);
      let dark = 0,
        bottom = 0;
      for (let dx = 6; dx < w - 5; dx += 2) {
        if (px[at(dx, w - 6) + 1] < 56) dark++;
        if (px[at(dx, w + 4) + 1] > px[at(dx, w - 6) + 1] + 18) bottom++;
      }
      if (dark < 9 || bottom < 8) continue;
      for (let t = 0; t < 3; t++) {
        let loss = 0;
        for (let i = 0; i < 8; i++)
          for (let j = 0; j < 8; j++) {
            const k = at(
                Math.round(((j + 1) * w) / 9),
                Math.round(((i + 1) * w) / 9),
              ),
              r = (8 * i + j) * 3;
            for (let z = 0; z < 3; z++)
              loss += Math.min(55, Math.abs(px[k + z] - refs[t][r + z] * 0.48));
          }
        loss /= 192;
        if (loss > 31) continue;
        const prev = results.find((p) => Math.abs(p.x - x) < 55);
        let tier = t + 1;
        if (tier === 1) {
          const bar = (u) =>
            px[at(u, 14) + 1] + px[at(u, 19) + 1] + px[at(u, 24) + 1];
          const mid = Math.round(w / 2);
          if (Math.min(bar(mid - 5), bar(mid + 5)) > bar(mid) + 75) tier = 2;
        }
        const v = { x, y, loss, tier, score: 50 - loss };
        if (!prev) results.push(v);
        else if (loss < prev.loss) Object.assign(prev, v);
      }
    }
  // Dark gaps between HUD labels mimic a dim I plate. Check the winning
  // location only, so a weaker nearby template cannot replace a rejected gap.
  const plates = results.filter(({x, y, tier}) => {
    if (tier !== 1) return true;
    const mid = x + Math.round(w / 2);
    let rows = 0;
    for (let j = 10; j <= 26; j += 2) {
      const green = dx => px[4 * ((y+j)*2000 + mid + dx) + 1];
      const center = Math.max(green(-2), green(0), green(2));
      if (center > Math.max(green(-8), green(8)) + 30) rows++;
    }
    return rows >= 4;
  });
  return plates.filter(
    (p) =>
      p.loss < 20 &&
      // A partly obscured neighbour still provides spacing evidence.
      results.some(
        (q) => q.loss < 20 && Math.abs(Math.abs(q.x - p.x) - 102) < 14,
      ),
  );
}
