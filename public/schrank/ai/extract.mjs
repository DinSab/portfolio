import { InferenceSession, Tensor, env } from "./runtime/ort.wasm.min.mjs";

env.wasm.wasmPaths = new URL("./runtime/", import.meta.url).href;
env.wasm.numThreads = 1;
env.logLevel = "error";

let model;
self.onmessage = async ({ data }) => {
  try {
    model ??= InferenceSession.create(new URL("./u2netp.onnx", import.meta.url).href, {
      executionProviders: ["wasm"],
    });
    const net = await model;
    const count = 320 * 320;
    const input = new Float32Array(3 * count);
    const means = [0.485, 0.456, 0.406], deviations = [0.229, 0.224, 0.225];
    let brightest = 1;
    for (let i = 0; i < data.length; i += 4) {
      brightest = Math.max(brightest, data[i], data[i + 1], data[i + 2]);
    }
    for (let ch = 0; ch < 3; ch++) {
      for (let i = 0; i < count; i++) {
        input[ch * count + i] = (data[4 * i + ch] / brightest - means[ch]) / deviations[ch];
      }
    }
    const feeds = { [net.inputNames[0]]: new Tensor("float32", input, [1, 3, 320, 320]) };
    const output = await net.run(feeds, [net.outputNames[0]]);
    const mask = output[net.outputNames[0]].data;
    let min = 1, max = 0;
    for (const value of mask) {
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
    if (max - min < 0.1) throw new Error("No foreground");
    const bytes = new Uint8ClampedArray(count);
    for (let i = 0; i < count; i++) {
      bytes[i] = 255 * ((mask[i] - min) / (max - min) - 0.16) / 0.68;
    }
    self.postMessage(bytes, [bytes.buffer]);
  } catch {
    self.postMessage(null);
  }
};
