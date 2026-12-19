import ranks from "./ranks.json" with { type: "json" };
const patterns = ranks.map((s) =>
  Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
);
// 8 x 8 samples inside each rank square. The rim and adjacent tiles vary by map.
export function rankAt(px, x, y, size = 36) {
  let tier = 0,
    min = Infinity;
  for (let i = 0; i < patterns.length; i++) {
    const pattern = patterns[i];
    let error = 0;
    for (let j = 0; j < 8 && error < min; j++) {
      let k = j * 24;
      const line = (y + Math.round(((4 + j * 4) * size) / 36)) * 2000 + x;
      for (let a = 1; a <= 8; a++) {
        let p = (line + Math.round((a * 4 * size) / 36)) * 4;
        for (let c = 0; c < 3; c++) error += Math.abs(pattern[k++] - px[p + c]);
      }
    }
    if (error < min) {
      min = error;
      tier = i + 1;
    }
  }
  return { tier, loss: min / 192 };
}
export function compressedSpots(px, small) {
  const lanes = small ? [237, 326, 421, 615] : [222, 310, 406, 600],
    w = small ? 36 : 39;
  const spots = [];
  for (const row of lanes) {
    for (let x = 210; x < 1510; x += 2)
      for (let y = row - 6; y <= row + 6; y += 2) {
        const { loss, tier } = rankAt(px, x, y, w);
        if (loss > 29) continue;
        if (tier === 1) {
          let bright = 0;
          for (let v = 11; v <= 25; v += 3) {
            const i = ((y + v) * 2000 + x + Math.round(w / 2)) * 4 + 1;
            bright +=
              Math.max(px[i - 4], px[i], px[i + 4]) -
              (px[i - 32] + px[i + 32]) / 2;
          }
          if (bright < 235) continue;
          let ends = 0;
          for (let v = 10; v < 29; v += 2) {
            const j = ((y + 1) * 2000 + x + v) * 4 + 1;
            ends +=
              px[j] -
              px[j + 5 * 8000] +
              px[j + (w - 2) * 8000] -
              px[j + (w - 7) * 8000];
          }
          if (ends < 345) continue;
        }
        let rim = 0,
          inside = 0;
        for (let j = 6; j < w - 5; j += 4) {
          for (const [u, v, du, dv] of [
            [x, y + j, 6, 0],
            [x + w, y + j, -6, 0],
            [x + j, y, 0, 6],
            [x + j, y + w, 0, -6],
          ]) {
            let i = (v * 2000 + u) * 4 + 1;
            rim += px[i];
            inside += px[i + (dv * 2000 + du) * 4];
          }
        }
        if ((rim - inside) / 28 < (loss > 21 ? 32 : 15)) continue;
        const near = spots.find((t) => Math.abs(t.x - x) < 46 && t.row === row);
        if (!near) spots.push({ x, y, row, tier, loss, score: 100 - loss });
        else if (loss < near.loss)
          Object.assign(near, { x, y, tier, loss, score: 100 - loss });
      }
  }
  return spots;
}
