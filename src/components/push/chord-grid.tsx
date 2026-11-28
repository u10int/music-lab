import { useState } from "react"
import { playNote } from "@/audio/engine"
import { Caption } from "@/components/page"
import { PadGrid, type Pad } from "@/components/pad-grid"
import { Seg } from "@/components/seg"
import { spellScale } from "@/data/labs"
import { SHARP } from "@/data/push"
import { usePref } from "@/lib/store"
import { noteName, type Theory } from "@/lib/theory"
import { cn } from "@/lib/utils"

type Mode = "key" | "chr"
type Rows = "4ths" | "3rds" | "seq"
type XY = [number, number]

/** The MIDI note under each pad, as Push lays them out: pads[r][c], row 0 at the bottom. */
function padNotes(T: Theory, mode: Mode, rows: Rows) {
  const iv = T.sc.iv, root = T.pc
  const base = 36 + root + (root > 5 ? -12 : 0) + 12
  const step = { "4ths": 3, "3rds": 2, seq: 8 }[mode === "key" ? rows : "4ths"]
  const out: number[][] = []
  for (let r = 0; r < 8; r++) {
    const row: number[] = []
    for (let c = 0; c < 8; c++) {
      if (mode === "key") {
        const d = c + r * step
        row.push(base + 12 * Math.floor(d / 7) + iv[d % 7])
      } else row.push(base + c + r * 5)
    }
    out.push(row)
  }
  return out
}

/** Semitones above the root of a diatonic chord in root position. */
function stack(T: Theory, d: number, sevenths: boolean) {
  const iv = T.sc.iv, steps = sevenths ? [0, 2, 4, 6] : [0, 2, 4]
  return steps.map((k) => iv[(d + k) % 7] + 12 * Math.floor((d + k) / 7) - iv[d])
}

/** Reach between pads: moving across a row is easier than stretching between rows. */
const dist = (a: XY, b: XY) => Math.abs(a[0] - b[0]) + 1.5 * Math.abs(a[1] - b[1])

/**
 * Where each chord sits: for every pad that could be its root, the nearest pad
 * for each chord tone above it, then the most compact shape, kept close to the
 * last chord's root so the hand moves as little as possible.
 */
function shapes(T: Theory, prog: number[], sevenths: boolean, grid: number[][]) {
  const at = new Map<number, XY[]>()
  grid.forEach((row, r) => row.forEach((m, c) => at.set(m, [...(at.get(m) ?? []), [c, r]])))
  const out: XY[][] = []
  let prev: XY = [1.5, 1.5]
  for (const d of prog) {
    const rootPc = (T.pc + T.sc.iv[d]) % 12, ints = stack(T, d, sevenths)
    let best: { pads: XY[]; cost: number } | null = null
    for (const [m, list] of at) {
      if (m % 12 !== rootPc) continue
      for (const rp of list) {
        const pads: XY[] = [rp]
        let spread = 0, ok = true
        for (const i of ints.slice(1)) {
          const opts = at.get(m + i)
          if (!opts) { ok = false; break }
          const near = opts.reduce((a, b) => (dist(b, rp) < dist(a, rp) ? b : a))
          spread += dist(near, rp)
          pads.push(near)
        }
        if (!ok) continue
        const cost = spread + 0.7 * dist(rp, prev)
        if (!best || cost < best.cost) best = { pads, cost }
      }
    }
    const pads = best?.pads ?? []
    out.push(pads)
    if (pads.length) prev = pads[0]
  }
  return out
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`
function move([dc, dr]: XY) {
  const parts: string[] = []
  if (dr) parts.push(`${plural(Math.abs(dr), "row")} ${dr > 0 ? "up" : "down"}`)
  if (dc) parts.push(`${plural(Math.abs(dc), "pad")} ${dc > 0 ? "right" : "left"}`)
  return parts.join(" and ")
}
const TONE_NAMES = ["root", "3rd", "5th", "7th"]
const same = (a: XY[], b: XY[]) => a.length === b.length && a.every((p, i) => p[0] - a[0][0] === b[i][0] - b[0][0] && p[1] - a[0][1] === b[i][1] - b[0][1])

/** The progression's chords on Push's 8×8 note grid, following playback. */
export function PushChordGrid({ T, prog, names, sevenths, current }: { T: Theory; prog: number[]; names: string[]; sevenths: boolean; current: number }) {
  const [mode, setMode] = usePref<Mode>("note-mode", "key")
  const [rows, setRows] = usePref<Rows>("note-rows", "4ths")
  const [pick, setPick] = useState(0)
  const grid = padNotes(T, mode, rows)
  const all = shapes(T, prog, sevenths, grid)
  const sel = current >= 0 && current < prog.length ? current : Math.min(pick, prog.length - 1)
  const pads = all[sel] ?? []
  const iv = T.sc.iv, spelled = spellScale(T.pc, iv)

  const label = (m: number) => {
    const pc = (((m - T.pc) % 12) + 12) % 12, idx = iv.indexOf(pc)
    return idx > -1 ? spelled[idx] : SHARP[m % 12]
  }
  const rowsOut: Pad[][] = []
  for (let r = 7; r >= 0; r--) {
    rowsOut.push(grid[r].map((m, c) => {
      const k = pads.findIndex(([pc, pr]) => pc === c && pr === r)
      const pc = (((m - T.pc) % 12) + 12) % 12, inScale = iv.includes(pc)
      return {
        tone: k > -1 ? "hit" : inScale ? "in" : "off",
        label: label(m),
        style: k === 0 ? { boxShadow: "inset 0 0 0 2px var(--foreground)" } : undefined,
        aria: `${noteName(m)}${k > -1 ? `, ${TONE_NAMES[k]} of ${names[sel]}` : ""}`,
        onPress: () => playNote(m),
      }
    }))
  }

  const playChord = (i: number) => {
    const g = all[i] ?? []
    g.forEach(([c, r]) => playNote(grid[r][c]))
  }

  const [rc, rr] = pads[0] ?? [0, 0]
  const shape = pads.slice(1).map(([c, r], i) => `the ${TONE_NAMES[i + 1]} ${move([c - rc, r - rr])}`).join(", ")
  const prevPads = sel > 0 ? all[sel - 1] : null
  const fromLast = prevPads?.length && pads.length
    ? same(prevPads, pads)
      ? `Same shape as ${names[sel - 1]}${move([rc - prevPads[0][0], rr - prevPads[0][1]]) ? `, moved ${move([rc - prevPads[0][0], rr - prevPads[0][1]])}` : ""}.`
      : `From ${names[sel - 1]}, the root moves ${move([rc - prevPads[0][0], rr - prevPads[0][1]]) || "nowhere"}.`
    : ""

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Seg label="Note mode" value={mode} onChange={setMode} options={[["key", "In Key"], ["chr", "Chromatic"]]} />
        {mode === "key" && <Seg label="Row interval" value={rows} onChange={setRows} options={[["4ths", "4ths"], ["3rds", "3rds"], ["seq", "Sequential"]]} />}
      </div>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <figure className="space-y-2">
          <PadGrid rows={rowsOut} label={`Push pads with ${names[sel]} highlighted, ${mode === "key" ? "In Key" : "Chromatic"}`} />
          <figcaption className="text-muted-foreground text-sm">Outlined pad: the chord's root. Tap any pad to hear it.</figcaption>
        </figure>
        <div className="space-y-3">
          <h3 className="font-semibold">{names[sel]} on the grid</h3>
          {pads.length ? (
            <p className="text-sm">
              Root on row {rr + 1}, pad {rc + 1} from the left. Then {shape}. {fromLast}
            </p>
          ) : <p className="text-muted-foreground text-sm">This chord doesn't fit on the grid in this layout.</p>}
          <Caption>
            {mode === "key"
              ? rows === "4ths"
                ? "In Key with 4ths, every chord in the key is the same shape, so a progression is one hand shape sliding around the grid."
                : rows === "3rds"
                  ? "With 3rds, chord tones stack straight up a column: one finger per row."
                  : "Sequential lays scale notes out in lines of eight, so chords are every other pad along a row."
              : "In Chromatic, major and minor chords are different shapes, and out-of-key pads are dark. Shapes stay the same in every key."}
          </Caption>
          <ol className="grid grid-cols-4 gap-2" aria-label="Every chord in the progression">
            {all.map((g, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => { setPick(i); playChord(i) }}
                  aria-label={`Bar ${i + 1}: ${names[i]}. Show and play it`}
                  aria-pressed={i === sel}
                  className={cn("grid w-full gap-1 border p-1.5 text-left text-xs transition-[scale,background-color] duration-150 active:scale-[0.96]", i === sel ? "border-foreground" : "border-border hover:bg-accent")}
                >
                  <span className="grid grid-cols-8 gap-px" aria-hidden>
                    {Array.from({ length: 64 }, (_, j) => {
                      const r = 7 - Math.floor(j / 8), c = j % 8
                      const k = g.findIndex(([pc, pr]) => pc === c && pr === r)
                      return <span key={j} className={cn("aspect-square", k === 0 ? "bg-foreground" : k > 0 ? "bg-[var(--c)]" : "bg-pad-empty")} />
                    })}
                  </span>
                  <span className="truncate">{names[i]}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  )
}
