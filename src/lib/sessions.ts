import { SPRINTS } from "@/data/sprints"

/**
 * The plan as a sequence of sessions instead of calendar days. Each sprint has 14
 * sessions in the same order its two weeks always had (learn, three practice,
 * reference, two build), but you do them whenever you can: finish one and the next
 * one is up, whether that's tomorrow or next week. Nothing is ever "missed".
 */
export type Slot = "mon" | "mid" | "fri" | "wknd"
export const PER_SPRINT = 14
export const TOTAL_SESSIONS = SPRINTS.length * PER_SPRINT
export const PLAN_MIN: Record<Slot, number> = { mon: 60, mid: 60, fri: 60, wknd: 150 }

const POS_SLOT: Slot[] = ["mon", "mid", "mid", "mid", "fri", "wknd", "wknd"]
/** The weekday each position used to fall on. Plan content (variants, synth exercises) is still keyed by it. */
const POS_DAY = [1, 2, 3, 4, 5, 6, 0]
const SLOT_NAME: Record<Slot, string> = { mon: "Learn", mid: "Practice", fri: "Reference", wknd: "Build" }

export interface SessionRef {
  /** "s2-d5": sprint id and session number within the sprint (1–14). */
  key: string
  /** Position in the whole plan, 0–83. */
  idx: number
  si: number
  sprintDay: number
  weekInSprint: 0 | 1
  slot: Slot
  /** "Practice 2 of 3", "Build 1 of 2"… */
  slotName: string
  /** The old weekday for this position (0 = Sunday), for content keyed by it. */
  day: number
  /** Which of the Tue–Thu variants (0–2), or 0. */
  variantIdx: number
}

export function sessionAt(idx: number): SessionRef {
  const i = Math.max(0, Math.min(TOTAL_SESSIONS - 1, idx))
  const si = Math.floor(i / PER_SPRINT), sprintDay = (i % PER_SPRINT) + 1
  const weekInSprint = (sprintDay > 7 ? 1 : 0) as 0 | 1, pos = (sprintDay - 1) % 7, slot = POS_SLOT[pos]
  const of = slot === "mid" ? ` ${pos} of 3` : slot === "wknd" ? ` ${pos - 4} of 2` : ""
  return { key: `${SPRINTS[si].id}-d${sprintDay}`, idx: i, si, sprintDay, weekInSprint, slot, slotName: SLOT_NAME[slot] + of, day: POS_DAY[pos], variantIdx: slot === "mid" ? pos - 1 : 0 }
}

/** "s2-d5" → its session, or null. */
export function parseSession(key: string | null | undefined): SessionRef | null {
  const m = key?.match(/^(s\d)-d(\d{1,2})$/)
  if (!m) return null
  const si = SPRINTS.findIndex((s) => s.id === m[1]), d = +m[2]
  return si < 0 || d < 1 || d > PER_SPRINT ? null : sessionAt(si * PER_SPRINT + d - 1)
}

interface Done { sessionsDone?: Record<string, string> }
const doneIdx = (p: Done) => Object.keys(p.sessionsDone ?? {}).map((k) => parseSession(k)?.idx ?? -1)

/** The next session: the one after the furthest you've finished. Skipped ones stay open but don't hold you back. */
export function currentIdx(p: Done) {
  return Math.min(TOTAL_SESSIONS, Math.max(-1, ...doneIdx(p)) + 1)
}
export const planDone = (p: Done) => currentIdx(p) >= TOTAL_SESSIONS
/** The plan week (1–12) you're in, by session; 13 once everything is done. */
export const planWeek = (p: Done) => Math.floor(currentIdx(p) / 7) + 1
/** The plan week you were in on a date: after the furthest session finished before it. */
export function planWeekOn(p: Done, iso: string) {
  const before = Object.entries(p.sessionsDone ?? {}).filter(([, d]) => d < iso).map(([k]) => parseSession(k)?.idx ?? -1)
  return Math.floor((Math.max(-1, ...before) + 1) / 7) + 1
}

/** When you worked on a sprint: from its first finished session to its last (or today, if it's still going). */
export function sprintDates(p: Done, si: number): { from: string; to: string } | null {
  const dates = Object.entries(p.sessionsDone ?? {}).filter(([k]) => parseSession(k)?.si === si).map(([, d]) => d).sort()
  return dates.length ? { from: dates[0], to: dates[dates.length - 1] } : null
}

/**
 * Move day-based progress to sessions: each plan day that was done (marked, or its planned
 * minutes logged) becomes the session that day used to be.
 */
export function sessionsFromDays(start: string, done: string[]): Record<string, string> {
  const out: Record<string, string> = {}
  const t0 = new Date(start + "T00:00:00").getTime()
  for (const iso of done) {
    const days = Math.round((new Date(iso + "T00:00:00").getTime() - t0) / 86400000)
    if (days < 0 || days >= 12 * 7) continue
    const week = Math.floor(days / 7), pos = (new Date(iso + "T00:00:00").getDay() + 6) % 7
    const si = Math.floor(week / 2), sprintDay = (week % 2) * 7 + pos + 1
    out[`${SPRINTS[si].id}-d${sprintDay}`] = iso
  }
  return out
}
export const slotOfWeekday = (day: number) => POS_SLOT[(day + 6) % 7]
