import { Link, Navigate, useParams } from "react-router"
import { ArrangementMap } from "@/components/labs/arrangement-map"
import { DrumPatterns } from "@/components/labs/drum-lab"
import { EarTraining } from "@/components/labs/ear-training"
import { MixLab } from "@/components/labs/mix-lab"
import { ScalesLab } from "@/components/labs/scales-lab"
import { SliceLab } from "@/components/labs/slice-lab"
import { SynthLab } from "@/components/labs/synth-lab"
import { Block } from "@/components/page"
import { DrumLayouts } from "@/components/push/drum-layouts"
import { SprintShortcuts } from "@/components/push/recording"
import { References, Resources, Stuck } from "@/components/sprint-sections"
import { SkillList } from "@/components/skill-list"
import { SprintProofs, SprintRetro } from "@/components/today/retro"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { SPRINTS } from "@/data/sprints"
import { fmtDay, minutesBySession, update, useProgress, type Progress } from "@/lib/store"
import { currentIdx, PER_SPRINT, sessionAt, sprintDates } from "@/lib/sessions"
import { cn } from "@/lib/utils"

const LAB: Record<string, [string, () => React.ReactNode]> = {
  s1: ["The Push drum layout and starter patterns", () => <div className="space-y-10"><DrumLayouts /><DrumPatterns families={["wave", "phonk", "driftwave"]} /><p className="text-sm">These are the wave and phonk patterns this sprint works on. <Link to="/labs/drums" className="underline">All 120 patterns</Link> are on the drums page.</p></div>],
  s2: ["Scales and chords on the grid", () => <ScalesLab />],
  s3: ["Synth playground", () => <div className="space-y-4"><SynthLab /><p className="text-sm">Want to hear the sounds for your genres? <Link to="/labs/sound-design" className="underline">Play the genre sounds</Link>.</p></div>],
  s4: ["How Slice mode maps a loop to pads", () => <SliceLab />],
  s5: ["Arrangement map", () => <div className="space-y-4"><ArrangementMap /><p className="text-sm">Ready to plan your own? <Link to="/planner" className="underline">Open the track planner</Link>.</p></div>],
  s6: ["Mix references", () => <MixLab />],
}

/** Big progress figure, the sprint's 14 sessions with the minutes logged on each, and the goal. */
function SprintHeader({ p, s, isNow }: { p: Progress; s: (typeof SPRINTS)[number]; isNow: boolean }) {
  const keys = s.skills.map((_, i) => s.id + "-" + i), learned = keys.filter((k) => p.done[k]).length
  const pct = Math.round(((learned + (p.shipped[s.id] ? 1 : 0)) / (keys.length + 1)) * 100)
  const bySession = minutesBySession(p), cur = currentIdx(p), si = s.n - 1
  const days = Array.from({ length: PER_SPRINT }, (_, i) => {
    const ref = sessionAt(si * PER_SPRINT + i)
    return { ref, m: bySession.get(ref.key) ?? 0, done: !!p.sessionsDone?.[ref.key], isNext: ref.idx === cur }
  })
  const total = days.reduce((a, x) => a + x.m, 0), top = Math.max(120, ...days.map((x) => x.m))
  const doneCount = days.filter((x) => x.done).length, when = sprintDates(p, si)
  return (
    <header className="space-y-6">
      <div className="grid items-end gap-6 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="space-y-2">
          <p className="text-muted-foreground text-sm">Sprint {s.n} of 6 · {doneCount} of {PER_SPRINT} sessions done{when ? ` · ${fmtDay.format(new Date(when.from + "T00:00:00"))}${when.to !== when.from ? ` to ${fmtDay.format(new Date(when.to + "T00:00:00"))}` : ""}` : ""}{isNow ? " · Now" : ""}</p>
          <h1 className="text-title font-medium text-balance">{s.title}</h1>
          <p className="text-lead max-w-2xl text-pretty">{s.goal}</p>
        </div>
        <div className="flex items-end gap-5 md:justify-end">
          <p className="leading-none">
            <span className="block text-7xl font-medium tabular-nums sm:text-8xl">{pct}<span className="text-3xl">%</span></span>
          </p>
          <dl className="grid gap-1 pb-1 text-sm tabular-nums">
            <div className="flex gap-2"><dt className="text-muted-foreground">Skills</dt><dd>{learned} of {keys.length}</dd></div>
            <div className="flex gap-2"><dt className="text-muted-foreground">Deliverable</dt><dd>{p.shipped[s.id] ? "Shipped" : "Not yet"}</dd></div>
            <div className="flex gap-2"><dt className="text-muted-foreground">Practiced</dt><dd>{total >= 60 ? `${Math.floor(total / 60)} h ${total % 60} m` : `${total} min`}</dd></div>
          </dl>
        </div>
      </div>
      <div className="border-t border-foreground pt-3">
        <ol className="grid grid-cols-14 gap-1" aria-label="Practice minutes logged on each session of this sprint">
          {days.map((x, i) => (
            <li key={x.ref.key} className={cn("grid min-w-0 gap-1.5", i === 7 && "border-l border-foreground/30 pl-1")}>
              <Link to={`/today?session=${x.ref.key}`} className="relative block h-16 bg-[color-mix(in_oklab,var(--foreground)_5%,transparent)] hover:outline hover:outline-foreground" aria-hidden="true" tabIndex={-1}>
                <span className="absolute inset-x-0 bottom-0 bg-[var(--c)] transition-[height] duration-500" style={{ height: `${(x.m / top) * 100}%` }} />
                {x.done && <span className="absolute top-1 left-1/2 size-1.5 -translate-x-1/2 bg-foreground" />}
              </Link>
              <span className={cn("truncate text-center text-[11px] leading-tight tabular-nums", x.isNext ? "font-semibold" : "text-muted-foreground")}>{x.ref.sprintDay}</span>
              <span className="sr-only">Session {x.ref.sprintDay}, {x.ref.slotName}: {x.m} minutes{x.done ? ", done" : ""}{x.isNext ? ", next up" : ""}</span>
            </li>
          ))}
        </ol>
        <p className="text-muted-foreground mt-2 flex flex-wrap gap-x-4 text-xs">
          <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2 bg-[var(--c)]" aria-hidden="true" />Minutes logged</span>
          <span className="inline-flex items-center gap-1.5"><i className="inline-block size-1.5 bg-foreground" aria-hidden="true" />Session done</span>
        </p>
      </div>
    </header>
  )
}

export function SprintPage() {
  const { n } = useParams()
  const p = useProgress()
  const s = SPRINTS.find((x) => String(x.n) === n)
  if (!s) return <Navigate to="/" replace />
  const cur = currentIdx(p), si = s.n - 1
  const isNow = cur >= si * PER_SPRINT && cur < (si + 1) * PER_SPRINT
  const w1 = s.n * 2 - 1

  return (
    <div className="space-y-10" style={{ ["--c" as string]: `var(${s.c})` }}>
      <SprintHeader p={p} s={s} isNow={isNow} />

      <SkillList s={s} />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="space-y-4">
            <div className="space-y-1"><h2 className="font-sans font-semibold">Done when</h2><p className="text-pretty">{s.done}</p></div>
            <div className="space-y-1"><h2 className="font-sans font-semibold">When to use the mouse</h2><p className="text-pretty">{s.mouse}</p></div>
            <Separator />
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-sans font-semibold">Deliverable</h2>
              <Label className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm">
                <Checkbox checked={!!p.shipped[s.id]} onCheckedChange={(v) => update((d) => { d.shipped[s.id] = v === true })} />Shipped
              </Label>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="grid h-full grid-rows-[auto_1fr] gap-1.5">
              <Label htmlFor={"log-" + s.id} className="text-base font-semibold">Practice log</Label>
              <Textarea id={"log-" + s.id} value={p.log[s.id] ?? ""} onChange={(e) => update((d) => { d.log[s.id] = e.target.value })} placeholder="Swing at 58% finally felt right. Note Repeat still awkward. Next: groove pool?" className="min-h-24 text-base sm:text-sm" />
          </CardContent>
        </Card>
      </div>

      <Block title="Session by session" description="Done in order, at your own pace. Each week is seven sessions: learn, three practice, reference, then two build sessions.">
        <div className="space-y-3">
          {s.weeks.map((w, wi) => {
            const wn = w1 + wi
            // The sessions in each column: [first session number in the sprint, how many].
            const slots: [string, string, number, number][] = [["Learn", w.mon, 1, 1], ["Practice ×3", w.mid, 2, 3], ["Reference", w.fri, 5, 1], ["Build ×2", w.wknd, 6, 2]]
            return (
              <div key={wn} className="grid gap-2 md:grid-cols-[110px_repeat(4,minmax(0,1fr))]">
                <div className="text-sm"><b className="block">Week {wn}</b><span className="text-muted-foreground">Sessions {wi * 7 + 1}–{wi * 7 + 7}</span></div>
                {slots.map(([d, t, first, n]) => {
                  const refs = Array.from({ length: n }, (_, k) => sessionAt(si * PER_SPRINT + wi * 7 + first - 1 + k))
                  const next = refs.some((r) => r.idx === cur), done = refs.filter((r) => p.sessionsDone?.[r.key]).length
                  const open = refs.find((r) => !p.sessionsDone?.[r.key]) ?? refs[0]
                  return (
                    <Link key={d} to={`/today?session=${open.key}`} className={cn("group flex flex-col border bg-card p-3 text-sm transition-[border-color] duration-150 hover:border-foreground", next && "border-foreground")}>
                      <div className="text-muted-foreground mb-1 flex justify-between text-xs"><span>{d}</span>{next ? <span className="text-foreground font-semibold">Next</span> : done ? <span>{done === n ? "Done" : `${done} of ${n} done`}</span> : null}</div>
                      <div className="text-pretty">{t}</div>
                      <span className="text-muted-foreground mt-auto pt-2 text-xs group-hover:text-foreground group-hover:underline">Open session {open.sprintDay}</span>
                    </Link>
                  )
                })}
              </div>
            )
          })}
        </div>
      </Block>

      <SprintProofs p={p} s={s} />
      <SprintRetro p={p} s={s} />

      <Card><CardContent className="space-y-6"><h2 className="text-heading font-medium">{LAB[s.id][0]}</h2>{LAB[s.id][1]()}</CardContent></Card>
      {s.id === "s2" && <Card><CardContent className="space-y-4"><h2 className="text-heading font-medium">Ear training</h2><EarTraining /></CardContent></Card>}
      <SprintShortcuts sprintId={s.id} />
      <References s={s} />
      <Resources s={s} />
      <Stuck s={s} />
    </div>
  )
}
