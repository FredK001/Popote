import type { Worker } from "tesseract.js";
import type { ScreenLine } from "@/lib/recipes/screenshot-text";

/**
 * Reads the text of screenshots on the device itself (Tesseract, French), without any AI
 * service: pictures are never uploaded. The engine (about 4 MB) is only loaded on first use.
 */
export async function readScreenshots(files: File[], onProgress?: (done: number) => void): Promise<ScreenLine[][]> {
  const { createWorker, OEM, PSM } = await import("tesseract.js");
  const worker = await createWorker("fra", OEM.LSTM_ONLY, { workerPath: "/ocr/worker.min.js", corePath: "/ocr", langPath: "/ocr" });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
    const screens: ScreenLine[][] = [];
    for (const [i, file] of files.entries()) {
      screens.push(await readOne(worker, file));
      onProgress?.(i + 1);
    }
    return screens;
  } finally {
    await worker.terminate();
  }
}

async function readOne(worker: Worker, file: File): Promise<ScreenLine[]> {
  // Text on a video is most often white with a dark edge: read the picture as it is, then only its white parts.
  const plain = await linesOf(worker, await prepare(file, false));
  const white = await linesOf(worker, await prepare(file, true));
  const score = (lines: ScreenLine[]) => lines.reduce((sum, l) => (l.confidence >= 60 ? sum + l.text.length * l.confidence : sum), 0);
  return score(white) > score(plain) ? white : plain;
}

async function linesOf(worker: Worker, canvas: HTMLCanvasElement): Promise<ScreenLine[]> {
  const { data } = await worker.recognize(canvas, {}, { blocks: true, text: false });
  return (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.map((l) => ({ text: l.text.trim(), confidence: l.confidence }))));
}

const WIDTH = 1400;
const WHITE = 235;

async function prepare(file: File, whiteOnly: boolean): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(2, WIDTH / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas not supported");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = image.data;
  for (let i = 0; i < px.length; i += 4) {
    const value = whiteOnly
      ? Math.min(px[i], px[i + 1], px[i + 2]) >= WHITE ? 0 : 255
      : Math.round(0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]);
    px[i] = px[i + 1] = px[i + 2] = value;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}
