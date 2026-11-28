/**
 * Loudness as streaming services measure it: ITU-R BS.1770-4 K-weighted loudness
 * (integrated, momentary and short-term, with its gating), EBU Tech 3342 loudness
 * range, and true peak from 4× oversampling. Pure functions, so they run in a worker.
 */

export interface Loudness {
  /** Integrated loudness, LUFS. */
  integrated: number
  /** Highest momentary (400 ms) and short-term (3 s) loudness, LUFS. */
  maxMomentary: number
  maxShort: number
  /** Loudness range, LU. */
  range: number
  /** True peak, dBTP, and plain sample peak, dBFS. */
  truePeak: number
  samplePeak: number
  /** Short-term loudness every 0.5 s, for the chart (LUFS, −Infinity where silent). */
  curve: number[]
  duration: number
}

type Biquad = { b0: number; b1: number; b2: number; a1: number; a2: number }

/** The two K-weighting stages (a high shelf for the head, then a high-pass), for any sample rate. */
function kWeighting(fs: number): [Biquad, Biquad] {
  let f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196
  let K = Math.tan((Math.PI * f0) / fs)
  const Vh = Math.pow(10, G / 20), Vb = Math.pow(Vh, 0.4996667741545416)
  let a0 = 1 + K / Q + K * K
  const shelf = { b0: (Vh + (Vb * K) / Q + K * K) / a0, b1: (2 * (K * K - Vh)) / a0, b2: (Vh - (Vb * K) / Q + K * K) / a0, a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0 }
  f0 = 38.13547087602444; Q = 0.5003270373238773
  K = Math.tan((Math.PI * f0) / fs)
  a0 = 1 + K / Q + K * K
  const hp = { b0: 1, b1: -2, b2: 1, a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0 }
  return [shelf, hp]
}

function run(x: Float32Array, f: Biquad) {
  const y = new Float32Array(x.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) {
    const v = f.b0 * x[i] + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v
  }
  return y
}

const lufs = (ms: number) => (ms > 0 ? -0.691 + 10 * Math.log10(ms) : -Infinity)

/** Mean square of K-weighted audio (summed over channels) in windows of `win` s every `hop` s. */
function blocks(sq: Float64Array, fs: number, win: number, hop: number) {
  const w = Math.round(win * fs), h = Math.round(hop * fs), out: number[] = []
  if (sq.length < w) { let s = 0; for (let i = 0; i < sq.length; i++) s += sq[i]; return [sq.length ? s / w : 0] }
  let s = 0
  for (let i = 0; i < w; i++) s += sq[i]
  for (let start = 0; ; start += h) {
    out.push(s / w)
    const next = start + h
    if (next + w > sq.length) break
    for (let i = start; i < next; i++) s -= sq[i]
    for (let i = start + w; i < next + w; i++) s += sq[i]
  }
  return out
}

/** Integrated loudness: the mean of 400 ms blocks above −70 LUFS, then of those within 10 LU of that. */
function gated(ms: number[], rel: number) {
  const abs = ms.filter((m) => lufs(m) > -70)
  if (!abs.length) return { level: -Infinity, kept: [] as number[] }
  const mean = abs.reduce((a, b) => a + b, 0) / abs.length
  const kept = abs.filter((m) => lufs(m) > lufs(mean) - rel)
  return { level: kept.length ? lufs(kept.reduce((a, b) => a + b, 0) / kept.length) : -Infinity, kept }
}

/** 4× oversampled peak: each in-between point from a 12-tap windowed-sinc interpolator, as BS.1770 suggests. */
function truePeak(x: Float32Array) {
  const P = 4, H = 6 // 12 taps: 6 samples either side
  const taps: Float64Array[] = []
  for (let p = 1; p < P; p++) {
    const d = p / P, row = new Float64Array(2 * H)
    for (let m = -H + 1; m <= H; m++) {
      const t = d - m, u = (t + H) / (2 * H) // 0..1 across the window
      const win = 0.42 - 0.5 * Math.cos(2 * Math.PI * u) + 0.08 * Math.cos(4 * Math.PI * u)
      row[m + H - 1] = (Math.sin(Math.PI * t) / (Math.PI * t)) * win
    }
    taps.push(row)
  }
  let peak = 0
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i])
    if (a > peak) peak = a
    if (i < H || i + H >= x.length) continue
    for (const row of taps) {
      let s = 0
      for (let m = -H + 1; m <= H; m++) s += x[i + m] * row[m + H - 1]
      const v = Math.abs(s)
      if (v > peak) peak = v
    }
  }
  return peak
}

export function measure(channels: Float32Array[], fs: number): Loudness {
  const [shelf, hp] = kWeighting(fs)
  const n = channels[0].length
  const sq = new Float64Array(n)
  let sp = 0
  for (const ch of channels) {
    const k = run(run(ch, shelf), hp)
    for (let i = 0; i < n; i++) sq[i] += k[i] * k[i]
    for (let i = 0; i < n; i++) { const a = Math.abs(ch[i]); if (a > sp) sp = a }
  }
  const mom = blocks(sq, fs, 0.4, 0.1)
  const short = blocks(sq, fs, 3, 0.1)
  const integrated = gated(mom, 10).level
  // Loudness range: short-term values above −70 LUFS and within 20 LU of their mean; the spread from the 10th to the 95th percentile.
  const st = gated(short, 20).kept.map(lufs).sort((a, b) => a - b)
  const range = st.length > 1 ? st[Math.floor(0.95 * (st.length - 1))] - st[Math.floor(0.1 * (st.length - 1))] : 0
  const tp = Math.max(...channels.map(truePeak))
  return {
    integrated,
    maxMomentary: Math.max(...mom.map(lufs)),
    maxShort: Math.max(...short.map(lufs)),
    range,
    truePeak: 20 * Math.log10(Math.max(tp, 1e-9)),
    samplePeak: 20 * Math.log10(Math.max(sp, 1e-9)),
    curve: short.filter((_, i) => i % 5 === 0).map(lufs),
    duration: n / fs,
  }
}
