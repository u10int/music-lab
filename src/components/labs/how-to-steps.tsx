import type { ReactNode } from "react"
import { INSTRUMENT_TOUR, setupSteps, techniquesFor } from "@/data/sound-howto"

/** Split "## Heading" markers into groups of steps. */
function groups(steps: string[]): { title?: string; items: string[] }[] {
  const out: { title?: string; items: string[] }[] = []
  for (const s of steps) {
    if (s.startsWith("## ")) out.push({ title: s.slice(3), items: [] })
    else (out.at(-1) ?? out[out.push({ items: [] }) - 1]).items.push(s)
  }
  return out.filter((g) => g.items.length)
}

function StepList({ items, start }: { items: string[]; start: number }) {
  return (
    <ol className="space-y-1.5 text-sm" start={start}>
      {items.map((t, i) => (
        <li key={i} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-1.5">
          <span className="text-muted-foreground font-semibold tabular-nums">{start + i}</span>
          <span className="text-pretty">{t}</span>
        </li>
      ))}
    </ol>
  )
}

/**
 * A sound's build, written for a beginner: setting up the track, the sound's own steps in
 * groups, and the shared techniques it relies on. `setup` is the instrument id, or omitted
 * when the steps aren't for a Live instrument (a plugin build).
 */
export function HowToSteps({ steps, setup, extraText = "", after }: { steps: string[]; setup?: string; extraText?: string; after?: ReactNode }) {
  const gs = [...(setup ? [{ title: "Before you start", items: setupSteps(setup) }] : []), ...groups(steps)]
  const techniques = techniquesFor(steps.join(" ") + " " + extraText)
  let n = 1
  return (
    <div className="space-y-4">
      {setup && INSTRUMENT_TOUR[setup] && <p className="text-muted-foreground max-w-prose text-sm text-pretty">{INSTRUMENT_TOUR[setup]}</p>}
      {gs.map((g, i) => {
        const start = n
        n += g.items.length
        return (
          <section key={i} className="space-y-1.5">
            {g.title && <h4 className="text-sm font-semibold">{g.title}</h4>}
            <StepList items={g.items} start={start} />
          </section>
        )
      })}
      {after}
      {setup && techniques.length > 0 && (
        <section className="space-y-1.5 border-t pt-3">
          <h4 className="text-sm font-semibold">How to do the common parts</h4>
          {techniques.map((t) => (
            <details key={t.id} className="text-sm">
              <summary className="cursor-pointer py-1 hover:underline">{t.title}</summary>
              <div className="pt-1.5 pb-2"><StepList items={t.steps} start={1} /></div>
            </details>
          ))}
        </section>
      )}
    </div>
  )
}
