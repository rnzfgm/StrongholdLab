import { compressedSpots, rankAt } from "./rank.js";
export function badges(ctx, px, small, low = false) {
  const w = small ? 36 : 39,
    spots = low ? compressedSpots(px, small) : [];
  const edge = (x, y) => {
    let i = 4 * (y * 2000 + x),
      r = px[i],
      g = px[i + 1],
      b = px[i + 2];
    return (
      g > 112 &&
      b > 93 &&
      (r < g * 0.68 || Math.max(r, g, b) - Math.min(r, g, b) < 46)
    );
  };
  if (!low)
    for (let y = 215; y < 652; y++)
      for (let x = 230; x < 1520; x++) {
        if (!edge(x, y + 10) && !edge(x, y + 25)) continue;
        // The Roman numeral survives partial occlusion of the outer border.
        let stroke = 0;
        for (let j = 9; j <= w - 8; j++) {
          let len = 0;
          for (let k = 10; k <= w - 9; k += 2) if (edge(x + j, y + k)) len++;
          stroke = Math.max(stroke, len);
        }
        if (stroke < 7) continue;
        let dark = 0;
        for (let j = 5; j < w - 3; j += 4)
          for (let k = 5; k < w - 3; k += 4) {
            const p = ((y + j) * 2000 + x + k) * 4;
            if (px[p] < 83 && px[p + 1] < 88 && px[p + 2] < 85) dark++;
          }
        if (dark < (small ? 28 : 35)) continue;
        let score = 0;
        for (let j = 7; j < w - 5; j += 3) {
          if (edge(x, y + j) && !edge(x + 5, y + j)) score++;
          if (
            edge(x + w, y + j) ||
            edge(x + w - 2, y + j) ||
            edge(x + w + 2, y + j)
          )
            score++;
          if (edge(x + j, y) || edge(x + j, y + 2)) score++;
          if (
            edge(x + j, y + w) ||
            edge(x + j, y + w + 2) ||
            edge(x + j, y + w + 4)
          )
            score++;
        }
        // Reward the dark margins around the numeral, to avoid confusing
        // the left or right edge of the frame with a second I.
        for (const offset of [6, w - 5]) {
          for (const dy of [11, 17, 23, 28]) {
            const q = 4 * ((y + dy) * 2000 + x + offset);
            if (px[q] < 90 && px[q + 1] < 90 && px[q + 2] < 90) score += 1.2;
            else score -= 1;
          }
        }
        score += stroke - 8;
        if (score < (small ? 19 : 23)) continue;
        const old = spots.find(
          (s) => Math.abs(s.x - x) < 30 && Math.abs(s.y - y) < 30,
        );
        if (!old) spots.push({ x, y, score });
        else if (old.score < score) Object.assign(old, { x, y, score });
      }
  // These are the three battlefield rows and the reserve shelf. The strip
  // between them contains item cards, often with an identical rank badge.
  const lanes = small ? [237, 326, 421, 615] : [222, 310, 406, 600];
  return spots
    .filter((p) => lanes.some((y) => Math.abs(y - p.y) <= (low ? 11 : 17)))

    .sort((a, b) => b.score - a.score)
    .filter(
      (s, i, l) =>
        !l
          .slice(0, i)
          .some((t) => Math.abs(s.x - t.x) < 73 && Math.abs(s.y - t.y) < 71),
    )
    .sort((a, b) => a.x - b.x)
    .slice(0, 26)
    .map(({ x, y, tier: templateTier, loss }) => {
      const c = document.createElement("canvas");
      c.width = 92;
      c.height = 108;
      let g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(ctx.canvas, x + 12, y + 28, 104, 122, 0, 0, 92, 108);
      const url = c.toDataURL("image/jpeg", 0.8);
      // Focus on the head and torso. Discard the outer tiles, nameplate and feet.
      const fp = [];
      for (const flip of [false, true]) {
        g.save();
        if (flip) {
          g.translate(12, 0);
          g.scale(-1, 1);
        }
        g.drawImage(
          ctx.canvas,
          x + (small ? 26 : 29),
          y + (y > 580 ? 49 : 60),
          small ? 65 : 69,
          small ? 66 : 71,
          0,
          0,
          12,
          12,
        );
        g.restore();
        const pixels = g.getImageData(0, 0, 12, 12).data;
        let desc = "";
        for (let j = 0; j < pixels.length; j += 4)
          for (let k = 0; k < 3; k++)
            desc += String.fromCharCode(pixels[j + k]);
        fp.push(btoa(desc));
      }
      const scale = small ? 0.92 : 1;
      const cx = x + (small ? 53 : 61),
        feet = y + (y > 580 ? 175 : 164) * scale;
      g.drawImage(
        ctx.canvas,
        cx - 75 * scale,
        feet - 145 * scale,
        150 * scale,
        170 * scale,
        0,
        0,
        30,
        34,
      );
      const sample = g.getImageData(0, 0, 30, 34).data;
      let bars = "",
        green = 0,
        blue = 0,
        total = 0;
      for (let j = 5; j < w - 3; j++) {
        let vertical = 0;
        for (let k = 10; k < 30; k++) {
          let z = ((y + k) * 2000 + x + j) * 4;
          if (px[z + 1] > 120 && px[z + 2] > 95) {
            vertical++;
            total++;
            if (px[z] < 105 && px[z + 1] > px[z + 2] + 10) green++;
            if (px[z] < 105 && px[z + 1] < px[z + 2]) blue++;
          }
        }
        bars += vertical >= 12 ? "I" : " ";
      }
      let strokes = bars.match(/I{2,7}/g) || [];
      const tier =
        green > total * 0.55
          ? 3
          : blue > total * 0.55
            ? 4
            : /I{8}/.test(bars)
              ? 0
              : strokes.length === 2
                ? 2
                : strokes.length === 1
                  ? 1
                  : 0;
      return {
        low,
        loss,
        x,
        y,
        url,
        fp,
        tier: templateTier || tier || rankAt(px, x, y, w).tier,
        sample: Array.from(sample),
        zone: y > 580 ? "bench" : "field",
      };
    });
}
