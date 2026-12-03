import { useState } from "react"
import { Link } from "react-router"
import { Check } from "lucide-react"
import { drum, type DrumKind } from "@/audio/engine"
import { setPos, toggle, usePos } from "@/audio/playback"
import { OdeszaDrums } from "@/components/labs/odesza-drums"
import { Block, Caption } from "@/components/page"
import { PlayButton } from "@/components/play-button"
import { Button } from "@/components/ui/button"
import { refUrl } from "@/data/genre-guide"
import { setupSteps, TECHNIQUES } from "@/data/sound-howto"
import { usePref } from "@/lib/store"
import { cn } from "@/lib/utils"

const s16 = (bpm: number) => 60 / bpm / 4
/** Tiny, repeatable variation so taps sound played. */
const wob = (i: number) => 0.9 + 0.2 * (((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1)

/**
 * A lane is one part, one character per 16th:
 *   X accent · x tap · g ghost · f flam (grace note, then accent) · d diddle (two 32nds) · t triplet burst · - rest
 * On pitched lanes (tenors, bass drums) a digit picks the drum (1 = highest), played as an accent.
 */
interface Lane { name: string; kinds: DrumKind[]; notes: string; tunes?: number[] }

function playLane(c: BaseAudioContext, out: AudioNode, t0: number, s: number, l: Lane) {
  ;[...l.notes].forEach((ch, i) => {
    const t = t0 + i * s, v = wob(i)
    for (const kind of l.kinds) {
      if (ch === "-") continue
      if (/[1-9]/.test(ch)) drum(c, out, t, kind, 0.95 * v, l.tunes?.[+ch - 1] ?? 1)
      else if (ch === "X") drum(c, out, t, kind, 1)
      else if (ch === "x") drum(c, out, t, kind, 0.45 * v)
      else if (ch === "g") drum(c, out, t, kind, 0.2 * v)
      else if (ch === "f") { drum(c, out, t - 0.022, kind, 0.3 * v); drum(c, out, t, kind, 1) }
      else if (ch === "d") { drum(c, out, t, kind, 0.45 * v); drum(c, out, t + s / 2, kind, 0.42 * v) }
      else if (ch === "t") for (let k = 0; k < 3; k++) drum(c, out, t + (k * s) / 3, kind, (0.35 + k * 0.1) * v)
    }
  })
}

const TENOR = [1.75, 1.45, 1.2, 0.98], BASS = [1.45, 1.22, 1.0, 0.84, 0.7]
const SN = (notes: string): Lane => ({ name: "Snares", kinds: ["msnare"], notes })
const TN = (notes: string): Lane => ({ name: "Tenors", kinds: ["tom"], notes, tunes: TENOR })
const BD = (notes: string): Lane => ({ name: "Bass drums", kinds: ["bassdrum"], notes, tunes: BASS })
const CY = (notes: string): Lane => ({ name: "Cymbals", kinds: ["crash"], notes })

/** Play bars of lanes in a row and move the playhead along them. */
function playBars(id: string, bpm: number, bars: Lane[][], tail = 1) {
  const s = s16(bpm), len = bars.reduce((a, b) => a + Math.max(...b.map((l) => l.notes.length)), 0)
  toggle(id, len * s + tail, (c, out, t0) => {
    let t = t0
    for (const bar of bars) {
      for (const l of bar) playLane(c, out, t, s, l)
      t += Math.max(...bar.map((l) => l.notes.length)) * s
    }
    return len * s + tail
  }, (el) => setPos(el < 0 || el > len * s ? -1 : Math.floor(el / s)))
}

/** A lane drawn as cells: height for loudness, two marks for a diddle, a dot's height for which drum. */
function LaneRow({ lane, step, compact }: { lane: Lane; step: number; compact?: boolean }) {
  const pitched = !!lane.tunes, n = lane.tunes?.length ?? 1
  return (
    <div className={cn("grid min-w-0 items-center gap-2", lane.name && "grid-cols-[5.5rem_minmax(0,1fr)]")}>
      {lane.name && <span className="text-muted-foreground truncate text-xs">{lane.name}</span>}
      <div className="grid gap-px" style={{ gridTemplateColumns: `repeat(${lane.notes.length}, minmax(0, 1fr))` }}>
        {[...lane.notes].map((ch, i) => {
          const on = i === step
          return (
            <span key={i} aria-hidden="true"
              className={cn("relative flex items-end overflow-hidden", compact ? "h-6" : "h-8", i % 4 === 0 ? "bg-foreground/[0.09]" : "bg-foreground/[0.04]", on && "bg-[color-mix(in_oklab,var(--c,var(--foreground))_30%,transparent)]")}>
              {pitched && /[1-9]/.test(ch) ? (
                <span className="absolute inset-x-[18%] h-[3px] bg-foreground" style={{ top: `${12 + ((+ch - 1) / Math.max(1, n - 1)) * 70}%` }} />
              ) : ch === "X" || ch === "f" ? (
                <>
                  {ch === "f" && <span className="absolute bottom-0 left-0 h-[35%] w-[18%] bg-foreground/50" />}
                  <span className={cn("h-full bg-foreground", ch === "f" ? "ml-[24%] w-[76%]" : "w-full")} />
                </>
              ) : ch === "x" ? <span className="h-[55%] w-full bg-foreground/70" />
                : ch === "g" ? <span className="h-[28%] w-full bg-foreground/40" />
                : ch === "d" ? <span className="flex h-[55%] w-full gap-px"><span className="flex-1 bg-foreground/70" /><span className="flex-1 bg-foreground/70" /></span>
                : ch === "t" ? <span className="flex h-[45%] w-full gap-px"><span className="flex-1 bg-foreground/50" /><span className="flex-1 bg-foreground/60" /><span className="flex-1 bg-foreground/70" /></span>
                : null}
            </span>
          )
        })}
      </div>
    </div>
  )
}

function Legend() {
  const sw = "inline-block w-2.5 bg-foreground"
  return (
    <p className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="How to read the grids">
      <span className="inline-flex items-end gap-1.5"><i className={cn(sw, "h-3")} />Accent</span>
      <span className="inline-flex items-end gap-1.5"><i className={cn(sw, "h-2 opacity-70")} />Tap</span>
      <span className="inline-flex items-end gap-1.5"><i className={cn(sw, "h-1 opacity-40")} />Ghost</span>
      <span className="inline-flex items-end gap-1.5"><i className="inline-flex h-2 gap-px"><i className="w-1 bg-foreground/70" /><i className="w-1 bg-foreground/70" /></i>Diddle (two 32nds)</span>
      <span className="inline-flex items-center gap-1.5"><i className="inline-block h-[3px] w-2.5 bg-foreground" />Which drum: higher line, higher drum</span>
      <span>Each cell is a 16th; shaded columns are the beats.</span>
    </p>
  )
}

// ---------- The four sections ----------

const SECTIONS: { id: string; name: string; role: string; inTrack: string; lane: Lane }[] = [
  { id: "snares", name: "Snares", lane: SN("X-x-dxX-x-dxX-d-f-x-f-x-ddddX---"),
    role: "Tight, high snares that carry the rudiments: accents, taps, rolls and flams.",
    inTrack: "A dry marching snare sample with lots of velocity change. Layer two so it sounds like a section." },
  { id: "tenors", name: "Tenors", lane: TN("1-2-3-4-123443211-1-2-2-34341-4-"),
    role: "One player, four tuned drums. Melodic runs that sweep around them.",
    inTrack: "Four toms tuned high to low on four pads. A run down them is the classic pickup." },
  { id: "bass", name: "Bass drums", lane: BD("1---3---2-4-5---12345---54321---"),
    role: "Five players, one pitch each. Lines pass down the drums like a melody (a “split”).",
    inTrack: "Five tuned low drums. Double the kick for weight, or split a run into a drop." },
  { id: "cymbals", name: "Cymbals", lane: CY("X-------X-------X-----------X---"),
    role: "Crashes on big accents that mark the start of a phrase.",
    inTrack: "One crash on the first beat of a drop. Rare, so it stays an event." },
]

function SectionCard({ x }: { x: (typeof SECTIONS)[number] }) {
  const id = `dl-${x.id}`, step = usePos(id)
  return (
    <li className="flex flex-col gap-3 border-r border-b p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">{x.name}</h3>
        <PlayButton id={id} label="Hear it" onPlay={() => playBars(id, 116, [[x.lane]], 1)} />
      </div>
      <p className="text-sm text-pretty">{x.role}</p>
      <LaneRow lane={{ ...x.lane, name: "" }} step={step} compact />
      <p className="text-muted-foreground mt-auto text-sm text-pretty">{x.inTrack}</p>
    </li>
  )
}

const CADENCE: Lane[] = [SN("X-x-dxX-x-dxX-d-f-x-f-x-ddddX---"), TN("--------1-2-3-4-----------1234--"), BD("3-------3-----3-1---5-------12--"), CY("X-------------------------------")]

function Cadence() {
  const step = usePos("dl-cadence")
  return (
    <div className="space-y-3 border p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h3 className="font-semibold">All four together: a cadence</h3>
          <p className="text-muted-foreground text-sm">Snares lead, tenors answer, bass drums mark the accents, a cymbal starts the phrase.</p>
        </div>
        <PlayButton id="dl-cadence" label="Hear the cadence" onPlay={() => playBars("dl-cadence", 116, [CADENCE, CADENCE.map((l) => (l.name === "Cymbals" ? CY("-".repeat(32)) : l))], 1)} />
      </div>
      <div className="space-y-1.5">{CADENCE.map((l) => <LaneRow key={l.name} lane={l} step={step % 32} />)}</div>
    </div>
  )
}

// ---------- The drop ----------

const KICK: Lane = { name: "Kick", kinds: ["kick"], notes: "X-----X---X-----" }
const BACK: Lane = { name: "Snare + clap", kinds: ["snare", "clap"], notes: "--------X-------" }
const HAT = (notes: string): Lane => ({ name: "Hats", kinds: ["hat"], notes })
const DROP: Lane[][] = [
  [KICK, BACK, SN("g-g-gxg-X-gxg-g-"), HAT("x-x-x-x-x-x-x-x-"), BD("3-----3---3-----"), TN("----------------"), CY("X---------------")],
  [KICK, BACK, SN("g-gxg-x-X-g-ggdg"), HAT("x-x-x-x-x-xtx-tt"), BD("3-----3---3-----"), TN("----------------"), CY("----------------")],
  [KICK, BACK, SN("g-g-gxg-X-gxg-g-"), HAT("x-x-x-x-x-x-x-x-"), BD("3-----3---3-----"), TN("----------------"), CY("----------------")],
  [KICK, BACK, SN("g-g-x-g-X-ddtttt"), HAT("x-x-x-x-x-xtx-tt"), BD("3-----3---12345-"), TN("------------1234"), CY("----------------")],
]
const DROP_NOTES: [string, string][] = [
  ["The stack on beat 3", "Kick, clap, snare and a marching snare accent hit together. That's the half-time backbeat."],
  ["Taps in between", "Quiet marching-snare taps and diddles fill the gaps, so a trap beat feels like a drumline."],
  ["Weight under the kick", "A bass drum doubles every kick. It's felt more than heard."],
  ["The turnaround", "In bar 4, the bass drums split down all five drums and the tenors run down with them, into the next phrase."],
]

function Drop() {
  const playing = usePos("dl-drop"), [sel, setSel] = useState(0)
  const bar = playing >= 0 ? Math.min(3, Math.floor(playing / 16)) : sel
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <PlayButton id="dl-into" label="Roll into the drop" onPlay={() => toggle("dl-into", 4, intoDrop)} />
        <PlayButton id="dl-drop" label="Play the drop" primary onPlay={() => playBars("dl-drop", 140, [...DROP, [{ ...KICK, notes: "X" }, { ...CY("X") }]], 1)} />
        <span className="text-muted-foreground text-sm">140 BPM, half-time. Written for this app to show the technique.</span>
      </div>
      <div className="space-y-3 border p-5">
        <div role="tablist" aria-label="Bar" className="flex gap-5 border-b">
          {DROP.map((_, i) => (
            <button key={i} type="button" role="tab" aria-selected={bar === i} onClick={() => setSel(i)}
              className={cn("-mb-px border-b-2 pb-2 text-sm transition-[border-color] duration-150", bar === i ? "border-foreground font-medium" : "text-muted-foreground border-transparent hover:text-foreground")}>
              Bar {i + 1}{i === 3 ? ": turnaround" : ""}
            </button>
          ))}
        </div>
        <div className="space-y-1.5">{DROP[bar].map((l) => <LaneRow key={l.name} lane={l} step={playing >= 0 ? playing - bar * 16 : -1} />)}</div>
      </div>
      <ol className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        {DROP_NOTES.map(([t, d], i) => (
          <li key={t} className="space-y-1">
            <p className="text-sm font-semibold"><span className="text-muted-foreground tabular-nums">{i + 1}. </span>{t}</p>
            <p className="text-muted-foreground text-sm text-pretty">{d}</p>
          </li>
        ))}
      </ol>
      <p className="text-sm">The roll into the drop is a <Link className="underline" to="/labs/drums?tab=rudiments&rudiment=double">double stroke roll</Link> getting louder. Practise it on the Rudiments tab.</p>
    </div>
  )
}

/** The drumline playing into a drop: a snare roll that gets louder, tenors underneath, then the hit. */
const intoDrop = (c: BaseAudioContext, out: AudioNode, t0: number) => {
  const s = s16(140)
  for (let bar = 0; bar < 2; bar++) {
    const b = t0 + bar * 16 * s
    for (let i = 0; i < 16; i++) {
      const prog = (bar * 16 + i) / 32
      drum(c, out, b + i * s, "msnare", 0.2 + 0.7 * prog)
      drum(c, out, b + (i + 0.5) * s, "msnare", 0.17 + 0.65 * prog)
    }
    playLane(c, out, b, s, BD(bar ? "3---3---3-3-3333" : "3-------3-------"))
    if (bar) playLane(c, out, b, s, TN("--------12341234"))
  }
  const d = t0 + 32 * s
  drum(c, out, d, "kick", 1); drum(c, out, d, "crash", 1); drum(c, out, d, "msnare", 1); drum(c, out, d, "clap", 1)
  playLane(c, out, d, s, BD("1"))
  return 33 * s + 1.2
}

// ---------- Listening ----------

const LISTEN = [
  "When do the drums come in? Note the bar where the snare line starts.",
  "In the drop: only big accents, or quiet taps between them too?",
  "Is the backbeat on 2 and 4, or only on 3 (half-time)? Count it.",
  "Any runs from high drums to low at the end of a phrase?",
  "Is there a roll into the drop? Louder, faster, or both?",
  "How much room or hall can you hear around the snares?",
]

function Listening() {
  const [done, setDone] = usePref<Record<number, boolean>>("loyal-listen", {})
  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_16rem]">
      <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
        {LISTEN.map((q, i) => (
          <li key={q}>
            <label className="flex cursor-pointer items-start gap-3 py-1.5 text-sm text-pretty">
              <input type="checkbox" className="accent-foreground mt-0.5 size-4 shrink-0" checked={!!done[i]} onChange={(e) => setDone({ ...done, [i]: e.target.checked })} />
              <span className={cn(done[i] && "text-muted-foreground line-through")}>{q}</span>
            </label>
          </li>
        ))}
      </ul>
      <div className="space-y-2 text-sm">
        <a className="block underline" href={refUrl({ artist: "ODESZA", track: "Loyal", why: "" })} target="_blank" rel="noreferrer">Find “Loyal” on YouTube</a>
        <a className="block underline" href="https://www.youtube.com/results?search_query=ODESZA+Loyal+live+drumline" target="_blank" rel="noreferrer">Watch it live with the drumline</a>
        <p className="text-muted-foreground text-pretty">To write it down bar by bar, add it to your <Link className="text-foreground underline" to="/notebook">reference notebook</Link> and use Transcribe it.</p>
      </div>
    </div>
  )
}

// ---------- The build ----------

/** Pads as they sit on Push, top row first. */
const PADS: [string, string][][] = [
  [["Kick", "beat"], ["Snare", "beat"], ["Clap", "beat"], ["Hat", "beat"]],
  [["Accent", "snare"], ["Tap", "snare"], ["Rimshot", "snare"], ["Crash", "cym"]],
  [["Tenor 4", "tenor"], ["Tenor 3", "tenor"], ["Tenor 2", "tenor"], ["Tenor 1", "tenor"]],
  [["Bass 4", "bass"], ["Bass 3", "bass"], ["Bass 2", "bass"], ["Bass 1", "bass"]],
]
const PAD_TONE: Record<string, string> = { beat: "bg-foreground text-background", snare: "bg-foreground/60 text-background", cym: "bg-foreground/35", tenor: "bg-foreground/20", bass: "bg-foreground/10" }

function PadMap() {
  return (
    <figure className="space-y-2">
      <div className="grid w-full max-w-64 grid-cols-4 gap-1" role="img" aria-label="Drum Rack layout on Push's 16 pads: bottom row bass drums, low to high; then tenors, low to high; then snare accent, tap, rimshot and crash; kick, snare, clap and hat on top.">
        {PADS.map((row) => row.map(([name, k]) => (
          <span key={name} className={cn("grid aspect-square place-items-center p-1 text-center text-[11px] leading-tight", PAD_TONE[k])}>{name}</span>
        )))}
      </div>
      <figcaption className="text-muted-foreground max-w-64 text-xs">Push's 16 drum pads. Low drums at the bottom and left, so a run goes down as your hand moves left. A fifth bass drum goes on the next bank of pads.</figcaption>
    </figure>
  )
}

const STAGES: { title: string; lead: string; steps: string[]; visual?: "pads" | "drop" | "fx" }[] = [
  { title: "Set up", lead: "A MIDI track with an empty Drum Rack.", steps: setupSteps("drumrack") },
  { title: "Get the sounds", lead: "Marching snares, four tenors, three to five bass drums.", steps: [
    "Instrument option: Spitfire's free LABS plugin (downloaded through Splice) has a Drumline pack; Spitfire's paid Originals Drumline is the full version. Load it instead of the Drum Rack and play the sections from the keys.",
    "Or samples: search Splice or your sample folders for “marching snare”, “marching tenor” (or “quads”) and “marching bass drum”. Get an accent, a soft tap and a rimshot for the snare.",
    "No marching samples? Pick a short, tight snare from Live's browser and raise its Transpose 3–5 semitones. Tune toms up for tenors and down for bass drums the same way.",
  ] },
  { title: "Lay out the pads", lead: "One sound per pad, lowest drums at the bottom.", visual: "pads", steps: [
    "Drag each sample onto its own pad, following the layout here.",
    "Click each snare and tenor pad and shorten its Decay. A marching snare is dry, with no long ring.",
    "Name the pads (double-click the name) so the clip is readable later.",
  ] },
  { title: "The groove", lead: "A half-time beat for the drumline to sit on.", visual: "drop", steps: [
    "Make a 4-bar clip at about 140 BPM.",
    "Kick on beat 1 plus a couple of syncopated hits. Snare and clap together on beat 3 only: that's half-time.",
    "Put a marching snare accent on beat 3 too, so the drumline and the beat hit together.",
  ] },
  { title: "The snare line", lead: "Quiet taps between the accents, then a roll.", steps: [
    "Fill the gaps with marching snare taps at low velocity (20–45). Make a few of them diddles: two 32nds.",
    "Leave the 16th just before the backbeat empty, so the accent lands clean.",
    "Add one flam: a soft grace note about 20 ms before an accent. Turn the grid off (Cmd+4) to place it.",
    "On the last bar, add a roll of 32nds getting louder. On Push: hold Repeat, choose 1/32, press the snare pad harder as you go.",
  ] },
  { title: "Tenors and bass drums", lead: "Weight under the kick, runs into each phrase.", steps: [
    "Double every kick with the middle bass drum, for weight.",
    "In the last two beats of bar 4, split a run down all five bass drums, one per 16th.",
    "Run the tenors high to low over the same beats, landing on the next downbeat.",
    "One crash on the first beat of the drop. Nowhere else.",
  ] },
  { title: "Make it feel played", lead: "No two taps the same.", steps: [
    "Drag a few snare velocities up or down, or add a Velocity MIDI effect before the Drum Rack and raise its Random a little.",
    "Duplicate the snare pad's chain and nudge the copy's notes a few milliseconds late. Two snares a hair apart sound like a section.",
  ] },
  { title: "Mix it", lead: "Crack, grit and a big room.", visual: "fx", steps: [
    "Select the drumline chains in the chain list and press Cmd+G, so they share effects.",
    "EQ Eight on that group: a small boost around 4–5 kHz for crack, and cut below 150 Hz on snares and tenors.",
    "Saturator, Drive about 4 dB, for grit.",
    "Hybrid Reverb, a room or hall: Decay about 1.2 s, Dry/Wet about 20%. A little room makes it sound huge, not programmed.",
    "Glue Compressor on the whole Drum Rack: Ratio 4, Attack 3 ms, 3–4 dB of reduction, so the drumline and beat move together.",
  ] },
]

const FX_CHAIN = ["EQ Eight", "Saturator", "Hybrid Reverb", "Glue Compressor"]

function Build() {
  const [stage, setStage] = usePref<number>("drumline-stage", 0)
  const [done, setDone] = usePref<Record<number, boolean>>("drumline-done", {})
  const st = STAGES[Math.min(stage, STAGES.length - 1)], i = STAGES.indexOf(st)
  const effects = TECHNIQUES.find((t) => t.id === "effects")!
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 md:grid-cols-[13rem_minmax(0,1fr)]">
      <nav aria-label="Build stages" className="min-w-0">
        <ol className="flex gap-1 overflow-x-auto pb-2 md:flex-col md:overflow-visible md:pb-0">
          {STAGES.map((x, k) => (
            <li key={x.title} className="shrink-0">
              <button type="button" onClick={() => setStage(k)} aria-current={k === i ? "step" : undefined}
                className={cn("flex w-full items-center gap-3 px-2 py-2 text-left text-sm transition-[background-color] duration-150", k === i ? "bg-foreground text-background" : "hover:bg-muted")}>
                <span className={cn("grid size-6 shrink-0 place-items-center border text-xs tabular-nums", k === i ? "border-background" : "border-foreground/30")}>
                  {done[k] ? <Check className="size-3.5" aria-label="Done" /> : k + 1}
                </span>
                <span className="whitespace-nowrap md:whitespace-normal">{x.title}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <section aria-labelledby="stage-h" className="min-w-0 space-y-5">
        <div>
          <p className="text-muted-foreground text-sm tabular-nums">Stage {i + 1} of {STAGES.length}</p>
          <h3 id="stage-h" className="text-xl font-medium">{st.title}</h3>
          <p className="text-muted-foreground">{st.lead}</p>
        </div>
        <div className={cn("grid gap-8", st.visual === "pads" && "lg:grid-cols-[minmax(0,1fr)_16rem]")}>
          <ol className="space-y-3">
            {st.steps.map((t, k) => (
              <li key={k} className="grid max-w-prose grid-cols-[1.75rem_minmax(0,1fr)] gap-2 text-sm">
                <span className="text-muted-foreground font-semibold tabular-nums">{k + 1}</span>
                <span className="text-pretty">{t}</span>
              </li>
            ))}
          </ol>
          {st.visual === "pads" && <PadMap />}
          {st.visual === "drop" && (
            <div className="space-y-1.5 border p-4">
              <p className="text-muted-foreground pb-1 text-xs">What bar 1 looks like when you're done with this stage</p>
              {[KICK, BACK, { ...SN("--------X-------"), name: "Marching snare" }].map((l) => <LaneRow key={l.name} lane={l} step={-1} compact />)}
            </div>
          )}
          {st.visual === "fx" && (
            <div className="space-y-3">
              <ol className="flex flex-wrap items-center gap-2 text-sm" aria-label="Effects order">
                <li className="border px-3 py-1.5">Drumline group</li>
                {FX_CHAIN.map((fx) => <li key={fx} className="flex items-center gap-2"><span aria-hidden="true" className="text-muted-foreground">→</span><span className="border px-3 py-1.5">{fx}</span></li>)}
              </ol>
              <details className="text-sm">
                <summary className="cursor-pointer hover:underline">How to add an effect</summary>
                <ol className="mt-2 max-w-prose list-decimal space-y-1.5 pl-5">{effects.steps.map((x) => <li key={x}>{x}</li>)}</ol>
              </details>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t pt-4">
          <Button variant="outline" size="sm" disabled={i === 0} onClick={() => setStage(i - 1)}>Back</Button>
          <Button size="sm" onClick={() => { setDone({ ...done, [i]: true }); if (i < STAGES.length - 1) setStage(i + 1) }}>
            {i < STAGES.length - 1 ? "Done, next stage" : "Done"}
          </Button>
          {done[i] && <span className="text-muted-foreground inline-flex items-center gap-1 text-sm"><Check className="size-4" />Done</span>}
        </div>
      </section>
    </div>
  )
}

// ---------- The page ----------

const TIMELINE: [string, string][] = [
  ["2015", "First played live at Coachella, as an experiment in a heavier track. USC's drumline opens that set."],
  ["2015–18", "Reworked on tour for about three years; the drumline becomes a full part of the show."],
  ["2018", "Released. Brass intro, heavy trap drop, played at festivals with the drumline."],
]

export function DrumlineStudy() {
  return (
    <div className="space-y-16">
      <section className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-4">
          <h2 className="text-heading font-medium">Drumline beats</h2>
          <p className="text-lead max-w-xl text-pretty">Marching snares, tenors and bass drums over electronic beats: a big part of ODESZA's sound, on record and on stage.</p>
          <p className="text-muted-foreground max-w-xl text-sm text-pretty">Harrison Mills does most of their drum programming, and both of them play toms on stage. ODESZA haven't published how “Loyal”'s drums were programmed, so this tab teaches the technique, not a transcription.</p>
        </div>
        <ol className="relative space-y-5 border-l pl-6" aria-label="“Loyal”, from live experiment to release">
          {TIMELINE.map(([y, t]) => (
            <li key={y} className="relative">
              <span aria-hidden="true" className="bg-foreground absolute top-1.5 -left-[1.6rem] size-2" />
              <p className="text-sm font-semibold tabular-nums">{y}</p>
              <p className="text-muted-foreground text-sm text-pretty">{t}</p>
            </li>
          ))}
        </ol>
      </section>

      <Block title="The four sections" description="Each has a job. Play one and watch its part move.">
        <div className="space-y-5">
          <ul className="grid border-t border-l md:grid-cols-2">{SECTIONS.map((x) => <SectionCard key={x.id} x={x} />)}</ul>
          <Cadence />
          <Legend />
        </div>
      </Block>

      <Block title="A drumline in a drop" description="The same sections over a half-time trap beat, the kind of drop “Loyal” turns into.">
        <Drop />
      </Block>

      <Block title="Listen to “Loyal” like a producer" description="On good headphones, with one question at a time. Tick them off as you go.">
        <Listening />
      </Block>

      <Block title="Build it in Live" description="Eight stages, from an empty track to a mixed drumline drop. Play after every step.">
        <Build />
      </Block>

      <Block title="Four ODESZA-style drum moves" description="Smaller moves this style uses, each built from a rudiment.">
        <OdeszaDrums />
      </Block>

      <Caption>
        Sources: <a className="underline" href="https://thelineofbestfit.com/news/latest-news/odesza-new-track-loyal-explaining-it-took-on-a-life-of-its-own-over-years" target="_blank" rel="noreferrer">The Line of Best Fit</a> and <a className="underline" href="https://themusic.com.au/features/odesza-finally-release-their-cult-live-show-favourite-loyal/TQDzQUBDQkU/13-09-18" target="_blank" rel="noreferrer">The Music</a> on “Loyal”; <a className="underline" href="https://www.rollingstone.com/music/music-features/odesza-on-their-cinematic-percussive-live-show-205483/" target="_blank" rel="noreferrer">Rolling Stone</a> and <a className="underline" href="https://www.cltampa.com/music/interview-before-orlando-show-odeszas-harrison-mills-details-new-live-production-more-12188091" target="_blank" rel="noreferrer">Creative Loafing</a> on the drumline; <a className="underline" href="https://today.usc.edu/usc-drumline-plays-coachella-with-odesza" target="_blank" rel="noreferrer">USC News</a> on Coachella 2015; <a className="underline" href="https://www.musicradar.com/news/odesza-interview" target="_blank" rel="noreferrer">MusicRadar</a> on who does the drums; <a className="underline" href="https://labs.spitfireaudio.com/packs/drumline" target="_blank" rel="noreferrer">Spitfire LABS Drumline</a> and <a className="underline" href="https://www.spitfireaudio.com/products/originals-drumline" target="_blank" rel="noreferrer">Originals Drumline</a>.
      </Caption>
    </div>
  )
}
