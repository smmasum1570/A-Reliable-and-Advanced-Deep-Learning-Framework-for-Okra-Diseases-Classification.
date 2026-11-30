(function (global) {
  "use strict";

  const CLASS_NAMES = [
    "Fruit_Rot",
    "Healthy_Leaf",
    "Insects_Eaten_Leaf",
    "Leaf_Curl",
    "Leaf_Spot",
    "Yellow_Vein_Mosaic_Virus",
  ];

  const BACKBONE_DISPLAY_NAMES = [
    "MobileNetV3 Large",
    "DenseNet121",
    "ShuffleNetV2",
  ];

  // Fast IEEE 754 float16 lookup table for universal browser compatibility
  const FP16_EXP = new Float32Array(32);
  for (let e = 0; e < 32; e++) {
    FP16_EXP[e] = Math.pow(2, e - 15);
  }
  const FP16_SUBNORMAL = Math.pow(2, -14) / 1024;

  function decodeFloat16(buffer, byteOffset, byteLength) {
    const count = byteLength >>> 1;
    const u16 = new Uint16Array(buffer, byteOffset, count);
    const out = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const h = u16[i];
      const sign = h & 0x8000 ? -1 : 1;
      const exp = (h >>> 10) & 0x1f;
      const frac = h & 0x03ff;
      if (exp === 0) {
        out[i] = sign * frac * FP16_SUBNORMAL;
      } else if (exp === 31) {
        out[i] = frac ? NaN : sign * Infinity;
      } else {
        out[i] = sign * FP16_EXP[exp] * (1 + frac / 1024);
      }
    }
    return out;
  }

  function jetColor(v) {
    const x = Math.max(0, Math.min(1, v));
    const r = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * x - 3)));
    const g = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * x - 2)));
    const b = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * x - 1)));
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  }

  function gaussianBlur2D(src, width, height, radius) {
    const sigma = Math.max(1.0, radius / 2.2);
    const kSize = radius * 2 + 1;
    const kernel = new Float32Array(kSize);
    let kSum = 0;
    for (let i = -radius; i <= radius; i++) {
      const v = Math.exp(-(i * i) / (2 * sigma * sigma));
      kernel[i + radius] = v;
      kSum += v;
    }
    for (let i = 0; i < kSize; i++) kernel[i] /= kSum;

    const tmp = new Float32Array(width * height);
    for (let y = 0; y < height; y++) {
      const rowOff = y * width;
      for (let x = 0; x < width; x++) {
        let acc = 0;
        for (let k = -radius; k <= radius; k++) {
          const sx = Math.max(0, Math.min(width - 1, x + k));
          acc += src[rowOff + sx] * kernel[k + radius];
        }
        tmp[rowOff + x] = acc;
      }
    }

    const dst = new Float32Array(width * height);
    for (let y = 0; y < height; y++) {
      const rowOff = y * width;
      for (let x = 0; x < width; x++) {
        let acc = 0;
        for (let k = -radius; k <= radius; k++) {
          const sy = Math.max(0, Math.min(height - 1, y + k));
          acc += tmp[sy * width + x] * kernel[k + radius];
        }
        dst[rowOff + x] = acc;
      }
    }
    return dst;
  }

  function percentile(arr, p) {
    const sorted = Float32Array.from(arr).sort();
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((p / 100) * (sorted.length - 1))));
    return sorted[idx];
  }

  function renderHeatmapCanvases(rgbData, heatmap, className) {
    const W = 256;
    const H = 256;
    const isWholeLeaf =
      className === "Healthy_Leaf" ||
      className === "Leaf_Curl" ||
      className === "Yellow_Vein_Mosaic_Virus";
    const thresh = isWholeLeaf ? 0.18 : 0.22;
    const maxAlpha = 0.65;

    const ovCanvas = document.createElement("canvas");
    ovCanvas.width = W;
    ovCanvas.height = H;
    const ovCtx = ovCanvas.getContext("2d");
    const ovImg = ovCtx.createImageData(W, H);

    const lyCanvas = document.createElement("canvas");
    lyCanvas.width = W;
    lyCanvas.height = H;
    const lyCtx = lyCanvas.getContext("2d");
    const lyImg = lyCtx.createImageData(W, H);

    for (let i = 0; i < W * H; i++) {
      const hm = Math.max(0, Math.min(1, heatmap[i]));
      const clean = Math.max(0, Math.min(1, (hm - thresh) / Math.max(1e-6, 1 - thresh)));
      const aNorm = Math.pow(clean, 1.05);
      const alpha = aNorm * maxAlpha;
      const [jr, jg, jb] = jetColor(hm);

      const p4 = i * 4;
      const p3 = i * 3;
      ovImg.data[p4] = Math.round(rgbData[p3] * (1 - alpha) + jr * alpha);
      ovImg.data[p4 + 1] = Math.round(rgbData[p3 + 1] * (1 - alpha) + jg * alpha);
      ovImg.data[p4 + 2] = Math.round(rgbData[p3 + 2] * (1 - alpha) + jb * alpha);
      ovImg.data[p4 + 3] = 255;

      lyImg.data[p4] = jr;
      lyImg.data[p4 + 1] = jg;
      lyImg.data[p4 + 2] = jb;
      lyImg.data[p4 + 3] = Math.round(Math.max(0, Math.min(255, aNorm * 255)));
    }

    ovCtx.putImageData(ovImg, 0, 0);
    lyCtx.putImageData(lyImg, 0, 0);

    return {
      overlay: ovCanvas.toDataURL("image/png"),
      layer: lyCanvas.toDataURL("image/png"),
    };
  }

  // Fast color and spatial SLIC superpixels for client side LIME
  function computeSuperpixels(rgbData, width, height, targetK) {
    const nPix = width * height;
    const step = Math.max(12, Math.round(Math.sqrt(nPix / targetK)));
    const centers = [];
    for (let y = Math.floor(step / 2); y < height; y += step) {
      for (let x = Math.floor(step / 2); x < width; x += step) {
        const idx = (y * width + x) * 3;
        centers.push([rgbData[idx], rgbData[idx + 1], rgbData[idx + 2], x, y]);
      }
    }
    const K = centers.length;
    const labels = new Int32Array(nPix);
    const dist = new Float32Array(nPix);
    const compactness = 24.0;
    const spatialScale = (compactness * compactness) / (step * step);

    for (let iter = 0; iter < 5; iter++) {
      dist.fill(1e12);
      for (let k = 0; k < K; k++) {
        const cr = centers[k][0];
        const cg = centers[k][1];
        const cb = centers[k][2];
        const cx = centers[k][3];
        const cy = centers[k][4];
        const y0 = Math.max(0, Math.floor(cy - step));
        const y1 = Math.min(height - 1, Math.ceil(cy + step));
        const x0 = Math.max(0, Math.floor(cx - step));
        const x1 = Math.min(width - 1, Math.ceil(cx + step));
        for (let y = y0; y <= y1; y++) {
          const dy = y - cy;
          const dy2 = dy * dy;
          const rowOff = y * width;
          for (let x = x0; x <= x1; x++) {
            const dx = x - cx;
            const pIdx = rowOff + x;
            const p3 = pIdx * 3;
            const dr = rgbData[p3] - cr;
            const dg = rgbData[p3 + 1] - cg;
            const db = rgbData[p3 + 2] - cb;
            const d = dr * dr + dg * dg + db * db + (dx * dx + dy2) * spatialScale;
            if (d < dist[pIdx]) {
              dist[pIdx] = d;
              labels[pIdx] = k;
            }
          }
        }
      }

      const sums = new Float64Array(K * 5);
      const counts = new Int32Array(K);
      for (let y = 0; y < height; y++) {
        const rowOff = y * width;
        for (let x = 0; x < width; x++) {
          const pIdx = rowOff + x;
          const k = labels[pIdx];
          const p3 = pIdx * 3;
          const s5 = k * 5;
          sums[s5] += rgbData[p3];
          sums[s5 + 1] += rgbData[p3 + 1];
          sums[s5 + 2] += rgbData[p3 + 2];
          sums[s5 + 3] += x;
          sums[s5 + 4] += y;
          counts[k]++;
        }
      }
      for (let k = 0; k < K; k++) {
        if (counts[k] > 0) {
          const s5 = k * 5;
          const inv = 1 / counts[k];
          centers[k][0] = sums[s5] * inv;
          centers[k][1] = sums[s5 + 1] * inv;
          centers[k][2] = sums[s5 + 2] * inv;
          centers[k][3] = sums[s5 + 3] * inv;
          centers[k][4] = sums[s5 + 4] * inv;
        }
      }
    }
    return { labels, numSegments: K };
  }

  function solveLinearSystem(A, b, n) {
    const M = new Array(n);
    for (let i = 0; i < n; i++) {
      M[i] = new Float64Array(n + 1);
      for (let j = 0; j < n; j++) M[i][j] = A[i * n + j];
      M[i][n] = b[i];
    }
    for (let col = 0; col < n; col++) {
      let pivot = col;
      let maxVal = Math.abs(M[col][col]);
      for (let r = col + 1; r < n; r++) {
        const v = Math.abs(M[r][col]);
        if (v > maxVal) {
          maxVal = v;
          pivot = r;
        }
      }
      if (pivot !== col) {
        const tmp = M[col];
        M[col] = M[pivot];
        M[pivot] = tmp;
      }
      const diag = Math.abs(M[col][col]) < 1e-12 ? 1e-12 : M[col][col];
      for (let r = col + 1; r < n; r++) {
        const factor = M[r][col] / diag;
        for (let c = col; c <= n; c++) {
          M[r][c] -= factor * M[col][c];
        }
      }
    }
    const x = new Float64Array(n);
    for (let i = n - 1; i >= 0; i--) {
      let sum = M[i][n];
      for (let j = i + 1; j < n; j++) sum -= M[i][j] * x[j];
      x[i] = sum / (Math.abs(M[i][i]) < 1e-12 ? 1e-12 : M[i][i]);
    }
    return x;
  }

  function seededRandom(seed) {
    let s = seed >>> 0;
    return function () {
      s = (1664525 * s + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  class TriFuseBrowserEngine {
    constructor(modelBaseUrl) {
      this.modelBaseUrl = modelBaseUrl || "./model";
      this.ir = null;
      this.weights = {};
      this.imagenetMean = null;
      this.imagenetStd = null;
      this.ready = false;
      this.loading = false;
      this.backendName = "initializing";
      this.error = null;
    }

    async _fetchWithProgress(url, onChunk) {
      const resp = await fetch(url);
      if (!resp.ok) {
        throw new Error("Failed to load " + url + " (HTTP " + resp.status + ")");
      }
      const contentLen = Number(resp.headers.get("Content-Length") || 0);
      if (!resp.body || !resp.body.getReader) {
        const buf = await resp.arrayBuffer();
        if (onChunk) onChunk(buf.byteLength, contentLen || buf.byteLength);
        return buf;
      }
      const reader = resp.body.getReader();
      const chunks = [];
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.byteLength;
        if (onChunk) onChunk(received, contentLen);
      }
      const merged = new Uint8Array(received);
      let pos = 0;
      for (const ch of chunks) {
        merged.set(ch, pos);
        pos += ch.byteLength;
      }
      return merged.buffer;
    }

    async init(onProgress) {
      if (this.ready) return;
      if (this.loading) return;
      this.loading = true;
      this.error = null;

      try {
        if (typeof global.tf === "undefined") {
          throw new Error("TensorFlow.js library failed to load.");
        }

        if (onProgress) onProgress({ phase: "Initializing WebGL runtime", percent: 4, detail: "Preparing GPU acceleration" });

        try {
          await tf.setBackend("webgl");
          await tf.ready();
          this.backendName = tf.getBackend();
        } catch (e) {
          await tf.setBackend("cpu");
          await tf.ready();
          this.backendName = tf.getBackend();
        }

        if (onProgress) onProgress({ phase: "Loading architecture graph", percent: 10, detail: "Fetching TriFuse OkraNet IR manifest" });
        const irResp = await fetch(this.modelBaseUrl + "/trifuse_ir.json");
        if (!irResp.ok) throw new Error("Unable to load model/trifuse_ir.json");
        this.ir = await irResp.json();

        const shardNames = this.ir.shards || [];
        const shardLoaded = new Float64Array(shardNames.length);
        const shardTotals = new Float64Array(shardNames.length);
        const estTotalBytes = 31380000;

        const shardBuffers = await Promise.all(
          shardNames.map((name, idx) =>
            this._fetchWithProgress(this.modelBaseUrl + "/" + name, (loaded, total) => {
              shardLoaded[idx] = loaded;
              if (total > 0) shardTotals[idx] = total;
              let sumL = 0;
              let sumT = 0;
              for (let k = 0; k < shardNames.length; k++) {
                sumL += shardLoaded[k];
                sumT += shardTotals[k] || estTotalBytes / shardNames.length;
              }
              const frac = Math.min(1, sumL / Math.max(1, sumT));
              const pct = 12 + Math.round(frac * 72);
              if (onProgress) {
                onProgress({
                  phase: "Downloading Fold 5 model weights",
                  percent: pct,
                  detail: (sumL / (1024 * 1024)).toFixed(1) + " MB / " + (sumT / (1024 * 1024)).toFixed(1) + " MB",
                });
              }
            })
          )
        );

        if (onProgress) onProgress({ phase: "Uploading tensors to device memory", percent: 88, detail: "Decoding 640 hybrid precision tensors" });
        await tf.nextFrame();

        this.imagenetMean = tf.tensor1d([0.485, 0.456, 0.406], "float32");
        this.imagenetStd = tf.tensor1d([0.229, 0.224, 0.225], "float32");

        const entries = Object.entries(this.ir.weights);
        for (let i = 0; i < entries.length; i++) {
          const [wName, meta] = entries[i];
          const shardBuf = shardBuffers[meta.shard];
          let arr;
          if (meta.dtype === "float16") {
            arr = decodeFloat16(shardBuf, meta.offset, meta.bytes);
          } else {
            arr = new Float32Array(shardBuf, meta.offset, meta.bytes >>> 2);
          }
          this.weights[wName] = tf.tensor(arr, meta.shape, "float32");
          if (i % 160 === 159) await tf.nextFrame();
        }

        if (onProgress) onProgress({ phase: "Warming up execution kernels", percent: 96, detail: "Compiling WebGL shaders" });
        await tf.nextFrame();

        // Warm up once with a zero input so first user inference is fast
        const dummy = tf.zeros([1, 256, 256, 3], "float32");
        const bb = this._runGraph(this.ir.backbones, { input: dummy }, false);
        const tl = this._runGraph(this.ir.tail, bb, false);
        await tl.probs.data();
        tf.dispose([dummy, bb.m8, bb.d8, bb.s8, tl.probs, tl.gates]);

        this.ready = true;
        if (onProgress) onProgress({ phase: "Engine Ready", percent: 100, detail: "Fold 5 active on " + this.backendName.toUpperCase() });
      } catch (err) {
        this.error = err.message || String(err);
        throw err;
      } finally {
        this.loading = false;
      }
    }

    _execNode(nd, env) {
      const op = nd.op;
      const ins = nd.inputs.map((k) => env[k]);
      const a = nd.attrs || {};
      const ws = (nd.weights || []).map((w) => this.weights[w]);

      switch (op) {
        case "imagenet_norm":
          return ins[0].div(255.0).sub(this.imagenetMean).div(this.imagenetStd);
        case "affine_scalar":
          return ins[0].mul(a.scale).add(a.offset);
        case "affine_channel":
          return ins[0].mul(ws[0]).add(ws[1]);
        case "conv2d": {
          let out = tf.conv2d(ins[0], ws[0], a.strides, a.padding).add(ws[1]);
          if (a.activation === "sigmoid") out = tf.sigmoid(out);
          return out;
        }
        case "depthwise_conv2d":
          return tf.depthwiseConv2d(ins[0], ws[0], a.strides, a.padding).add(ws[1]);
        case "pad2d":
          return tf.pad(ins[0], [[0, 0], [a.top, a.bottom], [a.left, a.right], [0, 0]]);
        case "max_pool2d":
          return tf.maxPool(ins[0], a.pool_size, a.strides, a.padding);
        case "avg_pool2d":
          return tf.avgPool(ins[0], a.pool_size, a.strides, a.padding);
        case "relu":
          return tf.relu(ins[0]);
        case "relu6":
          return tf.clipByValue(ins[0], 0, 6);
        case "hard_silu":
          return ins[0].mul(tf.clipByValue(ins[0].add(3.0), 0, 6)).div(6.0);
        case "sigmoid":
          return tf.sigmoid(ins[0]);
        case "gelu":
          return ins[0].mul(0.5).mul(tf.erf(ins[0].div(Math.SQRT2)).add(1.0));
        case "add":
          return tf.add(ins[0], ins[1]);
        case "add_scalar":
          return ins[0].add(a.value);
        case "mul":
          return tf.mul(ins[0], ins[1]);
        case "mul_scalar":
          return ins[0].mul(a.value);
        case "concat":
          return tf.concat(ins, a.axis);
        case "gap2d":
          return tf.mean(ins[0], [1, 2], a.keepdims);
        case "gmp2d":
          return tf.max(ins[0], [1, 2], a.keepdims);
        case "channel_shuffle": {
          const [b, h, w, c] = ins[0].shape;
          const g = a.groups;
          return ins[0].reshape([b, h, w, g, c / g]).transpose([0, 1, 2, 4, 3]).reshape([b, h, w, c]);
        }
        case "layer_norm": {
          const mean = tf.mean(ins[0], -1, true);
          const diff = ins[0].sub(mean);
          const variance = tf.mean(diff.square(), -1, true);
          return diff.mul(tf.rsqrt(variance.add(a.epsilon))).mul(ws[0]).add(ws[1]);
        }
        case "dense": {
          let out = tf.matMul(ins[0], ws[0]).add(ws[1]);
          if (a.activation === "gelu") {
            out = out.mul(0.5).mul(tf.erf(out.div(Math.SQRT2)).add(1.0));
          } else if (a.activation === "softmax") {
            out = tf.softmax(out, -1);
          }
          return out;
        }
        case "reshape":
          return ins[0].reshape([ins[0].shape[0], ...a.target_shape]);
        case "spatial_pool_stats":
          return tf.concat([tf.mean(ins[0], -1, true), tf.max(ins[0], -1, true)], -1);
        case "branch_gate_scale": {
          const wg = ins[1].slice([0, a.branch_idx], [-1, 1]).reshape([-1, 1, 1, 1]);
          return ins[0].mul(wg).mul(3.0);
        }
        case "gem_pool2d": {
          const xc = tf.maximum(ins[0], a.eps);
          return tf.mean(xc.pow(a.p), [1, 2]).pow(1.0 / a.p);
        }
        default:
          throw new Error("Unsupported IR op: " + op);
      }
    }

    _runGraph(graph, feedDict, keepTape) {
      const env = Object.assign({}, feedDict);
      const nodes = graph.nodes;
      for (let i = 0; i < nodes.length; i++) {
        const nd = nodes[i];
        if (nd.op === "channel_split") {
          const x = env[nd.inputs[0]];
          const half = x.shape[3] / 2;
          const parts = keepTape ? tf.split(x, [half, half], 3) : tf.tidy(() => tf.split(x, [half, half], 3));
          env[nd.outputs[0]] = parts[0];
          env[nd.outputs[1]] = parts[1];
        } else {
          const out = keepTape ? this._execNode(nd, env) : tf.tidy(() => this._execNode(nd, env));
          env[nd.outputs[0]] = out;
        }
        if (!keepTape && nd.free) {
          for (let f = 0; f < nd.free.length; f++) {
            const fk = nd.free[f];
            if (env[fk]) {
              env[fk].dispose();
              delete env[fk];
            }
          }
        }
      }
      const res = {};
      for (const [k, v] of Object.entries(graph.outputs)) {
        res[k] = env[v];
      }
      return res;
    }

    async preprocessFile(file) {
      const url = URL.createObjectURL(file);
      try {
        const img = await new Promise((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error("Could not decode image file."));
          el.src = url;
        });
        const canvas = document.createElement("canvas");
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, 256, 256);

        const imgData = ctx.getImageData(0, 0, 256, 256).data;
        const rgbUint8 = new Uint8Array(256 * 256 * 3);
        const rgbFloat = new Float32Array(256 * 256 * 3);
        for (let i = 0, j = 0; i < imgData.length; i += 4, j += 3) {
          rgbUint8[j] = imgData[i];
          rgbUint8[j + 1] = imgData[i + 1];
          rgbUint8[j + 2] = imgData[i + 2];
          rgbFloat[j] = imgData[i];
          rgbFloat[j + 1] = imgData[i + 1];
          rgbFloat[j + 2] = imgData[i + 2];
        }
        return {
          rgbUint8,
          rgbFloat,
          originalDataUrl: canvas.toDataURL("image/png"),
        };
      } finally {
        URL.revokeObjectURL(url);
      }
    }

    _computeGradCamMap(m8, d8, s8, gatesArr, predIdx, className) {
      const W = 256;
      const H = 256;
      try {
        const camFlat = tf.tidy(() => {
          const scoreFn = (fm, fd, fs) => {
            const tl = this._runGraph(this.ir.tail, { m8: fm, d8: fd, s8: fs }, true);
            const p = tf.clipByValue(tl.probs.slice([0, predIdx], [1, 1]).squeeze(), 1e-6, 1.0 - 1e-6);
            return tf.log(p.div(tf.sub(1.0, p)));
          };
          const gradFn = tf.grads(scoreFn);
          const [gm, gd, gs] = gradFn([m8, d8, s8]);

          const pairs = [
            [m8, gm, gatesArr[0]],
            [d8, gd, gatesArr[1]],
            [s8, gs, gatesArr[2]],
          ];

          let fused = null;
          let wSum = 0;
          for (let i = 0; i < pairs.length; i++) {
            const [fm, gr, gw] = pairs[i];
            const A = tf.relu(fm.squeeze([0]));
            const g = tf.relu(gr.squeeze([0]));
            const g2 = g.square();
            const g3 = g2.mul(g);
            const denom = g2.mul(2.0).add(tf.sum(A, [0, 1], true).mul(g3)).add(1e-7);
            const alpha = tf.where(g.greater(0), g2.div(denom), tf.zerosLike(g));
            const chW = tf.sum(alpha.mul(g), [0, 1]);
            let cam = tf.relu(tf.sum(A.mul(chW), -1));
            const maxV = cam.max().dataSync()[0];
            if (maxV <= 1e-8) {
              cam = tf.relu(tf.sum(fm.squeeze([0]).mul(gr.squeeze([0])), -1));
            }
            const hi = Math.max(1e-8, cam.max().dataSync()[0]);
            const normCam = cam.div(hi).clipByValue(0, 1);
            const up = tf.image.resizeBilinear(normCam.expandDims(0).expandDims(-1), [H, W], true).squeeze();
            fused = fused ? fused.add(up.mul(gw)) : up.mul(gw);
            wSum += gw;
          }
          return fused.div(Math.max(1e-8, wSum)).dataSync();
        });

        const blurred = gaussianBlur2D(camFlat, W, H, 6);
        const hi = Math.max(1e-8, percentile(blurred, 99.5));
        const isWholeLeaf =
          className === "Healthy_Leaf" ||
          className === "Leaf_Curl" ||
          className === "Yellow_Vein_Mosaic_Virus";
        const gamma = isWholeLeaf ? 0.72 : 0.85;
        const out = new Float32Array(W * H);
        for (let i = 0; i < out.length; i++) {
          out[i] = Math.pow(Math.max(0, Math.min(1, blurred[i] / hi)), gamma);
        }
        return out;
      } catch (err) {
        // Fallback: activation-energy gate-weighted spatial attention
        const fallbackFlat = tf.tidy(() => {
          const branches = [
            [m8, gatesArr[0]],
            [d8, gatesArr[1]],
            [s8, gatesArr[2]],
          ];
          let fused = null;
          let wSum = 0;
          for (const [fm, gw] of branches) {
            const energy = tf.mean(tf.relu(fm.squeeze([0])), -1);
            const hi = Math.max(1e-8, energy.max().dataSync()[0]);
            const up = tf.image.resizeBilinear(energy.div(hi).expandDims(0).expandDims(-1), [H, W], true).squeeze();
            fused = fused ? fused.add(up.mul(gw)) : up.mul(gw);
            wSum += gw;
          }
          return fused.div(Math.max(1e-8, wSum)).dataSync();
        });
        const blurred = gaussianBlur2D(fallbackFlat, W, H, 6);
        const hi = Math.max(1e-8, percentile(blurred, 99.5));
        const out = new Float32Array(W * H);
        for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(1, blurred[i] / hi));
        return out;
      }
    }

    async predict(file, options) {
      if (!this.ready) {
        throw new Error("Model weights are still loading. Please wait a moment.");
      }
      const opts = Object.assign({ useTta: true, includeGradcam: true }, options || {});
      const t0 = performance.now();

      const prep = await this.preprocessFile(file);
      const imgTensor = tf.tensor4d(prep.rgbFloat, [1, 256, 256, 3], "float32");

      // View 0: original (kept for Grad-CAM++ and adaptive gates)
      const bb0 = this._runGraph(this.ir.backbones, { input: imgTensor }, false);
      const tl0 = this._runGraph(this.ir.tail, bb0, false);
      const p0 = await tl0.probs.data();
      const g0 = await tl0.gates.data();
      tl0.probs.dispose();
      tl0.gates.dispose();

      const probsAvg = Float32Array.from(p0);

      if (opts.useTta) {
        const views = [
          () => tf.reverse(imgTensor, [2]),
          () => tf.reverse(imgTensor, [1]),
          () => tf.reverse(imgTensor, [1, 2]),
        ];
        for (let v = 0; v < views.length; v++) {
          await tf.nextFrame();
          const vTensor = views[v]();
          const bbV = this._runGraph(this.ir.backbones, { input: vTensor }, false);
          const tlV = this._runGraph(this.ir.tail, bbV, false);
          const pv = await tlV.probs.data();
          for (let c = 0; c < probsAvg.length; c++) probsAvg[c] += pv[c];
          tf.dispose([vTensor, bbV.m8, bbV.d8, bbV.s8, tlV.probs, tlV.gates]);
        }
        for (let c = 0; c < probsAvg.length; c++) probsAvg[c] /= 4.0;
      }

      let predIdx = 0;
      for (let c = 1; c < probsAvg.length; c++) {
        if (probsAvg[c] > probsAvg[predIdx]) predIdx = c;
      }
      const predClass = CLASS_NAMES[predIdx];

      let gradcamOverlay = null;
      let gradcamLayer = null;
      if (opts.includeGradcam) {
        await tf.nextFrame();
        const hm = this._computeGradCamMap(bb0.m8, bb0.d8, bb0.s8, g0, predIdx, predClass);
        const rendered = renderHeatmapCanvases(prep.rgbUint8, hm, predClass);
        gradcamOverlay = rendered.overlay;
        gradcamLayer = rendered.layer;
      }

      tf.dispose([imgTensor, bb0.m8, bb0.d8, bb0.s8]);

      const latencyMs = Math.round((performance.now() - t0) * 10) / 10;

      const probabilities = CLASS_NAMES.map((cls, i) => ({
        class_key: cls,
        probability: Math.round(probsAvg[i] * 10000) / 100,
      })).sort((a, b) => b.probability - a.probability);

      const gateWeights = BACKBONE_DISPLAY_NAMES.map((name, i) => ({
        backbone: name,
        weight: Math.round(g0[i] * 10000) / 100,
      }));

      const kb = (global.TRIFUSE_KB && global.TRIFUSE_KB.diseases) || {};
      return {
        predicted_class: predClass,
        confidence: Math.round(probsAvg[predIdx] * 10000) / 100,
        probabilities,
        gate_weights: gateWeights,
        inference_mode: "Fold 5 Browser " + this.backendName.toUpperCase(),
        tta_enabled: Boolean(opts.useTta),
        latency_ms: latencyMs,
        original_image: prep.originalDataUrl,
        gradcam_overlay: gradcamOverlay,
        gradcam_layer: gradcamLayer,
        profile: kb[predClass] || {},
      };
    }

    async explainLime(file, coalitions, onProgress) {
      if (!this.ready) {
        throw new Error("Model weights are still loading.");
      }
      const t0 = performance.now();
      const prep = await this.preprocessFile(file);
      const W = 256;
      const H = 256;

      // Get base prediction
      const baseTensor = tf.tensor4d(prep.rgbFloat, [1, H, W, 3], "float32");
      const baseBb = this._runGraph(this.ir.backbones, { input: baseTensor }, false);
      const baseTl = this._runGraph(this.ir.tail, baseBb, false);
      const baseProbs = await baseTl.probs.data();
      tf.dispose([baseTensor, baseBb.m8, baseBb.d8, baseBb.s8, baseTl.probs, baseTl.gates]);

      let targetIdx = 0;
      for (let i = 1; i < baseProbs.length; i++) {
        if (baseProbs[i] > baseProbs[targetIdx]) targetIdx = i;
      }
      const className = CLASS_NAMES[targetIdx];
      const isFocal =
        className === "Fruit_Rot" ||
        className === "Leaf_Spot" ||
        className === "Insects_Eaten_Leaf";

      const targetK = isFocal ? 36 : 25;
      const { labels, numSegments } = computeSuperpixels(prep.rgbUint8, W, H, targetK);
      const nPerturb = Math.max(20, Math.min(80, Number(coalitions) || 36));
      const totalSamples = 1 + nPerturb;
      const rng = seededRandom(42);

      const masks = new Array(totalSamples);
      masks[0] = new Uint8Array(numSegments).fill(1);
      for (let m = 1; m < totalSamples; m++) {
        const keepP = isFocal ? 0.20 + rng() * 0.45 : 0.25 + rng() * 0.50;
        const row = new Uint8Array(numSegments);
        let active = 0;
        for (let k = 0; k < numSegments; k++) {
          if (rng() < keepP) {
            row[k] = 1;
            active++;
          }
        }
        if (active === 0) row[Math.floor(rng() * numSegments)] = 1;
        masks[m] = row;
      }

      const yTarget = new Float64Array(totalSamples);
      const p0 = Math.min(1 - 1e-6, Math.max(1e-6, baseProbs[targetIdx]));
      yTarget[0] = Math.log(p0 / (1 - p0));

      const workFloat = new Float32Array(W * H * 3);
      for (let m = 1; m < totalSamples; m++) {
        const mask = masks[m];
        for (let p = 0; p < W * H; p++) {
          const p3 = p * 3;
          if (mask[labels[p]] === 1) {
            workFloat[p3] = prep.rgbFloat[p3];
            workFloat[p3 + 1] = prep.rgbFloat[p3 + 1];
            workFloat[p3 + 2] = prep.rgbFloat[p3 + 2];
          } else {
            workFloat[p3] = 124;
            workFloat[p3 + 1] = 116;
            workFloat[p3 + 2] = 104;
          }
        }
        const tIn = tf.tensor4d(workFloat, [1, H, W, 3], "float32");
        const bb = this._runGraph(this.ir.backbones, { input: tIn }, false);
        const tl = this._runGraph(this.ir.tail, bb, false);
        const probs = await tl.probs.data();
        tf.dispose([tIn, bb.m8, bb.d8, bb.s8, tl.probs, tl.gates]);

        const pc = Math.min(1 - 1e-6, Math.max(1e-6, probs[targetIdx]));
        yTarget[m] = Math.log(pc / (1 - pc));

        if (onProgress) onProgress(m, totalSamples - 1);
        await tf.nextFrame();
      }

      // Weighted Ridge Regression on log-odds
      const dim = numSegments + 1;
      const XtWX = new Float64Array(dim * dim);
      const XtWy = new Float64Array(dim);
      const sqrtN = Math.sqrt(numSegments);

      for (let m = 0; m < totalSamples; m++) {
        const mask = masks[m];
        let ones = 0;
        for (let k = 0; k < numSegments; k++) ones += mask[k];
        const norm = Math.sqrt(ones) * sqrtN;
        const cosDist = 1.0 - ones / Math.max(norm, 1e-8);
        const kw = Math.exp(-(cosDist * cosDist) / (0.65 * 0.65));
        const wy = kw * yTarget[m];

        for (let i = 0; i < numSegments; i++) {
          if (mask[i] === 0) continue;
          XtWy[i] += wy;
          const rowOff = i * dim;
          for (let j = i; j < numSegments; j++) {
            if (mask[j] === 1) {
              XtWX[rowOff + j] += kw;
            }
          }
          XtWX[rowOff + numSegments] += kw;
        }
        XtWX[numSegments * dim + numSegments] += kw;
        XtWy[numSegments] += wy;
      }

      for (let i = 0; i < dim; i++) {
        for (let j = 0; j < i; j++) {
          XtWX[i * dim + j] = XtWX[j * dim + i];
        }
        if (i < numSegments) XtWX[i * dim + i] += 2.0;
      }

      const sol = solveLinearSystem(XtWX, XtWy, dim);
      const coefs = Array.from(sol.slice(0, numSegments));
      const pos = coefs
        .map((w, sid) => ({ sid, w }))
        .filter((item) => item.w > 0)
        .sort((a, b) => b.w - a.w);

      const selectedSet = new Set();
      if (pos.length > 0) {
        if (isFocal) {
          const sortedC = coefs.slice().sort((a, b) => a - b);
          const med = sortedC[Math.floor(sortedC.length / 2)];
          const absDev = coefs.map((v) => Math.abs(v - med)).sort((a, b) => a - b);
          const mad = 1.4826 * absDev[Math.floor(absDev.length / 2)];
          const thresh = Math.max(med + 2.0 * mad, 0.25 * pos[0].w);
          for (let i = 0; i < Math.min(10, pos.length); i++) {
            if (pos[i].w >= thresh) selectedSet.add(pos[i].sid);
          }
          if (selectedSet.size === 0) selectedSet.add(pos[0].sid);
        } else {
          const refCount = Math.min(3, pos.length);
          let refW = 0;
          for (let i = 0; i < refCount; i++) refW += pos[i].w;
          refW /= refCount;
          const totalPos = pos.reduce((acc, x) => acc + x.w, 0);
          let cum = 0;
          for (const item of pos) {
            if (item.w >= 0.20 * refW && cum < 0.80 * totalPos) {
              selectedSet.add(item.sid);
              cum += item.w;
            }
          }
          if (selectedSet.size === 0) selectedSet.add(pos[0].sid);
        }
      }

      // Render LIME mask with golden boundary contours
      const selMask = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) {
        if (selectedSet.has(labels[i])) selMask[i] = 1;
      }

      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      const imgOut = ctx.createImageData(W, H);

      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const idx = y * W + x;
          const p4 = idx * 4;
          const p3 = idx * 3;
          const isSel = selMask[idx] === 1;
          let isEdge = false;
          if (isSel) {
            if (
              (x > 0 && selMask[idx - 1] === 0) ||
              (x < W - 1 && selMask[idx + 1] === 0) ||
              (y > 0 && selMask[idx - W] === 0) ||
              (y < H - 1 && selMask[idx + W] === 0)
            ) {
              isEdge = true;
            }
          }
          if (isEdge) {
            imgOut.data[p4] = 255;
            imgOut.data[p4 + 1] = 220;
            imgOut.data[p4 + 2] = 40;
            imgOut.data[p4 + 3] = 255;
          } else if (isSel) {
            imgOut.data[p4] = prep.rgbUint8[p3];
            imgOut.data[p4 + 1] = prep.rgbUint8[p3 + 1];
            imgOut.data[p4 + 2] = prep.rgbUint8[p3 + 2];
            imgOut.data[p4 + 3] = 255;
          } else {
            imgOut.data[p4] = Math.round(prep.rgbUint8[p3] * 0.35);
            imgOut.data[p4 + 1] = Math.round(prep.rgbUint8[p3 + 1] * 0.35);
            imgOut.data[p4 + 2] = Math.round(prep.rgbUint8[p3 + 2] * 0.35);
            imgOut.data[p4 + 3] = 255;
          }
        }
      }
      ctx.putImageData(imgOut, 0, 0);

      return {
        predicted_class: className,
        lime_image: canvas.toDataURL("image/png"),
        superpixels_total: numSegments,
        superpixels_selected: selectedSet.size,
        coalitions: nPerturb,
        latency_ms: Math.round((performance.now() - t0) * 10) / 10,
      };
    }
  }

  global.TriFuseBrowserEngine = TriFuseBrowserEngine;
})(window);
