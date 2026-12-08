/**
 * Propel's public backdrop: a "trail of light" on charcoal.
 *
 * A purple ribbon rises from the lower-left corner to the upper-right (the way
 * Propel's trail climbs and the logo's swoosh points), meandering slowly, with
 * pleats along its length. Its falloff blends blue and violet into the
 * charcoal, shifting between them with time and with the cursor's motion.
 * The cursor drags a water-like wake (from the fluid solver) through it, and
 * the hero word, when there is one, is drawn here so the wake can slit it.
 */

export const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

export const FRAG = `
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform float uStrength;
uniform sampler2D uVel; uniform sampler2D uDye; uniform vec2 uSimTexel; uniform float uFluid;
uniform sampler2D uTitle; uniform float uHasTitle; uniform vec2 uTitleOffset; uniform float uTitleAlpha;
uniform vec3 uDark, uEdgeA, uEdgeB, uMid, uHi, uInk;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return v; }

void main(){
  vec2 fc = gl_FragCoord.xy;
  vec2 uv = fc / uRes;                       // y up
  float t = uTime;
  float asp = uRes.x / uRes.y;

  // ---- the cursor's wake: dye r = ink, g = freshness (g / r = how fresh) ----
  vec2 vel = vec2(0.); float dye = 0.; vec2 dg = vec2(0.); float crisp = 0.;
  if (uFluid > .5) {
    vel = texture2D(uVel, uv).xy * uSimTexel;
    vec4 d0 = texture2D(uDye, uv);
    crisp = d0.r > .004 ? smoothstep(.16, .5, d0.g / d0.r) : 0.;
    vec2 n = uv * vec2(asp, 1.) * 16.;
    vec2 lumps = (vec2(noise(n + t * .8), noise(n * 1.3 - t * .7 + 5.2)) - .5) * .03 * (1. - crisp) * step(.004, d0.r);
    vec2 duv = uv + lumps;
    dye = texture2D(uDye, duv).r;
    vec2 ex = vec2(uSimTexel.x, 0.), ey = vec2(0., uSimTexel.y);
    dg = vec2(texture2D(uDye, duv + ex).r - texture2D(uDye, duv - ex).r,
              texture2D(uDye, duv + ey).r - texture2D(uDye, duv - ey).r);
  }
  // fresh wake: a crisp dart with a thin bright rim; stale wake: a soft, lumpy haze
  float th = .09;
  float inside = mix(smoothstep(.02, .1, dye) * .75, smoothstep(th - .012, th + .012, dye), crisp);
  float gpx = length(dg) / (2. * uRes.y * uSimTexel.y);
  float rim = (1. - smoothstep(.7, 2.2, abs(dye - th) / max(gpx, 1e-5))) * step(.0008, gpx) * crisp;

  // ---- the trail of light, corner to corner whatever the screen shape ----
  vec2 p = vec2(uv.x * asp, uv.y) - vel * .05 - dg * .006;   // the wake drags and refracts it
  vec2 o = vec2(.05 * asp, .1);
  vec2 span = vec2(asp * .9, .8);
  vec2 dir = normalize(span), nrm = vec2(-dir.y, dir.x);
  float along = dot(p - o, dir);
  float across = dot(p - o, nrm) - (uMouse.y - .5) * .04;
  float ts = t * .1;
  float meander = .09 * sin(along * 2.3 - ts * 1.6) + .05 * sin(along * 5.1 + ts * 1.1)
                + (fbm(vec2(along * 1.2, ts * .5)) - .5) * .16;
  float width = .11 + .035 * sin(along * 3.7 + ts * 1.3);
  float d = (across - meander) / width;
  float len = length(span);
  float ends = smoothstep(-.2, .35, along) * (1. - smoothstep(len * .9, len * 1.15, along));
  // a defined ribbon with pleats along it, inside a broad low glow that carries
  // the blue/violet falloff out into the charcoal
  float pleat = .5 + .5 * sin(across * 38. + along * 6. + ts * 2. + fbm(p * 3.) * 4.);
  float light = smoothstep(.08, .95, exp(-d * d * 1.6) * ends) * (.68 + .42 * pleat);
  light = max(light, exp(-d * d * .36) * ends * .25);
  light *= uStrength;
  // the wake pinches the light toward a mid tone, with a bright rim, at any band strength
  light = mix(light, .3, inside * .85) + rim * .5;

  // ---- grain (static in screen space) and a vignette that keeps the corners charcoal ----
  float v = light + (hash(fc) - .5) * (.2 + .25 * light);
  v *= 1. - .35 * smoothstep(.55, 1.05, length(uv - .5) * 1.4);
  v = clamp(v, 0., 1.);

  // ---- colour: charcoal → blue/violet falloff → deep violet → lit violet ----
  float shift = clamp(.5 + .45 * sin(t * .15 + uv.x * 2.1 - uv.y * 1.3) + length(vel) * 6., 0., 1.);
  vec3 col = mix(uDark, mix(uEdgeA, uEdgeB, shift), smoothstep(.03, .3, v));
  col = mix(col, uMid, smoothstep(.28, .58, v));
  col = mix(col, uHi, smoothstep(.55, .95, v));
  col = mix(col, uInk, smoothstep(.9, 1.15, v + light * .1) * .45);   // lilac on the brightest pleats

  // ---- the hero word: rough edge; the fresh dart's core slits it, the slit heals as speckle ----
  if (uHasTitle > .5) {
    vec2 cp = vec2(fc.x, uRes.y - fc.y);
    float core = smoothstep(.06, .4, dye);
    vec2 jitter = (vec2(hash(fc + 3.1), hash(fc + 17.3)) - .5) * 2.6;
    vec2 drag = vec2(vel.x, -vel.y) * uRes * .045 * core;
    float ta = texture2D(uTitle, (cp - uTitleOffset + jitter - drag) / uRes).a;
    ta *= 1. - smoothstep(.3, .38, dye) * crisp;
    ta *= step(smoothstep(.12, .45, dye) * (1. - crisp) * .4, hash(fc * .73 + 4.1));
    col = mix(col, uInk, ta * uTitleAlpha);
  }
  gl_FragColor = vec4(col, 1.);
}`;
