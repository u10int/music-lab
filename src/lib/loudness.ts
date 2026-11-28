import type { Loudness } from "./loudness-core"
import type { LoudnessMsg } from "./loudness.worker"

const FS = 48000

/** Measure a file’s loudness: decoded as stereo at 48 kHz, measured in a worker. */
export async function measureFile(file: Blob): Promise<Loudness> {
  const buf = await file.arrayBuffer()
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ctx = new Ctx()
  let channels: Float32Array[]
  try {
    const a = await ctx.decodeAudioData(buf)
    const off = new OfflineAudioContext(Math.min(2, a.numberOfChannels), Math.ceil(a.duration * FS), FS)
    const src = off.createBufferSource()
    src.buffer = a
    src.connect(off.destination)
    src.start()
    const out = await off.startRendering()
    channels = Array.from({ length: out.numberOfChannels }, (_, i) => out.getChannelData(i))
  } catch {
    throw new Error("This browser can’t read that file. Try a WAV, AIFF, MP3 or FLAC.")
  } finally {
    void ctx.close()
  }
  const worker = new Worker(new URL("./loudness.worker.ts", import.meta.url), { type: "module" })
  return new Promise((resolve, reject) => {
    worker.onmessage = (e: MessageEvent<LoudnessMsg>) => { worker.terminate(); if (e.data.ok) resolve(e.data.result); else reject(new Error(e.data.error)) }
    worker.onerror = (e) => { worker.terminate(); reject(new Error(e.message || "The measurement stopped.")) }
    worker.postMessage({ channels, fs: FS }, channels.map((c) => c.buffer))
  })
}

/**
 * How each service plays a track back. Sources: Spotify for Artists’ loudness
 * normalization article, and iZotope’s platform comparison (July 2025).
 * `raises`: whether it turns quieter tracks up (only as far as peaks allow).
 */
export const PLATFORMS: { name: string; target: number | null; raises: boolean; note?: string }[] = [
  { name: "Spotify", target: -14, raises: true, note: "Normal setting; listeners can pick −11 (Loud) or −19 (Quiet)." },
  { name: "Apple Music", target: -16, raises: true },
  { name: "YouTube", target: -14, raises: false },
  { name: "Amazon Music", target: -14, raises: false },
  { name: "Tidal", target: -14, raises: false },
  { name: "Deezer", target: -15, raises: false },
  { name: "SoundCloud", target: null, raises: false, note: "No normalization: it plays as loud as you made it." },
]

/** The gain a service applies, in dB: down to its level, or up only as far as 1 dB of true-peak headroom allows. */
export function playbackGain(l: Loudness, target: number | null, raises: boolean) {
  if (target === null || !Number.isFinite(l.integrated)) return 0
  const d = target - l.integrated
  if (d <= 0) return d
  return raises ? Math.max(0, Math.min(d, -1 - l.truePeak)) : 0
}
