import { copyFile, access } from "node:fs/promises";
import sharp from "sharp";
await copyFile(
  "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm",
  "public/ort-wasm-simd-threaded.wasm",
);
try {
  await access("public/amiya.webp");
} catch {
  const r = await fetch("https://media.prts.wiki/3/3f/立绘_阿米娅_2.png");
  if (!r.ok) throw Error("PRTS " + r.status);
  await sharp(Buffer.from(await r.arrayBuffer()))
    .resize(1600)
    .webp({ quality: 90 })
    .toFile("public/amiya.webp");
}
