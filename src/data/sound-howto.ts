/**
 * Beginner how-tos shared by every sound design card: setting up a track for an
 * instrument, and the techniques that come up again and again (adding effects,
 * sidechain, slides, the Arpeggiator, Instrument Racks, slicing).
 *
 * Control names follow the Live 12 manual. Steps assume no prior knowledge.
 * A step starting with "## " is a group heading, not a step.
 */

/** Where things are in each instrument, said once so the sound steps can stay focused. */
export const INSTRUMENT_TOUR: Record<string, string> = {
  wavetable:
    "Wavetable has three areas. Left: the oscillators (Osc 1, Osc 2 and Sub), each with an on/off switch next to its name. Middle: Filter 1 and Filter 2. Right: the modulation tabs: Mod Sources (the Amp envelope, Env 2, Env 3, LFO 1 and LFO 2), Matrix (where you connect them to knobs) and MIDI. Unison, Mono/Poly and Glide sit along the bottom.",
  drift:
    "Drift fits on one screen. Left to right: Osc 1 and Osc 2, the Mixer (how loud each oscillator is), the Filter, Envelope 1 (volume) and Envelope 2 (for modulation), the LFO, the Mod section (three source → destination slots), then Global with the voice Mode, Glide and Drift.",
  operator:
    "Operator has four oscillators, A to D, shown as boxes on the left. Click a box to see that oscillator's wave and its own volume envelope in the middle display. On the right are the LFO, Filter, Pitch and Global sections; click one to show its settings in the display. A is the oscillator you hear on its own; the Algorithm (in Global) decides which oscillators change the sound of the others.",
  simpler:
    "Simpler shows the sample's waveform across the top, with the playback mode (Classic, 1-Shot or Slice) above it. Below are the Controls: Filter, the envelopes, the LFO, and the Voices, Glide and Transpose settings. Drag a sample from the browser onto the waveform to load it.",
  analog:
    "Analog's display in the middle shows one section at a time. Click a section name around it (Osc 1, Osc 2, Noise, Fil 1, Fil 2, Amp 1, Amp 2, LFO 1, LFO 2) to edit it, or click the Global area for Voices, Unison (Uni) and Glide (Gli).",
  meld:
    "Meld has two engines, A and B. Each has an oscillator type with two Macro knobs that change its character, then a filter and an amp envelope. The modulation matrix connects envelopes and LFOs to any knob; Mono/Poly and Glide are in Global.",
  sampler:
    "Sampler has tabs across the top: Zone (which samples play on which keys and velocities), Sample, Pitch/Osc, Filter/Global, Modulation and MIDI. Click the Zone button to open the zone editor.",
  rack:
    "An Instrument Rack holds several instruments in parallel chains that all play at once. Click the Show/Hide Chains button on the Rack's left edge to see the chain list, where each chain has its own volume and pan.",
  electric:
    "Electric models an electric piano. Mallet sets how hard the hammer hits, Fork shapes the tine's tone, Damper and Pickup change the attack and tone, and Global sets volume and voices.",
  collision:
    "Collision models struck objects. Mallet and Noise are the exciters (what hits); Resonator 1 and 2 are what's being hit (Beam, Marimba, String, Membrane, Plate, Pipe, Tube). The LFO and MIDI tabs add movement.",
  tension:
    "Tension models a string. Pick an Excitator (Bow, Hammer, Hammer (bouncing) or Plectrum), then shape the String, Damper and Body. Body type and size change it from guitar-like to piano-like.",
  granulator:
    "Granulator III plays tiny pieces (grains) of a sample. Drag a sample onto it, then move the playback position and grain size; Cloud mode gives smeared, ambient textures.",
  drumsampler:
    "Drum Sampler is a one-shot sampler made for single drum hits. Drag a sample onto it, then shape it with Decay, Tune and the built-in playback effects.",
  drumrack:
    "A Drum Rack is a grid of pads. Drag a sample or an instrument onto a pad and it plays from that pad's note; click a pad to see and edit what's on it.",
}

const NAME: Record<string, string> = {
  wavetable: "Wavetable", drift: "Drift", operator: "Operator", simpler: "Simpler", analog: "Analog", meld: "Meld",
  sampler: "Sampler", rack: "Instrument Rack", electric: "Electric", collision: "Collision", tension: "Tension",
  granulator: "Granulator III", drumsampler: "Drum Sampler", drumrack: "Drum Rack",
}

/** The first steps for any sound: a fresh MIDI track with the instrument on it. */
export function setupSteps(instrument: string): string[] {
  const name = NAME[instrument] ?? instrument
  const load =
    instrument === "rack"
      ? "The steps below put the first instrument on the track, then group it into an Instrument Rack (see Layering in an Instrument Rack at the end)."
      : instrument === "simpler"
        ? "Find the sample first (the steps below say what to search for), then drag it from the browser onto the empty track. Live puts it in a new Simpler for you. Or click Instruments in the browser and drag Simpler onto the track, then drag the sample onto Simpler's waveform."
        : `In the browser on the left, click Instruments and find ${name}. Drag ${name} itself (the top item, not one of its presets) onto the new track, so you start from its plain default sound.`
  return [
    "Make a new MIDI track: Create menu → Insert MIDI Track, or press Cmd+Shift+T (Ctrl+Shift+T on Windows).",
    load,
    "Arm the track (the round button at the bottom of the track) so you can play it from Push or a keyboard while you change settings. Play a note after every change to hear what it did.",
    "Name the track after the sound: select it and press Cmd+R.",
  ]
}

export interface Technique {
  id: string
  title: string
  steps: string[]
  /** Does a sound's text call for this technique? */
  match: (text: string) => boolean
}

export const TECHNIQUES: Technique[] = [
  {
    id: "effects", title: "Adding an effect",
    match: () => true,
    steps: [
      "In the browser, click Audio Effects and find the effect by name (or type its name in the search box at the top).",
      "Drag it onto the track. Drop it to the right of the instrument in the Device View at the bottom of the screen. Sound flows left to right, so the order matters.",
      "Effects start at their default settings. Change only what the step says, then play a note and compare with the effect switched off: click the round on/off button in the effect's title bar.",
      "If the sound gets much louder or quieter, adjust the effect's Output or the instrument's Volume so you're comparing at the same level.",
    ],
  },
  {
    id: "sidechain", title: "Sidechain to the kick (the pumping duck)",
    match: (t) => /sidechain/i.test(t),
    steps: [
      "You need a kick on its own track. If your kick is in a Drum Rack, that's fine: you'll pick the kick pad's chain in step 4.",
      "Add a Compressor to this sound's track, at the end of its effects.",
      "Click the small triangle in the Compressor's title bar to show the Sidechain section, then switch Sidechain on.",
      "In Audio From, choose the kick's track (for a Drum Rack, choose the track, then the kick pad's chain in the second menu).",
      "Set Ratio to 4:1 or higher, Attack to its fastest (0.01 ms) and Release around 100–150 ms.",
      "Play the kick and this sound together and lower Threshold until the sound dips by about 6–10 dB on each kick (watch the Gain Reduction meter). Deeper dips pump harder.",
    ],
  },
  {
    id: "slides", title: "Making notes slide (glide)",
    match: (t) => /glide|slide/i.test(t),
    steps: [
      "Glide only slides between notes when the instrument is mono (one note at a time) and the notes overlap. The sound's steps say where to switch Mono and Glide on.",
      "In the MIDI clip, drag the end of the first note so it runs past the start of the next note. Where notes overlap, the pitch slides; where there's a gap, it jumps.",
      "Glide time sets how long the slide takes: 50–100 ms is a quick slide, 200 ms and up is a slow swoop.",
      "On Push, hold the first pad and press the next one before letting go to play a slide.",
    ],
  },
  {
    id: "arp", title: "Using the Arpeggiator",
    match: (t) => /arpeggiat/i.test(t),
    steps: [
      "In the browser, click MIDI Effects and drag Arpeggiator onto the track to the left of the instrument. MIDI effects change the notes before the instrument plays them.",
      "Set Style (Up, Down, UpDown and so on) and Rate (1/16 plays four notes per beat).",
      "Hold a chord: the Arpeggiator plays its notes one at a time in that order. Gate sets how long each note is; lower it for shorter, plucky notes.",
    ],
  },
  {
    id: "rack", title: "Layering in an Instrument Rack",
    match: (t) => /instrument rack|chain/i.test(t),
    steps: [
      "Right-click the instrument's title bar and choose Group (Cmd+G). It's now inside an Instrument Rack.",
      "Click the Show/Hide Chains button on the Rack's left edge to see the chain list.",
      "Drag a second instrument (or a copy of the first: select the chain and press Cmd+D) into the empty area of the chain list. Each chain plays at the same time.",
      "Each chain has its own volume and its own effects: click a chain to see its devices, and drop effects onto that chain only.",
      "To control both chains with one knob, right-click a setting and choose Map to Macro.",
    ],
  },
  {
    id: "slice", title: "Slicing a sample in Simpler",
    match: (t) => /slice/i.test(t),
    steps: [
      "Drag the sample onto Simpler's waveform, then click Slice above it.",
      "Slice By sets where the cuts go: Transient cuts at each hit or syllable, Beat cuts on a grid. Each slice is played by its own note, starting at C1.",
      "On Push in Drum mode (or any pad controller), each pad plays one slice. Play them to find the ones you want.",
      "Drag the slice markers on the waveform to fix a cut, or double-click the waveform to add one.",
    ],
  },
  {
    id: "warp", title: "Pitching a vocal without the chipmunk effect",
    match: (t) => /formant|complex pro/i.test(t),
    steps: [
      "Put the vocal in an audio clip and double-click it to open the Clip View.",
      "Make sure Warp is on, and set the warp mode menu to Complex Pro.",
      "Change Transpose to pitch it up or down.",
      "Raise or lower Formants until the voice sounds natural again: pitching up makes a voice sound small, and Formants put the size back.",
    ],
  },
]

/** The techniques a sound needs, from the words its steps and effects use. */
export const techniquesFor = (text: string) => TECHNIQUES.filter((t) => t.match(text))
