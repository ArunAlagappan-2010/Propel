/** Small GPU fluid solver (stable fluids: advect → vorticity → pressure projection).
 *  Drives the hero's pointer interaction: the cursor injects velocity + "dye" along its
 *  path; advection stretches each stamp into a pointed dart, vorticity breaks the tail
 *  into ripples as it fades. Works on WebGL2, or WebGL1 with half-float render targets. */

type GL = WebGLRenderingContext;

interface FBO {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
}
interface DoubleFBO {
  read: FBO;
  write: FBO;
  swap(): void;
}

const VERT = `
precision highp float;
attribute vec2 p;
varying vec2 vUv, vL, vR, vT, vB;
uniform vec2 texel;
void main(){
  vUv = p * .5 + .5;
  vL = vUv - vec2(texel.x, 0.); vR = vUv + vec2(texel.x, 0.);
  vT = vUv + vec2(0., texel.y); vB = vUv - vec2(0., texel.y);
  gl_Position = vec4(p, 0., 1.);
}`;

const HEAD = `precision highp float;
varying vec2 vUv, vL, vR, vT, vB;
`;

const SPLAT = `${HEAD}
uniform sampler2D uTarget; uniform float aspect; uniform vec3 color; uniform vec2 point; uniform float radius;
void main(){
  vec2 p = vUv - point; p.x *= aspect;
  gl_FragColor = vec4(texture2D(uTarget, vUv).xyz + exp(-dot(p, p) / radius) * color, 1.);
}`;

const ADVECT = (manual: boolean) => `${HEAD}
uniform sampler2D uVelocity, uSource; uniform vec2 texel; uniform float dt, diffuse, noiseAmp, time; uniform vec4 diss;
vec4 bilerp(sampler2D s, vec2 uv){
  vec2 st = uv / texel - .5; vec2 i = floor(st), f = fract(st);
  vec4 a = texture2D(s, (i + vec2(.5, .5)) * texel), b = texture2D(s, (i + vec2(1.5, .5)) * texel);
  vec4 c = texture2D(s, (i + vec2(.5, 1.5)) * texel), d = texture2D(s, (i + vec2(1.5, 1.5)) * texel);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), u.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), u.x), u.y); }
void main(){
  vec2 v = ${manual ? "bilerp(uVelocity, vUv).xy" : "texture2D(uVelocity, vUv).xy"};
  // stale ink (g/r = freshness) is stirred by a slow divergence-free noise flow, so the old part of
  // the wake folds into lumps / ripples while the fresh dart at the cursor stays clean
  if (noiseAmp > 0.) {
    vec4 s = texture2D(uSource, vUv);
    float stale = s.r > .004 ? 1. - clamp(s.g / s.r * 2.2, 0., 1.) : 1.;
    vec2 np = vUv * vec2(texel.y / texel.x, 1.) * 16. + vec2(time * .13, -time * .09);
    float e = .05;
    vec2 cn = vec2(vn(np + vec2(0., e)) - vn(np - vec2(0., e)), vn(np - vec2(e, 0.)) - vn(np + vec2(e, 0.))) / (2. * e);
    v += cn * noiseAmp * stale;
  }
  vec2 coord = vUv - dt * v * texel;
  vec4 r = ${manual ? "bilerp(uSource, coord)" : "texture2D(uSource, coord)"};
  // lateral spreading: the wake widens and softens as it ages (newest part, at the cursor, stays thin)
  if (diffuse > 0.) {
    vec2 o = texel * 3.;
    vec4 n = texture2D(uSource, coord + vec2(o.x, 0.)) + texture2D(uSource, coord - vec2(o.x, 0.))
           + texture2D(uSource, coord + vec2(0., o.y)) + texture2D(uSource, coord - vec2(0., o.y));
    r = mix(r, n * .25, clamp(diffuse * dt, 0., .5));
  }
  gl_FragColor = r / (1. + diss * dt);
}`;

const DIVERGENCE = `${HEAD}
uniform sampler2D uVelocity;
void main(){
  float L = texture2D(uVelocity, vL).x, R = texture2D(uVelocity, vR).x;
  float T = texture2D(uVelocity, vT).y, B = texture2D(uVelocity, vB).y;
  vec2 C = texture2D(uVelocity, vUv).xy;
  if (vL.x < 0.) L = -C.x; if (vR.x > 1.) R = -C.x;
  if (vT.y > 1.) T = -C.y; if (vB.y < 0.) B = -C.y;
  gl_FragColor = vec4(.5 * (R - L + T - B), 0., 0., 1.);
}`;

const CURL = `${HEAD}
uniform sampler2D uVelocity;
void main(){
  float L = texture2D(uVelocity, vL).y, R = texture2D(uVelocity, vR).y;
  float T = texture2D(uVelocity, vT).x, B = texture2D(uVelocity, vB).x;
  gl_FragColor = vec4(.5 * (R - L - T + B), 0., 0., 1.);
}`;

const VORTICITY = `${HEAD}
uniform sampler2D uVelocity, uCurl; uniform float curl, dt;
void main(){
  float L = texture2D(uCurl, vL).x, R = texture2D(uCurl, vR).x;
  float T = texture2D(uCurl, vT).x, B = texture2D(uCurl, vB).x, C = texture2D(uCurl, vUv).x;
  vec2 force = .5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
  force /= length(force) + .0001;
  force *= curl * C; force.y *= -1.;
  vec2 v = texture2D(uVelocity, vUv).xy + force * dt;
  gl_FragColor = vec4(clamp(v, -1000., 1000.), 0., 1.);
}`;

const PRESSURE = `${HEAD}
uniform sampler2D uPressure, uDivergence;
void main(){
  float L = texture2D(uPressure, vL).x, R = texture2D(uPressure, vR).x;
  float T = texture2D(uPressure, vT).x, B = texture2D(uPressure, vB).x;
  gl_FragColor = vec4((L + R + B + T - texture2D(uDivergence, vUv).x) * .25, 0., 0., 1.);
}`;

const GRADIENT = `${HEAD}
uniform sampler2D uPressure, uVelocity;
void main(){
  float L = texture2D(uPressure, vL).x, R = texture2D(uPressure, vR).x;
  float T = texture2D(uPressure, vT).x, B = texture2D(uPressure, vB).x;
  vec2 v = texture2D(uVelocity, vUv).xy - vec2(R - L, T - B);
  gl_FragColor = vec4(v, 0., 1.);
}`;

const SCALE = `${HEAD}
uniform sampler2D uTexture; uniform float value;
void main(){ gl_FragColor = value * texture2D(uTexture, vUv); }`;

class Program {
  prog: WebGLProgram;
  private cache = new Map<string, WebGLUniformLocation | null>();
  constructor(private gl: GL, vs: WebGLShader, fsSrc: string) {
    const fs = gl.createShader(gl.FRAGMENT_SHADER)!;
    gl.shaderSource(fs, fsSrc);
    gl.compileShader(fs);
    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(fs));
    this.prog = gl.createProgram()!;
    gl.attachShader(this.prog, vs);
    gl.attachShader(this.prog, fs);
    gl.bindAttribLocation(this.prog, 0, "p");
    gl.linkProgram(this.prog);
    gl.deleteShader(fs);
  }
  use() {
    this.gl.useProgram(this.prog);
    return this;
  }
  u(name: string) {
    if (!this.cache.has(name)) this.cache.set(name, this.gl.getUniformLocation(this.prog, name));
    return this.cache.get(name)!;
  }
}

export class Fluid {
  /** sim resolution (short side) */
  static RES = 256;
  w = 1;
  h = 1;
  private vs: WebGLShader;
  private progs: Record<string, Program>;
  private velocity!: DoubleFBO;
  private dye!: DoubleFBO;
  private pressure!: DoubleFBO;
  private divergence!: FBO;
  private curlFbo!: FBO;
  private all: FBO[] = [];

  private constructor(
    private gl: GL,
    private internal: number,
    private type: number,
    private filter: number,
    manual: boolean,
  ) {
    const vs = gl.createShader(gl.VERTEX_SHADER)!;
    gl.shaderSource(vs, VERT);
    gl.compileShader(vs);
    this.vs = vs;
    const P = (src: string) => new Program(gl, vs, src);
    this.progs = {
      splat: P(SPLAT),
      advect: P(ADVECT(manual)),
      divergence: P(DIVERGENCE),
      curl: P(CURL),
      vorticity: P(VORTICITY),
      pressure: P(PRESSURE),
      gradient: P(GRADIENT),
      scale: P(SCALE),
    };
  }

  static create(gl: GL): Fluid | null {
    const isGL2 = typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext;
    let internal: number, type: number, linear: boolean;
    if (isGL2) {
      const g2 = gl as unknown as WebGL2RenderingContext;
      if (!g2.getExtension("EXT_color_buffer_float") && !g2.getExtension("EXT_color_buffer_half_float")) return null;
      internal = g2.RGBA16F;
      type = g2.HALF_FLOAT;
      linear = true; // half-float filtering is core in WebGL2
    } else {
      const ext = gl.getExtension("OES_texture_half_float");
      if (!ext) return null;
      gl.getExtension("EXT_color_buffer_half_float");
      internal = gl.RGBA;
      type = ext.HALF_FLOAT_OES;
      linear = !!gl.getExtension("OES_texture_half_float_linear");
    }
    // Make sure we can actually render into it.
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, 4, 4, 0, gl.RGBA, type, null);
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(f);
    gl.deleteTexture(t);
    if (!ok) return null;
    return new Fluid(gl, internal, type, linear ? gl.LINEAR : gl.NEAREST, !linear);
  }

  private fbo(): FBO {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, this.filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, this.filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, this.internal, this.w, this.h, 0, gl.RGBA, this.type, null);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const r = { tex, fbo };
    this.all.push(r);
    return r;
  }
  private double(): DoubleFBO {
    const d = {
      read: this.fbo(),
      write: this.fbo(),
      swap() {
        const t = d.read;
        d.read = d.write;
        d.write = t;
      },
    };
    return d;
  }
  private freeTargets() {
    for (const f of this.all) {
      this.gl.deleteTexture(f.tex);
      this.gl.deleteFramebuffer(f.fbo);
    }
    this.all = [];
  }

  resize(width: number, height: number) {
    const aspect = width / Math.max(1, height);
    const w = Math.max(16, Math.round(aspect >= 1 ? Fluid.RES * aspect : Fluid.RES));
    const h = Math.max(16, Math.round(aspect >= 1 ? Fluid.RES : Fluid.RES / aspect));
    if (w === this.w && h === this.h && this.all.length) return;
    this.freeTargets();
    this.w = w;
    this.h = h;
    this.velocity = this.double();
    this.dye = this.double();
    this.pressure = this.double();
    this.divergence = this.fbo();
    this.curlFbo = this.fbo();
  }

  get velocityTex() {
    return this.velocity.read.tex;
  }
  get dyeTex() {
    return this.dye.read.tex;
  }

  private bind(unit: number, tex: WebGLTexture) {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit);
    this.gl.bindTexture(this.gl.TEXTURE_2D, tex);
    return unit;
  }
  private blit(target: FBO) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  private begin(p: Program) {
    p.use();
    this.gl.uniform2f(p.u("texel"), 1 / this.w, 1 / this.h);
    return p;
  }

  /** x, y in uv (y up); vx, vy in texels/second; amount = ink added at the centre (r = ink,
   *  g = freshness: stamped equal to the ink and decaying faster, so g / r tells the ink's age). */
  splat(x: number, y: number, vx: number, vy: number, amount: number, radius: number, vRadius = radius) {
    const gl = this.gl;
    gl.viewport(0, 0, this.w, this.h);
    const p = this.begin(this.progs.splat);
    gl.uniform1f(p.u("aspect"), this.w / this.h);
    gl.uniform2f(p.u("point"), x, y);
    gl.uniform1f(p.u("radius"), vRadius);
    gl.uniform1i(p.u("uTarget"), this.bind(0, this.velocity.read.tex));
    gl.uniform3f(p.u("color"), vx, vy, 0);
    this.blit(this.velocity.write);
    this.velocity.swap();
    gl.uniform1f(p.u("radius"), radius);
    gl.uniform1i(p.u("uTarget"), this.bind(0, this.dye.read.tex));
    gl.uniform3f(p.u("color"), amount, amount, 0);
    this.blit(this.dye.write);
    this.dye.swap();
  }

  step(
    dt: number,
    o: {
      curl: number;
      velocityDissipation: number;
      dyeDissipation: number;
      /** extra decay of the freshness channel (1/s) */
      freshDecay: number;
      iterations: number;
      dyeDiffusion: number;
      /** strength of the noise stirring applied to stale ink (texels/s) */
      noise: number;
      time: number;
    },
  ) {
    const gl = this.gl;
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, this.w, this.h);
    let p = this.begin(this.progs.curl);
    gl.uniform1i(p.u("uVelocity"), this.bind(0, this.velocity.read.tex));
    this.blit(this.curlFbo);

    p = this.begin(this.progs.vorticity);
    gl.uniform1i(p.u("uVelocity"), this.bind(0, this.velocity.read.tex));
    gl.uniform1i(p.u("uCurl"), this.bind(1, this.curlFbo.tex));
    gl.uniform1f(p.u("curl"), o.curl);
    gl.uniform1f(p.u("dt"), dt);
    this.blit(this.velocity.write);
    this.velocity.swap();

    p = this.begin(this.progs.divergence);
    gl.uniform1i(p.u("uVelocity"), this.bind(0, this.velocity.read.tex));
    this.blit(this.divergence);

    p = this.begin(this.progs.scale);
    gl.uniform1i(p.u("uTexture"), this.bind(0, this.pressure.read.tex));
    gl.uniform1f(p.u("value"), 0.8);
    this.blit(this.pressure.write);
    this.pressure.swap();

    p = this.begin(this.progs.pressure);
    gl.uniform1i(p.u("uDivergence"), this.bind(1, this.divergence.tex));
    for (let i = 0; i < o.iterations; i++) {
      gl.uniform1i(p.u("uPressure"), this.bind(0, this.pressure.read.tex));
      this.blit(this.pressure.write);
      this.pressure.swap();
    }

    p = this.begin(this.progs.gradient);
    gl.uniform1i(p.u("uPressure"), this.bind(0, this.pressure.read.tex));
    gl.uniform1i(p.u("uVelocity"), this.bind(1, this.velocity.read.tex));
    this.blit(this.velocity.write);
    this.velocity.swap();

    p = this.begin(this.progs.advect);
    gl.uniform1f(p.u("dt"), dt);
    gl.uniform1i(p.u("uVelocity"), this.bind(0, this.velocity.read.tex));
    gl.uniform1i(p.u("uSource"), this.bind(0, this.velocity.read.tex));
    const vd = o.velocityDissipation;
    gl.uniform4f(p.u("diss"), vd, vd, vd, vd);
    gl.uniform1f(p.u("diffuse"), 0);
    gl.uniform1f(p.u("noiseAmp"), 0);
    gl.uniform1f(p.u("time"), o.time);
    this.blit(this.velocity.write);
    this.velocity.swap();

    gl.uniform1i(p.u("uVelocity"), this.bind(0, this.velocity.read.tex));
    gl.uniform1i(p.u("uSource"), this.bind(1, this.dye.read.tex));
    const dd = o.dyeDissipation;
    gl.uniform4f(p.u("diss"), dd, dd + o.freshDecay, dd, dd);
    gl.uniform1f(p.u("diffuse"), o.dyeDiffusion);
    gl.uniform1f(p.u("noiseAmp"), o.noise);
    this.blit(this.dye.write);
    this.dye.swap();

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /** zero velocity + dye (used once the field has decayed, so nothing lingers) */
  clear() {
    const gl = this.gl;
    for (const f of [this.velocity.read, this.velocity.write, this.dye.read, this.dye.write]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f.fbo);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  dispose() {
    this.freeTargets();
    for (const p of Object.values(this.progs)) this.gl.deleteProgram(p.prog);
    this.gl.deleteShader(this.vs);
  }
}
