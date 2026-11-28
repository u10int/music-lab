import { useState } from "react"
import { drum, tone } from "@/audio/engine"
import { toggle } from "@/audio/playback"
import { useKey } from "@/components/key-picker"
import { Caption, SECTION_TITLE } from "@/components/page"
import { PlayButton } from "@/components/play-button"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { FREQ, SCALES } from "@/data/labs"
import { fmtHz, fmtS } from "@/lib/theory"
import { cn } from "@/lib/utils"

const fx = (f: number) => (Math.log(f / 20) / Math.log(1000)) * 100

const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12)
/** Live’s note names: middle C (MIDI 60) is C3. */
const liveNote = (m: number) => ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"][m % 12] + (Math.floor(m / 12) - 2)

/**
 * Where each part sits, on one log axis read two ways: frequency (Hz) and the
 * note whose fundamental is at that frequency, in Live’s names. The light band is
 * where the part’s energy lives; the dark band is where its notes are written.
 */
export function FrequencyMap() {
  const ticks = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]
  const cs = [24, 36, 48, 60, 72, 84, 96, 108] // C0 to C7 in Live’s names
  const [open, setOpen] = useState<string | null>(null)
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] gap-3 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]" aria-hidden="true">
        <span className="text-muted-foreground text-xs">Notes (Live)</span>
        <div className="relative h-4">
          {cs.map((m) => <span key={m} className="text-muted-foreground absolute -translate-x-1/2 text-[11px] tabular-nums" style={{ left: `${fx(mtof(m))}%` }}>{liveNote(m)}</span>)}
        </div>
      </div>
      <ul className="grid gap-1.5" aria-label="Where each part sits">
        {FREQ.map((r) => {
          const label = `${r.name}: energy ${r.hz.map(([a, b]) => fmtHz(a) + " to " + fmtHz(b)).join(" and ")}${r.notes ? `; notes from ${liveNote(r.notes[0])} to ${liveNote(r.notes[1])}` : ""}`
          return (
            <li key={r.name}>
              <button type="button" onClick={() => setOpen(open === r.name ? null : r.name)} aria-expanded={open === r.name} aria-label={label}
                className="grid w-full grid-cols-[minmax(0,8rem)_minmax(0,1fr)] items-center gap-3 text-left text-sm sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]">
                <span className="truncate">{r.name}</span>
                <span className="relative block h-5 bg-muted">
                  {r.hz.map(([a, b]) => <span key={a} className="absolute inset-y-0" style={{ left: `${fx(a)}%`, width: `${fx(b) - fx(a)}%`, background: "color-mix(in oklab, var(--s6) 40%, transparent)" }} />)}
                  {r.notes && <span className="absolute inset-y-1" style={{ left: `${fx(mtof(r.notes[0]))}%`, width: `${fx(mtof(r.notes[1])) - fx(mtof(r.notes[0]))}%`, background: "var(--s6)" }} />}
                  <span className="absolute inset-y-[-3px] border-l border-dashed border-foreground" style={{ left: `${fx(120)}%` }} />
                </span>
              </button>
              {open === r.name && (
                <p className="text-muted-foreground mt-1 mb-2 text-sm sm:ml-[calc(10rem+0.75rem)]">
                  {r.notes && <span className="text-foreground">Notes {liveNote(r.notes[0])}–{liveNote(r.notes[1])} ({fmtHz(mtof(r.notes[0]))}–{fmtHz(mtof(r.notes[1]))}). </span>}{r.tip}
                </p>
              )}
            </li>
          )
        })}
        <li className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] gap-3 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]" aria-hidden="true">
          <span className="text-muted-foreground text-xs">Hz</span>
          <div className="relative h-4">
            {ticks.map((t) => (
              <span key={t} className={cn("text-muted-foreground absolute text-[11px] tabular-nums", t === 20000 ? "-translate-x-full" : t === 20 ? "" : "-translate-x-1/2")} style={{ left: `${fx(t)}%` }}>
                {[50, 200, 500, 2000, 5000].includes(t) ? "" : t >= 1000 ? t / 1000 + "k" : t}
              </span>
            ))}
          </div>
        </li>
      </ul>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span className="flex items-center gap-2"><span className="inline-block h-3 w-5" style={{ background: "var(--s6)" }} aria-hidden />Where the notes are written</span>
        <span className="flex items-center gap-2"><span className="inline-block h-3 w-5" style={{ background: "color-mix(in oklab, var(--s6) 40%, transparent)" }} aria-hidden />Where the energy is (harmonics, attack, noise)</span>
      </div>
      <Caption>Typical ranges for electronic music, not rules. Click a part for its range and a tip. Notes use Live’s names (middle C is C3). The dashed line at 120 Hz is a starting point for high-passing anything that isn’t kick, sub or bass.</Caption>
    </div>
  )
}

export function SidechainLab() {
  const { root, scale } = useKey()
  const [depth, setDepth] = useState(0.8)
  const [release, setRelease] = useState(0.25)
  const W = 640, H = 120, beats = 4, top = 24, bot = 110, beatS = 60 / 124
  let p = ""
  for (let i = 0; i <= 320; i++) {
    const t = (i / 320) * beats * beatS, since = t % beatS, g = 1 - depth * Math.exp(-since / Math.max(release / 3, 0.01))
    p += (i ? " L" : "M") + ((i / 320) * W).toFixed(1) + " " + (bot - g * (bot - top)).toFixed(1)
  }
  const play = () => {
    const n = 8, dur = n * beatS, minor = SCALES.find((s) => s.id === scale)?.minor
    toggle("sc", dur, (c, bus, t) => {
      const duck = c.createGain()
      duck.connect(bus)
      for (let b = 0; b < n; b++) {
        drum(c, bus, t + b * beatS, "kick")
        duck.gain.setValueAtTime(1 - depth, t + b * beatS + 0.005)
        duck.gain.setTargetAtTime(1, t + b * beatS + 0.01, Math.max(release / 3, 0.01))
      }
      const midi = 36 + root
      tone(c, duck, t, midi, dur - 0.1, { wave: "sawtooth", env: { a: 0.01, d: 0.1, s: 1, r: 0.1 }, cutoff: 500, q: 1, detune: 20, level: 0.3 })
      tone(c, duck, t, midi + 24, dur - 0.1, { wave: "sawtooth", env: { a: 0.02, d: 0.1, s: 1, r: 0.2 }, cutoff: 1800, detune: 10, level: 0.1 })
      tone(c, duck, t, midi + 27 + (minor ? 0 : 1), dur - 0.1, { wave: "sawtooth", env: { a: 0.02, d: 0.1, s: 1, r: 0.2 }, cutoff: 1800, detune: 10, level: 0.1 })
    })
  }
  return (
    <div className="space-y-4" style={{ ["--c" as string]: "var(--s6)" }}>
      <div className="relative">
        {Array.from({ length: beats }, (_, i) => (
          <span key={i} aria-hidden="true" className="absolute top-0 h-3 w-3 -translate-x-0 rounded-full bg-foreground" style={{ left: `${(i / beats) * 100}%` }} />
        ))}
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="vsvg wide" role="img" aria-label={`Bass volume ducks by ${Math.round(depth * 100)}% on each kick and recovers over about ${Math.round(release * 1000)} ms`}>
          <line className="vgrid" x1={0} y1={top} x2={W} y2={top} />
          <line className="vgrid" x1={0} y1={bot} x2={W} y2={bot} />
          <path className="varea" d={`${p} L${W} ${bot} L0 ${bot} Z`} />
          <path className="vline" d={p} />
        </svg>
      </div>
      <div className="text-muted-foreground flex gap-5 text-sm" aria-hidden="true">
        <span className="inline-flex items-center gap-2"><i className="size-3 rounded-full bg-foreground" />Kick, one per beat at 124 BPM</span>
        <span className="inline-flex items-center gap-2"><i className="h-0.5 w-5 bg-[var(--s6)]" />Bass volume</span>
      </div>
      <div className="grid max-w-2xl items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
        <div className="grid gap-2">
          <div className="flex justify-between text-sm"><Label htmlFor="scd">Depth</Label><output className="text-muted-foreground tabular-nums">{Math.round(depth * 100)}%</output></div>
          <Slider id="scd" min={0} max={1} step={0.01} value={[depth]} onValueChange={([v]) => setDepth(v)} aria-label="Depth" />
        </div>
        <div className="grid gap-2">
          <div className="flex justify-between text-sm"><Label htmlFor="scr">Release</Label><output className="text-muted-foreground tabular-nums">{fmtS(release)}</output></div>
          <Slider id="scr" min={0.05} max={0.5} step={0.01} value={[release]} onValueChange={([v]) => setRelease(v)} aria-label="Release" />
        </div>
        <PlayButton id="sc" label="Play two bars" onPlay={play} />
      </div>
      <Caption>Set Depth to 0 to hear the bass without sidechain. In Live, put a Compressor on the bass and pick the kick as its sidechain input.</Caption>
    </div>
  )
}

export function MixLab() {
  return (
    <div className="space-y-8">
      <div className="space-y-3"><h2 className={SECTION_TITLE}>Where each part sits</h2><FrequencyMap /></div>
      <div className="space-y-3"><h2 className={SECTION_TITLE}>Sidechain: the kick ducks the bass</h2><SidechainLab /></div>
    </div>
  )
}
