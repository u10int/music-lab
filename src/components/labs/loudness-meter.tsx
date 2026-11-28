import { useRef, useState } from "react"
import { FileAudio, Loader2 } from "lucide-react"
import { Block, Caption } from "@/components/page"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { Loudness } from "@/lib/loudness-core"
import { measureFile, playbackGain, PLATFORMS } from "@/lib/loudness"
import { usePref } from "@/lib/store"
import { cn } from "@/lib/utils"

type Slot = "mine" | "ref"
interface Saved { name: string; l: Loudness }
const LABEL: Record<Slot, string> = { mine: "Your track", ref: "Reference" }
const COLOR: Record<Slot, string> = { mine: "var(--s5)", ref: "var(--s2)" }
const f1 = (v: number) => (Number.isFinite(v) ? (Math.round(v * 10) / 10).toFixed(1).replace("-", "−") : "–")
const sign = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(Math.round(v * 10) / 10).toFixed(1)

/** Measure an export (and a reference) the way streaming services do, and see what they’d do to it. */
export function LoudnessMeter() {
  const [saved, setSaved] = usePref<Partial<Record<Slot, Saved>>>("loudness-meter", {})
  const [busy, setBusy] = useState<Slot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputs = { mine: useRef<HTMLInputElement>(null), ref: useRef<HTMLInputElement>(null) }

  const load = async (slot: Slot, file: File) => {
    setError(null); setBusy(slot)
    try {
      const l = await measureFile(file)
      setSaved({ ...saved, [slot]: { name: file.name, l } })
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.")
    } finally {
      setBusy(null)
    }
  }
  const mine = saved.mine?.l, ref = saved.ref?.l
  const slots = (["mine", "ref"] as Slot[]).filter((s) => saved[s])

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2">
        {(["mine", "ref"] as Slot[]).map((slot) => (
          <div key={slot} className="space-y-2 border p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-semibold"><span className="inline-block size-3" style={{ background: COLOR[slot] }} aria-hidden />{LABEL[slot]}</h3>
              {slot === "ref" && <span className="text-muted-foreground text-xs">Optional</span>}
            </div>
            <input ref={inputs[slot]} type="file" accept="audio/*,.wav,.aif,.aiff,.mp3,.flac,.m4a" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { const f = e.target.files?.[0]; if (f) void load(slot, f); e.target.value = "" }} />
            <Button variant={slot === "mine" ? "default" : "outline"} disabled={busy !== null} onClick={() => inputs[slot].current?.click()}>
              {busy === slot ? <Loader2 className="animate-spin" /> : <FileAudio />}{saved[slot] ? "Load another" : slot === "mine" ? "Load your export" : "Load a reference"}
            </Button>
            <p className="text-muted-foreground min-h-5 truncate text-sm">{busy === slot ? "Measuring…" : saved[slot]?.name ?? (slot === "mine" ? "A WAV of your master or rough mix." : "A finished track in the same genre, for comparison.")}</p>
          </div>
        ))}
      </div>
      {error && <p role="alert" className="text-destructive text-sm">{error}</p>}
      <Caption>Files stay in this browser: nothing is uploaded. Load lossless files (WAV or AIFF) where you can, since MP3 encoding changes the peaks.</Caption>

      {slots.length > 0 && (
        <>
          <Block title="Readings">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Measure</TableHead>
                    {slots.map((s) => <TableHead key={s} className="text-right">{LABEL[s]}</TableHead>)}
                    {mine && ref && <TableHead className="text-right">Difference</TableHead>}
                    <TableHead>What it means</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {([
                    ["Integrated loudness", "LUFS", (l: Loudness) => l.integrated, "The whole track’s average loudness: the number streaming services turn up or down to."],
                    ["Max short-term", "LUFS", (l: Loudness) => l.maxShort, "The loudest 3 seconds, usually the drop."],
                    ["Max momentary", "LUFS", (l: Loudness) => l.maxMomentary, "The loudest 400 ms."],
                    ["Loudness range", "LU", (l: Loudness) => l.range, "How much the level moves between quiet and loud sections."],
                    ["True peak", "dBTP", (l: Loudness) => l.truePeak, "The highest peak, including overshoots between samples. Keep it under −1."],
                    ["Peak to loudness", "LU", (l: Loudness) => l.truePeak - l.integrated, "Peak minus integrated loudness: lower means more squashed."],
                  ] as const).map(([name, unit, get, means]) => (
                    <TableRow key={name}>
                      <TableCell className="font-medium whitespace-nowrap">{name}</TableCell>
                      {slots.map((s) => <TableCell key={s} className="text-right whitespace-nowrap tabular-nums">{f1(get(saved[s]!.l))} {unit}</TableCell>)}
                      {mine && ref && <TableCell className="text-right whitespace-nowrap tabular-nums">{sign(get(mine) - get(ref))}</TableCell>}
                      <TableCell className="text-muted-foreground min-w-64 text-sm">{means}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {mine && <Advice l={mine} refL={ref} />}
          </Block>

          <Block title="Loudness over time" description="Short-term loudness (3-second windows). The dashed line is −14 LUFS, the level most services play at.">
            <Curves saved={saved} />
          </Block>

          {mine && (
            <Block title="On streaming services" description="What each service would do to your track at its default setting.">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader><TableRow><TableHead>Service</TableHead><TableHead className="text-right">Plays at</TableHead><TableHead className="text-right">Your track</TableHead><TableHead className="text-right">Change</TableHead><TableHead>Notes</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {PLATFORMS.map((p) => {
                      const g = playbackGain(mine, p.target, p.raises)
                      return (
                        <TableRow key={p.name}>
                          <TableCell className="font-medium">{p.name}</TableCell>
                          <TableCell className="text-right tabular-nums">{p.target === null ? "As is" : `${f1(p.target)} LUFS`}</TableCell>
                          <TableCell className="text-right tabular-nums">{f1(mine.integrated + g)} LUFS</TableCell>
                          <TableCell className={cn("text-right tabular-nums", g < -0.05 && "font-medium")}>{Math.abs(g) < 0.05 ? "None" : `${sign(g)} dB`}</TableCell>
                          <TableCell className="text-muted-foreground min-w-56 text-sm">{p.note ?? (p.raises ? "Turns quieter tracks up, but only as far as the peaks allow." : "Turns loud tracks down; leaves quieter ones as they are.")}</TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
              <Caption className="mt-3">
                Levels from <a className="underline" href="https://support.spotify.com/us/artists/article/loudness-normalization/" target="_blank" rel="noreferrer">Spotify for Artists</a> and <a className="underline" href="https://www.izotope.com/en/learn/mastering-for-streaming-platforms.html" target="_blank" rel="noreferrer">iZotope’s platform comparison</a> (July 2025); services change these now and then. Turning up is worked out with 1 dB of true-peak headroom, as Spotify describes. DJs and clubs don’t normalize at all.
              </Caption>
            </Block>
          )}
        </>
      )}
    </div>
  )
}

/** The few things worth acting on, in plain words. */
function Advice({ l, refL }: { l: Loudness; refL?: Loudness }) {
  const tips: string[] = []
  if (l.truePeak > -1) tips.push(`True peak is ${f1(l.truePeak)} dBTP. Set your limiter’s ceiling to −1 dB (−2 dB if you master louder than −14 LUFS) so lossy encoding doesn’t distort it.`)
  if (l.integrated > -9) tips.push(`At ${f1(l.integrated)} LUFS, most services will turn this down by ${f1(Math.abs(-14 - l.integrated))} dB or more. It won’t play louder than other tracks, just more squashed, so push the limiter less.`)
  else if (l.integrated < -18) tips.push(`At ${f1(l.integrated)} LUFS it’s quiet: services that don’t turn tracks up will play it well below others. Bring the master up with the limiter, or check your mix levels.`)
  if (refL && Number.isFinite(refL.integrated)) {
    const d = l.integrated - refL.integrated
    if (Math.abs(d) >= 1) tips.push(`Your track is ${f1(Math.abs(d))} LU ${d > 0 ? "louder" : "quieter"} than the reference. When you compare mixes by ear, turn the louder one down by that much first, or the louder one will always sound better.`)
    if (l.range > refL.range + 3) tips.push(`Your loudness range (${f1(l.range)} LU) is much wider than the reference’s (${f1(refL.range)} LU): the quiet sections may drop away. Check the intro and breakdown levels.`)
  }
  if (!tips.length) tips.push("Nothing stands out: the loudness and peaks are in a sensible place for streaming.")
  return (
    <ul className="mt-4 space-y-2 border-t pt-4 text-sm">
      {tips.map((t) => <li key={t} className="text-pretty">{t}</li>)}
    </ul>
  )
}

/** Short-term loudness curves for both files on one chart. */
function Curves({ saved }: { saved: Partial<Record<Slot, Saved>> }) {
  const W = 600, H = 160, lo = -40, hi = 0
  const dur = Math.max(...(["mine", "ref"] as Slot[]).map((s) => saved[s]?.l.duration ?? 0), 1)
  const y = (v: number) => H - ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * H
  const path = (l: Loudness) => {
    const dt = 0.5
    let d = "", pen = false
    l.curve.forEach((v, i) => {
      const x = ((i * dt + 1.5) / dur) * W
      if (!Number.isFinite(v) || v < lo) { pen = false; return }
      d += `${pen ? "L" : "M"}${x.toFixed(1)} ${y(v).toFixed(1)}`
      pen = true
    })
    return d
  }
  return (
    <div className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-2">
      <div className="text-muted-foreground relative h-40 text-[11px] tabular-nums" aria-hidden>
        {[0, -10, -20, -30, -40].map((v) => <span key={v} className="absolute right-0 -translate-y-1/2" style={{ top: `${(y(v) / H) * 100}%` }}>{v}</span>)}
      </div>
      <div className="space-y-1">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-40 w-full bg-muted" role="img" aria-label="Short-term loudness over time">
          {[-10, -20, -30].map((v) => <line key={v} x1={0} x2={W} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth={1} vectorEffect="non-scaling-stroke" />)}
          <line x1={0} x2={W} y1={y(-14)} y2={y(-14)} stroke="var(--foreground)" strokeDasharray="4 4" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          {(["ref", "mine"] as Slot[]).map((s) => saved[s] && <path key={s} d={path(saved[s]!.l)} fill="none" stroke={COLOR[s]} strokeWidth={2} vectorEffect="non-scaling-stroke" />)}
        </svg>
        <div className="text-muted-foreground flex justify-between text-[11px] tabular-nums" aria-hidden><span>0:00</span><span>{Math.floor(dur / 60)}:{String(Math.round(dur % 60)).padStart(2, "0")}</span></div>
        <div className="flex flex-wrap gap-4 text-sm">{(["mine", "ref"] as Slot[]).filter((s) => saved[s]).map((s) => <span key={s} className="flex items-center gap-2"><span className="inline-block h-0.5 w-5" style={{ background: COLOR[s] }} aria-hidden />{LABEL[s]}</span>)}</div>
      </div>
    </div>
  )
}
