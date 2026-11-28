/**
 * Notes in one stem with Basic Pitch (no stem split: the file already is one part),
 * plus a tempo estimate and waveform overview from the usual analysis.
 */
import * as ort from "onnxruntime-web/wasm"
import { analyzeSamples } from "./audio-analysis-core"
import { activations, decodeNotes, halfRate, type MNote } from "./melody-core"

export type NotesMsg =
  | { type: "progress"; p: number }
  | { type: "done"; notes: MNote[]; tempo: number; tempoAlt: number[]; peaks: number[]; duration: number }
  | { type: "error"; error: string }

const post = (m: NotesMsg) => self.postMessage(m)

self.onmessage = async (e: MessageEvent<{ x: Float32Array }>) => {
  try {
    const x = e.data.x
    const a = analyzeSamples(halfRate(x), 11025)
    const buf = await (await fetch(new URL("/models/basic-pitch.onnx", self.location.origin))).arrayBuffer()
    const bp = await ort.InferenceSession.create(buf, { executionProviders: ["wasm"] })
    const run = async (w: Float32Array) => {
      const r = await bp.run({ [bp.inputNames[0]]: new ort.Tensor("float32", w, [1, w.length, 1]) })
      return { note: r["StatefulPartitionedCall:1"].data as Float32Array, onset: r["StatefulPartitionedCall:2"].data as Float32Array }
    }
    const A = await activations(x, run, (p) => post({ type: "progress", p: p * 0.92 }))
    // A little more sensitive than Basic Pitch’s defaults: quiet notes can be hidden afterwards.
    const notes = decodeNotes(A, { onset: 0.4, frame: 0.27, minFrames: 6 })
    post({ type: "done", notes, tempo: a.tempo, tempoAlt: a.tempoAlt, peaks: a.peaks, duration: a.duration })
  } catch (err) {
    post({ type: "error", error: err instanceof Error ? err.message : String(err) })
  }
}
