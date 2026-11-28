import { useEffect, useMemo, useRef, useState } from "react"
import { Download } from "lucide-react"
import { useSearchParams } from "react-router"
import { horizon, startClock, stopClock } from "@/audio/clock"
import { audio, drum } from "@/audio/engine"
import { toAudioTime } from "@/audio/audio-time"
import { setPos, toggle, usePlayingId, usePos } from "@/audio/playback"
import { Caption } from "@/components/page"
import { PlayButton } from "@/components/play-button"
import { Seg } from "@/components/seg"
import { Button } from "@/components/ui/button"
import { Field } from "@/components/field"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { RUDIMENTS, slotCount, strokes, type Hand, type Rudiment, type Stroke } from "@/data/rudiments"
import { downloadFile, TICKS_PER_16TH, writeMidi, type MidiNote } from "@/lib/midi-file"
import { usePref } from "@/lib/store"
import { cn } from "@/lib/utils"
import { onNote, useMidi } from "@/midi/midi"

type Voicing = "snare" | "toms" | "hatsnare"
const VEL = { accent: 1, tap: 0.3, grace: 0.16 }
const GRID_NAME = { 2: "8th notes", 3: "8th-note triplets", 4: "16th notes", 6: "16th-note triplets" } as const

/** One stroke as sound: which drum each hand plays in each voicing. */
function playStroke(c: BaseAudioContext, out: AudioNode, t: number, s: { hand: Hand; kind: keyof typeof VEL }, v: Voicing) {
  const vel = VEL[s.kind]
  if (v === "toms") drum(c, out, t, "tom", vel * 0.9, s.hand === "R" ? 1.4 : 0.8)
  else if (v === "hatsnare" && s.hand === "R") drum(c, out, t, "hat", 0.35 + vel * 0.6)
  else drum(c, out, t, "snare", vel)
}

/** Which hand a note is: on Push's 4×4 drum pads, the left two columns are the left hand; on keys, below middle C. */
const handOf = (note: number): Hand => (note >= 36 && note <= 51 ? ((note - 36) % 4 < 2 ? "L" : "R") : note < 60 ? "L" : "R")

interface Hit { stroke: number; off: number; handOk: boolean; vel: number }

export function Rudiments() {
  const [id, setId] = usePref<string>("rudiment", "single")
  // ?rudiment=<id> (from search) picks one.
  const [params] = useSearchParams()
  const asked = params.get("rudiment")
  useEffect(() => { if (asked && RUDIMENTS.some((x) => x.id === asked)) setId(asked) }, [asked, setId])
  const r = RUDIMENTS.find((x) => x.id === id) ?? RUDIMENTS[0]
  const [tempos, setTempos] = usePref<Record<string, number>>("rudiment-tempo", {})
  const tempo = tempos[r.id] ?? r.start
  const [voicing, setVoicing] = usePref<Voicing>("rudiment-voicing", "snare")
  const [kick, setKick] = usePref<boolean>("rudiment-kick", false)
  const [click, setClick] = usePref<boolean>("rudiment-click", true)
  const [listen, setListen] = useState(true)
  const [hits, setHits] = useState<Hit[]>([])
  const pid = `rud-${r.id}`
  const running = usePlayingId() === pid
  const slot = usePos(pid)
  const { status } = useMidi()

  const slotSec = 60 / tempo / r.grid
  const n = slotCount(r)
  const list = useMemo(() => strokes(r, slotSec), [r, slotSec])
  const grid = useRef<{ t0: number; slotSec: number; list: Stroke[]; n: number } | null>(null)
  const live = useRef({ listen, voicing, kick, click })
  useEffect(() => { live.current = { listen, voicing, kick, click } })

  const start = () => {
    setHits([])
    let timer = 0
    const ss = slotSec, strokesNow = list, cycle = n * ss, beat = 60 / tempo
    toggle(pid, 3600, (c, bus, t0) => {
      grid.current = { t0, slotSec: ss, list: strokesNow, n }
      let nextCycle = t0, nextBeat = t0, b = 0
      const tick = () => {
        const h = horizon(c), o = live.current
        while (nextBeat < h) {
          if (o.click) { const osc = c.createOscillator(), g = c.createGain(); osc.frequency.value = b % 4 === 0 ? 1600 : 1100; g.gain.setValueAtTime(b % 4 === 0 ? 0.22 : 0.12, nextBeat); g.gain.exponentialRampToValueAtTime(0.0001, nextBeat + 0.04); osc.connect(g); g.connect(bus); osc.start(nextBeat); osc.stop(nextBeat + 0.05) }
          if (o.kick) drum(c, bus, nextBeat, "kick", 0.8)
          nextBeat += beat; b++
        }
        while (nextCycle < h) {
          if (o.listen) for (const s of strokesNow) playStroke(c, bus, Math.max(c.currentTime, nextCycle + s.at * ss), s, o.voicing)
          nextCycle += cycle
        }
      }
      tick()
      timer = startClock(tick)
    }, (el) => setPos(el < 0 ? -1 : Math.floor((el / ss) % n)), () => { stopClock(timer); grid.current = null })
  }

  // Practice: each hit is matched to the nearest stroke in the cycle.
  const register = (perfMs: number, hand: Hand, vel: number) => {
    const c = audio(), g = grid.current
    if (!c || !g) return
    const t = toAudioTime(c, perfMs)
    const pos = (t - g.t0) / g.slotSec
    if (pos < -0.5) return
    const p = ((pos % g.n) + g.n) % g.n
    let best = -1, bd = Infinity
    g.list.forEach((s, i) => {
      const d0 = p - s.at, d = d0 - g.n * Math.round(d0 / g.n)
      if (Math.abs(d) < Math.abs(bd)) { bd = d; best = i }
    })
    if (best < 0) return
    setHits((h) => [...h.slice(-63), { stroke: best, off: bd * g.slotSec * 1000, handOk: g.list[best].hand === hand, vel }])
  }
  const regRef = useRef(register)
  useEffect(() => { regRef.current = register })
  useEffect(() => onNote((note, vel, at) => regRef.current(at, handOf(note), vel)), [])
  useEffect(() => {
    if (!running) return
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest("input, textarea, [role=slider]")) return
      if (e.code === "KeyF" || e.code === "KeyJ") { e.preventDefault(); regRef.current(e.timeStamp || performance.now(), e.code === "KeyF" ? "L" : "R", 100) }
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [running])

  const exportMidi = () => {
    const tps = (TICKS_PER_16TH * 4 * tempo) / 60, cycleTicks = Math.round(n * slotSec * tps)
    const cycles = Math.max(1, Math.round((16 * TICKS_PER_16TH * 4) / cycleTicks))
    const notes: MidiNote[] = []
    const noteFor = (h: Hand) => (voicing === "toms" ? (h === "R" ? 50 : 45) : voicing === "hatsnare" && h === "R" ? 42 : 38)
    for (let k = 0; k < cycles; k++) for (const s of list) {
      const tick = Math.round(k * cycleTicks + s.at * slotSec * tps)
      if (tick >= 0) notes.push({ tick, note: noteFor(s.hand), velocity: s.kind === "accent" ? 112 : s.kind === "tap" ? 52 : 36, duration: TICKS_PER_16TH / 2 })
    }
    if (kick) for (let b = 0; b < (cycles * cycleTicks) / (TICKS_PER_16TH * 4); b++) notes.push({ tick: b * TICKS_PER_16TH * 4, note: 36, velocity: 100, duration: TICKS_PER_16TH })
    downloadFile(writeMidi([{ name: r.name, notes, length: cycles * cycleTicks }], tempo), `rudiment-${r.id}-${tempo}bpm.mid`)
  }

  // Practice stats.
  const nh = hits.length
  const handPct = nh ? Math.round((hits.filter((h) => h.handOk).length / nh) * 100) : 0
  const mains = hits.filter((h) => list[h.stroke]?.kind !== "grace")
  const tightPct = mains.length ? Math.round((mains.filter((h) => Math.abs(h.off) <= 25).length / mains.length) * 100) : 0
  const mean = mains.length ? mains.reduce((a, h) => a + h.off, 0) / mains.length : 0
  const acc = hits.filter((h) => list[h.stroke]?.kind === "accent"), taps = hits.filter((h) => list[h.stroke]?.kind === "tap")
  const avg = (xs: Hit[]) => xs.reduce((a, h) => a + h.vel, 0) / xs.length
  const velVaries = new Set(hits.map((h) => h.vel)).size > 2
  const contrast = acc.length && taps.length && velVaries ? avg(acc) - avg(taps) : null
  const lastByStroke = new Map<number, Hit>()
  hits.slice(-list.length * 2).forEach((h) => lastByStroke.set(h.stroke, h))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Rudiment" htmlFor="rud-pick">
          <Select value={r.id} onValueChange={(v) => { setId(v); setHits([]) }}>
            <SelectTrigger id="rud-pick" size="sm" className="w-52"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(["Roll", "Diddle", "Flam", "Drag"] as const).map((f) => (
                <SelectGroup key={f}><SelectLabel>{f} rudiments</SelectLabel>{RUDIMENTS.filter((x) => x.family === f).map((x) => <SelectItem key={x.id} value={x.id}>{x.name}</SelectItem>)}</SelectGroup>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Tempo" htmlFor="rud-tempo" value={<>{tempo} BPM</>} className="w-44">
          <Slider id="rud-tempo" min={40} max={180} step={1} value={[tempo]} disabled={running} onValueChange={([v]) => setTempos({ ...tempos, [r.id]: v })} aria-label="Tempo" />
        </Field>
        <Seg label="Play it on" value={voicing} onChange={setVoicing} options={[["snare", "Snare"], ["toms", "Toms"], ["hatsnare", "Hat and snare"]]} />
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-lg font-semibold">{r.name}</h3>
          <span className="text-muted-foreground text-sm">{r.family} rudiment · {GRID_NAME[r.grid]}</span>
        </div>
        <Sticking r={r} list={list} current={running ? slot : -1} last={lastByStroke} />
        <p className="text-muted-foreground text-xs">Big letters are accents, small ones taps, and the tiny letters before a stroke are grace notes. Two letters in one box are a double (two strokes in the time of one).</p>
      </div>

      <div className="grid gap-x-10 gap-y-3 lg:grid-cols-2">
        <p className="text-sm text-pretty"><span className="font-medium">How it feels. </span>{r.feel}</p>
        <p className="text-sm text-pretty"><span className="font-medium">In a track. </span>{r.use}</p>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <PlayButton id={pid} label="Play the rudiment" primary onPlay={start} />
        <div className="flex items-center gap-2"><Switch id="rud-click" checked={click} onCheckedChange={setClick} /><Label htmlFor="rud-click" className="font-normal">Click</Label></div>
        <div className="flex items-center gap-2"><Switch id="rud-kick" checked={kick} onCheckedChange={setKick} /><Label htmlFor="rud-kick" className="font-normal">Kick on the beat</Label></div>
        <div className="flex items-center gap-2"><Switch id="rud-listen" checked={listen} onCheckedChange={setListen} /><Label htmlFor="rud-listen" className="font-normal">Hear the strokes</Label></div>
        <Button variant="outline" size="sm" onClick={exportMidi}><Download />Export .mid</Button>
      </div>

      <div className="space-y-3 border-t pt-5">
        <h3 className="font-semibold">Practise it</h3>
        <Caption>
          Press Play the rudiment, then play along: on Push’s 16 drum pads, the left two columns are your left hand and the right two columns your right hand; on a keyboard, notes below middle C are left. Without a controller, use F for left and J for right.
          {status !== "ready" && " Connect Push from the sidebar to use the pads."} Turn off “Hear the strokes” once you have it, and keep the click.
        </Caption>
        <dl className="grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            ["Strokes", String(nh)],
            ["Correct hand", nh ? `${handPct}%` : "–"],
            ["Within 25 ms", mains.length ? `${tightPct}%` : "–"],
            ["Accents", contrast === null ? (nh && !velVaries ? "Needs pads" : "–") : contrast >= 25 ? "Clear" : contrast >= 10 ? "Could be bigger" : "Not there yet"],
          ].map(([k, v]) => <div key={k}><dt className="text-muted-foreground text-sm">{k}</dt><dd className="text-stat font-medium tabular-nums">{v}</dd></div>)}
        </dl>
        {mains.length > 4 && <p className="text-sm">On average you’re {Math.abs(mean) < 4 ? "right on the grid" : `${Math.round(Math.abs(mean))} ms ${mean < 0 ? "early" : "late"}`}. {contrast !== null && contrast < 25 ? "Hit the accents harder and keep the taps low: the difference is what makes a rudiment sound like music." : ""}</p>}
        <Caption>
          Start slow and even, the way drummers learn them: open (slow) to closed (fast) and back to open. When 80% of strokes land within 25 ms with the correct hand, go up 5 BPM. Timing is checked against the speakers; the Timing trainer has a latency setting if hits always read late.
        </Caption>
        {nh > 0 && <Button variant="ghost" size="sm" onClick={() => setHits([])}>Clear strokes</Button>}
      </div>
    </div>
  )
}

/** The sticking, one box per slot, beats marked, with the stroke now playing outlined. */
function Sticking({ r, list, current, last }: { r: Rudiment; list: Stroke[]; current: number; last: Map<number, Hit> }) {
  const n = slotCount(r)
  const bySlot = Array.from({ length: n }, (_, i) => list.map((s, k) => ({ s, k })).filter((x) => x.s.slot === i))
  return (
    <ol className="grid gap-px" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }} aria-label={`Sticking: ${r.slots.replace(/>/g, " accent").replace(/\bf([RL])/g, "flam $1").replace(/\bd([RL])/g, "drag $1").replace(/-/g, "rest")}`}>
      {bySlot.map((ss, i) => {
        const mains = ss.filter((x) => x.s.kind !== "grace"), graces = ss.filter((x) => x.s.kind === "grace")
        const accent = mains.some((x) => x.s.kind === "accent")
        const res = mains.map((x) => last.get(x.k)).filter(Boolean) as Hit[]
        const ok = res.length ? res.every((h) => h.handOk && Math.abs(h.off) <= 25) : null
        return (
          <li key={i} className={cn("relative grid h-20 grid-rows-[1fr_auto] place-items-center bg-muted/60 px-0.5 pt-1", i % r.grid === 0 && "border-l-2 border-foreground/40", current === i && "outline-2 -outline-offset-2 outline-foreground")}>
            <span className="flex items-baseline">
              {graces.map((g) => <span key={g.k} className="text-muted-foreground text-[10px] leading-none">{g.s.hand.toLowerCase()}</span>)}
              {mains.map((m) => <span key={m.k} className={cn("leading-none", accent ? "text-2xl font-semibold" : "text-base")}>{m.s.hand}</span>)}
              {!mains.length && <span className="text-muted-foreground text-sm" aria-hidden>·</span>}
            </span>
            <span className="mb-1 h-1.5 w-3/4 bg-pad-empty">
              <span className="block h-full bg-[var(--s1)]" style={{ width: mains.length ? (accent ? "100%" : "35%") : "0%" }} />
            </span>
            {ok !== null && <span className={cn("absolute top-0.5 right-1 text-[10px] font-medium", ok ? "text-[var(--s3)]" : "text-destructive")}>{ok ? "✓" : "×"}</span>}
          </li>
        )
      })}
    </ol>
  )
}
