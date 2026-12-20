import { upper } from "./upper.js";
import { compressedSpots, rankAt } from "./rank.js";
export function badges(ctx, px, small, low = false, wide = false) {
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
    for (let y = 131; y < 652; y++)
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
  // These are the battlefield rows and the reserve shelf. The strip
  // between them contains item cards, often with an identical rank badge.
  const lanes = wide
    ? [141, 224, 312, 406, 602]
    : small
      ? [156, 237, 326, 421, 615]
      : [155, 222, 310, 406, 600];
  if (!low) {
    // Scan inside each rank plate as well. HUD icons can cover the rim,
    // and the gold V numerals do not satisfy the cyan edge detector.
    for (const row of lanes) {
      for (let x = 245; x < 1510; x += 2)
        for (let y = row - 8; y <= row + 8; y += 2) {
          const size = wide ? 40 : w;
          const lum = (dx, dy) => px[((y + dy) * 2000 + x + dx) * 4 + 1];
          if (
            lum(6, 6) > 95 ||
            lum(size - 6, 6) > 95 ||
            lum(6, size - 6) > 95 ||
            lum(size - 6, size - 6) > 95
          )
            continue;
          let { tier, loss } = rankAt(px, x, y, size);
          if (loss > 32 || row < 190) continue;
          if (tier >= 5 && px[((y + 12) * 2000 + x + 12) * 4 + 2] > 100)
            continue;
          if (tier === 1) {
            let signal = 0;
            for (let j = 11; j < size - 9; j += 2)
              signal +=
                lum(Math.floor(size / 2), j) -
                0.5 * (lum(8, j) + lum(size - 8, j));
            if (signal < 430) continue;
          }
          let dark = 0,
            ink = 0,
            rim = 0;
          for (let j = 7; j < size - 6; j += 3) {
            for (let k = 7; k < size - 6; k += 3) {
              if (lum(j, k) < 90) dark++;
              if (lum(j, k) > 115) ink++;
            }
            if (lum(j, 0) > lum(j, 6) + 20) rim++;
            if (lum(j, size) > lum(j, size - 6) + 20) rim++;
            if (lum(0, j) > lum(6, j) + 20) rim++;
            if (lum(size, j) > lum(size - 6, j) + 20) rim++;
          }
          if (ink < 4 || dark < 29 || rim < 14) continue;
          // VI has orange ink and a right vertical stroke. A shifted VI can
          // match V more closely than the dim reference, especially on ice.
          if (tier >= 5) {
            let orange = 0;
            for (let j = 8; j < size - 8; j++)
              for (let k = 6; k < size - 6; k++) {
                const p = ((y + j) * 2000 + x + k) * 4;
                if (px[p] > 160 && px[p+1] < px[p]*.69 && px[p+2] < 82)
                  orange++;
              }
            if (orange >= 36) tier = 6;
            else if (tier === 6) continue;
          }
          const score = 30 - loss + rim * 0.4;
          const old = spots.find(
            (p) => Math.abs(p.x - x) < 43 && Math.abs(p.y - y) < 40,
          );
          const v = { x, y, tier, loss, score };
          if (!old) spots.push(v);
          else if (old.loss != null && score > old.score) Object.assign(old, v);
        }
    }
  }
  const hud = !low && small ? upper(px, wide) : [];
  const points = spots
    .concat(hud)
    .filter(
      (p) =>
        hud.includes(p) ||
        p.y > 190 ||
        (p.x > 540 &&
          p.x < 1430 &&
          Math.abs(p.y - lanes[0]) <= 5 &&
          rankAt(px, p.x, p.y, w).loss < 36),
    )
    .filter((p) => lanes.some((y) => Math.abs(y - p.y) <= (low ? 11 : 17)))

    .sort((a, b) => b.score - a.score)
    .filter(
      (s, i, l) =>
        !l
          .slice(0, i)
          .some((t) => Math.abs(s.x - t.x) < 73 && Math.abs(s.y - t.y) < 71),
    )
    .sort((a, b) => a.x - b.x)
    .slice(0, 26);
  return cropSpots(ctx, px, small, low, points);
}

export function cropSpots(ctx, px, small, low, points) {
  const w = small ? 36 : 39;
  return points.map(({ x, y, tier: templateTier, loss }) => {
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
