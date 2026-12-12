/** Sound tuning. Two buses: fire (always on while sound is on) and ambient (can be muted alone). */
export const AUDIO_CONFIG = {
  masterVolume: 0.8,
  /** seconds for mute/unmute fades */
  fade: 0.15,

  fire: {
    volume: 1,
    /** steady roar gain: base + intensity(0-1) * perIntensity */
    roar: { base: 0.03, perIntensity: 0.16, cutoff: 900 },
    /** crackle check every `everyMs`; chance = base + intensity * perIntensity */
    crackle: { everyMs: 120, base: 0.15, perIntensity: 0.5 },
  },

  ambient: {
    volume: 1,
    wind: { gain: 0.25, freq: 450 },
    crickets: { gain: 0.012, freqs: [4300, 4700, 5100] },
    /** owl check every `everyMs` with this chance */
    owl: { everyMs: 9000, chance: 0.35, gain: 0.05 },
  },
}
