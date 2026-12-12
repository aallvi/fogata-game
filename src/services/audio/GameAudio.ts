import { AUDIO_CONFIG } from '../../game/config/audio.config'

const F = AUDIO_CONFIG.fire
const A = AUDIO_CONFIG.ambient

/**
 * Procedural audio, no assets. Buses: master ← fire + ambient + sfx.
 * Fire: roar + crackle. Ambient: wind, crickets, owl.
 * Sound on/off mutes everything; ambient can be muted alone (never fire alone).
 */
export class GameAudio {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private fireBus!: GainNode
  private ambientBus!: GainNode
  private fireGain!: GainNode
  private timers: number[] = []
  private intensity = 0
  private burning = false
  private soundOn = true
  private ambientOn = true
  private noise!: AudioBuffer

  get isStarted() { return !!this.ctx }

  /** Must be called from a user gesture. */
  start() {
    if (this.ctx) {
      void this.ctx.resume()
      return
    }
    const ctx = new AudioContext()
    this.ctx = ctx
    this.master = ctx.createGain()
    this.master.gain.value = this.soundOn ? AUDIO_CONFIG.masterVolume : 0
    this.master.connect(ctx.destination)
    this.fireBus = ctx.createGain()
    this.fireBus.gain.value = F.volume
    this.fireBus.connect(this.master)
    this.ambientBus = ctx.createGain()
    this.ambientBus.gain.value = this.ambientOn ? A.volume : 0
    this.ambientBus.connect(this.master)
    this.noise = this.makeNoise(ctx)
    this.startWind()
    this.startFire()
    this.setIntensity(this.intensity, this.burning)
    this.startCrickets()
    this.timers.push(window.setInterval(() => this.maybeOwl(), A.owl.everyMs))
    this.timers.push(window.setInterval(() => this.maybeCrackle(), F.crackle.everyMs))
  }

  /** sound=false silences everything; ambient only applies while sound is on. */
  setEnabled(sound: boolean, ambient: boolean) {
    this.soundOn = sound
    this.ambientOn = ambient
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(sound ? AUDIO_CONFIG.masterVolume : 0, t, AUDIO_CONFIG.fade)
    this.ambientBus.gain.setTargetAtTime(ambient ? A.volume : 0, t, AUDIO_CONFIG.fade)
  }

  setIntensity(v: number, burning: boolean) {
    this.burning = burning
    this.intensity = burning ? v / 100 : 0
    if (this.ctx) this.fireGain.gain.setTargetAtTime(F.roar.base + this.intensity * F.roar.perIntensity, this.ctx.currentTime, 0.4)
  }

  /** Soft rising chime (pentatonic arpeggio + sparkle) for finding resources. */
  playReward() {
    const ctx = this.ctx
    if (!ctx || !this.soundOn) return
    const t = ctx.currentTime + 0.02
    const notes = [659.25, 783.99, 987.77, 1318.51] // E5 G5 B5 E6
    notes.forEach((f, i) => {
      const at = t + i * 0.085
      const last = i === notes.length - 1
      const dur = last ? 0.9 : 0.35
      for (const [mult, vol] of [[1, 0.11], [2, 0.03]] as const) {
        const o = ctx.createOscillator()
        o.type = 'sine'
        o.frequency.value = f * mult
        const g = ctx.createGain()
        g.gain.setValueAtTime(0, at)
        g.gain.linearRampToValueAtTime(vol * (last ? 1.2 : 1), at + 0.012)
        g.gain.exponentialRampToValueAtTime(0.0005, at + dur)
        o.connect(g).connect(this.master)
        o.start(at)
        o.stop(at + dur + 0.05)
      }
    })
  }

  /** Sizzle + short pained blip for getting burned. */
  playBurn() {
    const ctx = this.ctx
    if (!ctx || !this.soundOn) return
    const t = ctx.currentTime + 0.01
    void ctx.resume()
    // white noise (the shared buffer is brown noise: almost no highs, inaudible after a highpass)
    const white = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1), ctx.sampleRate)
    const d = white.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = white
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'
    f.Q.value = 0.8
    f.frequency.setValueAtTime(6000, t)
    f.frequency.exponentialRampToValueAtTime(2500, t + 0.9)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(2.5, t + 0.03)
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.9)
    src.connect(f).connect(g).connect(this.master)
    src.start(t)
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(520, t)
    o.frequency.exponentialRampToValueAtTime(200, t + 0.25)
    const og = ctx.createGain()
    og.gain.setValueAtTime(0.0001, t)
    og.gain.exponentialRampToValueAtTime(0.5, t + 0.02)
    og.gain.exponentialRampToValueAtTime(0.0005, t + 0.3)
    o.connect(og).connect(this.master)
    o.start(t)
    o.stop(t + 0.3)
  }

  /** Tears everything down (used on hot reload so an old engine doesn't keep playing). */
  stop() {
    this.timers.forEach(clearInterval)
    this.timers = []
    void this.ctx?.close()
    this.ctx = null
  }

  private makeNoise(ctx: AudioContext) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
    const d = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1
      last = (last + 0.02 * w) / 1.02 // brown-ish
      d[i] = last * 3.5
    }
    return buf
  }

  private loop(filterType: BiquadFilterType, freq: number, q = 0.7) {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    src.loop = true
    const f = ctx.createBiquadFilter()
    f.type = filterType
    f.frequency.value = freq
    f.Q.value = q
    src.connect(f)
    src.start()
    return f
  }

  private startWind() {
    const ctx = this.ctx!
    const f = this.loop('bandpass', A.wind.freq, 0.6)
    const g = ctx.createGain()
    g.gain.value = A.wind.gain
    f.connect(g).connect(this.ambientBus)
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.12
    const depth = ctx.createGain()
    depth.gain.value = 0.15
    lfo.connect(depth).connect(g.gain)
    const lfo2 = ctx.createOscillator()
    lfo2.frequency.value = 0.07
    const d2 = ctx.createGain()
    d2.gain.value = 200
    lfo2.connect(d2).connect(f.frequency)
    lfo.start()
    lfo2.start()
  }

  private startFire() {
    const ctx = this.ctx!
    const f = this.loop('lowpass', F.roar.cutoff, 0.5)
    this.fireGain = ctx.createGain()
    this.fireGain.gain.value = F.roar.base
    f.connect(this.fireGain).connect(this.fireBus)
  }

  private maybeCrackle() {
    if (!this.ctx || this.intensity <= 0 || Math.random() > F.crackle.base + this.intensity * F.crackle.perIntensity) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = 'highpass'
    f.frequency.value = 1500 + Math.random() * 3000
    const g = ctx.createGain()
    const peak = (0.05 + Math.random() * 0.14) * (0.4 + this.intensity)
    g.gain.setValueAtTime(peak, t)
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.02 + Math.random() * 0.05)
    src.connect(f).connect(g).connect(this.fireBus)
    src.start(t, Math.random() * 2, 0.1)
  }

  private startCrickets() {
    const ctx = this.ctx!
    const g = ctx.createGain()
    g.gain.value = A.crickets.gain
    g.connect(this.ambientBus)
    for (const base of A.crickets.freqs) {
      const osc = ctx.createOscillator()
      osc.frequency.value = base
      const am = ctx.createGain()
      am.gain.value = 0
      osc.connect(am).connect(g)
      osc.start()
      const rate = 0.9 + Math.random() * 0.6
      const chirp = () => {
        if (!this.ctx) return
        const t = ctx.currentTime
        for (let i = 0; i < 3; i++) {
          am.gain.setTargetAtTime(1, t + i * 0.07, 0.006)
          am.gain.setTargetAtTime(0, t + i * 0.07 + 0.035, 0.006)
        }
      }
      this.timers.push(window.setInterval(chirp, (1000 / rate) * (1 + Math.random() * 0.2)))
    }
  }

  private maybeOwl() {
    if (!this.ctx || Math.random() > A.owl.chance) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const hoot = (at: number, dur: number, f0: number) => {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.setValueAtTime(f0, at)
      o.frequency.exponentialRampToValueAtTime(f0 * 0.85, at + dur)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(A.owl.gain, at + 0.06)
      g.gain.exponentialRampToValueAtTime(0.0005, at + dur)
      o.connect(g).connect(this.ambientBus)
      o.start(at)
      o.stop(at + dur + 0.05)
    }
    hoot(t, 0.35, 380)
    hoot(t + 0.55, 0.6, 340)
  }
}

export const gameAudio = new GameAudio()

// dev: Vite re-runs this module on edit; silence the previous instance
if (import.meta.hot) import.meta.hot.dispose(() => gameAudio.stop())
