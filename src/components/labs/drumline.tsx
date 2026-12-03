import { Link } from "react-router"
import { drum, type DrumKind } from "@/audio/engine"
import { toggle } from "@/audio/playback"
import { HowToSteps } from "@/components/labs/how-to-steps"
import { OdeszaDrums } from "@/components/labs/odesza-drums"
import { Block, Caption } from "@/components/page"
import { PlayButton } from "@/components/play-button"
import { refUrl } from "@/data/genre-guide"

type Sched = (c: BaseAudioContext, out: AudioNode, t0: number) => number
const s16 = (bpm: number) => 60 / bpm / 4
/** Tiny, repeatable variation so taps sound played. */
const wob = (i: number) => 0.9 + 0.2 * (((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1)

/**
 * One line of a drumline part, one character per 16th:
 *   X accent · x tap · g ghost · f flam (grace note, then accent) · d diddle (two 32nds) · t triplet burst (three in the 16th) · - rest
 * For tenors and bass drums, a digit picks the drum instead (1 = highest), played as an accent; lowercase letters a–e are the same drums played soft.
 */
function line(c: BaseAudioContext, out: AudioNode, t0: number, s: number, kind: DrumKind, notes: string, tunes: number[] = [1]) {
  ;[...notes.replace(/ /g, "")].forEach((ch, i) => {
    const t = t0 + i * s, v = wob(i)
    if (ch === "-") return
    if (/[1-9]/.test(ch)) return drum(c, out, t, kind, 0.95 * v, tunes[+ch - 1] ?? 1)
    if (/[a-e]/.test(ch)) return drum(c, out, t, kind, 0.4 * v, tunes[ch.charCodeAt(0) - 97] ?? 1)
    if (ch === "X") drum(c, out, t, kind, 1)
    else if (ch === "x") drum(c, out, t, kind, 0.45 * v)
    else if (ch === "g") drum(c, out, t, kind, 0.2 * v)
    else if (ch === "f") { drum(c, out, t - 0.022, kind, 0.3 * v); drum(c, out, t, kind, 1) }
    else if (ch === "d") { drum(c, out, t, kind, 0.45 * v); drum(c, out, t + s / 2, kind, 0.42 * v) }
    else if (ch === "t") for (let k = 0; k < 3; k++) drum(c, out, t + (k * s) / 3, kind, (0.35 + k * 0.1) * v)
  })
}

const TENOR = [1.75, 1.45, 1.2, 0.98], BASS = [1.45, 1.22, 1.0, 0.84, 0.7]

/** Just the snare line: accents, taps, diddles and flams, the way a snare line plays a cadence. */
const snares: Sched = (c, out, t0) => {
  const s = s16(116)
  line(c, out, t0, s, "msnare", "X-x-dxX-x-dxX-d-  f-x-f-x-ddddX---")
  return 32 * s + 0.4
}
/** Tenors: one player, four drums, a run that sweeps high to low and back. */
const tenors: Sched = (c, out, t0) => {
  const s = s16(116)
  line(c, out, t0, s, "tom", "1-2-3-4-1234 4321  1-1-2-2-3434 1-4-", TENOR)
  return 32 * s + 0.4
}
/** Bass drums: five players, each one pitch, passing a line down the drums (a "split"). */
const bass: Sched = (c, out, t0) => {
  const s = s16(116)
  line(c, out, t0, s, "bassdrum", "1---3---2-4-5---  12345---54321---", BASS)
  return 32 * s + 0.4
}
/** All four sections together: a short cadence. */
const cadence: Sched = (c, out, t0) => {
  const s = s16(116)
  for (let rep = 0; rep < 2; rep++) {
    const b = t0 + rep * 32 * s
    line(c, out, b, s, "msnare", "X-x-dxX-x-dxX-d- f-x-f-x-ddddX---")
    line(c, out, b, s, "tom", "--------1-2-3-4- ----------1234--", TENOR)
    line(c, out, b, s, "bassdrum", "3-------3-----3- 1---5-------12--", BASS)
    drum(c, out, b, "crash", rep ? 0.7 : 1)
  }
  return 64 * s + 1
}

/** A half-time trap drop with a drumline on top: the big-room version of the sound. */
const trapDrop: Sched = (c, out, t0) => {
  const s = s16(140)
  for (let bar = 0; bar < 4; bar++) {
    const b = t0 + bar * 16 * s, last = bar === 3
    line(c, out, b, s, "kick", "X-----X---X-----")
    // The backbeat: a clap and a snare, stacked with an accented marching snare, on beat 3.
    line(c, out, b, s, "clap", "--------X-------")
    line(c, out, b, s, "snare", "--------X-------")
    line(c, out, b, s, "msnare", last ? "g-g-x-g-X-ddtttt" : bar % 2 ? "g-gxg-x-X-g-ggdg" : "g-g-gxg-X-gxg-g-")
    line(c, out, b, s, "hat", bar % 2 ? "x-x-x-x-x-xtx-tt" : "x-x-x-x-x-x-x-x-")
    // Bass drums hit with the kick, a little louder on the downbeat; a split down the drums at the end.
    line(c, out, b, s, "bassdrum", last ? "3-----3---12345-" : "3-----3---3-----", BASS)
    if (last) line(c, out, b, s, "tom", "------------1234", TENOR)
    if (bar === 0) drum(c, out, b, "crash", 0.9)
  }
  drum(c, out, t0 + 64 * s, "kick", 1); drum(c, out, t0 + 64 * s, "crash", 1)
  return 65 * s + 1
}

/** The drumline playing into a drop: a snare roll that gets louder, tenors underneath, then the hit. */
const intoDrop: Sched = (c, out, t0) => {
  const s = s16(140)
  for (let bar = 0; bar < 2; bar++) {
    const b = t0 + bar * 16 * s
    for (let i = 0; i < 16; i++) {
      const prog = (bar * 16 + i) / 32
      // Doubles as 32nds: a buzzing roll, swelling up.
      drum(c, out, b + i * s, "msnare", 0.2 + 0.7 * prog)
      drum(c, out, b + (i + 0.5) * s, "msnare", 0.17 + 0.65 * prog)
    }
    line(c, out, b, s, "bassdrum", bar ? "3---3---3-3-3333" : "3-------3-------", BASS)
    if (bar) line(c, out, b, s, "tom", "--------12341234", TENOR)
  }
  const d = t0 + 32 * s
  drum(c, out, d, "kick", 1); drum(c, out, d, "crash", 1); drum(c, out, d, "msnare", 1); drum(c, out, d, "clap", 1)
  line(c, out, d, s, "bassdrum", "1-------", BASS)
  return 33 * s + 1.2
}

const SECTIONS: { id: string; name: string; play: Sched; what: string; inTrack: string }[] = [
  { id: "snares", name: "Snares", play: snares,
    what: "Four to ten players on tight, high-tuned snares. They carry the rudiments: accents, taps, rolls and flams. Played together, the tiny timing differences between players make the sound wide and huge.",
    inTrack: "A marching snare sample (tight and dry, no long ring), played with real velocity changes. Layer two or three takes, or two different snares, so it sounds like a section rather than one drum." },
  { id: "tenors", name: "Tenors (quads)", play: tenors,
    what: "One player with four or five tuned drums in a ring. They play melodic runs that sweep around the drums, and fills that answer the snares.",
    inTrack: "Four toms tuned high to low on four Drum Rack pads. Runs across them (high to low into a downbeat) are the classic pickup." },
  { id: "bass", name: "Bass drums", play: bass,
    what: "Five players, each with one drum of a different size. Each player hits only their own drum, so a line moves down the drums (a “split”) like a melody passed from player to player.",
    inTrack: "Five tuned low drums (toms tuned down, or marching bass samples) on five pads. Hit them in unison with the kick for weight, or split a run down them to lead into a drop." },
  { id: "cymbals", name: "Cymbals", play: (c, out, t0) => { const s = s16(116); for (const k of [0, 8, 16]) drum(c, out, t0 + k * s, "crash", 0.9); drum(c, out, t0 + 28 * s, "crash", 1); return 32 * s + 1.2 },
    what: "Hand cymbals crashed together on big accents, or choked short. They mark the start of phrases.",
    inTrack: "A crash on the first beat of a section or drop. Keep it occasional so it stays an event." },
]

const BUILD = [
  "## Get the sounds",
  "Instrument option: Spitfire's free LABS plugin (now downloaded through Splice) has a Drumline pack, and Spitfire's paid Originals Drumline is the full version. Load it on a MIDI track instead of the Drum Rack below and play the sections from the keys; the rest of these steps still apply.",
  "Or use samples: search Splice (or your sample folders) for “marching snare”, “marching tenor” or “quads”, and “marching bass drum”. You want several snare hits (an accent, a soft tap, a rimshot), four tenor drums and three to five bass drums at different pitches.",
  "No marching samples? Live's snares tuned up work: in the browser search snare, pick a tight, short one, and raise its Transpose (in the pad's Simpler or Drum Sampler) by 3–5 semitones. Tune toms the same way for tenors (higher) and bass drums (lower).",
  "## Lay out the Drum Rack",
  "Drag each sample onto its own pad. A layout that's easy to play on Push: bottom row = bass drums low to high, second row = tenors low to high, third row = snare accent, snare tap, snare rimshot, crash; kick and your track's main snare or clap on the top row.",
  "Click each pad and set its Decay short for snares and tenors (a marching snare is dry). Name the pads (double-click the name) so the clip view is readable.",
  "## Program the groove first",
  "Make a 4-bar clip at about 140 BPM. Program a half-time beat: kick on beat 1 and a few syncopated hits, and the big backbeat (snare plus clap) on beat 3 only. That's the trap-style drop the drumline sits on.",
  "Put a marching snare accent on the same beat 3 as the backbeat, so the drumline and the beat hit together.",
  "## Program the snare line",
  "Fill the gaps with marching snare taps at low velocity (20–45). Use 16ths, and diddles (two 32nds) on a few of them. Leave space right before the backbeat so the accent lands clean.",
  "Add one flam: a soft grace note about 20 ms before an accent. Turn off the grid (Cmd+4) to place it, or nudge it with the arrow keys and Alt held.",
  "On the last bar of a phrase, add a roll: 32nds that get louder into the next downbeat. On Push, hold Repeat, set it to 1/32, and play the snare pad pressing harder as you go.",
  "## Tenors and bass drums",
  "In the last two beats of each 4-bar phrase, run down the tenors high to low (one note per 16th), landing on the next downbeat.",
  "Double the kick with a bass drum (the middle one) for weight. At the end of the phrase, split a run down all five bass drums (high to low, one per 16th) instead.",
  "Add a crash on the first beat of the drop, and only there.",
  "## Make it sound played",
  "Vary the velocities: no two taps the same. Select the snare notes and drag the velocity of a few up or down, or add a Velocity MIDI effect before the Drum Rack and turn up its Random amount a little.",
  "Duplicate the snare pad's chain (or use a second, slightly different snare sample) and offset its notes a few milliseconds later. Two snares a hair apart sound like two players: a section, not one drum.",
  "## Mix the drumline",
  "Group the drumline pads' chains so they share effects: select them in the chain list and press Cmd+G.",
  "On that group, add EQ Eight (boost 4–5 kHz a little on snares for crack, cut below 150 Hz on snares and tenors), then Saturator (Drive about 4 dB) for grit.",
  "Add Hybrid Reverb with a room or hall: Decay about 1.2 seconds, Dry/Wet about 20%. Drumlines are recorded in big spaces; a little room makes them sound huge rather than programmed.",
  "Glue Compressor on the whole Drum Rack: Ratio 4, Attack 3 ms, lower Threshold for 3–4 dB of reduction, so the drumline and the beat move together.",
]

const LISTEN = [
  "How does the track open, and when do the drums come in? Write down the bar where the snare line starts.",
  "In the drop, is the snare playing only big accents, or quiet taps between them too? Tap along with the quiet notes.",
  "Where is the backbeat: beats 2 and 4, or only beat 3 (half-time)? Count out loud.",
  "Listen for runs that move from high drums to low drums at the end of phrases. Are they tenors or toms?",
  "Is there a roll into the drop? Does it get louder, faster, or both?",
  "How wet is it? Can you hear a room or hall around the snares?",
]

export function DrumlineStudy() {
  return (
    <div className="space-y-12">
      <Block title="Drumline beats" description="Marching snares, tenors and bass drums are a big part of ODESZA's sound, on record and on stage. Here's what a drumline is made of, what ODESZA have said about using one, and how to build the sound in Live.">
        <div className="max-w-3xl space-y-3 text-sm text-pretty">
          <p>ODESZA have called themselves drum-driven. Harrison Mills does most of their drum programming, both of them play toms and cymbals on stage, and since the <i>A Moment Apart</i> tour a six-piece drumline has been a full part of the show, with choreography for each song it plays on.</p>
          <p><b>“Loyal”</b> is the clearest example. They first played it live at Coachella in 2015 as an experiment in a heavier, high-energy track, kept reworking it on tour for about three years, and released it in 2018. It opens with a big brass line and turns into a heavy trap drop, and they brought the drumline out to play it at festivals. The 2015 Coachella set opened with USC's drumline playing “IPlayYouListen”, a part the band and drummers wrote together in rehearsal.</p>
          <p className="text-muted-foreground">ODESZA haven't published how the drums on “Loyal” were programmed, so nothing below is a transcription. It's how this kind of beat is built: the parts a drumline plays, and how to make each one in Live.</p>
        </div>
      </Block>

      <Block title="The four sections of a drumline" description="Each section has a job. Hear each one on its own, then together.">
        <ul className="grid border-t border-l md:grid-cols-2">
          {SECTIONS.map((x) => (
            <li key={x.id} className="flex flex-col gap-2 border-r border-b p-4">
              <h3 className="font-semibold">{x.name}</h3>
              <p className="text-sm text-pretty">{x.what}</p>
              <p className="text-sm text-pretty"><span className="font-medium">In a track: </span>{x.inTrack}</p>
              <div className="mt-auto pt-1"><PlayButton id={`dl-${x.id}`} label={`Hear the ${x.name.toLowerCase().replace(/ \(.*/, "")}`} onPlay={() => toggle(`dl-${x.id}`, 4, x.play)} /></div>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <PlayButton id="dl-cadence" label="Hear them together: a cadence" onPlay={() => toggle("dl-cadence", 6, cadence)} />
          <span className="text-muted-foreground text-sm">Snares lead, tenors answer, bass drums mark the accents, cymbals start each phrase.</span>
        </div>
      </Block>

      <Block title="A drumline in a drop" description="The same sections over a half-time trap beat at 140 BPM, the kind of drop “Loyal” turns into. Written for this app to show the technique.">
        <div className="flex flex-wrap gap-2">
          <PlayButton id="dl-into" label="Roll into the drop" onPlay={() => toggle("dl-into", 4, intoDrop)} />
          <PlayButton id="dl-drop" label="The drop" onPlay={() => toggle("dl-drop", 8, trapDrop)} />
        </div>
        <ul className="mt-4 max-w-3xl list-disc space-y-1.5 pl-5 text-sm text-pretty">
          <li>The kick, clap and a marching snare accent all hit beat 3 together. That stack is the backbeat.</li>
          <li>Between backbeats, the marching snare plays quiet taps and diddles. They make it feel like a drumline even though the beat is a trap beat.</li>
          <li>Bass drums double the kick for weight, then split down the five drums at the end of the phrase, with a tenor run, to lead into the next one.</li>
          <li>The roll into the drop is doubles (two strokes per hand) as 32nds, getting louder: the <Link className="underline" to="/labs/drums?tab=rudiments&rudiment=double">double stroke roll</Link>.</li>
        </ul>
      </Block>

      <Block title="Listen to “Loyal” like a producer" description="Before building, listen with a question in mind. Play it on good headphones and answer these in your notebook.">
        <ol className="max-w-3xl list-decimal space-y-1.5 pl-5 text-sm text-pretty">{LISTEN.map((q) => <li key={q}>{q}</li>)}</ol>
        <p className="mt-3 text-sm">
          <a className="underline" href={refUrl({ artist: "ODESZA", track: "Loyal", why: "" })} target="_blank" rel="noreferrer">Find “Loyal” on YouTube</a>, and a live version with the drumline (search “ODESZA Loyal live drumline”). To write down what you hear bar by bar, add it to your <Link className="underline" to="/notebook">reference notebook</Link> and use its Transcribe it tab.
        </p>
      </Block>

      <Block title="Build a drumline drop in Live, step by step" description="From an empty track to a drumline over a half-time beat. Take it one group at a time, playing after each step.">
        <HowToSteps steps={BUILD} setup="drumrack" />
      </Block>

      <Block title="Four ODESZA-style drum moves" description="Smaller moves this style uses, each built from a rudiment. Hear it in a groove, then practise the rudiment on the Rudiments tab.">
        <OdeszaDrums />
      </Block>

      <Caption>
        Sources: <a className="underline" href="https://thelineofbestfit.com/news/latest-news/odesza-new-track-loyal-explaining-it-took-on-a-life-of-its-own-over-years" target="_blank" rel="noreferrer">The Line of Best Fit</a> and <a className="underline" href="https://themusic.com.au/features/odesza-finally-release-their-cult-live-show-favourite-loyal/TQDzQUBDQkU/13-09-18" target="_blank" rel="noreferrer">The Music</a> on “Loyal”; <a className="underline" href="https://www.rollingstone.com/music/music-features/odesza-on-their-cinematic-percussive-live-show-205483/" target="_blank" rel="noreferrer">Rolling Stone</a> and <a className="underline" href="https://www.cltampa.com/music/interview-before-orlando-show-odeszas-harrison-mills-details-new-live-production-more-12188091" target="_blank" rel="noreferrer">Creative Loafing</a> on the drumline; <a className="underline" href="https://today.usc.edu/usc-drumline-plays-coachella-with-odesza" target="_blank" rel="noreferrer">USC News</a> on Coachella 2015; <a className="underline" href="https://www.musicradar.com/news/odesza-interview" target="_blank" rel="noreferrer">MusicRadar</a> on who does the drums; <a className="underline" href="https://labs.spitfireaudio.com/packs/drumline" target="_blank" rel="noreferrer">Spitfire LABS Drumline</a> and <a className="underline" href="https://www.spitfireaudio.com/products/originals-drumline" target="_blank" rel="noreferrer">Originals Drumline</a>.
      </Caption>
    </div>
  )
}
