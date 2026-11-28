import { useEffect, useRef, useState } from "react"
import { Check, Eye, RotateCcw } from "lucide-react"
import { audio, playNote, tone } from "@/audio/engine"
import { setPos, toggle } from "@/audio/playback"
import { Caption } from "@/components/page"
import { PlayButton } from "@/components/play-button"
import { Seg } from "@/components/seg"
import { Button } from "@/components/ui/button"
import { onNote, useMidi } from "@/midi/midi"
import type { BarChord } from "@/lib/transcribe-core"
import { cn } from "@/lib/utils"
import { NOTE } from "./parts-model"
import { usePlayhead } from "./parts-play"

type What = "bass" | "chords"
type Answer = { root: number; minor: boolean }
interface Win { bass: { step: number; len: number; midi: number }[]; chords: { chord: BarChord | null }[] }

/** The bass note that sounds for most of each bar, as a pitch class, or null. */
function bassPerBar(w: Win, bars: number) {
  return Array.from({ length: bars }, (_, b) => {
    const lo = b * 16, hi = lo + 16, time = new Map<number, number>()
    for (const n of w.bass) {
      const t = Math.min(hi, n.step + n.len) - Math.max(lo, n.step)
      if (t > 0) time.set(n.midi % 12, (time.get(n.midi % 12) ?? 0) + t)
    }
    let best: number | null = null, bt = 0
    for (const [pc, t] of time) if (t > bt) { best = pc; bt = t }
    return best
  })
}

/** The major or minor triad in a set of pitch classes, in any inversion. */
function triadOf(notes: number[]): Answer | null {
  const pcs = new Set(notes.map((n) => n % 12))
  const low = Math.min(...notes) % 12
  const found: Answer[] = []
  for (const r of pcs) for (const minor of [false, true]) if (pcs.has((r + (minor ? 3 : 4)) % 12) && pcs.has((r + 7) % 12)) found.push({ root: r, minor })
  return found.find((f) => f.root === low) ?? found[0] ?? null
}

const label = (a: Answer | null, what: What) => (a ? NOTE[a.root] + (what === "chords" && a.minor ? "m" : "") : "?")

/**
 * Transcribe the bass or chords of these bars by ear, then compare with the analysis.
 * Answers come from the on-screen notes or from Push or a keyboard.
 */
export function TranscribeParts({ w, bars, firstInSec, barTime, step, keyRoot, minor, pid, getAudio }: {
  w: Win; bars: number; firstInSec: number; barTime: (b: number) => number; step: number; keyRoot: number; minor: boolean; pid: string; getAudio: () => Promise<Blob>
}) {
  const [what, setWhat] = useState<What>("bass")
  const [answers, setAnswers] = useState<{ what: What; list: (Answer | null)[] }>({ what: "bass", list: [] })
  const list = answers.what === what ? answers.list : []
  const [sel, setSel] = useState(0)
  const [checked, setChecked] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [minorPick, setMinorPick] = useState(minor)
  const [loading, setLoading] = useState(false)
  const bufRef = useRef<AudioBuffer | null>(null)
  const { status } = useMidi()

  const truth: (Answer | null)[] = what === "bass"
    ? bassPerBar(w, bars).map((pc) => (pc === null ? null : { root: pc, minor: false }))
    : w.chords.slice(0, bars).map((c) => (c.chord ? { root: c.chord.root, minor: c.chord.minor } : null))
  const open = truth.map((t, i) => (t ? i : -1)).filter((i) => i >= 0)
  const right = (i: number) => !!truth[i] && !!list[i] && truth[i]!.root === list[i]!.root && (what === "bass" || truth[i]!.minor === list[i]!.minor)
  const score = open.filter(right).length

  const setAnswer = (i: number, a: Answer) => {
    setAnswers((s) => { const l = s.what === what ? [...s.list] : []; l[i] = a; return { what, list: l } })
    setChecked(false)
    setRevealed(false)
    const next = open.find((j) => j > i)
    if (next !== undefined) setSel(next)
  }
  const hear = (a: Answer) => {
    if (what === "bass") playNote(36 + a.root, { wave: "sawtooth", cutoff: 600, level: 0.3 }, 0.5)
    else for (const iv of [0, a.minor ? 3 : 4, 7]) playNote(48 + a.root + iv, { level: 0.16 }, 0.6)
  }
  const pick = (root: number) => {
    const a = { root, minor: what === "chords" && minorPick }
    hear(a)
    setAnswer(sel, a)
  }

  // Push or a keyboard: the lowest note is the bass; a chord is read from notes played together.
  const live = useRef({ sel, what, setAnswer })
  useEffect(() => { live.current = { sel, what, setAnswer } })
  useEffect(() => {
    let notes: number[] = [], timer = 0
    return onNote((n) => {
      if (live.current.what === "bass") { live.current.setAnswer(live.current.sel, { root: n % 12, minor: false }); return }
      notes.push(n)
      clearTimeout(timer)
      timer = window.setTimeout(() => {
        const t = triadOf(notes)
        notes = []
        if (t) live.current.setAnswer(live.current.sel, t)
      }, 120)
    })
  }, [])

  /* ---------- Playback ---------- */
  const id = `${pid}-tx`
  const { what: playingWhat, step: pos } = usePlayhead(id)
  const original = async (mine: boolean, only?: number) => {
    const key = `${id}-${mine ? "mine" : "orig"}${only !== undefined ? `-${only}` : ""}`
    if (!bufRef.current) {
      setLoading(true)
      try { const c = audio(); if (c) bufRef.current = await c.decodeAudioData(await (await getAudio()).arrayBuffer()) } finally { setLoading(false) }
    }
    const buf = bufRef.current
    if (!buf) return
    const first = only ?? 0, count = only !== undefined ? 1 : bars, barSec = 16 * step
    toggle(key, count * barSec + 0.3, (c, bus, t0) => {
      const src = c.createBufferSource(), g = c.createGain()
      src.buffer = buf
      g.gain.value = mine ? 0.55 : 0.9
      src.connect(g); g.connect(bus)
      src.start(t0, Math.max(0, barTime(first)), count * barSec)
      if (mine) for (let b = first; b < first + count; b++) {
        const a = list[b]
        if (!a) continue
        const at = t0 + (b - first) * barSec
        if (what === "bass") for (const h of [0, 8]) tone(c, bus, at + h * step, 36 + a.root + 12, 8 * step * 0.9, { wave: "sawtooth", cutoff: 600, q: 2, level: 0.2, env: { a: 0.005, d: 0.2, s: 0.7, r: 0.05 } })
        else for (const iv of [0, a.minor ? 3 : 4, 7]) tone(c, bus, at, 52 + a.root + iv, barSec * 0.95, { wave: "triangle", cutoff: 2400, level: 0.07, env: { a: 0.02, d: 0.6, s: 0.6, r: 0.3 } })
      }
    }, (el) => setPos(el < 0 ? -1 : Math.floor(((el / step) + first * 16) * 4) / 4))
  }
  const nowBar = pos >= 0 && playingWhat ? Math.floor(pos / 16) : -1

  const filled = open.filter((i) => list[i]).length
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Seg label="Transcribe" value={what} onChange={(v) => { setWhat(v); setChecked(false); setRevealed(false); setSel(0) }} options={[["bass", "Bass notes"], ["chords", "Chords"]]} />
        {what === "chords" && <Seg label="Chord type" value={minorPick ? "min" : "maj"} onChange={(v) => setMinorPick(v === "min")} options={[["maj", "Major"], ["min", "Minor"]]} />}
      </div>
      <Caption>
        {what === "bass" ? "Name the bass note that sounds for most of each bar." : "Name the chord in each bar."} Play the original as often as you like, pick a bar, then pick the {what === "bass" ? "note" : "chord"}
        {status === "ready" ? what === "bass" ? ", or play it on Push: the note you play is your answer" : ", or play the chord on Push in any inversion" : ""}. It’s in {NOTE[keyRoot]} {minor ? "minor" : "major"}.
      </Caption>

      <div className="flex flex-wrap gap-2">
        <PlayButton id={`${id}-orig`} label={loading ? "Loading…" : "Play original"} primary onPlay={() => original(false)} />
        <PlayButton id={`${id}-orig-${sel}`} label={`Play bar ${firstInSec + sel}`} onPlay={() => original(false, sel)} />
        <PlayButton id={`${id}-mine`} label="Play with my answers" onPlay={() => original(true)} />
      </div>

      <ol className="grid grid-cols-4 gap-1.5 sm:grid-cols-8" aria-label="Your answers, one per bar">
        {Array.from({ length: bars }, (_, i) => {
          const t = truth[i], a = list[i] ?? null, ok = right(i)
          return (
            <li key={i}>
              <button
                type="button"
                disabled={!t}
                onClick={() => setSel(i)}
                aria-pressed={i === sel}
                aria-label={`Bar ${firstInSec + i}: ${t ? (a ? label(a, what) : "no answer yet") : "nothing to name"}${checked && t ? (ok ? ", right" : `, it was ${label(t, what)}`) : ""}`}
                className={cn(
                  "grid w-full gap-0.5 border px-2 py-2 text-left transition-[scale,background-color] duration-150 enabled:active:scale-[0.96] disabled:opacity-50",
                  i === sel ? "border-foreground" : "border-border",
                  nowBar === i && "bg-accent",
                  checked && t && (ok ? "bg-[color-mix(in_oklab,var(--s3)_22%,var(--card))]" : "bg-[color-mix(in_oklab,var(--destructive)_14%,var(--card))]"),
                )}
              >
                <span className="text-muted-foreground text-xs tabular-nums">Bar {firstInSec + i}</span>
                <b className="text-lg">{t ? label(a, what) : "–"}</b>
                {checked && t && <span className="text-xs">{ok ? "Right" : `Was ${label(t, what)}`}</span>}
              </button>
            </li>
          )
        })}
      </ol>

      <div className="grid grid-cols-6 gap-1 sm:grid-cols-12" role="group" aria-label={`Answer for bar ${firstInSec + sel}`}>
        {NOTE.map((n, pc) => {
          const inKey = (minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).includes((pc - keyRoot + 12) % 12)
          return (
            <button key={n} type="button" onClick={() => pick(pc)}
              className={cn("border py-2.5 text-sm transition-[scale,background-color] duration-150 hover:bg-accent active:scale-[0.96]", inKey ? "border-pad-edge bg-card font-medium" : "border-border bg-pad-empty text-muted-foreground")}>
              {n}{what === "chords" && minorPick ? "m" : ""}
            </button>
          )
        })}
      </div>
      <Caption>Darker notes are outside the key: possible, but less likely.</Caption>

      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" disabled={!filled} onClick={() => setChecked(true)}><Check />Check</Button>
        <Button variant="ghost" size="sm" onClick={() => { setAnswers({ what, list: truth }); setChecked(false); setRevealed(true) }}><Eye />Show the answers</Button>
        <Button variant="ghost" size="sm" disabled={!filled} onClick={() => { setAnswers({ what, list: [] }); setChecked(false); setRevealed(false); setSel(open[0] ?? 0) }}><RotateCcw />Start over</Button>
        <p className="text-sm font-medium tabular-nums" role="status">{checked ? `${score} of ${open.length} right` : revealed ? "Answers shown. Play them with the original to hear them fit." : ""}</p>
      </div>
      <Caption>The answers come from the analysis, which can be wrong too: if you’re sure, trust your ear and check with “Play with my answers”.</Caption>
    </div>
  )
}
