import { useRef, useState } from "react"
import { ArrowLeft, Check, Play, Settings2 } from "lucide-react"
import { Link, useSearchParams } from "react-router"
import { Caption, PageHeader, SECTION_TITLE } from "@/components/page"
import { TabSwitch } from "@/components/seg"
import { Switch } from "@/components/ui/switch"
import { useKey } from "@/components/key-picker"
import { ListeningSheet, PlanLink, ProofBox, ReflectionCard, StuckPanel, WeeklyChallenge, YourWork } from "@/components/today/parts"
import { buildDay, PLAN_MIN } from "@/lib/day"
import { currentIdx, parseSession, PER_SPRINT, planDone, sessionAt, TOTAL_SESSIONS, type SessionRef } from "@/lib/sessions"
import { PracticeTimer } from "@/components/practice-timer"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Ring } from "@/components/stats"
import { SKILL_GUIDES } from "@/data/skill-guides"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { fmtDay, fmtMinutes, minutesBySession, streaks, todayISO, uid, update, usePref, useProgress, type Progress as Prog } from "@/lib/store"
import { cn } from "@/lib/utils"

export { PLAN_MIN }

/** A plan session is done once it's marked done (by hand, or by ticking off every step). */
export const sessionDone = (p: Prog, key: string) => !!p.sessionsDone?.[key]
const markSession = (key: string, on: boolean) => update((d) => { d.sessionsDone ??= {}; if (on) d.sessionsDone[key] = todayISO(); else delete d.sessionsDone[key] })
const SHORT: Record<string, string> = { mon: "Learn", mid: "Practice", fri: "Reference", wknd: "Build" }

/** The sprint's 14 sessions in order: done, skipped, next or still to come. Do them at your own pace. */
function SprintSessions({ p, si, sel, cur, onPick }: { p: Prog; si: number; sel: string; cur: number; onPick: (key: string) => void }) {
  const list = Array.from({ length: PER_SPRINT }, (_, i) => sessionAt(si * PER_SPRINT + i))
  const done = list.filter((x) => sessionDone(p, x.key)).length
  const skipped = list.filter((x) => x.idx < cur && !sessionDone(p, x.key))
  return (
    <section aria-labelledby="days-h" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="days-h" className="font-sans font-semibold">This sprint, session by session</h2>
        <p className="text-muted-foreground text-sm">
          {done} of {PER_SPRINT} done.{skipped.length > 0 && <> {skipped.length} skipped: <button type="button" className="text-foreground underline" onClick={() => onPick(skipped[0].key)}>open {skipped.length === 1 ? "it" : "the first"}</button> any time.</>} Take them at your own pace; the next one waits for you.
        </p>
      </div>
      <ol className="grid grid-cols-7 gap-1">
        {list.map((x) => {
          const isDone = sessionDone(p, x.key), isNext = x.idx === cur
          const state = isDone ? "done" : isNext ? "next" : x.idx < cur ? "skipped" : "upcoming"
          return (
            <li key={x.key}>
              <button type="button" onClick={() => onPick(x.key)} aria-current={x.key === sel ? "step" : undefined}
                aria-label={`Session ${x.sprintDay}, ${x.slotName}: ${state}${isDone ? `, ${fmtDay.format(new Date(p.sessionsDone![x.key] + "T00:00:00"))}` : ""}`}
                className={cn("grid w-full gap-1 border px-1 py-2 text-center text-xs leading-tight tabular-nums transition-[background-color,border-color] duration-150",
                  x.key === sel ? "border-foreground bg-foreground text-background" : isDone ? "border-transparent bg-[color-mix(in_oklab,var(--c)_22%,transparent)] hover:border-foreground" : state === "skipped" ? "border-dashed border-foreground/50 hover:border-foreground" : isNext ? "border-foreground hover:bg-muted" : "border-transparent text-muted-foreground hover:border-foreground/40")}>
                <span className="text-base font-medium">{x.sprintDay}</span>
                <span className="truncate">{SHORT[x.slot]}</span>
                <span className="flex h-3.5 items-center justify-center" aria-hidden="true">
                  {isDone ? <Check className="size-3.5" /> : isNext ? <span className="text-[10px] font-semibold">Next</span> : state === "skipped" ? <span className="text-[10px]">Skipped</span> : null}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/** A checkable row: checkbox, text, optional minutes and link. */
function CheckRow({ id, on, set, children, meta, link }: { id: string; on: boolean; set: (v: boolean) => void; children: React.ReactNode; meta?: React.ReactNode; link?: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <Checkbox id={id} checked={on} onCheckedChange={(v) => set(v === true)} className="mt-0.5" />
      <div className="min-w-0 flex-1 space-y-1">
        <Label htmlFor={id} className={cn("block leading-snug font-normal", on && "text-muted-foreground line-through decoration-foreground/30")}>{children}</Label>
        {meta}
      </div>
      {link && <div className="shrink-0">{link}</div>}
    </li>
  )
}

/** Session options behind one button: the 30-minute version. */
function DayOptions({ short, setShort }: { short: boolean; setShort: (v: boolean) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="ghost" size="sm" aria-expanded={open} aria-controls="day-options" onClick={() => setOpen(!open)}><Settings2 />Options{short ? " · 30 min" : ""}</Button>
      {open && (
        <div id="day-options" className="basis-full space-y-3 border p-4">
          <label className="flex items-center gap-3 text-sm">
            <Switch checked={short} onCheckedChange={setShort} />
            <span><span className="font-medium">30-minute version.</span> <span className="text-muted-foreground">One warm-up and the first steps of the session.</span></span>
          </label>
        </div>
      )}
    </>
  )
}

/** A heading for a part of the plan, with a count and time on the right. */
function PartHead({ id, n, title, meta }: { id: string; n?: number; title: string; meta?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 id={id} className={SECTION_TITLE}>{n !== undefined && <span className="text-muted-foreground mr-2 tabular-nums">{n}</span>}{title}</h2>
      {meta && <span className="text-muted-foreground text-sm tabular-nums">{meta}</span>}
    </div>
  )
}

export function TodayPage() {
  const p = useProgress()
  const today = todayISO()
  const [params, setParams] = useSearchParams()
  // Your next session, or one you open from the strip (a skipped one to catch up on, a done one, or a preview).
  const cur = currentIdx(p), allDone = planDone(p)
  const next = sessionAt(Math.min(cur, TOTAL_SESSIONS - 1))
  const ref: SessionRef = parseSession(params.get("session")) ?? next
  const sel = ref.key
  const isToday = ref.idx === next.idx, future = ref.idx > cur
  const pick = (key: string) => setParams((sp) => { if (key === next.key) sp.delete("session"); else sp.set("session", key); return sp })
  const { root, scale } = useKey()
  const [short, setShort] = usePref<boolean>("short-" + sel, false)
  const D = buildDay(p, ref, { root, scale, short })
  const { s, week, inPlan, slot, slotName, weekInSprint, sprintDay, plan, steps, warm, planMin } = D
  const [checks, setChecks] = usePref<Record<string, boolean>>("today-" + sel, {})
  const markedDone = sessionDone(p, sel)
  const tick = (k: string, v: boolean) => {
    const next = { ...checks, [k]: v }
    setChecks(next)
    // Checking off the last session step finishes the session.
    if (v && k.startsWith("s-") && steps.length && steps.every((st) => next[st.id]) && !markedDone) markSession(sel, true)
  }
  const minutes = minutesBySession(p).get(sel) ?? 0
  const { current } = streaks(p)
  const [mins, setMins] = useState(""), [note, setNote] = useState(""), [logged, setLogged] = useState<string | null>(null)
  const minsRef = useRef<HTMLInputElement>(null)

  const log = (e: React.FormEvent) => {
    e.preventDefault()
    const m = Math.round(Number(mins))
    if (!m || m < 1 || m > 600) return
    update((d) => {
      d.sessions.push({ id: uid(), date: today, minutes: m, focus: `Sprint ${s.n}: ${s.short}`, note: note.trim(), session: sel })
      if (minutes + m >= planMin) (d.sessionsDone ??= {})[sel] ??= today
    })
    setLogged(`Logged ${fmtMinutes(m)}.`)
    setMins("")
    setNote("")
  }

  const check = plan?.check ?? []
  const stepsDone = steps.filter((st) => checks[st.id]).length
  const warmDone = warm.filter((w) => checks[w.id]).length
  const total = [...warm, ...steps].reduce((a, x) => a + x.min, 0)
  const L = (link: { to: string; label: string }) => <PlanLink link={link} sel={sel} isToday={isToday} variant="ghost" />
  const dayIsDone = markedDone
  const practiceHref = `/today/practice${isToday ? "" : `?session=${sel}`}`
  const title = allDone && isToday ? "Plan complete" : isToday ? "Today" : markedDone ? "Looking back" : future ? "Coming up" : "Catching up"
  const doneOn = markedDone ? fmtDay.format(new Date(p.sessionsDone![sel] + "T00:00:00")) : null

  const [wrap, setWrap] = usePref<"log" | "reflect" | "proof">("today-wrap", "log")
  return (
    <div className="space-y-10" style={{ ["--c" as string]: `var(${s.c})` }}>
      <PageHeader title={title}>
        Session {ref.idx + 1} of {TOTAL_SESSIONS} · Week {week} of 12
        {doneOn && ` · Done ${doneOn}`}
        {allDone && isToday && " · You've finished every session. Revisit any of them below."}
        {!isToday && <> · <button type="button" className="text-foreground inline-flex items-center gap-1 underline" onClick={() => pick(next.key)}><ArrowLeft className="size-3.5" />Back to your next session</button></>}
      </PageHeader>

      <SprintSessions p={p} si={ref.si} sel={sel} cur={cur} onPick={pick} />

      {/* The day at a glance, with the one thing to do next */}
      <section aria-labelledby="focus-h" className="border-y border-foreground py-6">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
          <div className="min-w-0 space-y-4">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <span aria-hidden="true" className="size-2.5 bg-[var(--c)]" />
              <Link to={`/sprints/${s.n}`} className="font-medium hover:underline">Sprint {s.n}: {s.title}</Link>
              <span className="text-muted-foreground">· Session {sprintDay} of 14: {slotName} · about {fmtMinutes(total || planMin)}</span>
            </p>
            <h2 id="focus-h" className="max-w-3xl text-headline font-medium text-balance">{s.weeks[weekInSprint][slot]}</h2>
            {plan && <p className="text-lead max-w-2xl text-pretty"><span className="text-muted-foreground">By the end: </span>{plan.outcome}</p>}
            {plan?.variant && (
              <div className="max-w-2xl space-y-2 bg-muted/60 p-4">
                <div className="flex flex-wrap gap-1.5" role="list" aria-label="This practice block's three sessions">
                  {plan.variants.map((v, i) => (
                    <span key={v.label} role="listitem" className={cn("border px-2 py-0.5 text-xs", i === ref.variantIdx ? "border-foreground bg-foreground text-background" : "border-foreground/25 text-muted-foreground")}>Practice {i + 1} · {v.label}</span>
                  ))}
                </div>
                <p className="text-sm text-pretty"><span className="font-medium">This session’s focus. </span>{plan.variant.focus}</p>
              </div>
            )}
            {!future && plan && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-3 pt-2">
                <Button size="lg" asChild><Link to={practiceHref}><Play className="fill-current" />{stepsDone ? "Continue in practice mode" : "Start practice mode"}</Link></Button>
                <PracticeTimer compact label={`Sprint ${s.n} · Session ${sprintDay} of 14`} onStop={(m) => { setMins(String(m)); setWrap("log"); requestAnimationFrame(() => minsRef.current?.focus()) }} />
                <Button variant={markedDone ? "default" : "outline"} size="sm" aria-pressed={markedDone} onClick={() => markSession(sel, !markedDone)}><Check />{markedDone ? "Session done" : "Mark session done"}</Button>
                {markedDone && isToday === false && ref.idx + 1 === cur && cur < TOTAL_SESSIONS && <Button size="sm" variant="ghost" onClick={() => pick(next.key)}>Next session</Button>}
                <DayOptions short={short} setShort={setShort} />
              </div>
            )}
            {future && <p className="text-muted-foreground text-sm">A preview. It opens once you've finished the sessions before it. <button type="button" className="text-foreground underline" onClick={() => pick(next.key)}>Go to your next session</button></p>}
          </div>
          {!future && (
            <div className="flex items-center gap-5 lg:flex-col lg:gap-3">
              <Ring value={markedDone ? 1 : minutes / planMin} size={120} stroke={10} label={`${minutes} of ${planMin} planned minutes logged for this session`}>
                <div className="space-y-1"><p className="text-stat font-medium tabular-nums">{minutes}</p><p className="text-muted-foreground text-xs">of {planMin} min</p></div>
              </Ring>
              <div className="space-y-0.5 text-sm lg:text-center">
                <p className="font-medium">{dayIsDone ? "Session done" : `${stepsDone} of ${steps.length} steps`}</p>
                <p className="text-muted-foreground">{current > 0 ? `${current}-day streak` : "No streak yet"}</p>
              </div>
            </div>
          )}
        </div>
      </section>

      {plan && (
        <div className="grid items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          {/* The plan, in the order you do it */}
          <div className="min-w-0 space-y-10">
            <section aria-labelledby="warm-h" className="space-y-2">
              <PartHead id="warm-h" n={1} title="Warm up" meta={`${warmDone} of ${warm.length} · ${warm.reduce((a, x) => a + x.min, 0)} min`} />
              <ul className="divide-y border-y">
                {warm.map((w) => (
                  <CheckRow key={w.id} id={w.id} on={!!checks[w.id]} set={(v) => tick(w.id, v)}
                    meta={<span className="text-muted-foreground flex gap-2 text-xs tabular-nums">{w.tag && <span className="border border-foreground/40 px-1 text-foreground">{w.tag}</span>}{w.min} min</span>}
                    link={w.link && L(w.link)}>{w.text}</CheckRow>
                ))}
              </ul>
            </section>

            <section aria-labelledby="steps-h" className="space-y-2">
              <PartHead id="steps-h" n={2} title="Session" meta={`${stepsDone} of ${steps.length} · ${steps.reduce((a, x) => a + x.min, 0)} min`} />
              <Progress value={(stepsDone / Math.max(1, steps.length)) * 100} aria-hidden="true" className="h-1 [&>div]:bg-[var(--c)]" />
              <ol className="divide-y border-b">
                {steps.map((st, i) => (
                  <CheckRow key={st.id} id={st.id} on={!!checks[st.id]} set={(v) => tick(st.id, v)}
                    meta={<p className={cn("text-sm text-pretty", checks[st.id] ? "text-muted-foreground" : "")}>{st.text}</p>}
                    link={st.link && L(st.link)}>
                    <span className="flex flex-wrap items-baseline gap-2"><span className="text-muted-foreground tabular-nums">{i + 1}</span><span className="font-medium">{st.title}</span>{st.tag && <span className="border border-foreground/40 px-1 text-xs">{st.tag}</span>}<span className="text-muted-foreground text-xs tabular-nums">{st.min} min</span></span>
                  </CheckRow>
                ))}
              </ol>
              <StuckPanel smaller={D.smaller} stuck={D.stuck} sel={sel} isToday={isToday} />
            </section>

            {slot === "fri" && !future && <ListeningSheet p={p} sprintId={s.id} />}

            {!future && (
              <section aria-labelledby="wrap-h" className="space-y-4">
                <PartHead id="wrap-h" n={3} title="Wrap up" meta={dayIsDone ? "Session done" : undefined} />
                <TabSwitch label="Wrap up" value={wrap} onChange={setWrap} options={[["log", "Log time"], ["reflect", p.reflections?.[today] ? "Reflect ✓" : "Reflect"], ["proof", (p.proofs ?? []).some((x) => x.date === today) ? "Proof ✓" : "Proof of work"]]} />
                {wrap === "log" && (
                  <div className="space-y-3">
                    <form onSubmit={log} className="grid items-end gap-3 sm:grid-cols-[7rem_minmax(0,1fr)_auto]">
                      <div className="grid gap-1.5"><Label htmlFor="td-min">Minutes</Label><Input ref={minsRef} id="td-min" type="number" inputMode="numeric" min={1} max={600} value={mins} onChange={(e) => setMins(e.target.value)} placeholder={String(planMin)} className="text-base tabular-nums sm:text-sm" /></div>
                      <div className="grid gap-1.5"><Label htmlFor="td-note">What happened (optional)</Label><Input id="td-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What worked, what was slow" autoComplete="off" className="text-base sm:text-sm" /></div>
                      <Button type="submit" disabled={!Number(mins)}>Log session</Button>
                    </form>
                    {logged && <p className="text-sm" role="status">{logged} <button type="button" className="underline" onClick={() => setWrap("reflect")}>Reflect next</button>.</p>}
                    <Caption>Stopping the timer fills in the minutes. Logged today, against Sprint {s.n}, session {sprintDay}. Logging the session's planned minutes, or ticking off every step, marks it done.</Caption>
                  </div>
                )}
                {wrap === "reflect" && <ReflectionCard bare p={p} date={today} skills={plan.skills.map((i) => ({ key: s.id + "-" + i, name: s.skills[i] }))} />}
                {wrap === "proof" && <ProofBox bare p={p} date={today} sprintId={s.id} titles={steps.map((st) => st.title!).filter(Boolean)} />}
              </section>
            )}
          </div>

          {/* Reference for the day: what done looks like, the skills, your material, the week's challenge */}
          <aside className="min-w-0 space-y-10">
            <section aria-labelledby="check-h" className="space-y-2">
              <PartHead id="check-h" title="Done when" />
              <ul className="divide-y border-y">
                {check.map((c, i) => <CheckRow key={i} id={`c${i}`} on={!!checks["c" + i]} set={(v) => tick("c" + i, v)}>{c}</CheckRow>)}
              </ul>
              {plan.tip && <p className="text-sm text-pretty"><span className="font-medium">Tip. </span>{plan.tip}</p>}
            </section>
            <section aria-labelledby="skills-h" className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id="skills-h" className={SECTION_TITLE}>Skills</h2>
                <Link to={`/sprints/${s.n}`} className="text-sm whitespace-nowrap underline">All skills</Link>
              </div>
              <ul className="divide-y border-y">
                {plan.skills.map((idx) => {
                  const key = s.id + "-" + idx, g = SKILL_GUIDES[key], n = p.skillSteps?.[key]?.length ?? 0, learned = !!p.done[key]
                  return (
                    <li key={key} className="flex items-center gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm leading-snug">{s.skills[idx]}</p>
                        {g && <p className={cn("text-xs tabular-nums", learned ? "text-foreground" : "text-muted-foreground")}>{learned ? "Learned" : `${n} of ${g.steps.length} walkthrough steps`}</p>}
                      </div>
                      <Button size="sm" variant="ghost" asChild><Link to={`/sprints/${s.n}?skill=${key}`}>{learned ? "Review" : n ? "Continue" : "Walk through"}</Link></Button>
                    </li>
                  )
                })}
              </ul>
            </section>
            <YourWork p={p} sel={sel} isToday={isToday} />
            {inPlan && <WeeklyChallenge p={p} week={week} sel={sel} isToday={isToday} />}
          </aside>
        </div>
      )}
    </div>
  )
}
