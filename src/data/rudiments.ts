/**
 * A core set of the 40 PAS International Drum Rudiments, written as slots on a grid.
 * Each slot is one token:
 *   R / L     a tap (soft stroke)
 *   R> / L>   an accent
 *   RR / LL   two strokes in one slot (a diddle, as 32nds in a 16th grid)
 *   fR / fL   a flam: a grace note from the other hand just before an accented stroke
 *   dR / dL   a drag: two grace notes from the other hand before an accented stroke
 *   -         a rest
 */
export type Hand = "R" | "L"
export type StrokeKind = "accent" | "tap" | "grace"
export interface Stroke { slot: number; at: number; hand: Hand; kind: StrokeKind }
export interface Rudiment {
  id: string
  name: string
  family: "Roll" | "Diddle" | "Flam" | "Drag"
  /** Slots per beat: 2 = 8ths, 3 = 8th triplets, 4 = 16ths, 6 = 16th triplets. */
  grid: 2 | 3 | 4 | 6
  slots: string
  /** How it sounds and what to listen for. */
  feel: string
  /** Where it turns up in a track you'd make. */
  use: string
  /** A sensible starting tempo for slow, even practice. */
  start: number
}

export const RUDIMENTS: Rudiment[] = [
  { id: "single", name: "Single stroke roll", family: "Roll", grid: 4, slots: "R L R L R L R L", start: 80,
    feel: "Hands alternate, every stroke the same height and volume. The foundation of everything else.",
    use: "The snare build into a drop: 8ths, then 16ths, then 32nds, getting louder. Also how a drummer plays fast 16th hats." },
  { id: "double", name: "Double stroke roll", family: "Roll", grid: 2, slots: "RR LL RR LL", start: 70,
    feel: "Two strokes per hand. The second of each pair should be as loud as the first, which is the hard part.",
    use: "At speed it becomes the smooth, buzzing snare roll. In Live, 32nd-note snares with a rising velocity ramp." },
  { id: "five", name: "Five stroke roll", family: "Roll", grid: 4, slots: "RR LL R> - LL RR L> -", start: 60,
    feel: "Two quick doubles that land on an accent: a short burst, then space.",
    use: "The marching pickup into a backbeat: a burst of ghost notes leading into the big snare on 2 or 4." },
  { id: "six", name: "Six stroke roll", family: "Roll", grid: 4, slots: "R> LL RR L> R> LL RR L>", start: 60,
    feel: "Accent, four soft strokes, accent. The accents are on different hands, so it rolls forward.",
    use: "Spread across toms it’s a fill that ends right on the next downbeat; on one snare it’s a drumline groove." },
  { id: "para", name: "Single paradiddle", family: "Diddle", grid: 4, slots: "R> L R R L> R L L", start: 80,
    feel: "Single, single, double: R L R R L R L L. The double flips which hand leads, so the accent alternates.",
    use: "Put the right hand on the hat and the left on the snare and it’s a linear groove; around the toms it’s a melodic fill." },
  { id: "dpara", name: "Double paradiddle", family: "Diddle", grid: 6, slots: "R> L R L R R L> R L R L L", start: 70,
    feel: "Four singles then a double, in 16th-note triplets: a six-note cell that rolls over the beat.",
    use: "A rolling, triplet-feel fill under a straight beat; it makes the last bar of a phrase feel like it’s tumbling forward." },
  { id: "ppd", name: "Paradiddle-diddle", family: "Diddle", grid: 6, slots: "R> L R R L L R> L R R L L", start: 70,
    feel: "R L R R L L: always leads with the same hand, and the two doubles at the end make it flow fast.",
    use: "Big tribal tom rolls: right hand on the high tom, left on the floor tom, with the kick under the accents." },
  { id: "flam", name: "Flam", family: "Flam", grid: 2, slots: "fR fL fR fL", start: 70,
    feel: "A quiet grace note just before a loud one, from the other hand: one fat hit, not two.",
    use: "Layering two claps or snares 10–30 ms apart. That gap is a flam, and it’s why layered claps sound wide." },
  { id: "flamtap", name: "Flam tap", family: "Flam", grid: 4, slots: "fR R fL L fR R fL L", start: 70,
    feel: "Flam, then a tap with the same hand. The flams alternate, so it drives forward.",
    use: "A marching snare texture with built-in accents. At speed it becomes a roll that still has a pulse." },
  { id: "flamacc", name: "Flam accent", family: "Flam", grid: 3, slots: "fR L R fL R L", start: 70,
    feel: "A flam on every beat in triplets: a march with a lilt.",
    use: "Claps or snares in a 6/8 or swung section; a triplet pickup into a drop." },
  { id: "drag", name: "Drag", family: "Drag", grid: 2, slots: "dR dL dR dL", start: 70,
    feel: "Two quick soft grace notes into an accent: a short ruff.",
    use: "The ruff in front of a snare hit that makes a programmed beat sound played." },
  { id: "dragtap", name: "Single drag tap", family: "Drag", grid: 2, slots: "dR L dL R", start: 70,
    feel: "Drag, then a tap with the other hand. A drumline cadence feel.",
    use: "A snare cadence under a breakdown, or in the bar before the drums come back." },
]

const other = (h: Hand): Hand => (h === "R" ? "L" : "R")
/** Grace notes before the main stroke, in seconds. */
export const FLAM_GAP = 0.028, DRAG_GAP = 0.034

/** The strokes of one cycle; `at` is in slots, with grace notes slightly before their stroke. */
export function strokes(r: Rudiment, slotSec: number): Stroke[] {
  const out: Stroke[] = []
  r.slots.split(" ").forEach((tok, slot) => {
    if (tok === "-") return
    if (tok[0] === "f" || tok[0] === "d") {
      const h = tok[1] as Hand
      const n = tok[0] === "f" ? 1 : 2, gap = (tok[0] === "f" ? FLAM_GAP : DRAG_GAP) / slotSec
      for (let k = n; k >= 1; k--) out.push({ slot, at: slot - k * gap, hand: other(h), kind: "grace" })
      out.push({ slot, at: slot, hand: h, kind: "accent" })
    } else if (tok.length >= 2 && tok[0] === tok[1]) {
      const h = tok[0] as Hand
      out.push({ slot, at: slot, hand: h, kind: "tap" }, { slot, at: slot + 0.5, hand: h, kind: "tap" })
    } else out.push({ slot, at: slot, hand: tok[0] as Hand, kind: tok.endsWith(">") ? "accent" : "tap" })
  })
  return out
}
export const slotCount = (r: Rudiment) => r.slots.split(" ").length
