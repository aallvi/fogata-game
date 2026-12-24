import { Geometry, Mesh, Shader } from 'pixi.js'

/**
 * Procedural fire body: domain-warped noise shaped by a tongue envelope and mapped through a
 * blackbody-ish ramp. Replaces the pile of soft "tongue" sprites that read as a blurry blob.
 * Coordinates inside the shader are in "u" (the scene's base unit) measured from the flame base.
 */

const vertex = /* glsl */ `
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
}
`

const fragment = /* glsl */ `
precision highp float;
in vec2 vUV;
out vec4 finalColor;

uniform float uTime;
uniform float uK;       // visual intensity 0..1.25
uniform float uWind;    // -1..1
uniform float uAlpha;   // overall visibility (0 = out)
uniform float uSquash;  // 1 = seen from the side, <1 = seen from above (shorter, wider flame)
uniform vec2  uSize;    // quad size in u
uniform vec3  uMixR;    // flame skin: output r/g/b = dot(uMix*, rgb)
uniform vec3  uMixG;
uniform vec3  uMixB;
uniform vec3  uTipR;    // optional second mix blended in toward the tips
uniform vec3  uTipG;
uniform vec3  uTipB;
uniform float uTipAmt;  // 0 = no tip color

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

vec3 ramp(float t) {
  vec3 c = mix(vec3(0.10, 0.0, 0.0), vec3(0.78, 0.12, 0.01), smoothstep(0.0, 0.3, t));
  c = mix(c, vec3(1.0, 0.42, 0.05), smoothstep(0.22, 0.52, t));
  c = mix(c, vec3(1.0, 0.74, 0.20), smoothstep(0.45, 0.78, t));
  c = mix(c, vec3(1.0, 0.95, 0.66), smoothstep(0.72, 1.05, t));
  return c;
}

void main() {
  float t = uTime;
  float k = uK;
  // position above the flame base, in u
  vec2 P = vec2((vUV.x - 0.5) * uSize.x, (1.0 - vUV.y) * uSize.y);
  float py = P.y / uSquash;               // undo foreshortening so the noise isn't stretched

  float Hf = (0.40 + 3.5 * k) * uSquash;  // flame height
  float Wf = 0.40 + 0.62 * k;             // half width at the base
  float h = clamp(P.y / max(Hf, 0.05), 0.0, 2.0);

  // rising turbulence: noise scrolls upward, faster when it burns harder
  float sp = 1.6 + 1.5 * k;
  vec2 q = vec2(P.x * 1.9, py * 1.15 - t * sp);
  float w1 = fbm(q);
  float w2 = fbm(q * 2.1 + vec2(4.3, -t * 1.1) + w1 * 1.8);

  // sideways sway grows with height; wind leans the whole flame
  float sway = (w1 - 0.5) * (0.5 + 0.7 * k) * h + sin(t * 2.1 + P.y * 1.5) * 0.07 * h;
  float lean = uWind * 0.6 * h * h;
  float x = P.x - sway - lean;

  // separate tongues: every column has its own height -> pointed, uneven tips
  float c1 = vnoise(vec2(x * 2.6 + t * 0.6, t * 0.8));
  float c2 = 0.5 + 0.5 * sin(x * 6.0 + t * 1.9 + w1 * 4.0);
  float tongue = 0.22 + 0.80 * c1 + 0.55 * c2 * (0.35 + 0.65 * c1);
  float hh = P.y / max(Hf * tongue, 0.04);

  // cone: wide at the base, closing toward the tip
  float hw = Wf * (1.0 - 0.8 * pow(smoothstep(0.0, 1.05, hh), 0.9)) * (0.75 + 0.5 * c1);
  float d = abs(x) / max(hw, 0.02);
  float body = max(1.0 - hh, 0.0) * max(1.0 - d * d, 0.0);

  // erode with noise (stronger toward edges and tips) so it breaks into licks
  float dens = body * 1.55 + (w2 - 0.5) * (0.35 + 1.0 * hh) * 0.95 - 0.16;
  dens *= step(0.0, body - 0.0001) + 0.0;
  dens += (1.0 - smoothstep(0.0, 0.22, py)) * 0.5 * max(1.0 - d * d, 0.0); // hot bed right on the logs

  float a = smoothstep(0.0, 0.5, dens) * clamp(0.8 + 0.5 * w1, 0.0, 1.0);
  // hot at the base, cooling to orange/red toward the tips; noise gives it internal structure
  float hot = pow(max(1.0 - hh, 0.0), 1.2);
  float heat = clamp(hot * 0.78 + dens * 0.34 + (w2 - 0.5) * 0.42 + 0.12 * (1.0 - smoothstep(0.0, 0.55, P.x * P.x + h * 0.3)), 0.0, 1.1);
  vec3 col = ramp(heat);
  vec3 colTip = vec3(dot(uTipR, col), dot(uTipG, col), dot(uTipB, col));
  col = vec3(dot(uMixR, col), dot(uMixG, col), dot(uMixB, col));
  col = mix(col, colTip, uTipAmt * smoothstep(0.3, 0.85, hh));
  // faint blue root of a hot flame
  col += vec3(0.0, 0.05, 0.28) * (1.0 - smoothstep(0.0, 0.16, P.y)) * smoothstep(0.35, 0.9, k) * a;

  float vis = uAlpha * 0.95;
  finalColor = vec4(col * a * vis, a * vis);
}
`

export interface FlameParams {
  time: number
  k: number
  wind: number
  alpha: number
  squash: number
}

export class FlameBody {
  readonly mesh: Mesh<Geometry, Shader>
  private shader: Shader
  /** quad size in u */
  readonly wU = 3.6
  readonly hU = 7.2

  constructor() {
    const geometry = new Geometry({
      attributes: {
        aPosition: [-0.5, -1, 0.5, -1, 0.5, 0, -0.5, 0],
        aUV: [0, 0, 1, 0, 1, 1, 0, 1],
      },
      indexBuffer: [0, 1, 2, 0, 2, 3],
    })
    this.shader = Shader.from({
      gl: { vertex, fragment },
      resources: {
        flame: {
          uTime: { value: 0, type: 'f32' },
          uK: { value: 0, type: 'f32' },
          uWind: { value: 0, type: 'f32' },
          uAlpha: { value: 0, type: 'f32' },
          uSquash: { value: 1, type: 'f32' },
          uMixR: { value: new Float32Array([1, 0, 0]), type: 'vec3<f32>' },
          uMixG: { value: new Float32Array([0, 1, 0]), type: 'vec3<f32>' },
          uMixB: { value: new Float32Array([0, 0, 1]), type: 'vec3<f32>' },
          uTipR: { value: new Float32Array([1, 0, 0]), type: 'vec3<f32>' },
          uTipG: { value: new Float32Array([0, 1, 0]), type: 'vec3<f32>' },
          uTipB: { value: new Float32Array([0, 0, 1]), type: 'vec3<f32>' },
          uTipAmt: { value: 0, type: 'f32' },
          uSize: { value: new Float32Array([this.wU, this.hU]), type: 'vec2<f32>' },
        },
      },
    })
    this.mesh = new Mesh({ geometry, shader: this.shader })
    this.mesh.blendMode = 'add'
    this.mesh.eventMode = 'none'
  }

  /** Place the quad: origin = flame base, `u` = px per unit. */
  place(x: number, y: number, u: number) {
    this.mesh.position.set(x, y)
    this.mesh.scale.set(this.wU * u, this.hU * u)
  }

  update(p: FlameParams) {
    const un = this.shader.resources.flame.uniforms
    un.uTime = p.time
    un.uK = p.k
    un.uWind = p.wind
    un.uAlpha = p.alpha
    un.uSquash = p.squash
    this.mesh.visible = p.alpha > 0.003
  }

  setMix(m: [number[], number[], number[]], tip?: [number[], number[], number[]]) {
    const un = this.shader.resources.flame.uniforms
    un.uMixR = new Float32Array(m[0])
    un.uMixG = new Float32Array(m[1])
    un.uMixB = new Float32Array(m[2])
    const t = tip ?? m
    un.uTipR = new Float32Array(t[0])
    un.uTipG = new Float32Array(t[1])
    un.uTipB = new Float32Array(t[2])
    un.uTipAmt = tip ? 1 : 0
  }

  destroy() {
    this.mesh.destroy()
  }
}
