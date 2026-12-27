import { samples, type Colour, type Category, type Style } from "./model";
import shapes from "./shapes.json";

export type Photo = { original: Blob; cut?: Blob; category: Category; name: string; colour: Colour; styles: Style[] };

let worker: Worker | undefined;
let idle: ReturnType<typeof setTimeout> | undefined;
export function releaseModel() {
  worker?.terminate();
  worker = undefined;
  clearTimeout(idle);
}

function maskFor(rgba: Uint8ClampedArray, signal: AbortSignal) {
  return new Promise<Uint8ClampedArray | null>(resolve => {
    signal.throwIfAborted();
    clearTimeout(idle);
    worker ??= new Worker("/schrank/ai/extract.mjs", { type: "module" });
    const cancel = () => finish(null);
    const finish = (mask: Uint8ClampedArray | null) => {
      signal.removeEventListener("abort", cancel);
      clearTimeout(timeout);
      if (!mask) releaseModel();
      else idle = setTimeout(releaseModel, 60_000);
      resolve(mask);
    };
    const timeout = setTimeout(() => finish(null), 45_000);
    signal.addEventListener("abort", cancel, { once: true });
    worker.onmessage = e => finish(e.data);
    worker.onerror = () => finish(null);
    worker.postMessage(rgba, [rgba.buffer]);
  });
}

function canvas(width: number, height: number) {
  const surface = document.createElement("canvas");
  surface.width = Math.max(1, Math.round(width));
  surface.height = Math.max(1, Math.round(height));
  return surface.getContext("2d", { willReadFrequently: true })!;
}

function blob(ctx: CanvasRenderingContext2D) {
  return new Promise<Blob>((resolve, reject) => ctx.canvas.toBlob(b => b ? resolve(b) : reject(new Error("Bildformat")), "image/webp", 0.9));
}

function foreground(ctx: CanvasRenderingContext2D) {
  const { width, height } = ctx.canvas;
  const pixels = ctx.getImageData(0, 0, width, height).data;
  let l = width, t = height, r = 0, b = 0, opaque = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] < 120) continue;
      opaque++;
      l = Math.min(l, x); t = Math.min(t, y);
      r = Math.max(r, x); b = Math.max(b, y);
    }
  }
  const fraction = opaque / (width * height);
  if (fraction < 0.02 || fraction > 0.97) return;
  const crop = canvas(r - l + 7, b - t + 7);
  crop.drawImage(ctx.canvas, 3 - l, 3 - t);
  return crop;
}

function classifyColour(r: number, g: number, b: number): Colour {
  const v = Math.max(r, g, b), range = v - Math.min(r, g, b);
  if (v < 60 && range < 18 || v < 35) return "Schwarz";
  if (range < 14 || range / v < 0.08) return v > 205 ? "Weiss" : v < 70 ? "Schwarz" : "Grau";
  const hue = ((v === r ? (g - b) / range : v === g ? 2 + (b - r) / range : 4 + (r - g) / range) * 60 + 360) % 360;
  if (hue < 13 || hue > 340) return v > 177 && g > 108 ? "Rosa" : "Rot";
  if (hue < 49) return v > 156 && range / v < 0.48 ? "Beige" : v < 165 ? "Braun" : "Orange";
  if (hue < 83) return v < 166 ? "Oliv" : "Gelb";
  if (hue < 170) return "Grün";
  if (hue < 250) return v < 105 ? "Navy" : "Blau";
  return hue < 314 ? "Lila" : "Rosa";
}

function getColour(image: HTMLCanvasElement) {
  const small = canvas(48, 48);
  small.drawImage(image, 0, 0, 48, 48);
  const px = small.getImageData(0, 0, 48, 48).data;
  const counts = new Map<Colour, number>();
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 200) continue;
    const c = classifyColour(px[i], px[i + 1], px[i + 2]);
    const x = (i / 4) % 48, y = Math.floor(i / 192);
    const weight = Math.abs(x - 24) < 12 && Math.abs(y - 24) < 12 ? 3 : 1;
    counts.set(c, (counts.get(c) ?? 0) + weight);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Bunt";
}

function classify(image: HTMLCanvasElement, fileName: string) {
  const small = canvas(12, 12);
  small.drawImage(image, 0, 0, 12, 12);
  const px = small.getImageData(0, 0, 12, 12).data;
  const aspect = image.width / image.height;
  const distance = (s: { shape: string; aspect: number }) => {
    let d = 0;
    for (let i = 0; i < 144; i++) d += Math.abs(px[4 * i + 3] / 255 - parseInt(s.shape[i], 16) / 15);
    return d / 144 + Math.abs(Math.log(s.aspect / aspect)) * 0.32;
  };
  const nearest = Object.entries(shapes).sort((a, b) => distance(a[1]) - distance(b[1]))[0][0];
  const hints: [RegExp, string][] = [
    [/jeans|denim pant/, "jeans"], [/kleid|dress|jumpsuit/, "dress"], [/rock|skirt/, "skirt"],
    [/sneaker|schuh|runner|shoe|boot/, "runner"], [/hoodie|kapuze/, "hoodie"],
    [/jacke|jacket|coat|parka|mantel/, "field"], [/shirt|tee/, "tee"],
    [/hose|pants|trouser|chino/, "chinos"], [/hemd|bluse/, "oxford"], [/cap|mütze|hut/, "cap"],
    [/pulli|pullover|sweater/, "knit"], [/tasche|bag/, "bag"], [/brille|sunglasses/, "shades"],
  ];
  const key = hints.find(([pattern]) => pattern.test(fileName.toLowerCase()))?.[1] ?? nearest;
  if (key === "dress" || key === "skirt") return { category: (key === "dress" ? "Einteiler" : "Röcke") as Category, styles: ["Casual"] as Style[], name: key === "dress" ? "Kleid" : "Rock" };
  const { category, styles } = samples.find(p => p.id === key)!;
  const names: Record<string, string> = { runner: "Sneaker", cap: "Cap", redcap: "Cap", leather: "Jacke", field: "Jacke", zip: "Zip Hoodie", polo: "Polo", washed: "T-Shirt", tee: "T-Shirt", shades: "Sonnenbrille", bag: "Tasche", jeans: "Jeans", oxford: "Hemd", knit: "Pullover", retro: "Sneaker", court: "Sneaker", cargo: "Hose", loafer: "Loafer", pleats: "Hose", chinos: "Hose", shorts: "Shorts", denim: "Jeansjacke", hoodie: "Hoodie", blazer: "Blazer" };
  return { category, styles: styles.slice(0, 2), name: names[key] ?? "Piece" };
}

export async function analyse(file: File, signal: AbortSignal): Promise<Photo> {
  signal.throwIfAborted();
  if (file.size > 35 * 1024 * 1024 || !/^image\/(jpe?g|png|webp|avif|heic|heif|gif)$/i.test(file.type)) {
    throw new Error("Bitte wähle ein Foto bis 35 MB, zum Beispiel JPG, PNG oder WebP.");
  }
  const src = URL.createObjectURL(file);
  const img = new Image();
  const ctx = canvas(1, 1);
  try {
    img.src = src;
    await img.decode();
    const scale = Math.min(1, 1100 / Math.max(img.naturalWidth, img.naturalHeight));
    ctx.canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    ctx.canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, ctx.canvas.width, ctx.canvas.height);
  } catch {
    throw new Error("Dieses Foto lässt sich nicht öffnen. Probier es als JPG oder PNG.");
  } finally {
    URL.revokeObjectURL(src);
  }
  const original = await blob(ctx);
  const mini = canvas(320, 320);
  mini.drawImage(ctx.canvas, 0, 0, 320, 320);
  const pixels = mini.getImageData(0, 0, 320, 320);
  const transparent = pixels.data.filter((v, i) => i % 4 === 3 && v < 48).length > 3800;
  if (!transparent) {
    const alpha = await maskFor(pixels.data, signal).catch(() => null);
    signal.throwIfAborted();
    if (alpha) {
      const layer = mini.createImageData(320, 320);
      alpha.forEach((v, i) => { layer.data[4 * i + 3] = v; });
      mini.putImageData(layer, 0, 0);
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(mini.canvas, 0, 0, ctx.canvas.width, ctx.canvas.height);
    }
  }
  const crop = foreground(ctx);
  const image = crop?.canvas ?? ctx.canvas;
  return { original, cut: crop ? await blob(crop) : undefined, ...classify(image, file.name), colour: getColour(image) };
}
