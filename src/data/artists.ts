import type { Family } from "./patterns"

/**
 * Technique sheets for artists in the genres this plan covers. "What they've said"
 * is paraphrased from the cited interviews and articles, nothing more; "Try it in
 * Live" are exercises that put each habit into practice, written for this app and
 * not claims about how the artist works. Where an artist has said little on the
 * record, the sheet says so rather than guessing.
 */
export interface Source { title: string; publisher: string; url: string }
export interface ArtistSheet {
  id: string
  name: string
  genres: Family[]
  /** Who they are, in a sentence or two, from the sources. */
  who: string
  /** Paraphrased from the sources; `src` indexes `sources`. */
  said: { text: string; src: number[] }[]
  /** Exercises for Live, with a link into the app. */
  tryIt: { text: string; link?: { to: string; label: string } }[]
  listen: { track?: string; year?: number; why: string }[]
  sources: Source[]
}

export const ARTISTS: ArtistSheet[] = [
  {
    id: "odesza",
    name: "ODESZA",
    genres: ["odesza"],
    who: "Harrison Mills and Clayton Knight, a duo whose cinematic electronica is built on chopped samples, layered synths and orchestral parts.",
    said: [
      { text: "They write in Ableton and say its stock sounds are enough for a great track; they chop material in Maschine.", src: [0] },
      { text: "They dig through old records for vocal samples, and will rebuild a whole song around a vocal that happens to fit the key of an unfinished instrumental.", src: [0, 1] },
      { text: "They describe their style as hip-hop-style chopping placed over house-style four-on-the-floor beats.", src: [1] },
      { text: "Demos start as plain chords and a melody with simple sounds, so patch design doesn't eat the session. Synth layers for colour and depth come after the melody and structure are set.", src: [0, 1] },
      { text: "Knight leans towards melody and Mills towards drums and percussion; they work apart, then finish together.", src: [0] },
      { text: "Hardware favourites include the Sequential OB-6, which blends easily into a mix, and the KIJIMI for big brassy sweeps with reverb.", src: [0, 1] },
      { text: "Orchestral parts are written in the box first, then recorded by real players.", src: [0] },
    ],
    tryIt: [
      { text: "Write a four-bar demo with stock Wavetable or Drift on a plain saw: chords and one melody only, no layers, in under 20 minutes.", link: { to: "/labs/sound-design#sound-odz-chords", label: "Bouncing saw chords" } },
      { text: "Slice a vocal phrase to a Drum Rack (Slice to New MIDI Track) and play a syncopated hook from the slices on Push.", link: { to: "/labs/sound-design#sound-odz-vocal", label: "Syncopated vocal chop" } },
      { text: "Put the chopped hook over a straight four-on-the-floor pattern, then try the marching tom pattern under it for the build.", link: { to: "/labs/sequencer?pattern=odz-march", label: "Marching drums" } },
      { text: "Learn the six stroke roll on Push, then play it down three toms as the pickup into your next phrase.", link: { to: "/labs/drums?tab=rudiments&rudiment=six", label: "Six stroke roll" } },
      { text: "Build a drumline over a half-time beat, “Loyal”-style: marching snare taps between backbeats, tenor runs and bass drum splits into each phrase.", link: { to: "/labs/drums?tab=drumline", label: "Drumline beats" } },
      { text: "Only once the demo works, add one layer for colour: a brass swell under the chords on the last bar of each phrase.", link: { to: "/labs/sound-design#sound-odz-brass", label: "Synth brass swell" } },
    ],
    listen: [
      { track: "Say My Name", year: 2014, why: "A chopped, pitched vocal used as the hook." },
      { track: "A Moment Apart", year: 2017, why: "Cinematic build, big layered drop." },
      { track: "Loyal", year: 2018, why: "Played live for three years before release; brass intro into a heavy, drum-driven drop, performed with their drumline." },
      { track: "Higher Ground", year: 2017, why: "Written around a fan's a cappella demo, mostly in one session." },
    ],
    sources: [
      { title: "ODESZA interview", publisher: "MusicRadar", url: "https://www.musicradar.com/news/odesza-interview" },
      { title: "Odesza on The Last Goodbye", publisher: "MusicTech", url: "https://www.musictech.com/features/interviews/odesza-new-song-the-last-goodbye/" },
      { title: "ODESZA on growing artists and reaching Higher Ground", publisher: "GRAMMY.com", url: "https://www.grammy.com/news/interview-odesza-growing-artists-and-reaching-higher-ground/" },
    ],
  },
  {
    id: "tycho",
    name: "Tycho",
    genres: ["odesza", "ambient"],
    who: "Scott Hansen's project: guitars, analog synths and samples, soaked in warm, watery reverb and echo.",
    said: [
      { text: "A 1972 Minimoog Model D is his most important instrument; he plays it almost like a guitar.", src: [0] },
      { text: "He makes pads by running a guitar alone through a big reverb until it behaves like a synth.", src: [0] },
      { text: "His echo sits after the reverb, so the repeats echo the reverb tail rather than the dry note.", src: [0] },
      { text: "The watery sound comes from a modulated reverb; before that he used slight pitch modulation for a tape-like warble.", src: [0] },
      { text: "Saturation everywhere: Decapitator, Devil-Loc and driven console inputs.", src: [0] },
      { text: "He adds the obvious effects early because they change how he plays, but records a dry copy so he can change them later.", src: [0] },
      { text: "Songs start as a melody on guitar or a simple synth loop. He develops an idea for about a week, makes several versions, keeps the strongest and repeats.", src: [0] },
      { text: "He keeps his toolset small and treats favourite plug-ins like hardware, so the sound stays consistent.", src: [0] },
    ],
    tryIt: [
      { text: "On a return track, put Echo after Hybrid Reverb (reverb first). Send a slow pluck to it and hear the echoes repeat the wash, not the note." },
      { text: "Add warble: Chorus-Ensemble in Vibrato mode at a low amount, or an LFO on pitch of a few cents, on a pad or the whole return.", link: { to: "/labs/sound-design#fx-tape-wow", label: "Tape wow recipe" } },
      { text: "Turn a single held chord into a pad: freeze it with Hybrid Reverb's Freeze or a long Spectral Time tail, then resample the tail.", link: { to: "/labs/sound-design#sound-amb-shimmer", label: "Shimmer sound" } },
      { text: "Three versions rule: save the loop, make three variations of the melody on new scenes, keep one, and do it again tomorrow." },
    ],
    listen: [
      { track: "A Walk", year: 2011, why: "Guitar, analog synths and tape-warm reverb." },
      { track: "Awake", year: 2014, why: "The band version of the sound: live drums under the same washes." },
    ],
    sources: [
      { title: "Tycho interview: gear, inspiration and the creative process", publisher: "Soundtoys", url: "https://store.soundtoys.com/tycho/" },
    ],
  },
  {
    id: "lane8",
    name: "Lane 8",
    genres: ["prog", "deephouse"],
    who: "Daniel Goldstein, a melodic house producer who runs the This Never Happened label and parties.",
    said: [
      { text: "Serum is his main synth and the first thing he opens in every new project.", src: [0] },
      { text: "He records his own percussion instead of using common sample packs, for a sound that's his.", src: [0] },
      { text: "He wants something interesting within about half an hour of starting; if it isn't there, he moves on.", src: [0] },
      { text: "When he's uninspired he forces himself to make one small thing, like a drum pattern or a synth sound, and that usually gets him going.", src: [0] },
      { text: "He uses a few mixing plug-ins he knows well rather than chasing new ones.", src: [0] },
      { text: "He builds a track around one strong central hook, not several ideas competing for attention.", src: [1] },
    ],
    tryIt: [
      { text: "The 30-minute rule: set a timer, open one Wavetable instance and build a single pluck. If it isn't exciting by the alarm, save it and start another.", link: { to: "/labs/sound-design#sound-prog-pluck", label: "Progressive pluck" } },
      { text: "Record 10 minutes of percussion on your phone (taps, shakers, keys, a pen on a mug), drag it into Live and slice the best hits into a Drum Rack.", link: { to: "/labs/sampler", label: "Sampler" } },
      { text: "One hook: in your sketch, pick the one part that's the hook and mute or thin out anything that competes with it in the same register.", link: { to: "/planner?tab=examples", label: "Arrangement" } },
    ],
    listen: [
      { track: "Fingerprint", why: "The single the This Never Happened label launched with." },
      { track: "Brightest Lights", year: 2020, why: "One vocal hook carrying a whole melodic house track." },
    ],
    sources: [
      { title: "Lane 8 producer Q&A", publisher: "Audiotent", url: "https://www.audiotent.com/blogs/producer-q-amp-as/lane-8-producer-qa" },
      { title: "Featured interview: Lane 8", publisher: "EDM Identity", url: "https://edmidentity.com/2018/12/31/featured-interview-lane-8/" },
      { title: "Lane 8 launches This Never Happened label with Fingerprint", publisher: "Mixmag", url: "https://mixmag.net/read/lane-8-launches-this-never-happened-label-with-fingerprint-news" },
    ],
  },
  {
    id: "deadmau5",
    name: "deadmau5",
    genres: ["prog"],
    who: "Joel Zimmerman, whose long, patient progressive house builds made him one of the genre's best-known producers.",
    said: [
      { text: "He adds grit with real hardware synths and sounds recorded outside the computer; an all-plug-in track can sound too clean.", src: [0] },
      { text: "Pick sounds for how well they work in the track, not for how prestigious the gear is.", src: [0] },
      { text: "Don't overdesign: huge, elaborate sounds are easy to make and rarely fit a track.", src: [0] },
      { text: "The Moog Voyager is a synth he keeps coming back to.", src: [1] },
    ],
    tryIt: [
      { text: "Make a sound in Drift, then give it some outside-the-box grit: resample it through Roar or Saturator, or play it out of a speaker and record it back with a mic or phone.", link: { to: "/labs/sound-design#sound-prog-bass", label: "Progressive bass" } },
      { text: "Design a sound only while the full loop plays, never soloed. When it fits, stop tweaking.", link: { to: "/labs/sound-design#sound-prog-arp", label: "Hypnotic arp" } },
      { text: "Practise the long build: automate an Auto Filter's cutoff open over 32 bars on the chords, and nothing else.", link: { to: "/labs/sound-design#fx-filter-build", label: "Filter build recipe" } },
    ],
    listen: [
      { track: "Strobe", year: 2009, why: "A slow, patient build into a simple arp." },
      { track: "The Veldt", why: "A long track built from a few elements." },
      { track: "Faxing Berlin", why: "A signature synth lead." },
    ],
    sources: [
      { title: "6 deadmau5 music-making secrets", publisher: "MusicRadar", url: "https://www.musicradar.com/tuition/tech/6-deadmau5-music-making-secrets-196178" },
      { title: "deadmau5 on the Moog Voyager", publisher: "MusicRadar", url: "https://musicradar.com/news/deadmau5-interview" },
    ],
  },
  {
    id: "yotto",
    name: "Yotto",
    genres: ["prog"],
    who: "Otto Yliperttula, a Finnish melodic house and progressive producer.",
    said: [
      { text: "Every track starts from one strong element (a kick, a percussion sound, a melody or a hook) and grows outward from it.", src: [0] },
      { text: "Melodies often arrive as he wakes up; he notes them down straight away, then experiments.", src: [0] },
      { text: "He loops an instrumental over and over to hear what it's missing. One track needed words, so he brought in singers.", src: [0] },
      { text: "He works in FL Studio, with older Korg and Dave Smith analog synths and guitar pedals, in a simple basement studio.", src: [0] },
      { text: "He aims for music that works both on a dancefloor and on headphones, mixing dark club moments with brighter sections.", src: [0] },
    ],
    tryIt: [
      { text: "Pick one starting element today (a kick, a shaker, a four-note hook) and build the next three parts only to serve it." },
      { text: "Keep a voice memo for melodies. Once a week, play the best one into Live on Push and loop it.", link: { to: "/labs/melody", label: "Melody" } },
      { text: "Loop your sketch ten times without touching anything and write down what it's missing. Fix only the first thing on the list." },
    ],
    listen: [
      { track: "The One You Left Behind", why: "Dark club energy turning into a bright, melodic lift." },
    ],
    sources: [
      { title: "Interview: Yotto", publisher: "Electronic Groove", url: "https://electronicgroove.com/interview-yotto/" },
    ],
  },
  {
    id: "prydz",
    name: "Eric Prydz",
    genres: ["prog"],
    who: "The Swedish producer behind Pryda and the EPIC shows; his progressive house runs long and builds slowly.",
    said: [
      { text: "He favours fewer elements: the more parts there are, the harder it is to make them all fit and sound good.", src: [0] },
      { text: "He's against heavy limiting and compression on the master; loudness should come from the listener's volume knob.", src: [0] },
      { text: "For one track he recorded impacts on everyday objects and turned them into percussion.", src: [0] },
      { text: "He writes the tracks he's missing from his own DJ sets, and tests new music on crowds before settling on it.", src: [1] },
    ],
    tryIt: [
      { text: "Six-track limit: build an 8-bar loop with no more than six tracks, and make each one earn its place.", link: { to: "/labs/mixing#fix-mix", label: "Fix the mix" } },
      { text: "Bounce your loop and measure it, then try a version with the limiter backed off by 3 dB and compare at matched loudness.", link: { to: "/labs/loudness", label: "Loudness meter" } },
      { text: "Record five household impacts (a book drop, a door, a palm on a table), layer one under your snare and one as a fill.", link: { to: "/labs/sampler", label: "Sampler" } },
    ],
    listen: [
      { track: "Pjanoo", year: 2008, why: "A piano hook carrying a whole track." },
      { track: "Opus", why: "One arpeggio growing for minutes." },
    ],
    sources: [
      { title: "10 things we learned from Eric Prydz's Reddit AMA", publisher: "Insomniac", url: "https://www.insomniac.com/?p=5989" },
      { title: "Eric Prydz: I make the music that is missing from my record box", publisher: "DJ Mag", url: "https://direct.djmag.com/news/eric-prydz-i-make-music-missing-my-record-box" },
    ],
  },
  {
    id: "kordhell",
    name: "Kordhell",
    genres: ["phonk", "driftwave"],
    who: "Mick Kenney, a Birmingham-born producer from extreme metal (Anaal Nathrakh) who started Kordhell in 2021. “Murder in My Mind” (2022) reached the top 10 of the US dance/electronic chart.",
    said: [
      { text: "He found phonk while searching for obscure music online, and heard in it what he already made in metal: dark and horror-like, but in a hip-hop style.", src: [1, 0] },
      { text: "His sound draws on Memphis rap samples, horrorcore, heavy 808s and cinematic production.", src: [0] },
      { text: "His label, Black 17, clears the Memphis samples so the tracks can be released officially.", src: [1] },
      { text: "He's said little on the record about his studio tools, so the exercises below follow the genre rather than his setup.", src: [] },
    ],
    tryIt: [
      { text: "Build the cowbell hook: a short 808 cowbell one-shot in Simpler, played as a melody on Push, with a touch of Saturator.", link: { to: "/labs/sound-design#sound-phonk-cowbell", label: "Phonk cowbell" } },
      { text: "Add a long-tail 808 with glide and heavy sidechain from the kick.", link: { to: "/labs/sound-design#sound-phonk-808", label: "Phonk 808" } },
      { text: "Make a Memphis-style vocal from your own voice (or a cleared sample): pitch it down, saturate it, keep it dry.", link: { to: "/labs/sound-design#fx-phonk-vocal", label: "Phonk vocal recipe" } },
      { text: "Darken it: write the riff on the root and the flat 2nd (Phrygian) for the horror-movie edge.", link: { to: "/genres/phonk?tab=chords", label: "Phonk chords" } },
    ],
    listen: [
      { track: "Murder in My Mind", year: 2022, why: "His breakout: drift phonk's cowbell, 808 and Memphis vocals." },
      { track: "Live Another Day", year: 2021, why: "An early single that built his following." },
    ],
    sources: [
      { title: "Mick Kenney", publisher: "Wikipedia", url: "https://en.wikipedia.org/wiki/Mick_Kenney" },
      { title: "Play That Phonky Music", publisher: "Billboard (via PressReader)", url: "https://www.pressreader.com/usa/billboard/20221119/281801402954838" },
    ],
  },
  {
    id: "dvrst",
    name: "DVRST",
    genres: ["phonk", "driftwave"],
    who: "A Russian producer whose 2021 single “Close Eyes” helped start the drift phonk wave, spreading through TikTok.",
    said: [
      { text: "“Close Eyes” came out on the Autumn Wind EP through Black 17 Media in February 2021, and is classed as drift phonk.", src: [0] },
      { text: "Its vocals are samples from Memphis rap: Project Pat's “Still Ridin' Clean” and a verse from a 1995 DJ Sound tape.", src: [0] },
      { text: "There's little on the record about how he works, so the exercises below follow the drift phonk sound itself.", src: [] },
    ],
    tryIt: [
      { text: "Program the drift phonk drive: four-on-the-floor kick, tight claps on 2 and 4, fast hats.", link: { to: "/labs/sequencer?pattern=hard-phonk", label: "Drift phonk drums" } },
      { text: "Write a syncopated cowbell riff that outlines the chord tones, then sidechain the 808 so the whole track pumps.", link: { to: "/labs/sound-design#sound-phonk-hardbell", label: "Distorted cowbell lead" } },
      { text: "Arrange it short: filtered intro, cowbell and 808 drop, vocal break, second drop.", link: { to: "/genres/phonk", label: "Phonk guide" } },
    ],
    listen: [
      { track: "Close Eyes", year: 2021, why: "The track that took drift phonk mainstream." },
      { track: "Bloody Morning", year: 2021, why: "Another single from the same year." },
    ],
    sources: [
      { title: "Close Eyes", publisher: "Wikipedia", url: "https://en.wikipedia.org/wiki/Close_Eyes" },
    ],
  },
  {
    id: "klimeks",
    name: "Klimeks",
    genres: ["wave"],
    who: "A UK producer who started tagging his SoundCloud tracks as wave in 2013 and founded Wavemob, the label whose wave 001 compilation came out in 2016.",
    said: [
      { text: "He starts from a melody and some textures that move him, then builds the track around them.", src: [1] },
      { text: "Ideas can come together fast when he's absorbed; mixing takes far longer, adding and removing parts until it feels right.", src: [1] },
      { text: "He moved away from sampling towards singing parts himself and working with vocalists.", src: [1] },
      { text: "Every track is built around one feeling, which he sees as what lets listeners connect.", src: [1] },
      { text: "He listens beyond SoundCloud to avoid sounding like everyone else; one project drew on Joy Division and post-rock. He started out in grime and hip-hop.", src: [1] },
    ],
    tryIt: [
      { text: "Sing or hum a single note or word into Live, then make it a texture: pitch it, formant-shift it and drown it in reverb.", link: { to: "/labs/sound-design#fx-formant-shift", label: "Formant shift recipe" } },
      { text: "Before you start, write one word for the feeling. Choose every sound against that word.", link: { to: "/labs/sound-design#sound-wave-pad", label: "Wave pad" } },
      { text: "Borrow from outside the genre: take a chord move from a post-rock or guitar band you like and put it under half-time wave drums.", link: { to: "/labs/sequencer?pattern=wave", label: "Wave drums" } },
    ],
    listen: [
      { why: "Start from the Wavemob compilations (wave 001 onwards) to hear the early sound he helped define." },
    ],
    sources: [
      { title: "Wave music", publisher: "Wikipedia", url: "https://en.wikipedia.org/wiki/Wave_music" },
      { title: "A conversation with Klimeks", publisher: "Lucid Steps", url: "https://lucidstepss.blogspot.com/2016/05/a-conversation-with-klimeks.html" },
    ],
  },
  {
    id: "skeler",
    name: "Skeler",
    genres: ["hardwave", "wave"],
    who: "A Perth producer who, with Ytho, started blending trance and hardstyle into wave in 2017 and coined the name hardwave.",
    said: [
      { text: "Brings hardstyle-style melodies and trance arpeggios into wave.", src: [1] },
      { text: "Wants wave to work in clubs and at festivals, and pushes a harder, heavier version of it.", src: [1, 0] },
      { text: "Started producing dubstep and trap after high school; his first release was a tribute to a Da Vosk Docta track.", src: [1] },
    ],
    tryIt: [
      { text: "Write a hardstyle-shaped lead: a long, emotional melody with big leaps, on a supersaw-style patch over half-time drums.", link: { to: "/labs/sound-design#sound-hw-lead", label: "Hardwave lead" } },
      { text: "Run your wave chords through Live's Arpeggiator (Up, 1/16, 2 octaves) for a trance arp, and automate its gate through the build.", link: { to: "/labs/sound-design#sound-trance-pluck", label: "Trance pluck" } },
      { text: "Make the drop hit harder: tighter sidechain, a distorted screech bass and a cleaner, louder low end.", link: { to: "/labs/sequencer?pattern=hw-drop", label: "Hardwave drop drums" } },
    ],
    listen: [
      { why: "Search for Skeler with Ytho to hear where hardwave started." },
    ],
    sources: [
      { title: "Wave music", publisher: "Wikipedia", url: "https://en.wikipedia.org/wiki/Wave_music" },
      { title: "Skeler interview: making waves", publisher: "Futuremag Music", url: "https://futuremagmusic.com/publication/skeler-interview-making-waves" },
    ],
  },
]

export const artistsFor = (genre: string) => ARTISTS.filter((a) => a.genres.includes(genre as Family))
