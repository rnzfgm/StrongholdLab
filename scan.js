import { inventory } from "./inventory";
import { readControls } from "./operations";
﻿import { badges } from "./badges";
import * as ort from "onnxruntime-web/wasm";
import db from "./db.json";
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = {
  wasm: location.origin + "/ort-wasm-simd-threaded.wasm",
};
import { enhance, warmSprites } from "./sprites";
let ready, lastOCR;
export function warmModels() {
  return Promise.all([warmOCR(), warmSprites()]);
}
export function warmOCR() {
  return (ready ??= Promise.all([
    ort.InferenceSession.create("/rec.onnx"),
    fetch("/keys.txt")
      .then((r) => {
        if (!r.ok) throw Error("字典下载失败");
        return r.text();
      })
      .then((s) => ["", ...s.trimEnd().split(/\r?\n/), " "]),
  ]).catch((error) => {
    ready = null;
    throw error;
  }));
}

export async function scan(img, compact) {
  const ctx = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  ctx.canvas.width = 2000;
  ctx.canvas.height = 1125;
  ctx.drawImage(img, 0, 0, 2000, 1125);
  const px = ctx.getImageData(0, 0, 2000, 1125).data;
  const color = (x, y) => 4 * (Math.round(y) * 2000 + Math.round(x));
  function gold(y) {
    let n = 0;
    for (let x = 1780; x < 1940; x++) {
      let k = color(x, y);
      if (px[k] > 160 && px[k + 1] > 100 && px[k + 2] < 100) n++;
    }
    return n;
  }
  // The gold refresh button and the blue freeze button move together.
  // A balance with more digits can shift the gold icon and fool a single colour test.
  function blue(y) {
    let count = 0;
    for (let x = 1480; x < 1760; x += 2) {
      const i = color(x, y);
      if (px[i + 2] - px[i] > 65 && px[i + 1] > 120) count++;
    }
    return count;
  }
  const delta = blue(782) + blue(788) - blue(696) - blue(704);
  const small =
    img.width / img.height > 1.83
      ? true
      : (compact ??
        (Math.abs(delta) > 40
          ? delta > 0
          : gold(784) > 50
            ? true
            : Array.from(
                { length: 24 },
                (_, i) => gold(846 + i) - gold(810 + i),
              ).reduce((a, b) => a + b) > 0));
  // Some streams crop the sides. Measure the freeze/refresh boundary
  // on the actual image and offset the right-anchored shop accordingly.
  let shift = 0;
  if (small) {
    const edges = [];
    for (let y = 731; y < 790; y += 4) {
      for (let x = 1690; x < 1890; x++) {
        const k = color(x, y);
        if (px[k] > 164 && px[k + 1] > 97 && px[k + 2] < 80) {
          edges.push(x);
          break;
        }
      }
    }
    if (edges.length >= 6) {
      const x = edges.sort((a, b) => a - b)[Math.floor(edges.length / 2)];
      if (x > 1810 && x < 1870) shift = x - 1792;
    }
  }
  if (small && !shift) {
    // At zero funds the refresh button is disabled. Use the blue edge instead.
    let edge = 0;
    for (let x = 1730; x < 1860; x++) {
      let votes = 0;
      for (let y = 730; y < 785; y += 5) {
        let i = color(x, y);
        if (px[i + 2] - px[i] > 65 && px[i + 1] > 120) votes++;
      }
      if (votes >= 7) edge = x;
    }
    if (edge > 1810 && edge < 1850) shift = edge - 1785;
  }
  let light = 0;
  for (let x = 500; x < 1650; x += 3) {
    const i = color(x, 1040);
    if (px[i] > 150 && px[i + 1] > 150 && px[i + 2] > 150) light++;
  }
  const arcade = small && light > 90;
  const wide = img.width / img.height > 1.83;

  const d = wide
      ? Math.round((((253 * 16) / 9) * img.height) / img.width)
      : small
        ? 228
        : 253,
    end = wide
      ? Math.round(2000 - (290 * d) / 253)
      : small
        ? 1742 + shift
        : 1710,
    y = arcade ? 1063 : small ? 1075 : 1072,
    sy = wide ? 835 : arcade ? 856 : small ? 862 : 833;
  let boxes = [
    [wide ? 1875 : small ? 1887 + shift : 1874, sy - 8, 63, 34],
    [wide ? 785 : small ? 797 : 776, small ? 46 : 52, 52, 30],
    [1970, wide ? 615 : small ? 664 : 611, 36, 32],
  ];
  for (let i = 0; i < 6; i++) {
    let x = end - d * (i + 0.5);
    boxes.push(
      [x + (arcade ? -20 : 18), y, arcade ? 140 : d - 58, arcade ? 32 : 35],
      [x + (arcade ? 51 : 0), sy, 44, 30],
    );
  }
  let centers = [];
  for (let x = 500; x < 1490; x++) {
    let n = 0;
    for (
      let j = wide ? 106 : small ? 95 : 106;
      j < (wide ? 168 : small ? 153 : 168);
      j++
    ) {
      let k = color(x, j);
      if (
        arcade
          ? px[k + 2] > 170 && px[k + 2] - px[k] > 80
          : px[k + 1] > 135 && px[k] < 95 && px[k + 2] > 90
      )
        n++;
    }
    if (n > 6) {
      let last = centers.at(-1);
      if (!last || x - last[1] > 24) centers.push([x, x]);
      else last[1] = x;
    }
  }
  centers = centers.filter(([l, r]) => r - l > 24).map(([l, r]) => (l + r) / 2);
  for (let x of centers)
    boxes.push(
      [x, wide ? 195 : small ? 175 : 194, 112, 28],
      [x, wide ? 169 : small ? 151 : 167, 54, 26],
    );
  const extra = boxes.length;
  for (let i = 3; i <= 6; i++) {
    const x = end - d * i - d * 0.391;
    boxes.push(
      [x, sy, 49, 31],
      [x, wide ? 1036 : small ? 1045 : 1034, 130, 48],
    );
  }
  const tagStart = boxes.length;
  for (let i = 0; i < 6; i++) {
    const x = end - d * (i + 0.5) - d * 0.115;
    boxes.push(
      [x, y - (arcade ? 58 : 81), 124, 27],
      [x, y - (arcade ? 33 : 53), 124, 27],
    );
  }
  const controlsStart = boxes.length;
  const compactShop = small && !wide;
  const rx = compactShop ? 1881 + shift : 1869;
  const ry = compactShop ? 720 : 676;
  boxes.push(
    [rx, ry, 135, 33], [rx, ry, 30, 30],
    [compactShop ? 1703 + shift : 1673, ry + 42, 77, 38],
    [rx + 28, ry + 42, 78, 38]
  );
  const enhancement = boxes.length;
  if (img.width < 1100) {
    for (let i = 0; i < 15; i++) boxes.push(boxes[i]);
  }
  const w = 256,
    h = 48,
    size = w * h,
    c = document
      .createElement("canvas")
      .getContext("2d", { willReadFrequently: true });
  c.canvas.width = w;
  c.canvas.height = h;
  let data = new Float32Array(boxes.length * 3 * size);
  boxes.forEach(([x, y, b, t], i) => {
    c.fillStyle = "#888";
    c.fillRect(0, 0, w, h);
    c.drawImage(
      ctx.canvas,
      x - b / 2,
      y - t / 2,
      b,
      t,
      0,
      0,
      Math.min(w, (b * h) / t),
      h,
    );
    const p = c.getImageData(0, 0, w, h).data;
    if (i >= enhancement) {
      // Local contrast and unsharp masking preserve thin strokes in compressed streams.
      const gray = new Float32Array(size);
      for (let q = 0; q < size; q++)
        gray[q] = (p[q * 4] + p[q * 4 + 1] * 2 + p[q * 4 + 2]) / 4;
      const radius = i >= enhancement + 3 && (i - enhancement) % 2 ? 4 : 3;
      for (let q = w * radius; q < size - w * radius; q++) {
        const avg =
          (gray[q - radius] +
            gray[q + radius] +
            gray[q - w * radius] +
            gray[q + w * radius]) /
          4;
        const value = 128 + (gray[q] - 112) * 1.35 + (gray[q] - avg) * 1.8;
        p[4 * q] = p[4 * q + 1] = p[4 * q + 2] = value;
      }
    }
    for (let j = 0; j < size; j++)
      for (let k = 0; k < 3; k++)
        data[(i * 3 + k) * size + j] = p[j * 4 + 2 - k] / 127.5 - 1;
  });
  const lines = [];
  const initial = badges(ctx, px, small, img.width < 1000, wide);
  const enhanced = enhance(ctx, px, initial, img.width < 1000 && !small && !wide)
    .catch(error => {
      console.warn("Using template matches", error);
      return initial;
    });
  // Never block the existing OCR/plate path on an optional download.
  let timer;
  const spots = Promise.race([enhanced, new Promise(resolve => {
    timer = setTimeout(() => resolve(initial), 4500);
  })]).finally(() => clearTimeout(timer));
  try {
    const [model, keys] = await warmOCR();
    // Bound peak tensor memory on mobile. Each output row has 6600+ classes.
    const batch = 8;
    // Reuse only byte-identical OCR inputs from the preceding scan. Changes to
    // price, funds, timers or text still run through the recognizer.
    const stride = 3 * size;
    const missing = [];
    for (let i=0; i<boxes.length; i++) {
      let j = i*stride;
      const end = j+stride;
      if (lastOCR && end <= lastOCR.data.length) {
        while (j < end && data[j] === lastOCR.data[j]) j++;
      }
      if (j === end) lines[i] = lastOCR.lines[i];
      else missing.push(i);
    }
    for (let offset = 0; offset < missing.length; offset += batch) {
      const indices = missing.slice(offset, offset+batch);
      const count = indices.length;
      const inputData = new Float32Array(count * stride);
      indices.forEach((k,i)=>inputData.set(data.subarray(k*stride,(k+1)*stride),i*stride));
      const input = new ort.Tensor(
        "float32",
        inputData,
        [count, 3, h, w],
      );
      const out = (await model.run({ [model.inputNames[0]]: input }))[
        model.outputNames[0]
      ];
      try {
        let [, steps, n] = out.dims;
        indices.forEach((slot, i) => {
            let s = "",
              last = 0;
            for (let j = 0; j < steps; j++) {
              let a = (i * steps + j) * n,
                b = 0;
              for (let k = 1; k < n; k++)
                if (out.data[a + k] > out.data[a + b]) b = k;
              if (b && last !== b) s += keys[b] || "";
              last = b;
            }
            lines[slot] = s.trim().replace(/^[～合(](?=\d)/, "");
        });
      } finally {
        out.dispose();
        input.dispose();
      }
    }
    lastOCR = { data, lines: lines.slice() };
  } catch (error) {
    console.error(error);
    return {
      ocrFailed: true,
      gear: inventory(px), spots: await spots,
      shop: [],
      layers: {},
      gold: null,
      round: null,
      upgrade: null,
    };
  }
  const num = (i) => (/^\d+$/.test(lines[i]) ? Number(lines[i]) : null);
  const catalog = Object.keys({ ...db.o, ...db.e }).sort(
    (a, b) => b.length - a.length,
  );
  if (lines.length > enhancement) {
    for (let i = 0; i < 15; i++) {
      const alt = lines[enhancement + i];
      if (i < 3 || i % 2 === 0) {
        if (num(i) == null && /^\d{1,2}$/.test(alt)) lines[i] = alt;
      } else if (
        !catalog.some((k) => lines[i].includes(k)) &&
        catalog.some((k) => k.length >= 2 && alt.includes(k))
      )
        lines[i] = alt;
    }
  }
  let shop = [],
    layers = {};
  for (let i = 13; i >= 3; i -= 2) {
    let name = catalog.find((k) => lines[i].includes(k));
    let labels = lines
      .slice(tagStart + i - 3, tagStart + i - 1)
      .map((l) => Object.keys(db.a).find((k) => l.endsWith(k)))
      .filter(Boolean);
    let guesses = Object.keys(db.o).filter(
      (k) =>
        labels.length &&
        labels.every((l) => db.o[k][1].includes(l)) &&
        db.o[k][1].length === labels.length,
    );
    const raw = lines[i].replace(/[^一-龥a-zA-Z]/g, "");
    const near = Object.keys({ ...db.o, ...db.e }).filter((k) => {
      if (k.length < 3 || raw.length < 2 || Math.abs(raw.length - k.length) > 1)
        return false;
      let j = 0,
        m = 0,
        miss = 0;
      while (j < k.length && m < raw.length) {
        if (k[j] === raw[m]) {
          j++;
          m++;
          continue;
        }
        if (++miss > 1) return false;
        if (raw.length <= k.length) j++;
        if (k.length <= raw.length) m++;
      }
      return miss + k.length - j + raw.length - m <= 1;
    });
    const guess =
      near.length === 1 ? near[0] : guesses.length === 1 ? guesses[0] : null;
    if (
      !name &&
      near.length === 1 &&
      labels.length >= 2 &&
      db.o[near[0]] &&
      labels.every((l) => db.o[near[0]][1].includes(l))
    )
      name = near[0];
    if (name || num(i + 1) != null || (guess && raw.length > 1))
      shop.push({
        name: name || "",
        cost: num(i + 1),
        guess: !name ? guess : null,
        raw: lines[i],
        // Keep coordinates, never a copy of the user's image in history.
        crop: [
          (end - d * ((i - 3) / 2 + 1)) / 2000,
          (sy - 20) / 1125,
          d / 2000,
          (1125 - sy + 20) / 1125,
        ],
      });
  }
  centers.forEach((x, i) => {
    let a = lines[15 + i * 2].replace(/[！!]+$/, "");
    if (db.a[a]) layers[a] = num(16 + i * 2) ?? 0;
  });
  let upgrade = null;
  for (let j = extra; j < tagStart; j += 2)
    if (lines[j + 1].includes("升") || lines[j + 1].includes("级"))
      upgrade = num(j);
  const controls = lines.slice(controlsStart, controlsStart+5);
  return {
    ...readControls(controls),
    upgrade,
    gear: inventory(px), spots: await spots,
    gold: num(0),
    round: num(1),
    free: num(2),
    shop,
    layers,
    lines,
    small,
  };
}
