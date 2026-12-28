// Copies the text recognition engine (Tesseract) and its French data to public/ocr, so the
// browser loads them from Popote itself. Runs before `dev` and `build`; not committed.
import { copyFileSync, mkdirSync } from "node:fs";

const files = [
  "tesseract.js/dist/worker.min.js",
  // The worker picks the build that suits the device.
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js",
  "@tesseract.js-data/fra/4.0.0_best_int/fra.traineddata.gz",
];
mkdirSync("public/ocr", { recursive: true });
for (const file of files) copyFileSync(`node_modules/${file}`, `public/ocr/${file.split("/").at(-1)}`);
