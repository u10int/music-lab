import { useRef, useState } from "react"
import { Play } from "lucide-react"
import { stop, toggle } from "@/audio/playback"
import { fxChain, voice, type Patch } from "@/audio/patch"
import { Caption } from "@/components/page"
import { PlayButton } from "@/components/play-button"
import { TabSwitch } from "@/components/seg"
import { Button } from "@/components/ui/button"
import { WeakSpots } from "@/components/labs/ear-training"
import { weightedPick } from "@/lib/adaptive"
import { recordEar, update, useProgress, usePref } from "@/lib/store"
import { cn } from "@/lib/utils"

type Mode = "synth-knob" | "synth-fx"
const MODES: [Mode, string][] = [["synth-knob", "Which knob moved?"], ["synth-fx", "Which effect?"]]
const HELP: Record<Mode, string> = {
  "synth-knob": "A short phrase plays twice: A, then B with one control changed. Name the control. Listen for tone (brighter, darker, ringing), shape (how notes start and end) and movement.",
  "synth-fx": "The phrase plays dry, then through one effect. Name the effect: listen for space and echoes, width and wobble, grit, or movement in volume or tone.",
}

/** What changed, how to hear it, and where it is on Live’s synths. */
const KNOBS: { key: string; hear: string; live: string; apply: (p: Patch) => void }[] = [
  { key: "Brighter (cutoff up)", hear: "More top end, more buzz: the filter opened.", live: "Drift: Filter Freq. Wavetable: Filter 1 Frequency.", apply: (p) => { p.filter.cutoff *= 3.5 } },
  { key: "Darker (cutoff down)", hear: "Duller and further away: the filter closed.", live: "Drift: Filter Freq. Wavetable: Filter 1 Frequency.", apply: (p) => { p.filter.cutoff /= 3.5 } },
  { key: "Resonance up", hear: "A whistling, ringing peak at the cutoff.", live: "Drift: Filter Res. Wavetable: Filter 1 Res.", apply: (p) => { p.filter.q = 12; p.level = (p.level ?? 0.2) * 0.6 } },
  { key: "Slower attack", hear: "Notes fade in instead of starting at once.", live: "Drift: Envelope 1 Attack. Wavetable: Envelope 1 (Amp) Attack.", apply: (p) => { p.amp.a = 0.22 } },
  { key: "Shorter decay", hear: "Notes die away quickly, like a pluck.", live: "Drift: Envelope 1 Decay and Sustain. Wavetable: Amp envelope Decay and Sustain.", apply: (p) => { p.amp.d = 0.12; p.amp.s = 0; p.amp.r = 0.08 } },
  { key: "Wider detune", hear: "Wider, chorused, slightly out of tune with itself.", live: "Drift: Osc 2 Detune. Wavetable: Unison Amount.", apply: (p) => { p.layers[0].voices = 3; p.layers[0].detune = 28 } },
  { key: "More drive", hear: "Grittier and denser, harmonics added.", live: "Wavetable: Filter 1 Drive. On any synth, a Saturator or Roar after it.", apply: (p) => { p.drive = 0.75 } },
  { key: "Vibrato added", hear: "The pitch wobbles up and down.", live: "Drift: LFO to pitch in the Mod Matrix. Wavetable: LFO dragged onto the oscillator pitch.", apply: (p) => { p.lfo = { target: "pitch", rate: 6, depth: 35 } } },
]

/** Effects, built from Web Audio nodes so they’re heard on a dry phrase. */
const FX: { key: string; hear: string; live: string }[] = [
  { key: "Reverb", hear: "A wash of space behind each note that fades slowly.", live: "Reverb or Hybrid Reverb." },
  { key: "Delay", hear: "Distinct repeats of each note, in time.", live: "Delay or Echo." },
  { key: "Chorus", hear: "Wider and shimmering, as if several players doubled it.", live: "Chorus-Ensemble." },
  { key: "Distortion", hear: "Grit and fuzz; quiet parts get louder.", live: "Saturator, Overdrive or Roar." },
  { key: "Bitcrush", hear: "Lo-fi, digital, crunchy and slightly metallic.", live: "Redux." },
  { key: "Filter sweep", hear: "The tone opens and closes over time.", live: "Auto Filter with its LFO." },
  { key: "Tremolo", hear: "The volume pulses up and down.", live: "Auto Pan-Tremolo (Tremolo mode)." },
]

const BASES: Patch[] = [
  { layers: [{ wave: "sawtooth" }], filter: { cutoff: 1400, q: 1 }, amp: { a: 0.01, d: 0.4, s: 0.6, r: 0.15 }, level: 0.16 },
  { layers: [{ wave: "square" }], filter: { cutoff: 1800, q: 1 }, amp: { a: 0.01, d: 0.3, s: 0.7, r: 0.12 }, level: 0.12 },
  { layers: [{ wave: "sawtooth" }, { wave: "square", oct: -1, level: 0.5 }], filter: { cutoff: 1100, q: 1 }, amp: { a: 0.01, d: 0.5, s: 0.5, r: 0.2 }, level: 0.13 },
]
const MELODIES = [[0, 3, 7, 10], [0, 7, 5, 3], [0, 2, 3, 7], [7, 5, 3, 0]]
const clone = (p: Patch): Patch => JSON.parse(JSON.stringify(p))
const rnd = (n: number) => Math.floor(Math.random() * n)

interface Q { a: number; base: number; root: number; mel: number }

/** One phrase: four notes, half a second each. Returns its length. */
function phrase(c: BaseAudioContext, out: AudioNode, t: number, p: Patch, root: number, mel: number[]) {
  mel.forEach((iv, k) => voice(c, out, t + k * 0.5, root + iv, 0.42, p, 120))
  return 2.3
}

/** An effect on its own little chain, fed by the phrase. */
function effect(c: AudioContext, out: AudioNode, name: string, t: number, len: number): AudioNode {
  const input = c.createGain()
  const dry = c.createGain()
  input.connect(dry)
  dry.connect(out)
  const add = (n: AudioNode, g = 1) => { const w = c.createGain(); w.gain.value = g; n.connect(w); w.connect(out) }
  const lfo = (rate: number, depth: number, target: AudioParam) => {
    const o = c.createOscillator(), g = c.createGain()
    o.frequency.value = rate; g.gain.value = depth
    o.connect(g); g.connect(target); o.start(t); o.stop(t + len)
  }
  if (name === "Reverb" || name === "Delay") {
    const ch = fxChain(c, out)
    input.connect(ch.input)
    ch.set(name === "Reverb" ? { reverb: 0.55 } : { delay: { beats: 0.75, fb: 0.45, wet: 0.5 } }, 120)
    dry.gain.value = 0 // fxChain carries the dry signal too
  } else if (name === "Chorus") {
    for (const [d, r] of [[0.018, 0.6], [0.026, 0.83]]) {
      const dl = c.createDelay(0.1)
      dl.delayTime.value = d
      lfo(r, 0.004, dl.delayTime)
      input.connect(dl)
      add(dl, 0.7)
    }
  } else if (name === "Distortion" || name === "Bitcrush") {
    const ws = c.createWaveShaper(), n = 2048, curve = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1
      curve[i] = name === "Distortion" ? Math.tanh(x * 9) / Math.tanh(9) : Math.round(x * 6) / 6
    }
    ws.curve = curve
    input.connect(ws)
    dry.gain.value = 0
    add(ws, name === "Distortion" ? 0.45 : 0.8)
  } else if (name === "Filter sweep") {
    const f = c.createBiquadFilter()
    f.type = "lowpass"; f.Q.value = 4; f.frequency.value = 1500
    lfo(0.9, 1300, f.frequency)
    input.connect(f)
    dry.gain.value = 0
    add(f, 1.1)
  } else if (name === "Tremolo") {
    const g = c.createGain()
    g.gain.value = 0.55
    lfo(7, 0.45, g.gain)
    input.connect(g)
    dry.gain.value = 0
    add(g, 1.2)
  }
  return input
}

/** Synth ear training: hear what one control or one effect does. */
export function SoundEar() {
  const progress = useProgress()
  const [mode, setMode] = useState<Mode>("synth-knob")
  const [focus, setFocus] = usePref("sound-ear-focus", true)
  const [q, setQ] = useState<Q | null>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const list = mode === "synth-knob" ? KNOBS : FX
  const sc = progress.ear[mode] ?? { right: 0, total: 0 }

  const play = (question = q, which: "both" | "a" | "b" = "both") => {
    if (!question) return
    toggle("sound-ear", 6, (c, bus, t) => {
      const base = BASES[question.base], mel = MELODIES[question.mel]
      const a = clone(base), b = clone(base)
      if (mode === "synth-knob") KNOBS[question.a].apply(b)
      let at = t
      if (which !== "b") at += phrase(c, bus, at, a, question.root, mel) + 0.35
      if (which !== "a") {
        const out = mode === "synth-fx" ? effect(c, bus, FX[question.a].key, at, 4) : bus
        at += phrase(c, out, at, b, question.root, mel)
      }
      return at - t + (mode === "synth-fx" ? 1.6 : 0.3)
    })
  }
  const next = () => {
    stop()
    const keys = list.map((x) => x.key)
    const nq = { a: weightedPick(progress.earDetail?.[mode], keys, focus), base: rnd(BASES.length), root: 50 + rnd(10), mel: rnd(MELODIES.length) }
    setQ(nq); setPicked(null); play(nq)
  }
  const answer = (i: number) => {
    if (!q || picked !== null) return
    setPicked(i)
    update((d) => recordEar(d, mode, list[q.a].key, i === q.a))
    requestAnimationFrame(() => nextRef.current?.focus())
  }

  return (
    <div className="space-y-4">
      <TabSwitch label="Quiz type" value={mode} onChange={(m) => { stop(); setMode(m); setQ(null); setPicked(null) }} options={MODES} />
      <Caption>{HELP[mode]}</Caption>
      <WeakSpots detail={progress.earDetail?.[mode]} focus={focus} setFocus={setFocus} id="sound-ear-focus" />
      <div className="flex flex-wrap items-center gap-2">
        {q ? <PlayButton id="sound-ear" label="Play A then B" onPlay={() => play()} /> : <Button onClick={next}><Play className="size-3.5 fill-current" />Start</Button>}
        {q && <Button variant="outline" size="sm" onClick={() => play(q, "a")}>A only</Button>}
        {q && <Button variant="outline" size="sm" onClick={() => play(q, "b")}>B only</Button>}
        {q && picked !== null && <Button ref={nextRef} onClick={next}>Next question</Button>}
        <span className="text-muted-foreground text-sm tabular-nums">{sc.total ? `${sc.right} of ${sc.total} right` : "No answers yet"}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {list.map((o, i) => {
          const st = q && picked !== null ? (i === q.a ? "correct" : i === picked ? "wrong" : "") : ""
          return (
            <Button key={o.key} variant="outline" disabled={!q || picked !== null} onClick={() => answer(i)}
              className={cn("h-auto min-h-9 whitespace-normal py-2 disabled:opacity-100", st === "correct" && "border-transparent bg-[var(--s3)] text-[var(--on-accent)]", st === "wrong" && "border-destructive text-destructive line-through", !st && picked !== null && "opacity-50")}>
              {o.key}
              {st === "correct" && <span className="sr-only"> (answer)</span>}
              {st === "wrong" && <span className="sr-only"> (your pick)</span>}
            </Button>
          )
        })}
      </div>
      <div role="status">
        {q && picked !== null && (
          <div className={cn("animate-[fade-in_200ms_ease-out] space-y-2 border-t-2 pt-3", picked === q.a ? "border-[var(--s3)]" : "border-destructive")}>
            <p className="text-sm"><span className="mr-2 text-lg font-medium">{picked === q.a ? "Right." : "Not quite."}</span>{picked === q.a ? `It was ${list[q.a].key.toLowerCase()}.` : `You picked ${list[picked].key.toLowerCase()}; it was ${list[q.a].key.toLowerCase()}.`}</p>
            <p className="text-sm">{list[q.a].hear}</p>
            <p className="text-muted-foreground text-sm">In Live: {list[q.a].live}</p>
          </div>
        )}
      </div>
    </div>
  )
}
