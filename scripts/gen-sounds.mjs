// Generates the game's sound files (offline synthesis, no deps) into public/assets/sounds.
// Run: node scripts/gen-sounds.mjs   — deterministic (seeded), so re-running gives the same files.
//
//  ambient-night.wav  seamless loop: soft breeze + two distant crickets
//  fire.wav           seamless loop: soft flame breath + sparse natural wood snaps + rare faint sizzle
//  owl.wav            one hoot pair, played at random times by the game
//  add-branch.wav     twigs landing in the fire + small flare
//  add-log.wav        heavy log thud + embers scattering + flare
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SR = 24000
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'sounds')

// ---------- utils ----------
let seed = 0x5eed
const rnd = () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const range = (a, b) => a + rnd() * (b - a)
const white = () => rnd() * 2 - 1
const sec = (s) => Math.round(s * SR)

/** RBJ biquad. */
class Biquad {
  constructor(type, freq, q = 0.707) {
    const w = (2 * Math.PI * Math.min(freq, SR * 0.45)) / SR
    const c = Math.cos(w)
    const a = Math.sin(w) / (2 * q)
    let b0, b1, b2
    if (type === 'lp') [b0, b1, b2] = [(1 - c) / 2, 1 - c, (1 - c) / 2]
    else if (type === 'hp') [b0, b1, b2] = [(1 + c) / 2, -(1 + c), (1 + c) / 2]
    else [b0, b1, b2] = [a, 0, -a] // band-pass, 0 dB peak
    const a0 = 1 + a
    this.b = [b0 / a0, b1 / a0, b2 / a0]
    this.a = [(-2 * c) / a0, (1 - a) / a0]
    this.x1 = this.x2 = this.y1 = this.y2 = 0
  }
  p(x) {
    const y = this.b[0] * x + this.b[1] * this.x1 + this.b[2] * this.x2 - this.a[0] * this.y1 - this.a[1] * this.y2
    this.x2 = this.x1
    this.x1 = x
    this.y2 = this.y1
    this.y1 = y
    return y
  }
}
const chain = (...fs) => (x) => fs.reduce((v, f) => f.p(v), x)

/** Smoothed random signal (control rate), e.g. flame flicker. Values ~0..1. */
function flicker(n, hz) {
  const out = new Float32Array(n)
  const step = Math.max(1, Math.round(SR / hz))
  let a = rnd()
  let b = rnd()
  for (let i = 0; i < n; i++) {
    const k = i % step
    if (k === 0) {
      a = b
      b = rnd()
    }
    const t = k / step
    out[i] = a + (b - a) * (t * t * (3 - 2 * t))
  }
  return out
}

/** Periodic smooth envelope over a loop of n samples (sum of sines with whole cycles) → 0..1. */
function periodicEnv(n, cycles) {
  const parts = cycles.map((k) => [k, rnd() * Math.PI * 2, range(0.5, 1)])
  const out = new Float32Array(n)
  let lo = Infinity
  let hi = -Infinity
  for (let i = 0; i < n; i++) {
    let v = 0
    for (const [k, ph, amp] of parts) v += amp * Math.sin((2 * Math.PI * k * i) / n + ph)
    out[i] = v
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  for (let i = 0; i < n; i++) out[i] = (out[i] - lo) / (hi - lo)
  return out
}

/** Continuous bed rendered n + fade samples long, then the tail is crossfaded into the head → seamless loop. */
function loopBed(n, render) {
  const fade = sec(1.5)
  const raw = new Float32Array(n + fade)
  for (let i = 0; i < raw.length; i++) raw[i] = render(i % n, i)
  const out = raw.slice(0, n)
  for (let i = 0; i < fade; i++) {
    const t = i / fade
    out[i] = raw[i] * Math.sin((t * Math.PI) / 2) + raw[n + i] * Math.cos((t * Math.PI) / 2)
  }
  return out
}

/** Adds an event into buf at `at`; wraps around when `wrap` (loops). */
function mix(buf, at, ev, gain = 1, wrap = true) {
  for (let i = 0; i < ev.length; i++) {
    let j = at + i
    if (j >= buf.length) {
      if (!wrap) break
      j %= buf.length
    }
    buf[j] += ev[i] * gain
  }
}

/** Resonant tick: a ~1 ms noise burst through a band-pass. The building block of every crackle. */
function tick(freq, q, decayMs, burstMs = 0.8) {
  const n = sec(decayMs / 1000 * 7 + 0.004)
  const bp = new Biquad('bp', freq, q)
  const hp = new Biquad('hp', 300)
  const burst = Math.max(2, sec(burstMs / 1000))
  const tau = (decayMs / 1000) * SR
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const exc = i < burst ? white() * (1 - i / burst) : 0
    out[i] = hp.p(bp.p(exc)) * Math.exp(-i / tau) * Math.sqrt(q)
  }
  return out
}

/** Wood crackle: a quick cluster of 1-5 ticks. `big` makes a louder, lower "pop". */
function crackle(big = false) {
  const n = sec(big ? 0.12 : 0.05)
  const out = new Float32Array(n)
  const count = big ? 2 + Math.floor(rnd() * 4) : 1 + Math.floor(rnd() * 3)
  let at = 0
  for (let c = 0; c < count; c++) {
    const t = big ? tick(range(500, 1800), range(3, 7), range(3, 9), 1.5) : tick(range(1500, 7500), range(1, 3), range(0.4, 1.6))
    mix(out, at, t, (c === 0 ? 1 : range(0.3, 0.8)) * (big ? 1 : range(0.3, 1)), false)
    at += sec(range(0.002, big ? 0.025 : 0.012))
  }
  return out
}

/** Short broadband rush that swells and fades: fire catching new fuel. */
function flare(len, cutoff, gain) {
  const n = sec(len)
  const lp = new Biquad('lp', cutoff, 0.6)
  const hp = new Biquad('hp', 90)
  const fl = flicker(n, 14)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / n
    const env = Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.6)), 2) * (1 - t)
    out[i] = hp.p(lp.p(white())) * env * (0.6 + 0.6 * fl[i]) * gain
  }
  return out
}

function normalize(buf, peak) {
  let m = 0
  for (const v of buf) m = Math.max(m, Math.abs(v))
  const k = m > 0 ? peak / m : 1
  for (let i = 0; i < buf.length; i++) buf[i] *= k
  return buf
}

/** Soft clip so rare piles of pops don't dominate normalization. */
function soften(buf, drive = 1.6) {
  const k = Math.tanh(drive)
  for (let i = 0; i < buf.length; i++) buf[i] = Math.tanh(buf[i] * drive) / k
  return buf
}

function fadeEdges(buf, inS = 0.003, outS = 0.05) {
  const a = sec(inS)
  const b = sec(outS)
  for (let i = 0; i < a; i++) buf[i] *= i / a
  for (let i = 0; i < b; i++) buf[buf.length - 1 - i] *= i / b
  return buf
}

function writeWav(name, buf) {
  const data = Buffer.alloc(buf.length * 2)
  for (let i = 0; i < buf.length; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, buf[i])) * 32767), i * 2)
  const h = Buffer.alloc(44)
  h.write('RIFF', 0)
  h.writeUInt32LE(36 + data.length, 4)
  h.write('WAVE', 8)
  h.write('fmt ', 12)
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20) // PCM
  h.writeUInt16LE(1, 22) // mono
  h.writeUInt32LE(SR, 24)
  h.writeUInt32LE(SR * 2, 28)
  h.writeUInt16LE(2, 32)
  h.writeUInt16LE(16, 34)
  h.write('data', 36)
  h.writeUInt32LE(data.length, 40)
  writeFileSync(join(OUT, name), Buffer.concat([h, data]))
  console.log(`${name}  ${(buf.length / SR).toFixed(1)} s  ${((44 + data.length) / 1024).toFixed(0)} KB`)
}

// ---------- fire loop ----------
// Modeled on typical campfire recordings: a soft fluttering "breath" of flames (mid band, never a
// low growl), sparse irregular wood snaps (mostly tiny, few loud, often in little clusters) and a
// barely-there sap sizzle now and then. Restraint is the point: nothing rhythmic, nothing pitched.

/** Pink noise (Kellet). */
function pinkNoise() {
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0
  return () => {
    const w = white()
    b0 = 0.99886 * b0 + w * 0.0555179
    b1 = 0.99332 * b1 + w * 0.0750759
    b2 = 0.969 * b2 + w * 0.153852
    b3 = 0.8665 * b3 + w * 0.3104856
    b4 = 0.55 * b4 + w * 0.5329522
    b5 = -0.7616 * b5 - w * 0.016898
    const p = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362
    b6 = w * 0.115926
    return p * 0.11
  }
}

/** One wood snap: a sub-ms broadband transient with a short noisy tail; sometimes a faint woody ring. amp 0..1. */
function snap(amp) {
  const durMs = range(0.3, 1.2) + amp * range(0.5, 2.5)
  const tau = (durMs / 1000) * SR * 0.35
  const n = sec((durMs / 1000) * 3 + 0.003)
  const f = chain(new Biquad('hp', range(400, 1000)), new Biquad('lp', range(4000, 10000) - amp * 2500, 0.6))
  const ring = rnd() < 0.3 ? new Biquad('bp', range(1000, 3500), range(3, 7)) : null
  const ringMix = range(0.15, 0.35)
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = white() + (i === 0 ? (rnd() < 0.5 ? -2 : 2) : 0)
    let y = f(x) * Math.exp(-i / tau)
    if (ring) y += ring.p(x * Math.exp(-i / tau)) * ringMix * 2
    out[i] = y
  }
  return out
}

/** A crackle event: one snap, louder ones trailed by a few tiny fragments. */
function fireCrackle(buf, at, amp) {
  mix(buf, at, snap(amp), amp)
  if (amp > 0.45) {
    const extra = Math.floor(rnd() * 5)
    let t = at
    for (let k = 0; k < extra; k++) {
      t += sec(range(0.004, 0.06))
      const a = amp * range(0.08, 0.35)
      mix(buf, t, snap(a), a)
    }
  }
}

function makeFire() {
  const LEN = 30
  const n = sec(LEN)
  const fade = sec(1.5)

  // flame breath: pink noise in the mids, fluttering irregularly (fast) with gentle slow drift
  const pink = pinkNoise()
  const bodyF = chain(new Biquad('hp', 200), new Biquad('hp', 200), new Biquad('lp', 1700, 0.6))
  const airF = chain(new Biquad('hp', 2500), new Biquad('lp', 7000))
  const fA = flicker(n + fade, 3)
  const fB = flicker(n + fade, 7)
  const fC = flicker(n + fade, 14)
  const fAir = flicker(n + fade, 9)
  const drift = periodicEnv(n, [1, 2, 3])
  const buf = loopBed(n, (j, i) => {
    const flut = 0.35 * fA[i] + 0.4 * fB[i] + 0.25 * fC[i]
    const body = bodyF(pink()) * (0.4 + 0.8 * flut * flut) * (0.8 + 0.3 * drift[j])
    const air = airF(white()) * (0.5 + 0.5 * fAir[i])
    return body * 0.09 + air * 0.006
  })

  // crackles: Poisson with slow busier/calmer stretches + occasional small clusters
  const activity = periodicEnv(n, [1, 2, 3, 5])
  const amp = () => 0.03 + 0.97 * Math.pow(rnd(), 3.2) // mostly tiny, few loud
  let t = 0
  while (true) {
    t += sec(-Math.log(1 - rnd()) / (1.5 + 6 * activity[t % n]))
    if (t >= n) break
    fireCrackle(buf, t, amp())
    if (rnd() < 0.3) {
      let c = t
      for (let k = 2 + Math.floor(rnd() * 5); k > 0; k--) {
        c += sec(range(0.02, 0.25))
        fireCrackle(buf, c, amp() * 0.6)
      }
    }
  }

  // sap sizzle: rare, faint, short
  for (let s = 0; s < 2; s++) {
    const at = Math.floor(range(0.1, 0.9) * n)
    const len = sec(range(1.5, 3.5))
    const hissF = chain(new Biquad('hp', 3500), new Biquad('lp', 8000))
    const fl = flicker(len, 25)
    const ev = new Float32Array(len)
    for (let i = 0; i < len; i++) ev[i] = hissF(white()) * Math.pow(Math.sin((Math.PI * i) / len), 2) * fl[i] * 0.012
    mix(buf, at, ev)
    let m = 0
    while (true) {
      m += sec(-Math.log(1 - rnd()) / range(30, 70))
      if (m >= len) break
      const a = range(0.01, 0.04) * Math.sin((Math.PI * m) / len)
      mix(buf, at + m, snap(a), a)
    }
  }

  // tame the rare loudest pops (like a recording's limiter) so the fire sits at a natural level
  const sorted = Float32Array.from(buf, Math.abs).sort()
  const ref = sorted[Math.floor(sorted.length * 0.9995)]
  for (let i = 0; i < buf.length; i++) buf[i] = Math.tanh((buf[i] / ref) * 0.7)
  return normalize(buf, 0.85)
}

// ---------- night ambience loop ----------
// Very soft: two distant crickets and a light breeze, meant to sit far behind the fire.
function makeNight() {
  const n = sec(40)
  const gust = periodicEnv(n, [1, 2, 3])
  const windF = chain(new Biquad('hp', 300), new Biquad('lp', 1200, 0.5))
  const buf = loopBed(n, (j) => windF(white()) * (0.15 + 0.85 * gust[j]) * 0.06)

  const crickets = [
    { f: 4300, gain: 0.03, period: 1.4, pulses: 3 },
    { f: 4700, gain: 0.018, period: 1.9, pulses: 2 },
  ]
  for (const c of crickets) {
    const pulseLen = sec(0.018)
    const pulseGap = sec(0.04)
    const chirp = new Float32Array(c.pulses * pulseGap + pulseLen)
    for (let p = 0; p < c.pulses; p++) {
      for (let i = 0; i < pulseLen; i++) {
        const env = Math.pow(Math.sin((Math.PI * i) / pulseLen), 2)
        chirp[p * pulseGap + i] += env * Math.sin((2 * Math.PI * c.f * i) / SR)
      }
    }
    const count = Math.round(40 / c.period)
    const step = n / count
    const rest = periodicEnv(n, [1, 2])
    for (let k = 0; k < count; k++) {
      const at = Math.floor(k * step + range(-0.15, 0.15) * SR + n) % n
      if (rest[at] < 0.35) continue // long pauses: crickets aren't constant
      mix(buf, at, chirp, c.gain * range(0.7, 1))
    }
  }
  return normalize(buf, 0.6)
}

// ---------- owl ----------
function makeOwl() {
  const buf = new Float32Array(sec(1.9))
  const hoot = (at, dur, f0, gain) => {
    const len = sec(dur)
    const lp = new Biquad('lp', 900)
    let ph = 0
    for (let i = 0; i < len; i++) {
      const t = i / len
      const f = f0 * (1 + 0.06 * Math.sin(Math.PI * t) - 0.08 * t)
      ph += (2 * Math.PI * f) / SR
      const env = Math.min(1, t * 8) * Math.pow(1 - t, 1.5)
      const breath = lp.p(white()) * 0.25
      buf[sec(at) + i] += (Math.sin(ph) + 0.12 * Math.sin(2 * ph) + breath) * env * gain
    }
  }
  hoot(0, 0.32, 370, 0.7)
  hoot(0.5, 0.18, 360, 0.5)
  hoot(0.78, 0.7, 340, 1)
  // a touch of forest reverb: a few soft echoes
  const dry = buf.slice()
  for (const [d, g] of [[0.11, 0.25], [0.23, 0.15], [0.37, 0.08]]) mix(buf, sec(d), dry, g, false)
  return fadeEdges(normalize(buf, 0.8), 0.01, 0.2)
}

// ---------- feed sfx ----------
function makeBranch() {
  const buf = new Float32Array(sec(1.8))
  // twig rustle as it lands
  {
    const len = sec(0.14)
    const f = chain(new Biquad('hp', 1500), new Biquad('lp', 6000))
    const fl = flicker(len, 120)
    const ev = new Float32Array(len)
    for (let i = 0; i < len; i++) ev[i] = f(white()) * fl[i] * Math.pow(1 - i / len, 2)
    mix(buf, 0, ev, 0.35, false)
  }
  // light knock on the other wood
  mix(buf, sec(0.01), tick(range(700, 900), 6, 10, 2), 0.5, false)
  mix(buf, sec(0.05), tick(range(1100, 1300), 5, 7, 2), 0.3, false)
  // small twig snaps
  for (let k = 0; k < 4; k++) mix(buf, sec(range(0.02, 0.2)), crackle(false), range(0.5, 1), false)
  // fire catches
  mix(buf, sec(0.12), flare(1.1, 2200, 0.25), 1, false)
  // crackle burst, thinning out
  for (let k = 0; k < 26; k++) {
    const t = 0.2 + Math.pow(rnd(), 1.8) * 1.4
    mix(buf, sec(t), crackle(rnd() < 0.15), range(0.3, 0.9) * (1.3 - t / 1.8), false)
  }
  return fadeEdges(normalize(buf, 0.9), 0.002, 0.3)
}

function makeLog() {
  const buf = new Float32Array(sec(2.4))
  // heavy thud: pitched-down body + low noise
  {
    const len = sec(0.35)
    const lp = new Biquad('lp', 220)
    const ev = new Float32Array(len)
    let ph = 0
    for (let i = 0; i < len; i++) {
      const t = i / SR
      ph += (2 * Math.PI * (52 + 70 * Math.exp(-t * 30))) / SR
      ev[i] = (Math.sin(ph) * 0.9 + lp.p(white()) * 2.2) * Math.exp(-t * 14)
    }
    mix(buf, 0, ev, 0.9, false)
  }
  // wooden knock resonance
  mix(buf, 0, tick(range(230, 290), 9, 40, 3), 0.9, false)
  mix(buf, sec(0.004), tick(range(520, 600), 7, 22, 3), 0.5, false)
  // embers knocked loose: shower of tiny bright ticks
  for (let k = 0; k < 60; k++) {
    const t = 0.02 + Math.pow(rnd(), 2) * 0.7
    mix(buf, sec(t), tick(range(3000, 9000), range(1, 2.5), range(0.3, 0.9)), range(0.1, 0.35) * (1 - t), false)
  }
  // fire swallows it: a deeper, longer whoosh
  mix(buf, sec(0.15), flare(1.5, 1500, 0.4), 1, false)
  // heavier crackling settling in
  for (let k = 0; k < 32; k++) {
    const t = 0.3 + Math.pow(rnd(), 1.5) * 1.9
    mix(buf, sec(t), crackle(rnd() < 0.3), range(0.35, 1) * (1.2 - t / 2.4), false)
  }
  return fadeEdges(normalize(soften(normalize(buf, 1), 1.2), 0.9), 0.002, 0.3)
}

// Optional filter: `node scripts/gen-sounds.mjs fire owl` writes only those (others untouched on disk).
// Each sound gets its own seed so regenerating one never changes another.
const SOUNDS = {
  fire: ['fire.wav', makeFire],
  ambient: ['ambient-night.wav', makeNight],
  owl: ['owl.wav', makeOwl],
  branch: ['add-branch.wav', makeBranch],
  log: ['add-log.wav', makeLog],
}
const only = process.argv.slice(2)
mkdirSync(OUT, { recursive: true })
for (const [key, [file, make]] of Object.entries(SOUNDS)) {
  if (only.length && !only.includes(key)) continue
  seed = [...key].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 0x811c9dc5)
  writeWav(file, make())
}
