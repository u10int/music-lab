/**
 * Synth exercises for the sprint days: recreate one of the genre sounds in Live,
 * on screen with the mouse, using its card in the sound design lab as the target.
 * Each takes the place of that day's short Live drill, and picks a sound the
 * sprint's own work needs (chords for the Sprint 2 sketch, a progressive house
 * palette for the Sprint 5 track, and so on).
 */
import { INSTR } from "./guide"
import { GENRE_SOUNDS } from "./genre-sounds"
import type { DayLink } from "./days"

export interface SynthExercise {
  /** A genre sound id. */
  sound: string
  min: number
  /** Why this sound, today: one sentence tied to the sprint. */
  why: string
}

/** Keyed by sprint, week in the sprint and weekday: "s2-w1-tue". */
export const SYNTH_EXERCISES: Record<string, SynthExercise> = {
  // Sprint 1: one melodic sound that lives on the drum side of phonk.
  "s1-w1-thu": { sound: "phonk-cowbell", min: 20, why: "Phonk's cowbell is a drum sound played as a melody, so it fits a drums sprint." },

  // Sprint 2: sounds for the minor-key sketch's chords, bass and hook.
  "s2-w1-tue": { sound: "wave-pluck", min: 20, why: "A pluck to play this week's chords as arpeggios in your sketch." },
  "s2-w1-thu": { sound: "phonk-tape", min: 20, why: "Dark, warbling chords: the same minor progressions, with a different character." },
  "s2-w2-tue": { sound: "wave-reese", min: 20, why: "This week is basslines; this is the bass sound wave is built on." },
  "s2-w2-thu": { sound: "wave-lead", min: 20, why: "A lead to play your 4–8 note hook on." },

  // Sprint 3: the sound design sprint. Push builds sounds from init in Drift; these copy finished genre sounds in other instruments.
  "s3-w1-tue": { sound: "phonk-808", min: 20, why: "Push is on Drift this week; this is Simpler's side of bass: a sampled 808 with slides." },
  "s3-w1-thu": { sound: "prog-bass", min: 20, why: "Analog's bass, with a filter envelope doing the plucking." },
  "s3-w2-tue": { sound: "prog-pad", min: 20, why: "A Wavetable pad for your preset pack, with unison and a moving filter." },
  "s3-w2-wed": { sound: "phonk-bell", min: 20, why: "Operator's FM: one modulator at an odd ratio turns a sine into a bell." },
  "s3-w2-thu": { sound: "wave-pad", min: 20, why: "A darker pad with sidechain breathing, to compare with Tuesday's." },

  // Sprint 4: the phonk sketch's melodic sounds, from samples and FM.
  "s4-w1-wed": { sound: "phonk-hardbell", min: 20, why: "The cowbell lead for your phonk sketch: a chopped one-shot, layered and distorted." },
  "s4-w2-wed": { sound: "phonk-pump", min: 20, why: "Pumping chords to sit under the chopped sample." },

  // Sprint 5: the progressive house palette for the arrangement.
  "s5-w1-tue": { sound: "prog-pluck", min: 20, why: "The pluck your arrangement's intro and drop will lean on." },
  "s5-w1-wed": { sound: "prog-arp", min: 20, why: "A hypnotic arp to automate across 16-bar phrases." },
  "s5-w1-thu": { sound: "prog-lead", min: 20, why: "The drop's melodic lead, with glide and long echoes." },
  "s5-w2-tue": { sound: "prog-pad", min: 20, why: "The breakdown pad: rebuild it and fit it to your track's chords." },
}

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]
const instName = (id: string) => INSTR.find((i) => i.id === id)?.name ?? id

/** The synth exercise for a day, written out as a session step, or null. */
export function synthExercise(sprintId: string, weekInSprint: number, weekday: number): { title: string; text: string; min: number; link: DayLink } | null {
  const ex = SYNTH_EXERCISES[`${sprintId}-w${weekInSprint + 1}-${WEEKDAYS[weekday]}`]
  const s = ex && GENRE_SOUNDS.find((x) => x.id === ex.sound)
  if (!ex || !s) return null
  const main = instName(s.use[0]), alt = s.alt?.length ? ` (or ${s.alt.map(instName).join(" or ")})` : ""
  const steps = s.steps.filter((x) => !x.startsWith("## ")).map((x) => x.replace(/\.$/, "")).join(". ")
  return {
    title: `Synth exercise: ${s.name}`,
    text: s.detailed
      ? `${ex.why} First play its card to hear the target. Then open “How to make it in Live” on the card and follow it step by step in ${main}${alt}. Play the card's phrase on your version in your key and A/B them at the same volume until they're close, then save it to your User Library as “${s.name}”.`
      : `${ex.why} First play its card to hear the target. Then build it in Live with the mouse: ${main}${alt} on a new MIDI track. ${steps}. After it: ${s.chain.join(", then ")}. Play the card's phrase on your version in your key and A/B them at the same volume until they're close, then save it to your User Library as “${s.name}”.`,
    min: ex.min,
    link: { to: `/labs/sound-design#sound-${s.id}`, label: "Hear the target" },
  }
}
