/** Converts a performance.now() time (a key press or MIDI note) to the audio clock, using what the speakers are playing right now. */
export function toAudioTime(c: AudioContext, perfMs: number) {
  const ts = c.getOutputTimestamp?.()
  if (ts && ts.contextTime !== undefined && ts.performanceTime) return ts.contextTime + (perfMs - ts.performanceTime) / 1000
  return c.currentTime - (performance.now() - perfMs) / 1000 - (c.outputLatency || c.baseLatency || 0)
}
