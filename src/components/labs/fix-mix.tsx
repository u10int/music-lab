import { useEffect, useRef, useState } from "react"
import { Check, RefreshCw } from "lucide-react"
import { horizon, startClock, stopClock } from "@/audio/clock"
import { drum, tone } from "@/audio/engine"
import { toggle } from "@/audio/playback"
import { Caption } from "@/components/page"
import { PlayButton } from "@/components/play-button"
import { Seg } from "@/components/seg"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"

type Track = "kick" | "drums" | "bass" | "chords" | "lead"
interface TrackState { db: number; lowCut: boolean; side: boolean }
type Mix = Record<Track, TrackState>
const TRACKS: { id: Track; name: string; lowCut?: boolean; side?: boolean }[] = [
  { id: "kick", name: "Kick" },
  { id: "drums", name: "Clap and hats" },
  { id: "bass", name: "Bass", side: true },
  { id: "chords", name: "Chords", lowCut: true, side: true },
  { id: "lead", name: "Lead", lowCut: true },
]
/** The balance to aim for: levels relative to the kick, low cut on the chords and lead, bass and chords ducking to the kick. */
const TARGET: Mix = {
  kick: { db: 0, lowCut: false, side: false },
  drums: { db: -4, lowCut: false, side: false },
  bass: { db: -3, lowCut: false, side: true },
  chords: { db: -9, lowCut: true, side: true },
  lead: { db: -5, lowCut: true, side: false },
}
/** Things that go wrong, as changes to the target mix. */
const PROBLEMS: { id: string; apply: (m: Mix) => void }[] = [
  { id: "bass-loud", apply: (m) => { m.bass.db += 8 } },
  { id: "bass-quiet", apply: (m) => { m.bass.db -= 10 } },
  { id: "chords-loud", apply: (m) => { m.chords.db += 9 } },
  { id: "lead-buried", apply: (m) => { m.lead.db -= 11 } },
  { id: "drums-loud", apply: (m) => { m.drums.db += 8 } },
  { id: "chords-mud", apply: (m) => { m.chords.lowCut = false } },
  { id: "lead-mud", apply: (m) => { m.lead.lowCut = false } },
  { id: "no-side-bass", apply: (m) => { m.bass.side = false } },
  { id: "no-side-chords", apply: (m) => { m.chords.side = false } },
]
const clone = (m: Mix): Mix => JSON.parse(JSON.stringify(m))
/**
 * Fixed gain per part (dB) so the target faders give a real balance: measured so that at
 * the target the clap and hats sit about 6 LU under the kick, bass 3, chords 8 and lead 5,
 * with 6 dB off everything so the full mix doesn’t clip.
 */
const BASE: Record<Track, number> = { kick: -6, drums: 8, bass: 5, chords: 9, lead: 6 }
const gainOf = (t: Track, db: number) => Math.pow(10, (db + BASE[t]) / 20)
const shuffle = <T,>(xs: T[]) => xs.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1])

/** A broken mix: three or four problems, never two on the same level. */
function broken(): Mix {
  const m = clone(TARGET), used = new Set<string>()
  let n = 0
  for (const p of shuffle(PROBLEMS)) {
    const level = p.id.split("-")[0]
    if (/loud|quiet|buried/.test(p.id) && used.has(level)) continue
    p.apply(m)
    used.add(level)
    if (++n >= 3 + Math.round(Math.random())) break
  }
  return m
}

const TEMPO = 124, S = 60 / TEMPO / 4, BARS = 4
// A minor: Am, F, C, G. Chords voiced low so the mud is real.
const CHORDS = [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [36, 48, 52, 55, 60], [43, 50, 55, 59, 62]]
const BASS = [33, 29, 36, 31]
const LEAD = [76, null, 72, 74, 76, null, 79, 76, 77, null, 76, 74, 72, null, 74, 71]

/** Check a mix against the target: levels relative to the kick, within 2.5 dB, and the switches. */
function check(m: Mix) {
  const out: { track: Track; ok: boolean; msg: string }[] = []
  for (const t of TRACKS) {
    if (t.id === "kick") continue
    const rel = m[t.id].db - m.kick.db, d = rel - TARGET[t.id].db
    const issues: string[] = []
    if (d > 2.5) issues.push(`${Math.round(d)} dB too loud`)
    if (d < -2.5) issues.push(`${Math.round(-d)} dB too quiet`)
    if (t.lowCut && m[t.id].lowCut !== TARGET[t.id].lowCut) issues.push("needs its low cut on")
    if (t.side && m[t.id].side !== TARGET[t.id].side) issues.push("should duck to the kick")
    out.push({ track: t.id, ok: !issues.length, msg: issues.length ? issues.join(", ") : "Right where it should be" })
  }
  return out
}
const WHY: Record<Track, string> = {
  kick: "",
  drums: "Too loud and the clap and hats hide the groove of the bass; too quiet and the loop loses its drive.",
  bass: "The bass should sit just under the kick: too loud and it swamps the kick, too quiet and the loop has no weight.",
  chords: "Chords fill the middle. Too loud, they cover the lead; without a low cut, their low notes muddy the bass.",
  lead: "The lead carries the melody, so it should be clear but not on top of the kick.",
}

/** Fix a broken loop with faders, low cuts and sidechain, then check it against the target. */
export function FixMix() {
  const [mix, setMix] = useState<Mix>(broken)
  const [hear, setHear] = useState<"mine" | "target">("mine")
  const [result, setResult] = useState<ReturnType<typeof check> | null>(null)
  const live = useRef({ mix, hear })
  const nodes = useRef<Record<Track, { gain: GainNode; hp: BiquadFilterNode; duck: GainNode }> | null>(null)
  useEffect(() => { live.current = { mix, hear } })

  // Apply the faders and switches to the playing loop as they change.
  useEffect(() => {
    const n = nodes.current
    if (!n) return
    const m = hear === "target" ? TARGET : mix
    for (const t of TRACKS) {
      const now = n[t.id].gain.context.currentTime
      n[t.id].gain.gain.setTargetAtTime(gainOf(t.id, m[t.id].db), now, 0.03)
      n[t.id].hp.frequency.setTargetAtTime(m[t.id].lowCut ? 180 : 20, now, 0.03)
    }
  }, [mix, hear])

  const play = () => {
    let timer = 0
    toggle("fix-mix", 3600, (c, bus, t0) => {
      const n = {} as Record<Track, { gain: GainNode; hp: BiquadFilterNode; duck: GainNode }>
      for (const t of TRACKS) {
        const gain = c.createGain(), hp = c.createBiquadFilter(), duck = c.createGain()
        hp.type = "highpass"; hp.Q.value = 0.7
        const m = live.current.hear === "target" ? TARGET : live.current.mix
        gain.gain.value = gainOf(t.id, m[t.id].db)
        hp.frequency.value = m[t.id].lowCut ? 180 : 20
        hp.connect(duck); duck.connect(gain); gain.connect(bus)
        n[t.id] = { gain, hp, duck }
      }
      nodes.current = n
      let next = t0, k = 0
      const tick = () => {
        while (next < horizon(c)) {
          const i = k % (BARS * 16), at = next, bar = Math.floor(i / 16), s = i % 16
          const m = live.current.hear === "target" ? TARGET : live.current.mix
          if (s % 4 === 0) {
            drum(c, n.kick.hp, at, "kick", 0.9)
            for (const tr of ["bass", "chords"] as const) if (m[tr].side) {
              n[tr].duck.gain.setValueAtTime(0.2, at)
              n[tr].duck.gain.setTargetAtTime(1, at + 0.02, 0.07)
            }
          }
          if (s === 4 || s === 12) drum(c, n.drums.hp, at, "clap", 0.7)
          drum(c, n.drums.hp, at, s % 4 === 2 ? "ohat" : "hat", s % 4 === 2 ? 0.45 : 0.25)
          if (s % 4 === 2) tone(c, n.bass.hp, at, BASS[bar], S * 1.6, { wave: "sawtooth", cutoff: 700, q: 1.5, level: 0.2, env: { a: 0.005, d: 0.15, s: 0.6, r: 0.05 } })
          if (s === 0) for (const note of CHORDS[bar]) tone(c, n.chords.hp, at, note, 16 * S * 0.97, { wave: "sawtooth", cutoff: 2600, detune: 10, level: 0.05, env: { a: 0.04, d: 0.4, s: 0.8, r: 0.2 } })
          // The lead: 8th notes, a two-bar phrase played twice.
          const note = s % 2 === 0 ? LEAD[Math.floor(i / 2) % 16] : null
          if (note !== null) tone(c, n.lead.hp, at, note, S * 1.7, { wave: "square", cutoff: 3200, level: 0.07, env: { a: 0.005, d: 0.2, s: 0.4, r: 0.08 } })
          next += S; k++
        }
      }
      tick()
      timer = startClock(tick)
    }, undefined, () => { stopClock(timer); nodes.current = null })
  }

  const set = (t: Track, patch: Partial<TrackState>) => { setMix({ ...mix, [t]: { ...mix[t], ...patch } }); setResult(null) }
  const fresh = () => { setMix(broken()); setResult(null); setHear("mine") }
  const score = result ? result.filter((r) => r.ok).length : 0

  return (
    <div className="space-y-5">
      <Caption>
        A four-bar loop with three or four things wrong in the mix. Press play and fix it while it loops: move the faders, and turn on low cut or sidechain where a part needs it.
        Levels are judged against the kick, so it doesn’t matter how loud the whole thing is. Then check it, and switch to the target to hear the difference.
      </Caption>
      <div className="flex flex-wrap items-center gap-2">
        <PlayButton id="fix-mix" label="Play the loop" onPlay={play} />
        <Seg label="Hear" value={hear} onChange={setHear} options={[["mine", "Your mix"], ["target", "Target"]]} />
        <Button variant="outline" onClick={() => setResult(check(mix))}><Check />Check my mix</Button>
        <Button variant="ghost" onClick={fresh}><RefreshCw />New broken mix</Button>
      </div>
      {hear === "target" && <p className="text-sm">Playing the target mix. Your faders are kept; switch back to keep working.</p>}

      <ul className="divide-y border-y">
        {TRACKS.map((t) => {
          const st = mix[t.id], r = result?.find((x) => x.track === t.id)
          return (
            <li key={t.id} className="grid items-center gap-x-6 gap-y-2 py-3 sm:grid-cols-[8rem_minmax(0,1fr)_13rem]">
              <span className="font-medium">{t.name}</span>
              <div className="flex items-center gap-3">
                <Slider aria-label={`${t.name} level`} min={-30} max={6} step={0.5} value={[st.db]} onValueChange={([v]) => set(t.id, { db: v })} className="min-w-0 flex-1" />
                <output className="w-16 text-right text-sm tabular-nums">{st.db > 0 ? "+" : st.db < 0 ? "−" : ""}{Math.abs(st.db).toFixed(1)} dB</output>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                {t.lowCut && <div className="flex items-center gap-2"><Switch id={`fm-lc-${t.id}`} checked={st.lowCut} onCheckedChange={(v) => set(t.id, { lowCut: v })} /><Label htmlFor={`fm-lc-${t.id}`} className="font-normal">Low cut</Label></div>}
                {t.side && <div className="flex items-center gap-2"><Switch id={`fm-sc-${t.id}`} checked={st.side} onCheckedChange={(v) => set(t.id, { side: v })} /><Label htmlFor={`fm-sc-${t.id}`} className="font-normal">Sidechain</Label></div>}
              </div>
              {r && (
                <p className={cn("text-sm sm:col-span-3", r.ok ? "text-muted-foreground" : "")}>
                  <span className={cn("font-medium", !r.ok && "text-destructive")}>{r.ok ? "OK. " : `${r.msg[0].toUpperCase()}${r.msg.slice(1)}. `}</span>
                  {!r.ok && WHY[t.id]}
                </p>
              )}
            </li>
          )
        })}
      </ul>
      <div role="status" aria-live="polite">
        {result && (
          <p className="text-sm">
            <span className="mr-2 text-lg font-medium">{score === result.length ? "Mix fixed." : `${score} of ${result.length} parts right.`}</span>
            {score === result.length ? "Switch between your mix and the target: they should sound nearly the same. Try a new broken mix." : "Keep the loop playing, fix the parts marked above, and check again. Hearing the target helps."}
          </p>
        )}
      </div>
      <Caption>In Live, the same moves are the track Volume faders, a low cut with EQ Eight’s first band set to high-pass, and sidechain with Compressor’s Sidechain input set to the kick track.</Caption>
    </div>
  )
}
