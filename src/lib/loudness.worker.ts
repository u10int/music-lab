import { measure, type Loudness } from "./loudness-core"

export type LoudnessMsg = { ok: true; result: Loudness } | { ok: false; error: string }

self.onmessage = (e: MessageEvent<{ channels: Float32Array[]; fs: number }>) => {
  try {
    self.postMessage({ ok: true, result: measure(e.data.channels, e.data.fs) } satisfies LoudnessMsg)
  } catch (err) {
    self.postMessage({ ok: false, error: err instanceof Error ? err.message : String(err) } satisfies LoudnessMsg)
  }
}
