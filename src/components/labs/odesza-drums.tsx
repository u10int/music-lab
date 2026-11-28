import { Link } from "react-router"
import { drum } from "@/audio/engine"
import { toggle } from "@/audio/playback"
import { Caption } from "@/components/page"
import { PlayButton } from "@/components/play-button"
import { Button } from "@/components/ui/button"
import { setPref } from "@/lib/store"

type Sched = (c: BaseAudioContext, out: AudioNode, t0: number) => number
const at16 = (bpm: number) => 60 / bpm / 4
/** A little randomness in level so ghost notes sound played. */
const human = (v: number, i: number) => v * (0.85 + 0.3 * ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) / 2)

/** Two bars of a drumline groove: ghost single strokes all over the snare, a five stroke pickup into each half-time backbeat. */
const march: Sched = (c, out, t0) => {
  const s = at16(108)
  for (let bar = 0; bar < 2; bar++) {
    const b = t0 + bar * 16 * s
    for (const k of [0, 10]) drum(c, out, b + k * s, "kick", 0.95)
    drum(c, out, b + 8 * s, "snare", 1); drum(c, out, b + 8 * s, "clap", 0.7)
    for (let i = 0; i < 16; i++) if (![6, 7, 8].includes(i)) drum(c, out, b + i * s, "snare", human(i % 4 === 2 ? 0.26 : 0.16, bar * 16 + i))
    // Five stroke roll: two doubles as 32nds on steps 7–8, landing on the backbeat.
    for (let k = 0; k < 4; k++) drum(c, out, b + (6 + k * 0.5) * s, "snare", 0.2 + k * 0.03)
    for (let i = 1; i < 16; i += 2) drum(c, out, b + i * s, "shaker", 0.35)
  }
  return 32 * s + 0.4
}

/** A bar of groove, then a six stroke roll down the toms that lands on the next downbeat. */
const tomFill: Sched = (c, out, t0) => {
  const s = at16(108)
  for (const k of [0, 6, 10]) drum(c, out, t0 + k * s, "kick", 0.95)
  drum(c, out, t0 + 8 * s, "clap", 0.9)
  for (let i = 0; i < 16; i += 2) drum(c, out, t0 + i * s, "hat", 0.4)
  for (let bar = 1; bar < 2; bar++) {
    const b = t0 + 16 * s
    for (const k of [0, 6]) drum(c, out, b + k * s, "kick", 0.95)
    drum(c, out, b + 4 * s, "clap", 0.9)
    // R> LL RR L> twice from beat 3, toms high to low.
    const seq: [number, number, number][] = [[8, 1, 1.5], [9, 0.35, 1.3], [9.5, 0.35, 1.3], [10, 0.35, 1.1], [10.5, 0.35, 1.1], [11, 1, 1], [12, 1, 0.95], [13, 0.35, 0.85], [13.5, 0.35, 0.85], [14, 0.35, 0.75], [14.5, 0.35, 0.75], [15, 1, 0.65]]
    for (const [step, v, tune] of seq) drum(c, out, b + step * s, "tom", v, tune)
  }
  drum(c, out, t0 + 32 * s, "kick", 1); drum(c, out, t0 + 32 * s, "ohat", 0.9); drum(c, out, t0 + 32 * s, "clap", 0.9)
  return 33 * s + 0.4
}

/** A clap layered with a snare: once together, once as a flam. */
const clapFlam = (gap: number): Sched => (c, out, t0) => {
  const s = at16(100)
  for (let bar = 0; bar < 2; bar++) {
    const b = t0 + bar * 16 * s
    for (const k of [0, 7, 10]) drum(c, out, b + k * s, "kick", 0.95)
    for (const k of [4, 12]) { drum(c, out, b + k * s, "snare", 0.55); drum(c, out, b + k * s + gap, "clap", 0.95) }
    for (let i = 2; i < 16; i += 4) drum(c, out, b + i * s, "hat", 0.3)
  }
  return 32 * s + 0.4
}

/** Four bars of single strokes getting faster and louder, into the drop. */
const build: Sched = (c, out, t0) => {
  const s = at16(110)
  for (let bar = 0; bar < 4; bar++) {
    const b = t0 + bar * 16 * s, every = bar === 0 ? 4 : bar === 1 ? 2 : bar === 2 ? 1 : 0.5
    for (let k = 0; k < 4; k++) drum(c, out, b + k * 4 * s, "kick", 0.8)
    for (let x = 0; x < 16; x += every) {
      const prog = (bar * 16 + x) / 64
      drum(c, out, b + x * s, "snare", 0.2 + 0.8 * prog * prog)
    }
  }
  drum(c, out, t0 + 64 * s, "kick", 1); drum(c, out, t0 + 64 * s, "ohat", 1); drum(c, out, t0 + 64 * s, "clap", 1)
  return 65 * s + 0.4
}

const MOVES: { id: string; title: string; rudiments: [string, string][]; text: string; play: [string, Sched][]; pattern?: [string, string] }[] = [
  {
    id: "march", title: "The drumline snare", rudiments: [["single", "Single stroke roll"], ["five", "Five stroke roll"]],
    text: "Quiet ghost notes fill every 16th around one huge backbeat, with a five stroke burst leading into it. The trick is the gap in volume: taps barely there, the backbeat as loud as it gets. This is accent and tap control, the first thing rudiments teach.",
    play: [["Hear it", march]], pattern: ["odz-march", "Marching snare anthem"],
  },
  {
    id: "toms", title: "Tom pickups into the next bar", rudiments: [["six", "Six stroke roll"], ["ppd", "Paradiddle-diddle"]],
    text: "The last two beats of a phrase roll down the toms from high to low and land on the downbeat. A six stroke roll fits exactly: accent, four soft strokes, accent, twice. Layer two or three tom pitches and add a short room reverb for size.",
    play: [["Hear it", tomFill]], pattern: ["odz-toms", "Tribal toms"],
  },
  {
    id: "flam", title: "Wide, layered claps", rudiments: [["flam", "Flam"], ["flamtap", "Flam tap"]],
    text: "Layer a clap over a snare and nudge the clap 10–30 ms late: that gap is a flam, and it’s why stacked claps sound wide instead of louder. Compare the two below. In Live, nudge the clap with the clip’s Nudge or a Delay device on its Drum Rack chain.",
    play: [["Together", clapFlam(0)], ["As a flam (20 ms)", clapFlam(0.02)]], pattern: ["odz-clap", "Kick and layered clap"],
  },
  {
    id: "build", title: "The snare build", rudiments: [["single", "Single stroke roll"], ["double", "Double stroke roll"]],
    text: "Single strokes doubling in speed every bar (quarters, 8ths, 16ths, 32nds) while the volume climbs, into the drop. Drawing a rising velocity ramp is what makes it sound like a drummer rather than a retrigger.",
    play: [["Hear it", build]],
  },
]

export function OdeszaDrums() {
  const pick = (id: string) => {
    setPref("rudiment", id)
    document.getElementById("rudiments")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" })
  }
  return (
    <div className="space-y-6">
      <ul className="grid border-t border-l lg:grid-cols-2">
        {MOVES.map((m) => (
          <li key={m.id} className="flex flex-col gap-3 border-r border-b p-4">
            <h3 className="font-semibold">{m.title}</h3>
            <p className="text-sm text-pretty">{m.text}</p>
            <p className="text-muted-foreground text-sm">
              Rudiment{m.rudiments.length > 1 ? "s" : ""}:{" "}
              {m.rudiments.map(([id, name], i) => <span key={id}>{i > 0 && ", "}<button type="button" onClick={() => pick(id)} className="text-foreground underline underline-offset-2">{name}</button></span>)}
            </p>
            <div className="mt-auto flex flex-wrap gap-2">
              {m.play.map(([label, fn]) => <PlayButton key={label} id={`odz-move-${m.id}-${label}`} label={label} onPlay={() => toggle(`odz-move-${m.id}-${label}`, 4, fn)} />)}
              {m.pattern && <Button variant="ghost" size="sm" asChild><Link to={`/labs/sequencer?pattern=${m.pattern[0]}`}>Open “{m.pattern[1]}” in the sequencer</Link></Button>}
            </div>
          </li>
        ))}
      </ul>
      <Caption>
        Why these: ODESZA describe themselves as drum-driven. Harrison Mills does most of the drum programming, both of them play toms on stage, and they tour with a six-piece drumline. These four moves are common ways that drumline sound gets into productions in this style, not a transcription of particular tracks.{" "}
        Sources: <a className="underline" href="https://www.cltampa.com/music/interview-before-orlando-show-odeszas-harrison-mills-details-new-live-production-more-12188091" target="_blank" rel="noreferrer">Creative Loafing</a>, <a className="underline" href="https://www.rollingstone.com/music/music-features/odesza-on-their-cinematic-percussive-live-show-205483/" target="_blank" rel="noreferrer">Rolling Stone</a>, <a className="underline" href="https://www.musicradar.com/news/odesza-interview" target="_blank" rel="noreferrer">MusicRadar</a>; rudiment names from the <a className="underline" href="https://pas.org/wp-content/uploads/2024/04/pas-rudiments.pdf" target="_blank" rel="noreferrer">Percussive Arts Society’s 40 rudiments</a>.
      </Caption>
    </div>
  )
}

