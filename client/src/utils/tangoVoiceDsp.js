export const TALKING_TOM_PITCH = 1.65;

export function getSharedAudioCtx() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!window.__tangoAudioCtx) {
    window.__tangoAudioCtx = new AudioCtx();
  }
  if (window.__tangoAudioCtx.state === "suspended") {
    window.__tangoAudioCtx.resume();
  }
  return window.__tangoAudioCtx;
}

function wsolaStretch(input, stretch, sampleRate) {
  const frame = 2 * Math.round((sampleRate * 0.03) / 2);
  const synHop = frame / 2;
  const anaHop = synHop / stretch;
  const seek = Math.round(sampleRate * 0.012);
  const outLen = Math.ceil(input.length * stretch) + frame * 2;
  const out = new Float32Array(outLen);
  const norm = new Float32Array(outLen);

  const win = new Float32Array(frame);
  for (let i = 0; i < frame; i++) {
    win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / frame);
  }

  let prevPos = 0;
  for (let n = 0; ; n++) {
    const outPos = n * synHop;
    if (outPos + frame >= outLen) break;
    const nominal = Math.round(n * anaHop);
    if (nominal >= input.length) break;

    let best = nominal;
    if (n > 0) {
      const target = prevPos + synHop;
      let bestScore = -Infinity;
      const lo = Math.max(0, nominal - seek);
      const hi = Math.min(input.length - frame - 1, nominal + seek);
      for (let cand = lo; cand <= hi; cand += 2) {
        let score = 0;
        for (let i = 0; i < synHop; i += 4) {
          const a = target + i < input.length ? input[target + i] : 0;
          score += a * input[cand + i];
        }
        if (score > bestScore) {
          bestScore = score;
          best = cand;
        }
      }
    }

    for (let i = 0; i < frame; i++) {
      const v = best + i < input.length ? input[best + i] : 0;
      out[outPos + i] += v * win[i];
      norm[outPos + i] += win[i];
    }
    prevPos = best;
  }

  for (let i = 0; i < outLen; i++) {
    if (norm[i] > 1e-3) out[i] /= norm[i];
  }
  return out;
}

export function pitchShiftBuffer(ctx, audioBuf, ratio = TALKING_TOM_PITCH) {
  const sr = audioBuf.sampleRate;
  const targetLen = audioBuf.length;
  const result = ctx.createBuffer(audioBuf.numberOfChannels, targetLen, sr);

  for (let ch = 0; ch < audioBuf.numberOfChannels; ch++) {
    const stretched = wsolaStretch(audioBuf.getChannelData(ch), ratio, sr);
    const dest = result.getChannelData(ch);
    for (let i = 0; i < targetLen; i++) {
      const pos = i * ratio;
      const i0 = Math.floor(pos);
      const frac = pos - i0;
      const a = stretched[i0] || 0;
      const b = stretched[i0 + 1] || 0;
      dest[i] = a + (b - a) * frac;
    }
  }
  return result;
}
