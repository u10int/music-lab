import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react"
import { ChevronLeft, ChevronRight, Download, FileAudio, Loader2 } from "lucide-react"
import { audio, tone } from "@/audio/engine"
import { setPos, toggle } from "@/audio/playback"
import { Block, Caption } from "@/components/page"
import { PlayButton } from "@/components/play-button"
import { Seg } from "@/components/seg"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress as Bar } from "@/components/ui/progress"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { MNote } from "@/lib/melody-core"
import { downloadFile, writeMidi } from "@/lib/midi-file"
import { analyzeStem, chordsByBeat, clipTrack, likelyKey, loadStem, onGrid, pitchTime, saveStem, shape } from "@/lib/stem-notes"
import { usePref } from "@/lib/store"
import { cn } from "@/lib/utils"
import { Progress, Roll, Ruler } from "@/components/notebook/parts-lanes"
import { NOTE, noteLength, noteName, notePlace } from "@/components/notebook/parts-model"
import { nowNote, PART_COLOR, tint, usePlayhead } from "@/components/notebook/parts-play"

interface Saved { name: string; duration: number; notes: MNote[]; tempo: number; tempoAlt: number[]; peaks: number[] }
interface View { bpm: number; startBar: number; from: number; to: number; mode: "all" | "line"; snap: boolean; minVel: number; hear: "notes" | "stem" | "both" }
const VIEW: View = { bpm: 120, startBar: 1, from: 1, to: 8, mode: "all", snap: true, minVel: 35, hear: "notes" }
const MAX_BARS = 32
const COLOR = PART_COLOR.lead

/** Load a stem exported from Live and read the notes in any range of bars, on Live’s own bar numbers. */
export function StemAnalyzer() {
  const [saved, setSaved] = usePref<Saved | null>("stem-analyzer", null)
  const [view, setViewRaw] = usePref<View>("stem-analyzer-view", VIEW)
  const v = { ...VIEW, ...view }
  const setView = (patch: Partial<View>) => setViewRaw({ ...v, ...patch })
  const [busy, setBusy] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [stem, setStem] = useState<Blob | null>(null)
  const bufRef = useRef<AudioBuffer | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  useEffect(() => { void loadStem().then(setStem) }, [])

  const open = async (file: File) => {
    setError(null); setBusy(0)
    try {
      const r = await analyzeStem(file, setBusy)
      setSaved({ name: file.name, duration: r.duration, notes: r.notes, tempo: r.tempo, tempoAlt: r.tempoAlt, peaks: r.peaks })
      bufRef.current = null
      setStem(file)
      void saveStem(file)
      // Keep the tempo and start bar if they were set for the last stem (likely the same project).
      const bpm = saved ? v.bpm : Math.round(r.tempo)
      const bars = Math.max(1, Math.ceil(r.duration / ((60 / bpm) * 4)))
      setView({ bpm, from: v.startBar, to: v.startBar + Math.min(7, bars - 1) })
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <input ref={fileRef} type="file" accept="audio/*,.wav,.aif,.aiff,.mp3,.flac,.m4a" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { const f = e.target.files?.[0]; if (f) void open(f); e.target.value = "" }} />
        <Button size="lg" disabled={busy !== null} onClick={() => fileRef.current?.click()}>{busy !== null ? <Loader2 className="animate-spin" /> : <FileAudio />}{saved ? "Load another stem" : "Load a stem"}</Button>
        {saved && <span className="text-muted-foreground min-w-0 truncate text-sm">{saved.name} · {Math.floor(saved.duration / 60)}:{String(Math.round(saved.duration % 60)).padStart(2, "0")}</span>}
      </div>
      {busy !== null && (
        <div className="max-w-md space-y-2" role="status" aria-live="polite">
          <p className="text-sm">Finding the notes…</p>
          <Bar value={Math.round(busy * 100)} aria-label="Progress" />
        </div>
      )}
      {error && <p role="alert" className="text-destructive text-sm">{error}</p>}
      {!saved && busy === null && (
        <Caption>
          Export a stem from Live (File › Export Audio/Video, with the track you want selected under Rendered Track), then load it here. Bass, leads, keys, pads and vocals work; drum stems don’t have notes to find.
          The file stays in this browser: nothing is uploaded.
        </Caption>
      )}
      {saved && <Analysis saved={saved} v={v} setView={setView} stem={stem} bufRef={bufRef} />}
    </div>
  )
}

function Analysis({ saved, v, setView, stem, bufRef }: { saved: Saved; v: View; setView: (p: Partial<View>) => void; stem: Blob | null; bufRef: MutableRefObject<AudioBuffer | null> }) {
  const barSec = (60 / v.bpm) * 4, step = barSec / 16
  const total = Math.max(1, Math.ceil(saved.duration / barSec - 0.02))
  const first = v.startBar, last = v.startBar + total - 1
  const from = Math.min(Math.max(first, v.from), last), to = Math.min(last, Math.max(from, Math.min(v.to, from + MAX_BARS - 1)))
  const bars = to - from + 1, lo = (from - 1) * 16, hi = to * 16

  const all = useMemo(() => onGrid(shape(saved.notes, v.mode, v.minVel), v.bpm, v.startBar, v.snap), [saved.notes, v.mode, v.minVel, v.bpm, v.startBar, v.snap])
  const inRange = useMemo(() => all.filter((n) => n.step < hi && n.step + n.len > lo), [all, lo, hi])
  const rel = useMemo(() => inRange.map((n) => ({ ...n, step: n.step - lo })), [inRange, lo])
  const pt = useMemo(() => pitchTime(inRange.map((n) => ({ ...n, len: Math.min(n.step + n.len, hi) - Math.max(n.step, lo) }))), [inRange, lo, hi])
  const key = likelyKey(pt)
  const chords = useMemo(() => (v.mode === "all" ? chordsByBeat(all, lo, hi) : []), [all, lo, hi, v.mode])
  const used = pt.map((t, pc) => ({ pc, t })).filter((x) => x.t > 0).sort((a, b) => b.t - a.t)
  const maxT = used[0]?.t ?? 1
  const lowN = inRange.length ? Math.min(...inRange.map((n) => n.midi)) : 0, highN = inRange.length ? Math.max(...inRange.map((n) => n.midi)) : 0

  /* ---------- Playback ---------- */
  const pid = `stem-${from}-${to}`
  const { step: pos } = usePlayhead(pid)
  const play = async () => {
    const id = `${pid}-play`
    let buf: AudioBuffer | null = null
    if (v.hear !== "notes" && stem) {
      if (!bufRef.current) { const c = audio(); if (c) bufRef.current = await c.decodeAudioData(await stem.arrayBuffer()) }
      buf = bufRef.current
    }
    toggle(id, bars * barSec + 0.4, (c, bus, t0) => {
      if (v.hear !== "stem") for (const n of rel) if (n.step >= 0) tone(c, bus, t0 + n.step * step, n.midi, Math.min(n.len, bars * 16 - n.step) * step * 0.95, { wave: "triangle", cutoff: 2800, level: v.mode === "all" ? 0.09 : 0.15, env: { a: 0.01, d: 0.2, s: 0.75, r: 0.08 } })
      if (buf) {
        const src = c.createBufferSource(), g = c.createGain()
        src.buffer = buf
        g.gain.value = v.hear === "both" ? 0.6 : 1
        src.connect(g); g.connect(bus)
        src.start(t0, (from - v.startBar) * barSec, bars * barSec)
      }
    }, (el) => setPos(el < 0 ? -1 : Math.floor((el / step) * 4) / 4))
  }

  const name = saved.name.replace(/\.[^.]+$/, "").replace(/[^\w-]+/g, "-").toLowerCase()
  const exportMidi = () => downloadFile(writeMidi([clipTrack(all, lo, hi, saved.name.replace(/\.[^.]+$/, ""))], v.bpm), `${name}-bars-${from}-${to}.mid`)
  const shift = (d: number) => { const n = Math.min(Math.max(first, from + d), last); setView({ from: n, to: Math.min(last, n + bars - 1) }) }
  const tempoOff = Math.abs(saved.tempo - v.bpm) > 0.6 && ![saved.tempo, ...saved.tempoAlt].some((t) => Math.abs(t - v.bpm) < 0.6)

  return (
    <div className="space-y-8">
      <Block title="Line it up with your set">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <div className="grid gap-1.5">
            <Label htmlFor="sa-bpm">Tempo (BPM)</Label>
            <Input id="sa-bpm" type="number" inputMode="decimal" min={40} max={250} step={0.01} value={v.bpm} onChange={(e) => { const n = +e.target.value; if (n >= 40 && n <= 250) setView({ bpm: n }) }} className="w-28 tabular-nums" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="sa-start">Export starts at bar</Label>
            <Input id="sa-start" type="number" inputMode="numeric" min={1} value={v.startBar} onChange={(e) => { const n = Math.max(1, Math.round(+e.target.value) || 1); setView({ startBar: n, from: n + (from - v.startBar), to: n + (to - v.startBar) }) }} className="w-28 tabular-nums" />
          </div>
          <div className="grid gap-1.5">
            <span className="text-sm font-medium">Show</span>
            <Seg label="Show" value={v.mode} onChange={(mode) => setView({ mode })} options={[["all", "All notes"], ["line", "One line"]]} />
          </div>
          <div className="grid w-48 gap-2">
            <div className="flex justify-between text-sm"><Label htmlFor="sa-vel">Hide quiet notes</Label><output className="text-muted-foreground tabular-nums">{v.minVel}</output></div>
            <Slider id="sa-vel" aria-label="Hide notes quieter than" min={0} max={80} step={1} value={[v.minVel]} onValueChange={([x]) => setView({ minVel: x })} />
          </div>
          <div className="flex h-9 items-center gap-2">
            <Switch id="sa-snap" checked={v.snap} onCheckedChange={(snap) => setView({ snap })} />
            <Label htmlFor="sa-snap" className="font-normal">Snap to 16ths</Label>
          </div>
        </div>
        <Caption className="mt-3">
          Use your Live set’s tempo and the bar the export starts on, so bar numbers here match Live. 4/4 only.
          {tempoOff ? ` The stem sounds like about ${Math.round(saved.tempo)} BPM; if notes look off the grid, check the tempo.` : ""}
          {" "}“One line” keeps the strongest note at a time, for bass, leads and vocals.
        </Caption>
      </Block>

      <Block title="Bars">
        <div className="space-y-3">
          <Overview peaks={saved.peaks} total={total} first={first} from={from} to={to} onPick={(b) => setView({ from: b, to: Math.min(last, b + bars - 1) })} />
          <div className="flex flex-wrap items-end gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="sa-from">From bar</Label>
              <Input id="sa-from" type="number" inputMode="numeric" min={first} max={last} value={from} onChange={(e) => { const n = Math.round(+e.target.value); if (n >= first && n <= last) setView({ from: n, to: Math.max(n, Math.min(to, n + MAX_BARS - 1)) }) }} className="w-24 tabular-nums" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="sa-to">To bar</Label>
              <Input id="sa-to" type="number" inputMode="numeric" min={from} max={last} value={to} onChange={(e) => { const n = Math.round(+e.target.value); if (n >= from && n <= last) setView({ to: Math.min(n, from + MAX_BARS - 1) }) }} className="w-24 tabular-nums" />
            </div>
            <div className="flex gap-1">
              <Button variant="outline" size="sm" disabled={from <= first} onClick={() => shift(-bars)} aria-label={`Previous ${bars} bars`}><ChevronLeft />Back</Button>
              <Button variant="outline" size="sm" disabled={to >= last} onClick={() => shift(bars)} aria-label={`Next ${bars} bars`}>Next<ChevronRight /></Button>
            </div>
            <p className="text-muted-foreground pb-2 text-sm tabular-nums">Bars {first}–{last} in the file · up to {MAX_BARS} at a time</p>
          </div>
        </div>
      </Block>

      <Block title={`Notes in bars ${from}–${to}`}>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <PlayButton id={`${pid}-play`} label="Play" onPlay={() => void play()} />
              <Seg label="Hear" value={v.hear} onChange={(hear) => setView({ hear })} options={stem ? [["notes", "Notes"], ["stem", "Stem"], ["both", "Both"]] : [["notes", "Notes"]]} />
            </div>
            <Button variant="outline" size="sm" disabled={!inRange.length} onClick={exportMidi}><Download />MIDI for these bars</Button>
          </div>
          <Progress step={pos} bars={bars} note={nowNote(rel, pos)} />
          {inRange.length ? (
            <>
              <Ruler bars={bars} first={from} />
              {chords.length > 0 && <ChordLine chords={chords.map((c) => ({ ...c, step: c.step - lo }))} total={bars * 16} step={pos} />}
              <Roll notes={rel} bars={bars} step={pos} firstBar={from} stepMs={step * 1000} color={COLOR} label={`Notes in bars ${from} to ${to}`} className={bars > 16 ? "h-72" : "h-64"} />
              <Caption>Hover a note for its pitch, where it starts (bar.beat.sixteenth, as Live shows it) and its length. Note names follow Live: middle C is C3.</Caption>
            </>
          ) : <Caption>No notes in these bars{v.minVel > 0 ? ". Try lowering “Hide quiet notes”." : "."}</Caption>}
        </div>
      </Block>

      {inRange.length > 0 && (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <Block title="What’s being played">
            <dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm">
              <dt className="text-muted-foreground">Likely key</dt>
              <dd>{key ? <><span className="font-medium">{key.name}</span>{!key.clear && <span className="text-muted-foreground"> or {key.next.join(" or ")}</span>}</> : "–"}</dd>
              <dt className="text-muted-foreground">Range</dt>
              <dd className="tabular-nums">{noteName(lowN)} to {noteName(highN)}</dd>
              <dt className="text-muted-foreground">Notes</dt>
              <dd className="tabular-nums">{inRange.length}</dd>
            </dl>
            <h4 className="mt-5 mb-2 text-sm font-semibold">Pitches, by how long they sound</h4>
            <ul className="space-y-1.5">
              {used.map(({ pc, t }) => (
                <li key={pc} className="grid grid-cols-[2.5rem_minmax(0,1fr)_4.5rem] items-center gap-2 text-sm">
                  <span className="font-medium">{NOTE[pc]}</span>
                  <span className="bg-muted h-2"><span className="block h-full" style={{ width: `${(t / maxT) * 100}%`, background: COLOR }} /></span>
                  <span className="text-muted-foreground text-right tabular-nums">{Math.round((t / 4) * 10) / 10} beat{t === 4 ? "" : "s"}</span>
                </li>
              ))}
            </ul>
          </Block>
          <Block title="Every note">
            <div className="max-h-96 overflow-auto border">
              <Table>
                <TableHeader className="bg-background sticky top-0">
                  <TableRow><TableHead>Note</TableHead><TableHead>Starts at</TableHead><TableHead>Length</TableHead><TableHead className="text-right">Strength</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {[...inRange].sort((a, b) => a.step - b.step || b.midi - a.midi).map((n, i) => {
                    const live = pos >= 0 && pos >= n.step - lo && pos < n.step - lo + n.len
                    return (
                      <TableRow key={i} style={live ? { background: tint(COLOR, 25) } : undefined}>
                        <TableCell className="font-medium">{noteName(n.midi)}</TableCell>
                        <TableCell className="tabular-nums">{notePlace(n.step - lo, from)}</TableCell>
                        <TableCell className="tabular-nums">{noteLength(n.len, step * 1000)}</TableCell>
                        <TableCell className="text-right tabular-nums">{n.vel}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          </Block>
        </div>
      )}
    </div>
  )
}

/** The chords the notes spell, beat by beat, on the same timeline as the roll. */
function ChordLine({ chords, total, step }: { chords: { step: number; len: number; name: string }[]; total: number; step: number }) {
  return (
    <div className="relative h-8" aria-label="Chords" role="list">
      {chords.map((c, i) => {
        const live = step >= c.step && step < c.step + c.len
        return (
          <div key={i} role="listitem" className={cn("absolute inset-y-0 overflow-hidden border px-1.5 py-1 text-xs font-medium whitespace-nowrap", live ? "border-foreground" : "border-foreground/20")}
            style={{ left: `${(c.step / total) * 100}%`, width: `${(c.len / total) * 100}%`, background: tint(PART_COLOR.chords, live ? 55 : 14) }} title={c.name}>
            {c.name}
          </div>
        )
      })}
    </div>
  )
}

/** The whole stem’s waveform with bar lines; the chosen bars are marked, and a click moves the range there. */
function Overview({ peaks, total, first, from, to, onPick }: { peaks: number[]; total: number; first: number; from: number; to: number; onPick: (bar: number) => void }) {
  const W = peaks.length, H = 40
  const x = (bar: number) => ((bar - first) / total) * 100
  const d = peaks.map((p, i) => `M${i + 0.5} ${H / 2 - p * H * 0.46}V${H / 2 + p * H * 0.46}`).join("")
  return (
    <button type="button" className="relative block h-16 w-full cursor-pointer bg-muted text-left" aria-label="Pick bars on the waveform"
      onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onPick(first + Math.floor(((e.clientX - r.left) / r.width) * total)) }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
        <path d={d} stroke="var(--foreground)" strokeOpacity={0.45} strokeWidth={1} vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({ length: Math.floor((total - 1) / 8) }, (_, i) => <span key={i} className="absolute inset-y-0 w-px bg-border" style={{ left: `${x(first + (i + 1) * 8)}%` }} aria-hidden />)}
      <span className="absolute inset-y-0 border-x-2 border-foreground bg-foreground/10" style={{ left: `${x(from)}%`, width: `${x(to + 1) - x(from)}%` }} aria-hidden />
    </button>
  )
}
