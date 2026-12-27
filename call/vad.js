// 하준이 목소리 감지기 — 소리 크기가 아니라 "사람 말소리"를 알아듣습니다 (선풍기·에어컨 소리에 안 속게).
// Silero VAD v5 (MIT License, © Silero Team, github.com/snakers4/silero-vad) 의 16kHz 모델을 라이브러리 없이 자바스크립트로 옮긴 것.
// 512샘플(32ms)을 넣으면 말소리일 확률(0~1)이 나옵니다. 가중치는 vad.bin (float16).
(function (root) {
  const SHAPES = [["stft", 258 * 256], ["w0", 128 * 129 * 3], ["b0", 128], ["w1", 64 * 128 * 3], ["b1", 64], ["w2", 64 * 64 * 3], ["b2", 64], ["w3", 128 * 64 * 3], ["b3", 128], ["ih", 512 * 128], ["hh", 512 * 128], ["bih", 512], ["bhh", 512], ["dw", 128], ["db", 1]];
  const f16 = (h) => { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; return e === 0 ? s * f * 5.960464477539063e-8 : e === 31 ? (f ? NaN : s * Infinity) : s * Math.pow(2, e - 15) * (1 + f / 1024); };
  class SileroVad {
    constructor(buf) {
      const u = new Uint16Array(buf); let o = 0; this.W = {};
      for (const [k, n] of SHAPES) { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = f16(u[o + i]); this.W[k] = a; o += n; }
      if (o !== u.length) throw new Error("vad.bin size " + u.length);
      this.reset();
    }
    reset() { this.h = new Float32Array(128); this.c = new Float32Array(128); this.ctx = new Float32Array(64); }
    static conv(x, cin, len, w, b, cout, stride) {   // kernel 3, padding 1, then ReLU. x: [cin][len]
      const n = Math.floor((len - 1) / stride) + 1, y = new Float32Array(cout * n);
      for (let o = 0; o < cout; o++) for (let t = 0; t < n; t++) {
        let s = b[o]; const c0 = t * stride - 1;
        for (let k = 0; k < 3; k++) { const p = c0 + k; if (p < 0 || p >= len) continue; let wi = o * cin * 3 + k, xi = p; for (let i = 0; i < cin; i++, wi += 3, xi += len) s += w[wi] * x[xi]; }
        y[o * n + t] = s > 0 ? s : 0;
      }
      return y;
    }
    // f32: exactly 512 samples at 16 kHz, -1..1
    run(f32) {
      const W = this.W, x = new Float32Array(640);
      x.set(this.ctx, 0); x.set(f32, 64); for (let i = 0; i < 64; i++) x[576 + i] = x[574 - i];   // reflect padding on the right
      this.ctx.set(f32.subarray(448, 512));
      const mag = new Float32Array(129 * 4), S = W.stft;
      for (let t = 0; t < 4; t++) { const off = t * 128; for (let k = 0; k < 129; k++) { let re = 0, im = 0; const a = k * 256, b = (k + 129) * 256; for (let i = 0; i < 256; i++) { const v = x[off + i]; re += S[a + i] * v; im += S[b + i] * v; } mag[k * 4 + t] = Math.sqrt(re * re + im * im); } }
      let y = SileroVad.conv(mag, 129, 4, W.w0, W.b0, 128, 1); y = SileroVad.conv(y, 128, 4, W.w1, W.b1, 64, 2); y = SileroVad.conv(y, 64, 2, W.w2, W.b2, 64, 2); y = SileroVad.conv(y, 64, 1, W.w3, W.b3, 128, 1);
      const g = new Float32Array(512), h = this.h, c = this.c;
      for (let r = 0; r < 512; r++) { let s = W.bih[r] + W.bhh[r]; const q = r * 128; for (let i = 0; i < 128; i++) s += W.ih[q + i] * y[i] + W.hh[q + i] * h[i]; g[r] = s; }
      const sg = (v) => 1 / (1 + Math.exp(-v)); let out = W.db[0];
      for (let i = 0; i < 128; i++) { const ig = sg(g[i]), fg = sg(g[128 + i]), cg = Math.tanh(g[256 + i]), og = sg(g[384 + i]); c[i] = fg * c[i] + ig * cg; h[i] = og * Math.tanh(c[i]); if (h[i] > 0) out += W.dw[i] * h[i]; }
      return sg(out);
    }
  }
  root.SileroVad = SileroVad;
})(typeof window !== "undefined" ? window : globalThis);
