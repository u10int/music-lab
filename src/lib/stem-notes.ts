import { monophonic, type MNote } from "./melody-core"
import { TICKS_PER_16TH, type MidiTrack } from "./midi-file"
import type { NotesMsg } from "./notes.worker"

/* ---------- Running the analysis ---------- */

const SR = 22050

async function decodeMono(file: Blob) {
  const buf = await file.arrayBuffer()
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ctx = new Ctx()
  try {
    const audio = await ctx.decodeAudioData(buf)
    const off = new OfflineAudioContext(1, Math.ceil(audio.duration * SR), SR)
    const src = off.createBufferSource()
    src.buffer = audio
    src.connect(off.destination)
    src.start()
    return (await off.startRendering()).getChannelData(0)
  } catch {
    throw new Error("This browser can’t read that file. Try a WAV, AIFF, MP3 or FLAC.")
  } finally {
    void ctx.close()
  }
}

export type StemResult = Extract<NotesMsg, { type: "done" }>

/** Every note in a stem, with a tempo estimate and a waveform overview. */
export async function analyzeStem(file: Blob, onProgress: (p: number) => void): Promise<StemResult> {
  const x = await decodeMono(file)
  const worker = new Worker(new URL("./notes.worker.ts", import.meta.url), { type: "module" })
  return new Promise((resolve, reject) => {
    worker.onmessage = (e: MessageEvent<NotesMsg>) => {
      const m = e.data
      if (m.type === "progress") return onProgress(m.p)
      worker.terminate()
      if (m.type === "done") resolve(m)
      else reject(new Error(m.error))
    }
    worker.onerror = (e) => { worker.terminate(); reject(new Error(e.message || "The analysis stopped.")) }
    worker.postMessage({ x }, [x.buffer])
  })
}

/* ---------- The last stem, kept in this browser ---------- */

const DB = "music-lab-stem-analyzer", STORE = "files"
function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}
export async function saveStem(file: Blob) {
  try {
    const db = await idb()
    await new Promise<void>((res, rej) => { const t = db.transaction(STORE, "readwrite"); t.objectStore(STORE).put(file, "last"); t.oncomplete = () => res(); t.onerror = () => rej(t.error) })
  } catch { /* private mode or no room: the notes are still kept */ }
}
export async function loadStem(): Promise<Blob | null> {
  try {
    const db = await idb()
    return await new Promise((res, rej) => { const r = db.transaction(STORE, "readonly").objectStore(STORE).get("last"); r.onsuccess = () => res((r.result as Blob) ?? null); r.onerror = () => rej(r.error) })
  } catch { return null }
}

/* ---------- Notes on Live’s grid ---------- */

/** A note on the grid: start and length in 16ths from bar 1 of the Live set (fractional unless snapped). */
export interface GNote { step: number; len: number; midi: number; vel: number }

/**
 * Notes from the file’s timeline onto Live’s: the export starts at `startBar`, so time 0
 * is that bar’s downbeat. Snapping rounds starts and ends to the nearest 16th.
 */
export function onGrid(notes: MNote[], bpm: number, startBar: number, snap: boolean): GNote[] {
  const step = 60 / bpm / 4, base = (startBar - 1) * 16
  return notes.map(([ms, dur, midi, vel]) => {
    let s = ms / 1000 / step, l = dur / 1000 / step
    if (snap) { const e = Math.round(s + l); s = Math.round(s); l = Math.max(1, e - s) }
    return { step: base + s, len: l, midi, vel }
  })
}

/** All notes, or one line (the strongest note at a time) for bass, leads and vocals. */
export function shape(notes: MNote[], mode: "all" | "line", minVel: number): MNote[] {
  const loud = notes.filter((n) => n[3] >= minVel)
  return mode === "line" ? monophonic(loud, minVel, 60, 30) : loud
}

/* ---------- What the notes add up to ---------- */

const NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"]
// Krumhansl–Kessler key profiles.
const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
const MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]

/** How long each pitch class sounds, in 16ths. */
export function pitchTime(notes: GNote[]) {
  const t = new Array(12).fill(0)
  for (const n of notes) t[n.midi % 12] += n.len
  return t
}

/** The likely key from how long each pitch class sounds, with how clearly it wins. */
export function likelyKey(pt: number[]) {
  const total = pt.reduce((a, b) => a + b, 0)
  if (total <= 0) return null
  const corr = (p: number[], r: number) => {
    const xs = pt.map((_, i) => pt[(i + r) % 12]), mx = xs.reduce((a, b) => a + b, 0) / 12, mp = p.reduce((a, b) => a + b, 0) / 12
    let num = 0, dx = 0, dp = 0
    for (let i = 0; i < 12; i++) { num += (xs[i] - mx) * (p[i] - mp); dx += (xs[i] - mx) ** 2; dp += (p[i] - mp) ** 2 }
    return num / Math.sqrt(dx * dp || 1)
  }
  const all = [...Array(12).keys()].flatMap((r) => [{ root: r, minor: false, r: corr(MAJ, r) }, { root: r, minor: true, r: corr(MIN, r) }]).sort((a, b) => b.r - a.r)
  return { ...all[0], name: `${NAMES[all[0].root]} ${all[0].minor ? "minor" : "major"}`, next: all.slice(1, 3).map((k) => `${NAMES[k.root]} ${k.minor ? "minor" : "major"}`), clear: all[0].r - all[1].r > 0.08 }
}

const CHORDS: [string, number[]][] = [
  ["", [0, 4, 7]], ["m", [0, 3, 7]], ["dim", [0, 3, 6]], ["aug", [0, 4, 8]], ["sus2", [0, 2, 7]], ["sus4", [0, 5, 7]],
  ["7", [0, 4, 7, 10]], ["maj7", [0, 4, 7, 11]], ["m7", [0, 3, 7, 10]], ["m7♭5", [0, 3, 6, 10]], ["add9", [0, 2, 4, 7]], ["m9", [0, 2, 3, 7, 10]], ["6", [0, 4, 7, 9]], ["m6", [0, 3, 7, 9]],
  ["5", [0, 7]],
]

/** Name the chord in a set of pitch classes (weights = how long each sounds), with the lowest note as a slash bass. */
export function nameChord(weights: number[], lowest: number | null): string | null {
  const present = weights.map((w, i) => [w, i] as const).filter(([w]) => w > 0)
  if (present.length < 2) return null
  const total = weights.reduce((a, b) => a + b, 0)
  let best: { name: string; score: number; root: number } | null = null
  for (let root = 0; root < 12; root++) for (const [suffix, ivs] of CHORDS) {
    const tones = ivs.map((i) => (root + i) % 12)
    const covered = tones.reduce((a, t) => a + weights[t], 0) / total
    const missing = tones.filter((t) => weights[t] === 0).length
    // Fit the notes, miss as few chord tones as possible, prefer simpler chords and the bass as root.
    const score = covered - missing * 0.35 - (ivs.length - 3) * 0.04 + (lowest === root ? 0.08 : 0) - (suffix === "5" ? 0.12 : 0)
    if (!best || score > best.score) best = { name: NAMES[root] + suffix, score, root }
  }
  if (!best || best.score < 0.55) return null
  return lowest !== null && lowest !== best.root && weights[lowest] > 0 ? `${best.name}/${NAMES[lowest]}` : best.name
}

/** Chords beat by beat (joined where they repeat), for notes in 16ths from `lo` to `hi`. */
export function chordsByBeat(notes: GNote[], lo: number, hi: number) {
  const out: { step: number; len: number; name: string }[] = []
  for (let b = lo; b < hi; b += 4) {
    const w = new Array(12).fill(0)
    let low: number | null = null, lowMidi = 999
    // Chords are what’s held: short notes (a melody on top) only count when nothing longer is sounding.
    const here = notes.filter((n) => Math.min(b + 4, n.step + n.len) > Math.max(b, n.step))
    const held = here.filter((n) => n.len >= 3)
    for (const n of held.length >= 2 ? held : here) {
      const s = Math.max(b, n.step), e = Math.min(b + 4, n.step + n.len)
      w[n.midi % 12] += e - s
      if (n.midi < lowMidi) { lowMidi = n.midi; low = n.midi % 12 }
    }
    const name = nameChord(w, low)
    const last = out[out.length - 1]
    if (name && last && last.name === name && last.step + last.len === b) last.len += 4
    else if (name) out.push({ step: b, len: 4, name })
  }
  return out
}

/** Notes between two steps as a MIDI clip starting at tick 0. */
export function clipTrack(notes: GNote[], lo: number, hi: number, name: string): MidiTrack {
  return {
    name,
    notes: notes.filter((n) => n.step >= lo && n.step < hi).map((n) => ({
      tick: Math.round((n.step - lo) * TICKS_PER_16TH), note: n.midi,
      velocity: Math.max(20, Math.min(127, Math.round(30 + n.vel * 0.95))),
      duration: Math.max(4, Math.round(Math.min(n.len, hi - n.step) * TICKS_PER_16TH) - 2), channel: 0,
    })),
    length: (hi - lo) * TICKS_PER_16TH,
  }
}
