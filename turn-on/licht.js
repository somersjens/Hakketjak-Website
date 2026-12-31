// Het licht van de app in de browser (WebGL2, geen bibliotheken).
//
// De vormen, het weefsel en de kleuren zijn overgenomen uit de app:
//   hart en ringen   WelcomeLightGeometry.swift / WelcomeLightShaderSource.swift
//   helix            WelcomeLightHelix.swift
//   schakelaar       outputs/app-icoon-v2-bron.py, HeartSwitch.swift
// Elke draad heeft in elke vorm een eigen plek. Daardoor kan de lijn van de
// schakelaar zelf losraken en een hart, een helix of twee ringen worden.

const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
/** Loopt zacht van 0 naar 1 terwijl v van a naar b gaat. */
export const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
export const soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ------------------------------------------------ het hart van het icoon */

const N = 240, ROUND = 0.25;
const plain = (() => {
  const up = 52 * Math.PI / 180, side = 44 * Math.PI / 180, steps = 1500;
  const sm = t => { const u = clamp(t); return u * u * (3 - 2 * u); };
  const head = [], len = []; let h = 0;
  const bend = (angle, length, curve) => {
    const v = Array.from({ length: steps }, (_, i) => curve((i + 0.5) / steps));
    const sum = v.reduce((a, b) => a + b, 0);
    for (const x of v) { head.push(h + angle * x / sum / 2); h += angle * x / sum; len.push(length(sum / steps) / steps); }
  };
  const across = p => { let s = 0; for (let i = p * steps; i < (p + 1) * steps; i++) s += Math.cos(head[i]) * len[i]; return s; };
  const whole = up + Math.PI - side;
  bend(up, () => up * 0.10, t => sm(1 - t));
  bend(-whole, m => whole * 0.24 / m, t => sm(t / 0.12) * sm((1 - t) / 0.85));
  bend(0, () => 1, () => 1);
  bend(-side, () => side * 0.10, t => sm(t));
  const reach = (across(0) + across(1) + across(3)) / -across(2);
  for (let i = 2 * steps; i < 3 * steps; i++) len[i] *= reach;
  const total = len.reduce((a, b) => a + b, 0), out = []; let k = 0, gone = len[0];
  for (let i = 0; i < N; i++) {
    const target = (i + 0.5) / N * total;
    while (gone < target && k < len.length - 1) gone += len[++k];
    out.push(head[k]);
  }
  return out;
})();

/** Gesloten omtrek, 1 breed, om het midden: 0 is een cirkel, 1 het hart van het icoon. */
export function heartOutline(amount) {
  const blend = amount * (1 - ROUND), a = [], w = [];
  for (let i = 0; i < N; i++) { const s = (i + 0.5) / N; a.push((1 - blend) * -Math.PI * s + blend * plain[i]); w.push(Math.sin(Math.PI * s) ** 2); }
  let turn = 0;
  for (let k = 0; k < 8; k++) { let x = 0, d = 0; for (let i = 0; i < N; i++) { const t = a[i] + turn * w[i]; x += Math.cos(t); d += Math.sin(t) * w[i]; } turn += x / d; }
  const right = [[0, 0]]; let x = 0, y = 0;
  for (let i = 0; i < N; i++) { const t = a[i] + turn * w[i]; x += Math.cos(t); y -= Math.sin(t); right.push([x, y]); }
  const all = right.concat(right.slice(1, -1).reverse().map(([p, q]) => [-p, q]));
  const reach = Math.max(...right.map(p => p[0])), ys = right.map(p => p[1]), mid = (Math.min(...ys) + Math.max(...ys)) / 2;
  return all.map(([p, q]) => [p / (2 * reach), (q - mid) / (2 * reach)]);
}
const STEPS = 48, OUTLINES = Array.from({ length: STEPS + 1 }, (_, i) => heartOutline(i / STEPS));

/* ------------------------------------------ het geweven hart van de app */

const COLS = 256, LANES = 20;
function shapeTable() {
  const half = [[0, 288], [47, 234], [118, 171], [193, 145], [279, 159], [347, 205], [389, 276], [400, 356], [382, 427], [346, 490], [302, 546], [248, 593], [191, 637], [136, 680], [86, 724], [41, 766], [0, 816]];
  const guide = half.map(([x, y]) => [518 - x, y]).concat(half.slice(1, -1).reverse().map(([x, y]) => [518 + x, y]));
  const folds = [
    [0, 5, 13, 16, 11, 6, 9, -2, -15, -5, 20, 19, -4, -16, -12, 4, 0, 5, 19, 16, -6, -13, 1, 21, 17, -4, -12, 6, 17, 9, 0, -6],
    [0, 17, 15, 4, 9, 21, 23, 16, 11, 20, 10, -5, 5, 19, 16, 3, 0, 2, -7, 0, 21, 22, 7, -4, 9, 17, 17, 12, 12, 15, 13, 7],
    [0, -17, -29, -26, -11, -9, -23, -25, -5, 6, -12, -22, -9, 9, 0, -9, 0, -11, -21, -19, 4, 7, -17, -26, -15, -7, -2, -14, -24, -23, -12, 6]];
  const n = guide.length, rows = 2 * 3 * LANES + 1, data = new Float32Array(rows * COLS * 2);
  const shoulder = a => ease(0.38, 0.94, Math.abs(Math.sin(a))) * ease(-0.56, 0, Math.cos(a));
  for (let ring = 0; ring < 2; ring++) for (let sheet = 0; sheet < 3; sheet++) for (let l = 0; l < LANES; l++) {
    const lane = l / (LANES - 1) * 2 - 1, phase = sheet * 2.1 + ring * Math.PI;
    const pts = guide.map((g, i) => {
      const p = guide[(i + n - 1) % n], q = guide[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], a = i * TAU / n;
      const twist = (sheet === 1 ? 37 : 25) * lane * Math.cos(4 * a + phase + 0.85 * ring);
      const wave = 14 * Math.sin(3 * a + phase) + 6 * Math.sin(5 * a + 1.2 * lane + phase);
      const taper = 0.54 + 0.46 * ease(0, 0.48, Math.abs(Math.sin(a)));
      const off = taper * (1 - 0.32 * shoulder(a)) * (folds[sheet][i] * (sheet === 0 ? 0.46 : 0.78) + twist + wave) / Math.hypot(dx, dy);
      return [(g[0] - dy * off - 528.4) / 412, (g[1] + dx * off - 490.8) / 420.1];
    });
    const row = (ring * 3 + sheet) * LANES + l;
    for (let c = 0; c < COLS; c++) {
      const s = c / COLS * n, i = Math.floor(s), t = s - i, u = 1 - t;
      const [a, b, d, e] = [pts[(i + n - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]];
      for (let k = 0; k < 2; k++) data[(row * COLS + c) * 2 + k] = (u * u * u * a[k] + (3 * t * t * t - 6 * t * t + 4) * b[k] + (3 * u * u * u - 6 * u * u + 4) * d[k] + t * t * t * e[k]) / 6;
    }
  }
  // De laatste rij is de rand van het witte hart, linksom vanaf de inkeping.
  const o = OUTLINES[STEPS], d = [0];
  for (let i = 1; i <= o.length; i++) d.push(d[i - 1] + Math.hypot(o[i % o.length][0] - o[i - 1][0], o[i % o.length][1] - o[i - 1][1]));
  for (let c = 0, i = 0; c < COLS; c++) {
    const s = c / COLS * d[o.length]; while (d[i + 1] < s) i++;
    const t = (s - d[i]) / (d[i + 1] - d[i]), p = o[i], q = o[(i + 1) % o.length], at = ((rows - 1) * COLS + c) * 2;
    data[at] = -mix(p[0], q[0], t); data[at + 1] = mix(p[1], q[1], t);
  }
  return { data, rows };
}

/* --------------------------------------------------------------- shaders */

const COMMON = `
precision highp float; precision highp int;
const float PI = 3.14159265359, TAU = 6.28318530718;
const vec3 CYAN = vec3(.2, .811, 1.), BLUE = vec3(.161, .322, 1.), VIOLET = vec3(.612, .302, 1.);
float ease5(float t) { t = clamp(t, 0., 1.); return t*t*t*(t*(t*6. - 15.) + 10.); }
vec3 ink(float t) { t = clamp(t, 0., 1.); return mix(mix(CYAN, BLUE, smoothstep(0., .52, t)), VIOLET, smoothstep(.48, 1., t)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
// Licht dekt zoveel als het helder is. Met dekking 0 gooit een browser het op een
// scherm met breed kleurbereik (P3, HDR) weg: dan blijft het beeld zwart.
vec4 veil(vec3 c, float a) { c = clamp(c, 0., 1.); return vec4(c, max(a, max(c.r, max(c.g, c.b)))); }
`;

/** De gloed om een rand: [breedte, dekking] in lijndiktes, van buiten naar
    binnen. Veel dunne stappen, want van vier brede zie je elke rand apart. */
export const HALO = Array.from({ length: 13 }, (_, i) => {
  const at = k => .34 * (k / 13) ** 2.6;
  return [2 * (4.2 - 3.7 * i / 12), at(i + 1) - at(i)];
});

export const FORM = { lijn: 0, hart: 1, ringen: 2, helix: 3, rand: 4, welkom: 5 };

const THREADS_VS = `#version 300 es
${COMMON}
precision highp sampler2D;
in float aIndex;
uniform sampler2D uShapes;
uniform vec2 uView; uniform float uSamples, uDpr, uWidth;
uniform int uA, uB; uniform float uK, uSpan, uTopFirst, uFray, uBow;
uniform vec4 uPlaceA[2], uPlaceB[2];   // x, y, schaal, zichtbaarheid per ring
uniform vec4 uBoxA, uBoxB;             // halve breedte, halve hoogte, straal, losheid (alleen de lijn)
uniform vec2 uLineA, uLineB;           // dikte van de lijn en straal van de linkerhoeken (onder 0: als rechts)
uniform vec4 uTurn;                    // cos, sin, volume, afstand tussen de ringen
uniform vec4 uClock;                   // weefklok, lichtklok, seconden, extra winding van de helix
uniform vec2 uGrow;                    // treden van de helix, open einde
uniform float uGain, uReveal;            // uReveal: hoever de vorm al getekend is, van de punt omhoog
uniform vec4 uPose;                    // welkomstlus: hart, hoogte, verschuiving
uniform float uTop;                    // 1: de vorm tekent zich van boven naar de punt
uniform vec4 uRoute[65];               // baan van de helix: punt en richting, op gelijke afstand
uniform vec4 uFlight;                  // afgelegd, trechter, einde van de baan, afstand per punt (0: geen baan)
out float vD; out float vDepth; out float vCore; out float vI; out vec3 vColor;

float along = 0.;                      // plek van de draad op de baan
float laneOf(int l) { return float(l)/19.*2. - 1.; }

vec2 table(float u, int row) {
  float s = fract(u)*256.; int i = int(floor(s)); float t = s - float(i);
  return mix(texelFetch(uShapes, ivec2(i & 255, row), 0).rg, texelFetch(uShapes, ivec2((i + 1) & 255, row), 0).rg, t);
}

vec3 heartForm(float u, int ring, int sheet, int l) {
  float lane = laneOf(l) + .018*sin(float(sheet*20 + l)*7.31 + uClock.x), side = ring == 0 ? -1. : 1.;
  float a = u*TAU, c = uClock.x, phase = float(sheet)*2.15 + side*1.25 + lane*1.05;
  vec2 p = table(u, (ring*3 + sheet)*20 + l);
  p += vec2(.012*sin(3.*a - 2.*c + phase), .014*sin(4.*a + c + phase))*sin(c) + side*.006*vec2(sin(2.*a + phase), cos(3.*a + phase));
  float sh = smoothstep(-.56, 0., cos(a))*smoothstep(.38, .94, abs(sin(a))), dp = phase - .78*lane*sh;
  float z = uTurn.z*(.78*sin(2.*a - 2.*c + dp) + lane*(.48 - .36*sh)*cos(3.*a + c + dp));
  float x = p.x*uTurn.x + z*uTurn.y, d = -p.x*uTurn.y + z*uTurn.x;
  return vec3(vec2(x, p.y)/(1. + d*.024), d);
}

vec3 ringForm(float u, int ring, int sheet, int l) {
  float lane = laneOf(l) + .018*sin(float(sheet*20 + l)*7.31 + uClock.x), side = ring == 0 ? -1. : 1.;
  float a = u*TAU, c = uClock.x, phase = float(sheet)*2.15 + side*1.25 + lane*.55;
  float flow = 2.*a + (sheet == 0 ? -3. : (sheet == 1 ? 2. : -2.))*c + phase;
  vec2 radial = vec2(-sin(a)*.59, -cos(a)*.59), p = vec2(side*uTurn.w, 0.) + radial;
  p += radial*(.045*(.85*sin(flow) + .35*sin(3.*a - c + phase)) + lane*.065*sin(2.*a + c + phase));
  p += vec2(.022*sin(3.*a - 2.*c + phase), .020*cos(2.*a + 3.*c + phase)); p.y += .016*sin(c + phase);
  float z = uTurn.z*(.78*sin(2.*a - 2.*c + phase) + lane*.48*cos(3.*a + c + phase));
  float lag = .065*sin(c + phase) + lane*.02, co = uTurn.x*cos(lag) - uTurn.y*sin(lag), si = uTurn.y*cos(lag) + uTurn.x*sin(lag);
  float x = p.x*co + z*si, d = -p.x*si + z*co;
  return vec3(vec2(x, p.y + d*.0087)/(1. + d*.03), d);
}

vec3 helixForm(float u, int ring, int sheet, int l) {
  float lane = laneOf(l), rv = float(ring), sv = float(sheet), sec = uClock.z, o = (u + .5)*TAU;
  float h = asin(.995*cos(o))/asin(.995), axial = h*1.02, env = sqrt(max(0., 1. - pow(abs(h), 4.)));
  float swell = 1. + .03*sin(2.2*axial - .9*sec), y = axial, r, th;
  if (sheet == 1) {
    float off = ring == 0 ? 0. : PI*.5, ang = 10.*o + off, sweep = sin(ang), mid = 1. - sweep*sweep;
    float ce = (floor(ang/PI + .5)*PI - off)/10., ch = asin(.995*cos(ce))/asin(.995);
    float level = axial + (ch*1.02 - axial)*smoothstep(0., .3, mid), pass = 1.4*tanh(sin(o)/.05);
    float grow = ease5(uGrow.x*1.5 - .5*abs(level/1.02));
    r = .29*swell*sweep*env*grow; th = 5.5*level + .6*sec + uClock.w + lane*.04*mid;
    y = level + lane*(.0015 + .006*mid*cos(4.*sweep + .9*sec + rv + pass))*env + .02*mid*sin(3.6*sweep + 1.2*sec + pass*1.1 + rv)*env + .006*mid*sin(1.3*sec + 5.*level + rv*2.1);
  } else {
    float side = ring == 0 ? 1. : -1.; th = 5.5*axial + .6*sec + uClock.w + PI*.5 + PI*.5*tanh(sin(o)/.03)*side;
    float ply = 2.2*axial + .5*sec, po = .022*side, tor = .45*sin(1.6*axial + .5*sec + rv*1.9 + sv*1.3);
    float w = .06 + .02*sin(3.1*axial - 1.1*sec + rv + sv*.7), sep = (1. - sv)*.026*(1. + .5*sin(1.7*axial + .6*sec + rv));
    float braid = .008*sin(9.*axial + lane*2.4 - 1.7*sec + sv*2. + rv*3.) + .003*sin(float(sheet*20 + l)*1.37 + rv*4.1 + .8*sec);
    float of = lane*w + sep + braid, taper = .35 + .65*env;
    th += lane*.05*taper;
    float span = (of*cos(tor) + po*cos(ply))*taper;
    if (l == 19) span += (.04 + .025*sin(2.3*axial + .7*sec + rv*2.))*env;
    r = .31*swell*env + span; y += (of*sin(tor) + po*sin(ply))*taper;
  }
  float x = r*sin(th), z = r*cos(th);
  return vec3(-x/(1. - z*.30), y/(1. - z*.12), (.31 - z)*.8);
}

// Het licht van het welkomstscherm: hart en ringen zijn één draaiende vorm
// (WelcomeLightGeometry.Frame en ribbonPoint in WelcomeLightShaderSource).
vec3 welcomeForm(float u, int ring, int sheet, int l) {
  float lane = laneOf(l) + .018*sin(float(sheet*20 + l)*7.31 + uClock.x), side = ring == 0 ? -1. : 1., heart = uPose.x;
  float a = u*TAU, c = uClock.x, hf = smoothstep(.15, .85, heart), phase = float(sheet)*2.15 + side*1.25 + lane*(.55 + hf*.5);
  float flow = 2.*a + (sheet == 0 ? -3. : (sheet == 1 ? 2. : -2.))*c + phase;
  vec2 circle = vec2(side*uTurn.w - sin(a)*mix(.59, .82, heart), -cos(a)*.70);
  vec2 base = mix(circle, table(u, (ring*3 + sheet)*20 + l), heart), radial = base - vec2(side*uTurn.w*(1. - heart), 0.);
  float wave = (.045 + .065*heart)*(.85*sin(flow) + .35*sin(3.*a - c + phase)), spread = lane*(.065 + .055*heart)*sin(2.*a + c + phase);
  vec2 p = base + radial*(wave + spread)*(1. - hf);
  p += (1. - hf)*vec2(.022*sin(3.*a - 2.*c + phase), .020*cos(2.*a + 3.*c + phase)); p.y += (1. - hf)*.016*sin(c + phase);
  p += hf*vec2(.012*sin(3.*a - 2.*c + phase), .014*sin(4.*a + c + phase))*sin(c) + hf*side*.006*vec2(sin(2.*a + phase), cos(3.*a + phase));
  float sh = hf*smoothstep(-.56, 0., cos(a))*smoothstep(.38, .94, abs(sin(a))), dp = phase - .78*lane*sh;
  float z = uTurn.z*(.78*sin(2.*a - 2.*c + dp) + lane*(.48 - .36*sh)*cos(3.*a + c + dp));
  float lag = (1. - hf)*(.065*sin(c + phase) + lane*.02), co = uTurn.x*cos(lag) - uTurn.y*sin(lag), si = uTurn.y*cos(lag) + uTurn.x*sin(lag);
  float x = p.x*co + z*si, d = -p.x*si + z*co, tilt = (1. - hf)*.025*sin(c + phase);
  return vec3(vec2(x + p.y*tilt, p.y - x*tilt + d*.00875*(1. - hf))/(1. + d*.12*mix(.25, .2, hf))*vec2(.946779, uPose.y) + uPose.zw, d);
}

// De omtrek van de schakelaar of van een kaart, linksom vanaf boven.
vec3 lineForm(float u, int ring, int sheet, int l, vec4 b, vec2 line) {
  float thick = line.x, across = ((float(sheet) + float(l)/19.)/3.*2. - 1.), a = u*TAU, c = uClock.x;
  float lane = laneOf(l), phase = float(sheet)*2.15 + float(ring)*2.5 + lane*.6;
  // De Duo heeft rechte hoeken aan de rug.
  float radius = line.y >= 0. && fract(u) < .5 ? max(line.y, thick*.5) : b.z;
  float r = radius - thick*.5, w = b.x - radius, h = b.y - radius, arc = PI*.5*r, total = 4.*(w + h + arc), s = fract(u)*total;
  vec2 p, n; float sx = -1.;
  bool back = s > total*.5; if (back) { s = total - s; sx = 1.; }
  if (s < w) { p = vec2(s, -h - r); n = vec2(0., -1.); }
  else if (s < w + arc) { float t = (s - w)/r; n = vec2(sin(t), -cos(t)); p = vec2(w, -h) + n*r; }
  else if (s < w + arc + 2.*h) { p = vec2(w + r, -h + s - w - arc); n = vec2(1., 0.); }
  else if (s < w + 2.*arc + 2.*h) { float t = (s - w - arc - 2.*h)/r; n = vec2(cos(t), sin(t)); p = vec2(w, h) + n*r; }
  else { p = vec2(w - (s - w - 2.*arc - 2.*h), h + r); n = vec2(0., 1.); }
  p.x *= sx; n.x *= sx;
  float loose = b.w*(.055*lane*sin(2.*a + c + phase) + .045*sin(3.*a - c + phase) + .02*sin(5.*a + 2.*c + phase));
  return vec3(p + n*(across*thick*.5 + loose), 0.);
}

vec3 outlineForm(float u, int ring, int sheet, int l) {
  vec2 p = table(u, 120), t = table(u + .006, 120) - table(u - .006, 120), n = normalize(vec2(t.y, -t.x) + 1e-6);
  float across = ((float(sheet) + float(l)/19.)/3.*2. - 1.);
  return vec3(p + n*across*.012, 0.);
}

vec3 form(int f, float u, int ring, int sheet, int l, vec4 box, vec2 line) {
  if (f == 0) return lineForm(u, ring, sheet, l, box, line);
  if (f == 1) return heartForm(u, ring, sheet, l);
  if (f == 2) return ringForm(u, ring, sheet, l);
  if (f == 3) return helixForm(u, ring, sheet, l);
  if (f == 5) return welcomeForm(u, ring, sheet, l);
  return outlineForm(u, ring, sheet, l);
}

float order(float u, int strand) {
  float tip = 1. - abs(fract(u) - .5)*2.;                       // 1 onderaan, 0 bovenaan
  return clamp(mix(1. - tip, tip, uTopFirst) + (fract(float(strand)*.618034) - .5)*uFray, 0., 1.);
}
float local(float u, int strand) { return ease5(uK*(1. + uSpan) - order(u, strand)*uSpan); }

// De helix schuift als een koord over de baan, zoals followFlight in de app.
// Aan het einde knijpt hij samen tot één punt.
vec3 fly(vec3 p, float size) {
  along = uFlight.x - p.y*size; float i = clamp(along/uFlight.w, 0., 64.); int k = min(int(i), 63);
  vec4 r = mix(uRoute[k], uRoute[k + 1], i - float(k)); vec2 t = normalize(r.zw);
  float x = p.x*size*smoothstep(0., uFlight.y, uFlight.z - along);
  return vec3(r.xy + t*(along - i*uFlight.w) + vec2(-t.y, t.x)*x, p.z);
}

vec3 place(float u, int ring, int sheet, int l, float k) {
  vec4 a = uPlaceA[ring], b = uPlaceB[ring];
  vec3 p, q;
  if (k < 1.) { p = form(uA, u, ring, sheet, l, uBoxA, uLineA); if (uFlight.w > 0.) return fly(p, a.z); p.xy = a.xy + p.xy*a.z; if (k <= 0.) return p; }
  q = form(uB, u, ring, sheet, l, uBoxB, uLineB); q.xy = b.xy + q.xy*b.z; if (k >= 1.) return q;
  vec3 m = mix(p, q, k);
  // Onderweg waaieren de draden uit, anders ziet de reis eruit als een plat elastiek.
  vec2 d = q.xy - p.xy, n = vec2(-d.y, d.x);
  float bow = sin(PI*k)*uBow*(.55*(float(sheet) - 1.) + .35*laneOf(l) + .25*sin(u*TAU*2. + float(sheet)));
  m.xy += n*bow;
  return m;
}

// Kleur en sterkte per vorm, zoals in WelcomeLightShaderSource.swift.
void look(int f, float u, int ring, int sheet, int l, vec3 p, vec4 box, vec2 tangent, out vec3 color, out float gain, out float core) {
  float lc = uClock.y, phase = float(sheet)*2.15 + float(ring)*1.7, a = u*TAU;
  float light = pow(.5 + .5*sin(a*2. - lc*3. + phase), 3.), tint = pow(.5 + .5*sin(a + lc + phase), 3.), env = .72 + .28*cos(a + phase);
  float glint = .55 + .45*cos(3.*a - 2.*lc + phase);
  vec3 cy = vec3(.035, .63, 1.), pk = vec3(.68, .085, .5), vi = vec3(.34, .11, .75), bl = vec3(.07, .18, .95);
  bool lead = l == 6 && sheet != 1; core = 1.;
  if (f == 0 || f == 4) {
    float t = f == 0 ? p.x/(2.*box.x) + .5 : p.x + .5;
    color = ink(t)*vec3(.9, .82, 1.); gain = .055 + .06*light*(f == 0 ? box.w : .4); if (f == 4) gain = .075;
    return;
  }
  if (f == 3) {
    color = sheet == 0 ? mix(vec3(.06, .38, 1.), vec3(.16, .76, 1.), tint) : (sheet == 1 ? mix(vec3(.36, .24, .95), vec3(.22, .70, 1.), tint) : mix(vec3(.29, .15, .88), vec3(.60, .20, .86), tint));
    gain = (.041 + .07*light + (lead ? .145 + .43*light : 0.))*env;
    float o = (u + .5)*TAU, along = abs(asin(.995*cos(o))/asin(.995));
    bool rim = sheet != 1 && (l == 0 || l == 18), aura = sheet != 1 && l == 19;
    float off = ring == 0 ? 0. : PI*.5, ang = 10.*o + off, ce = (floor(ang/PI + .5)*PI - off)/10., rh = asin(.995*cos(ce))/asin(.995);
    float span = 1.;
    if (sheet == 1) span = 1.1*uGrow.x*(1. - smoothstep(.70, .90, abs(sin(ang))))*smoothstep(.12, .55, abs(sin(5.5*rh*1.02 + .6*uClock.z + uClock.w)))*(1. - smoothstep(.5, .85, along))*smoothstep(.25, .65, abs(tangent.x));
    gain *= (.55 + (rim ? 1.1 : 0.) - (aura ? .25 : 0.))*(1. - .4*clamp(p.z/.55, 0., 1.))*(sheet == 0 ? 1. : .85)*span*(1. - smoothstep(.55, .95, along));
    core = lead ? 1.85 : 1.;
    return;
  }
  float hf = f == 2 ? 0. : (f == 5 ? smoothstep(.15, .85, uPose.x) : 1.);
  vec3 base = mix(cy, vec3(.22, .63, .88), hf);
  color = sheet == 0 ? mix(base, vec3(.27, .62, 1.), tint*.3) : (sheet == 1 ? mix(bl, base, tint) : mix(vi, mix(pk, vec3(.56, .18, .80), hf), tint));
  if (lead) color = mix(color, vec3(.47, .84, 1.), light*.5);
  gain = (.022 + .019*hf + (.055 + .015*hf)*light + (lead ? (.22 + .65*light)*(1. - .34*hf) : 0.))*env; core = lead ? 2.3 - .45*hf : 1.;
  vec3 rc = sheet == 0 ? cy : (sheet == 1 ? bl : mix(vi, pk, tint));
  color = mix(color, rc, .68*hf);
  gain *= mix(1., .40 + ((l == 0 || l == 19) ? .32 + .65*glint : 0.) + (lead ? (sheet == 0 ? 1.15 : .48) : 0.), hf);
}

void main() {
  int strand = gl_InstanceID, ring = strand/60, sheet = (strand % 60)/20, l = strand % 20;
  float i = floor(aIndex*.5), edge = mod(aIndex, 2.)*2. - 1., u = i/uSamples, e = .4/uSamples;
  float k = local(u, strand), vis = mix(uPlaceA[ring].w, uPlaceB[ring].w, k);
  if (vis <= .001 || uGain <= .001) { gl_Position = vec4(2., 2., 2., 1.); vD = 0.; vDepth = 0.; vCore = 1.; vI = 0.; vColor = vec3(0.); return; }
  if (uReveal < 1.) { float t = abs(abs(fract(u) - .5)*2. - uTop), f = uReveal*1.16 - .02*fract(float(strand)*.618034); vis *= 1. - smoothstep(f - .13, f, t); }
  vec3 p0 = place(u - e, ring, sheet, l, local(u - e, strand)), p1 = place(u + e, ring, sheet, l, local(u + e, strand)), p = (p0 + p1)*.5;
  if (uFlight.w > 0.) vis *= 1. - smoothstep(uFlight.z - uFlight.y*.12, uFlight.z, along);
  vec2 t = normalize(p1.xy - p0.xy + vec2(1e-6, 0.)), n = vec2(-t.y, t.x);
  // De treden kijken naar hun stand in de helix zelf, niet naar die op de baan.
  vec2 own = t; if (uFlight.w > 0. && sheet == 1) own = normalize(helixForm(u + e, ring, sheet, l).xy - helixForm(u - e, ring, sheet, l).xy + vec2(1e-6, 0.));
  vec3 ca = vec3(0.), cb = vec3(0.); float ga = 0., gb = 0., wa = 1., wb = 1.;
  if (k < 1.) { vec3 q = p; if (uA == 0 || uA == 4) q.xy = form(uA, u, ring, sheet, l, uBoxA, uLineA).xy; look(uA, u, ring, sheet, l, q, uBoxA, own, ca, ga, wa); }
  if (k > 0.) { vec3 q = p; if (uB == 0 || uB == 4) q.xy = form(uB, u, ring, sheet, l, uBoxB, uLineB).xy; look(uB, u, ring, sheet, l, q, uBoxB, t, cb, gb, wb); }
  if (k <= 0.) cb = ca; if (k >= 1.) ca = cb;
  vColor = mix(ca, cb, k); vI = mix(ga, gb, k)*vis*uGain*(sheet == 1 && (uA == 3 || uB == 3) ? pow(abs(2.*k - 1.), 3.) : 1.); vCore = mix(wa, wb, k); vDepth = p.z;
  float half_ = uWidth*max(1., vCore*.6);
  vD = edge*half_;
  vec2 s = p.xy + n*edge*half_;
  gl_Position = vec4(s.x/uView.x*2. - 1., 1. - s.y/uView.y*2., 0., 1.);
}`;

const THREADS_FS = `#version 300 es
${COMMON}
in float vD; in float vDepth; in float vCore; in float vI; in vec3 vColor;
uniform float uDpr, uScale;
out vec4 o;
void main() {
  float f = 1. + abs(vDepth)*.65, d2 = vD*vD;
  // Dunner dan een beeldpunt mag niet: dan breekt de draad. Dezelfde hoeveelheid licht, iets breder.
  float s = .16*f*vCore*uScale, m = max(s, .42/uDpr), c = exp(-d2/(2.*m*m))*.52*s/m;
  float h = .55*f*sqrt(vCore)*uScale, sheath = exp(-d2/(2.*h*h))*.12, halo = exp(-d2/(8.*uScale*uScale))*.012;
  o = vec4(vColor*(c + sheath + halo)*vI*2.8, 0.);
}`;

const FULL_VS = `#version 300 es
in float aIndex; out vec2 vUv;
void main() { vec2 p = vec2(aIndex == 1. ? 3. : -1., aIndex == 2. ? 3. : -1.); vUv = p*.5 + .5; gl_Position = vec4(p, 0., 1.); }`;

const COMPOSITE_FS = `#version 300 es
${COMMON}
in vec2 vUv; uniform sampler2D uLight; uniform vec2 uPixel; uniform float uFilament, uScale, uMist, uHeart; out vec4 o;
void main() {
  vec3 core = texture(uLight, vUv).rgb, near = vec3(0.), far = vec3(0.), silk = vec3(0.);
  for (int i = 0; i < 8; i++) {
    float a = float(i)*TAU/8.; vec2 d = vec2(cos(a), sin(a))*uPixel*uScale;
    near += texture(uLight, vUv + d*1.8).rgb; far += texture(uLight, vUv + d*5.5).rgb; silk += texture(uLight, vUv + d*11.).rgb;
  }
  near /= 8.; far /= 8.; silk /= 8.;
  float clar = (1. - uFilament)*uHeart;
  vec3 light = core*(1. + .22*clar) + near*(.72 - .18*clar) + (far*mix(.55, .42, uFilament) + silk*uHeart*mix(.60, .25, uFilament))*uMist*(1. - .22*clar);
  vec3 r = 1. - exp(-light*1.8);
  float peak = max(light.r, max(light.g, light.b)), sh = clar*smoothstep(.55, 2., peak)*.58;
  r = mix(r, light*(1. - exp(-1.8*peak))/max(peak, 1e-5), sh);
  r += (hash(gl_FragCoord.xy) - .5)/255.*step(.0001, peak);
  o = veil(r, 0.);
}`;

const QUAD_VS = `#version 300 es
in float aIndex; uniform vec2 uView; uniform vec4 uRect; out vec2 vP;
void main() { vec2 c = vec2(mod(aIndex, 2.), floor(aIndex*.5)); vP = uRect.xy + c*uRect.zw; gl_Position = vec4(vP.x/uView.x*2. - 1., 1. - vP.y/uView.y*2., 0., 1.); }`;

// De schakelaar van het icoon, scherp op elke maat.
const SWITCH_FS = `#version 300 es
${COMMON}
in vec2 vP; out vec4 o;
uniform vec2 uC; uniform vec3 uBox; uniform float uLine, uLight, uBloom, uRing, uBody, uGlow, uDpr, uFlip, uSize;
float smooth3(float t) { t = clamp(t, 0., 1.); return t*t*(3. - 2.*t); }
void main() {
  vec2 q = vP - uC; q.x *= uFlip; float r = uBox.z, w = uBox.x - r, h = uBox.y - r;
  vec2 d = abs(q) - vec2(w, h);
  float dist = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r, aa = .6/uDpr;
  // Afstand langs de baan, van het linker uiteinde langs boven en onder naar rechts.
  float rl = r - uLine*.5, arc = PI*.5*rl, total = 2.*(h + arc + w), ax = abs(q.x), ay = abs(q.y), side;
  side = ay <= h ? ay : h + rl*atan(ay - h, max(ax - w, 1e-4));
  float along = ax <= w ? h + arc + q.x + w : (q.x < 0. ? side : total - side);
  along /= total;
  float sw = .10, front = -sw + uLight*(1. + 2.*sw), lit = smooth3((front - along)/sw), run = smooth3(uLight*(1. - uLight)*7.);
  float hot = exp(-pow((along - front + sw*1.1)/.06, 2.))*run*lit;
  float ring = clamp(.5 - (abs(dist + uLine*.5) - uLine*.5)/aa*.5, 0., 1.), inside = clamp(.5 - dist/aa*.5, 0., 1.);
  vec3 col = ink(uFlip*q.x/(2.*uBox.x) + .5 + q.y/uBox.x*.02);
  float s = uSize;
  float body = clamp(length(q/vec2(uBox.x*2., uBox.y*2.))*1.7, 0., 1.);
  vec3 fill = mix(vec3(.043, .071, .267), vec3(.031, .043, .149), body)*(.25 + .75*uLight);
  float fog = exp(-max(dist, 0.)/(s*.36))*.17*uLight*(1. + .5*uBloom), near = exp(-abs(dist + uLine*.5)/(s*.085))*lit*.30*(1. + 1.1*uBloom);
  vec3 add = vec3(.161, .322, 1.)*(fog*(1. - inside*.55) + near)*uGlow + vec3(.36, .77, 1.)*exp(-abs(dist + uLine*.5)/(s*.07))*hot*.55*uGlow;
  vec3 line = mix(vec3(.776, .824, 1.)*.27, col, lit); line = mix(line, col*.45 + vec3(.91, .965, 1.)*.55, hot*.75);
  float ab = inside*uBody, ar = ring*uRing;
  vec3 rgb = fill*ab*(1. - ar) + line*ar + add*(1. - ar*.88); rgb += (hash(gl_FragCoord.xy) - .5)/255.*step(.002, add.b + ab);
  o = veil(rgb, ab + ar*(1. - ab));
}`;

const GLOW_FS = `#version 300 es
${COMMON}
in vec2 vP; out vec4 o; uniform vec2 uC; uniform vec2 uR; uniform vec4 uColor;
void main() { float d = length((vP - uC)/uR), g = pow(max(0., 1. - d), 2.2); vec3 c = uColor.rgb*uColor.a*g; o = veil(c + (hash(gl_FragCoord.xy) - .5)/255.*step(.001, g), 0.); }`;

const HEART_VS = `#version 300 es
in vec4 aPoint; uniform vec2 uView, uC, uS; uniform float uSpin, uFeather; out float vY; out float vE; out float vA;
void main() {
  vec2 p = aPoint.xy; float edge = aPoint.z; vY = p.y; vE = min(edge, 1.); vA = aPoint.w;
  float c = cos(uSpin); vec2 q = vec2(p.x*c, p.y)*uS;
  vec2 n = normalize(p + vec2(0., 1e-5)); q += n*(edge > 1.5 ? uFeather : (edge > .5 ? -uFeather : 0.));
  q /= 1. + p.x*sin(uSpin)*.16;
  vec2 s = uC + q; gl_Position = vec4(s.x/uView.x*2. - 1., 1. - s.y/uView.y*2., 0., 1.);
}`;
const HEART_FS = `#version 300 es
${COMMON}
in float vY; in float vE; in float vA; out vec4 o; uniform float uAlpha, uHollow;
void main() {
  vec3 c = mix(vec3(1.), vec3(.894, .925, 1.), clamp((vY + .45)/.9, 0., 1.));
  float hollow = uHollow <= 0. ? 1. : smoothstep(uHollow*1.25 - .25, uHollow*1.25, vE + .0001);
  float a = uAlpha*vA*hollow; o = vec4(c*a, a);
}`;

// Een muur van profielkaarten: grijs, onscherp en inwisselbaar.
/* ----------------------------------------------------------------- motor */

export class Light {
  constructor(canvas, samples = 256) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('geen WebGL2');
    this.canvas = canvas; this.gl = gl;
    this.half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    gl.getExtension('OES_texture_float_linear');
    this.samples = samples;
    this.programs = {};
    this.p = {
      threads: this.program(THREADS_VS, THREADS_FS), composite: this.program(FULL_VS, COMPOSITE_FS), switch: this.program(QUAD_VS, SWITCH_FS),
      glow: this.program(QUAD_VS, GLOW_FS), heart: this.program(HEART_VS, HEART_FS, 'aPoint')
    };
    const idx = new Float32Array((this.samples + 1) * 2).map((_, i) => i);
    this.index = gl.createVertexArray(); gl.bindVertexArray(this.index);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, 0);
    const { data, rows } = table();
    this.table = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.table);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, COLS, rows, 0, gl.RG, gl.FLOAT, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    // Het witte hart: een waaier met een zachte rand, zodat hij op elke maat scherp is.
    const m = OUTLINES[0].length; this.heartCount = m;
    this.heartData = new Float32Array((1 + m * 2) * 4); this.heartBuffer = gl.createBuffer();
    const tri = []; for (let i = 0; i < m; i++) { const j = (i + 1) % m; tri.push(0, 1 + i, 1 + j, 1 + i, 1 + m + i, 1 + j, 1 + j, 1 + m + i, 1 + m + j); }
    this.heartArray = gl.createVertexArray(); gl.bindVertexArray(this.heartArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.heartBuffer); gl.bufferData(gl.ARRAY_BUFFER, this.heartData, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(tri), gl.STATIC_DRAW); this.heartTri = tri.length;
    gl.bindVertexArray(null);
  }

  program(vs, fs, attribute = 'aIndex') {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, attribute); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }

  resize(w, h, dpr) {
    const gl = this.gl; let scale = Math.min(dpr, 2); if (w * h * scale * scale > 5.2e6) scale = Math.max(1, Math.sqrt(5.2e6 / (w * h)));
    this.w = w; this.h = h; this.dpr = scale;
    const W = Math.round(w * scale), H = Math.round(h * scale); if (this.canvas.width === W && this.canvas.height === H && this.fbo) return;
    this.canvas.width = W; this.canvas.height = H;
    if (this.fbo) { gl.deleteFramebuffer(this.fbo); gl.deleteTexture(this.light); }
    this.light = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.light);
    if (this.half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.light, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  begin() {
    const gl = this.gl; gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.fresh = true;
  }
  use(prog) { this.gl.useProgram(prog.p); if (prog.u.uView) this.gl.uniform2f(prog.u.uView, this.w, this.h); return prog.u; }

  /** Eén bundel van 120 draden, onderweg van vorm a naar vorm b. flight: een baan uit arch() en hoever de helix daarop is. */
  threads({ a, b = a, k = 0, clock = 0, light = clock, seconds = 0, turn = 0, volume = 0.24, apart = 0.48, grow = 1, span = 0.7, topFirst = 1, fray = 0.12, bow = 0.16, gain = 1, width = 5, scale = 1, reveal = 1, top = 0, pose = [1, 1, 0, 0], wind = 0, flight = null }) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    if (this.fresh) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.fresh = false; }
    gl.blendFunc(gl.ONE, gl.ONE); const u = this.use(this.p.threads);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.table); gl.uniform1i(u.uShapes, 0);
    const places = f => { const [p, q = p] = f.at; return new Float32Array([p.x, p.y, p.s, p.a ?? 1, q.x, q.y, q.s, q.a ?? 1]); };
    const box = f => f.box ?? [0.857143, 0.5, 0.5, 0];
    gl.uniform1i(u.uA, FORM[a.form]); gl.uniform1i(u.uB, FORM[b.form]); gl.uniform4fv(u.uPlaceA, places(a)); gl.uniform4fv(u.uPlaceB, places(b));
    gl.uniform4fv(u.uBoxA, box(a)); gl.uniform4fv(u.uBoxB, box(b)); gl.uniform2f(u.uLineA, a.thick ?? 0.0714, a.left ?? -1); gl.uniform2f(u.uLineB, b.thick ?? 0.0714, b.left ?? -1);
    gl.uniform1f(u.uK, k); gl.uniform1f(u.uSpan, span); gl.uniform1f(u.uTopFirst, topFirst); gl.uniform1f(u.uFray, fray); gl.uniform1f(u.uBow, bow);
    gl.uniform4f(u.uTurn, Math.cos(turn), Math.sin(turn), volume, apart); gl.uniform4f(u.uClock, clock, light, seconds, wind); gl.uniform2f(u.uGrow, grow, 0);
    gl.uniform4fv(u.uPose, pose); gl.uniform1f(u.uReveal, reveal); gl.uniform1f(u.uTop, top);
    gl.uniform4f(u.uFlight, flight?.at ?? 0, flight?.funnel ?? 1, flight?.route.length ?? 0, flight?.route.step ?? 0); if (flight) gl.uniform4fv(u.uRoute, flight.route.data);
    gl.uniform1f(u.uGain, gain); gl.uniform1f(u.uSamples, this.samples); gl.uniform1f(u.uWidth, width * scale); gl.uniform1f(u.uDpr, this.dpr); gl.uniform1f(u.uScale, scale);
    gl.bindVertexArray(this.index); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (this.samples + 1) * 2, 120);
  }

  /** Legt alle getekende draden met hun gloed op het scherm. */
  composite({ filament = 0, scale = 1, mist = 1, heart = 1 } = {}) {
    if (this.fresh) return; const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.blendFunc(gl.ONE, gl.ONE); const u = this.use(this.p.composite);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.light); gl.uniform1i(u.uLight, 0);
    gl.uniform2f(u.uPixel, 1 / this.w, 1 / this.h); gl.uniform1f(u.uFilament, filament); gl.uniform1f(u.uScale, scale); gl.uniform1f(u.uMist, mist); gl.uniform1f(u.uHeart, heart);
    gl.bindVertexArray(this.index); gl.drawArrays(gl.TRIANGLES, 0, 3); this.fresh = true;
  }

  quad(u, x, y, w, h) { const gl = this.gl; gl.uniform4f(u.uRect, x, y, w, h); gl.bindVertexArray(this.index); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }

  /** x, y is het midden, h de hoogte van de schakelaar. */
  switch({ x, y, h, light = 0, bloom = 0, ring = 1, body = 1, glow = 1, flip = 1, box }) {
    if (ring + body + glow < 0.004) return; const gl = this.gl, u = this.use(this.p.switch); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const [bw, bh, br] = box ?? [0.857143, 0.5, 0.5], m = h * 1.5;
    gl.uniform2f(u.uC, x, y); gl.uniform3f(u.uBox, bw * h, bh * h, br * h); gl.uniform1f(u.uLine, h * 0.0714); gl.uniform1f(u.uSize, h); gl.uniform1f(u.uLight, light); gl.uniform1f(u.uBloom, bloom);
    gl.uniform1f(u.uRing, ring); gl.uniform1f(u.uBody, body); gl.uniform1f(u.uGlow, glow); gl.uniform1f(u.uDpr, this.dpr); gl.uniform1f(u.uFlip, flip);
    this.quad(u, x - bw * h - m, y - bh * h - m, 2 * (bw * h + m), 2 * (bh * h + m));
  }

  glow({ x, y, rx, ry = rx, color = [0.18, 0.525, 1], a = 0.4 }) {
    if (a <= 0.002) return; const gl = this.gl, u = this.use(this.p.glow); gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform2f(u.uC, x, y); gl.uniform2f(u.uR, rx, ry); gl.uniform4f(u.uColor, ...color, a); this.quad(u, x - rx, y - ry, rx * 2, ry * 2);
  }

  /** Het witte hart: morph 0 is de ronde knop, 1 het hart. hollow laat het wit naar de rand weglopen. */
  heart({ x, y, w, morph = 1, sx = 1, sy = 1, alpha = 1, hollow = 0, spin = 0 }) {
    if (alpha <= 0.002) return; const gl = this.gl, m = this.heartCount, d = this.heartData, s = clamp(morph) * STEPS, i = Math.min(STEPS - 1, Math.floor(s)), t = s - i, A = OUTLINES[i], B = OUTLINES[i + 1];
    d[0] = 0; d[1] = 0; d[2] = 0; d[3] = 1;
    for (let k = 0; k < m; k++) {
      const px = A[k][0] + (B[k][0] - A[k][0]) * t, py = A[k][1] + (B[k][1] - A[k][1]) * t, o = 4 + k * 4, q = o + m * 4;
      d[o] = px; d[o + 1] = py; d[o + 2] = 1; d[o + 3] = 1; d[q] = px; d[q + 1] = py; d[q + 2] = 2; d[q + 3] = 0;
    }
    gl.bindVertexArray(this.heartArray); gl.bindBuffer(gl.ARRAY_BUFFER, this.heartBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d);
    const u = this.use(this.p.heart); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(u.uC, x, y); gl.uniform2f(u.uS, w * sx, w * sy); gl.uniform1f(u.uSpin, spin); gl.uniform1f(u.uFeather, 0.6 / this.dpr); gl.uniform1f(u.uAlpha, alpha); gl.uniform1f(u.uHollow, hollow);
    gl.drawElements(gl.TRIANGLES, this.heartTri, gl.UNSIGNED_SHORT, 0);
  }
}

/* ------------------------------------------------ zonder grafische kaart */

let shapes;
const table = () => shapes ??= shapeTable();
const smooth = (a, b, v) => soft(a, b, v), fract = v => v - Math.floor(v);
const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const CY = [.035, .63, 1], BL = [.07, .18, .95], VI = [.34, .11, .75], PK = [.68, .085, .5];
const SOME = [0, 3, 6, 9, 12, 15, 18];

/**
 * Hetzelfde hart, dezelfde ringen en dezelfde helix in een gewoon 2D-canvas.
 * Voor browsers waarin WebGL uitstaat of wegvalt. Minder draden, dezelfde beweging.
 */
class Flat {
  constructor(canvas) { this.canvas = canvas; this.c = canvas.getContext('2d'); this.soft = document.createElement('canvas'); this.s = this.soft.getContext('2d'); }
  resize(w, h, dpr) {
    this.w = w; this.h = h; const k = this.dpr = Math.min(dpr, 1.5);
    this.canvas.width = Math.round(w * k); this.canvas.height = Math.round(h * k); this.soft.width = Math.ceil(w / 5); this.soft.height = Math.ceil(h / 5);
  }
  begin() { const c = this.c; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.canvas.width, this.canvas.height); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.globalCompositeOperation = 'lighter'; c.lineCap = 'butt'; c.lineJoin = 'round'; }
  welcome(u, ring, sheet, l, o) {
    const { sin, cos, abs, PI } = Math, { data } = table(), [heart, tall, dx, dy] = o.pose, c = o.clock, a = u * TAU, side = ring ? 1 : -1;
    const lane = l / 19 * 2 - 1 + .018 * sin((sheet * 20 + l) * 7.31 + c), hf = smooth(.15, .85, heart), phase = sheet * 2.15 + side * 1.25 + lane * (.55 + hf * .5);
    const flow = 2 * a + [-3, 2, -2][sheet] * c + phase, s = fract(u) * COLS, i = Math.floor(s), t = s - i, row = ((ring * 3 + sheet) * 20 + l) * COLS, at = (n, k) => data[(row + (n & 255)) * 2 + k];
    const bx = mix(side * o.apart - sin(a) * mix(.59, .82, heart), mix(at(i, 0), at(i + 1, 0), t), heart), by = mix(-cos(a) * .70, mix(at(i, 1), at(i + 1, 1), t), heart), rx = bx - side * o.apart * (1 - heart);
    const wide = ((.045 + .065 * heart) * (.85 * sin(flow) + .35 * sin(3 * a - c + phase)) + lane * (.065 + .055 * heart) * sin(2 * a + c + phase)) * (1 - hf);
    const x0 = bx + rx * wide + (1 - hf) * .022 * sin(3 * a - 2 * c + phase) + hf * (.012 * sin(3 * a - 2 * c + phase) * sin(c) + side * .006 * sin(2 * a + phase));
    const y0 = by + by * wide + (1 - hf) * (.020 * cos(2 * a + 3 * c + phase) + .016 * sin(c + phase)) + hf * (.014 * sin(4 * a + c + phase) * sin(c) + side * .006 * cos(3 * a + phase));
    const sh = hf * smooth(-.56, 0, cos(a)) * smooth(.38, .94, abs(sin(a))), dp = phase - .78 * lane * sh, z = o.volume * (.78 * sin(2 * a - 2 * c + dp) + lane * (.48 - .36 * sh) * cos(3 * a + c + dp));
    const turn = o.turn + (1 - hf) * (.065 * sin(c + phase) + lane * .02), x = x0 * cos(turn) + z * sin(turn), d = -x0 * sin(turn) + z * cos(turn), tilt = (1 - hf) * .025 * sin(c + phase), far = 1 + d * .12 * mix(.25, .2, hf);
    const lc = o.light, p2 = sheet * 2.15 + ring * 1.7, light = (.5 + .5 * sin(a * 2 - lc * 3 + p2)) ** 3, tint = (.5 + .5 * sin(a + lc + p2)) ** 3, env = .72 + .28 * cos(a + p2), lead = l === 6 && sheet !== 1;
    let gain = (.05 + .03 * hf + .1 * light + (lead ? .3 + .6 * light : 0)) * env;
    if (o.reveal < 1) { const q = abs(abs(fract(u) - .5) * 2 - (o.top ?? 0)), f = o.reveal * 1.16 - .02 * fract((ring * 60 + sheet * 20 + l) * .618034); gain *= 1 - smooth(f - .13, f, q); }
    return [(x + y0 * tilt) / far * .946779 + dx, (y0 - x * tilt + d * .00875 * (1 - hf)) / far * tall + dy, gain, sheet === 0 ? CY : sheet === 1 ? blend(BL, CY, tint * .6) : blend(VI, PK, tint), lead];
  }
  helix(u, ring, sheet, l, o) {
    const { sin, cos, abs, asin, tanh, sqrt, floor, PI } = Math, lane = l / 19 * 2 - 1, sec = o.seconds, q = (u + .5) * TAU, h = asin(.995 * cos(q)) / asin(.995), ax = h * 1.02, env = sqrt(Math.max(0, 1 - h ** 4)), swell = 1 + .03 * sin(2.2 * ax - .9 * sec);
    let y = ax, r, th, span = 1;
    if (sheet === 1) {
      const off = ring ? PI / 2 : 0, ang = 10 * q + off, sweep = sin(ang), mid = 1 - sweep * sweep, ce = (floor(ang / PI + .5) * PI - off) / 10, ch = asin(.995 * cos(ce)) / asin(.995), level = ax + (ch * 1.02 - ax) * smooth(0, .3, mid);
      r = .29 * swell * sweep * env * ease(0, 1, o.grow * 1.5 - .5 * abs(level / 1.02)); th = 5.5 * level + .6 * sec + o.wind; y = level + lane * .006 * mid * cos(4 * sweep + .9 * sec + ring);
      span = 1.1 * o.grow * (1 - smooth(.7, .9, abs(sweep))) * smooth(.12, .55, abs(sin(5.5 * ch * 1.02 + .6 * sec + o.wind)));
    } else {
      const side = ring ? -1 : 1, w = .06 + .02 * sin(3.1 * ax - 1.1 * sec + ring + sheet * .7), taper = .35 + .65 * env;
      r = .31 * swell * env + (lane * w + (1 - sheet) * .026 + .022 * side * cos(2.2 * ax + .5 * sec)) * taper; th = 5.5 * ax + .6 * sec + o.wind + PI / 2 + PI / 2 * tanh(sin(q) / .03) * side;
    }
    const z = r * cos(th), a = u * TAU, p2 = sheet * 2.15 + ring * 1.7, light = (.5 + .5 * sin(a * 2 - o.light * 3 + p2)) ** 3, tint = (.5 + .5 * sin(a + o.light + p2)) ** 3, lead = l === 6 && sheet !== 1;
    const gain = (.09 + .1 * light + (lead ? .3 + .5 * light : 0) + (l === 0 || l === 18 ? .1 : 0)) * (.72 + .28 * cos(a + p2)) * (1 - .4 * clamp((.31 - z) * .8 / .55)) * span * (1 - smooth(.55, .95, abs(h)));
    return [-r * sin(th) / (1 - z * .3), y / (1 - z * .12), gain, sheet === 0 ? blend([.06, .38, 1], [.16, .76, 1], tint) : sheet === 1 ? blend([.36, .24, .95], [.22, .7, 1], tint) : blend([.29, .15, .88], [.6, .2, .86], tint), lead];
  }
  threads(o) {
    const make = o.a.form === 'welkom' ? this.welcome : o.a.form === 'helix' ? this.helix : null; if (!make || !(o.gain ?? 1)) return;
    const { c } = this, at = o.a.at[0], n = o.a.form === 'helix' ? 160 : 128, step = 4, scale = o.scale ?? 1, gain = o.gain ?? 1, fl = o.flight;
    const all = { reveal: 1, grow: 1, apart: .48, volume: .24, turn: 0, light: o.clock, seconds: 0, wind: 0, ...o };
    for (let ring = 0; ring < 2; ring++) for (let sheet = 0; sheet < 3; sheet++) for (const l of SOME) {
      const p = [];
      for (let i = 0; i <= n; i++) {
        const q = make(i / n, ring, sheet, l, all), x = q[0], y = q[1]; q[0] = at.x + x * at.s; q[1] = at.y + y * at.s;
        if (fl) {
          const { data: d, step: st, length } = fl.route, s = fl.at - y * at.s, j = clamp(s / st, 0, 64), k = Math.min(63, Math.floor(j)) * 4, f = j - k / 4, v = n => mix(d[k + n], d[k + 4 + n], f);
          const tx = v(2), ty = v(3), m = Math.hypot(tx, ty), w = x * at.s * smooth(0, fl.funnel, length - s) / m, e = (s - j * st) / m;
          q[0] = v(0) + tx * e - ty * w; q[1] = v(1) + ty * e + tx * w; q[2] *= 1 - smooth(length - fl.funnel * .12, length, s);
        }
        p.push(q);
      }
      for (let i = 0; i < n; i += step) {
        const m = p[i + step / 2], g = Math.min(1, m[2] * gain * 1.25); if (g < .012) continue;
        c.beginPath(); c.moveTo(p[i][0], p[i][1]); for (let j = 1; j <= step; j++) c.lineTo(p[i + j][0], p[i + j][1]);
        c.strokeStyle = `rgba(${m[3].map(v => Math.round(Math.min(1, v * 1.15) * 255)).join()},${g.toFixed(3)})`; c.lineWidth = (m[4] ? 1.5 : .9) * scale; c.stroke();
      }
    }
  }
  composite() {
    const { c, s, soft: b } = this; s.globalCompositeOperation = 'copy'; s.imageSmoothingQuality = 'high'; s.drawImage(this.canvas, 0, 0, b.width, b.height);
    c.globalAlpha = .85; c.drawImage(b, 0, 0, this.w, this.h); c.globalAlpha = 1;
  }
  glow({ x, y, rx, ry = rx, color = [.18, .525, 1], a = .4 }) {
    if (a <= .002) return; const { c } = this, g = c.createRadialGradient(0, 0, 0, 0, 0, 1), k = color.map(v => Math.round(v * 255)).join();
    for (const t of [0, .25, .5, .75, 1]) g.addColorStop(t, `rgba(${k},${a * (1 - t) ** 2.2})`);
    c.save(); c.translate(x, y); c.scale(rx, ry); c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
  }
  switch() {} heart() {}
}

/**
 * Het licht op een canvas, met WebGL als het kan en anders in 2D. Valt de
 * grafische kaart later weg, dan neemt 2D het ter plekke over.
 */
export class Glow {
  constructor(canvas, samples, onflat) {
    this.canvas = canvas; this.onflat = onflat; this.sure = new Set();
    try { this.on = new Light(canvas, samples); canvas.addEventListener('webglcontextlost', () => this.flatten()); } catch { this.flatten(); }
  }
  flatten() {
    if (this.flat) return; this.flat = true;
    const next = this.canvas.cloneNode(); this.canvas.replaceWith(next); this.canvas = next;
    this.on = new Flat(next); if (this.size) this.on.resize(...this.size); this.onflat?.();
  }
  resize(...size) { this.size = size; this.on.resize(...size); }
  begin() { this.on.begin(); }
  threads(o) { this.on.threads(o); }
  glow(o) { this.on.glow(o); }
  switch(o) { this.on.switch(o); }
  heart(o) { this.on.heart(o); }
  composite(o) { this.on.composite(o); }
  /** Kijkt per onderdeel één keer op een hoogte waar zeker licht hoort te zijn. Blijft het daar zwart, dan tekent deze browser niet wat hij belooft. */
  check(part, row) {
    if (this.flat || this.sure.has(part)) return;
    const { gl, canvas: k, dpr } = this.on, px = new Uint8Array(k.width * 4);
    gl.readPixels(0, Math.round(k.height - row * dpr), k.width, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    // Alleen licht dat ook dekt, komt op elk scherm aan (zie veil).
    this.sure.add(part); if (!px.some((v, i) => i % 4 === 3 && v > 24)) this.flatten();
  }
}

/* ------------------------------------------------- de baan van de helix */

/**
 * Omhoog uit het ene toestel, met een boog naar het andere en daar omlaag tot
 * end: de baan uit ExchangeDemoTransfer.swift. De klim is hoger dan de daling,
 * zodat twee gespiegelde helixen elkaar schuin kruisen.
 */
export function arch({ from, to, y, rim, rise, end }) {
  const line = [[from, y]], n = 192;
  for (let i = 0; i <= n; i++) {
    const t = i / n, v = 1 - t, h = 2.55 * v ** 4 * t + 18.2 * v ** 3 * t * t + 4.6 * v * v * t ** 3 + 1.5 * v * t ** 4;
    line.push([from + (to - from) * t ** 3 * (10 - 15 * t + 6 * t * t), rim - rise * h]);
  }
  line.push([to, end]);
  const sum = [0]; for (let i = 1; i < line.length; i++) sum.push(sum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const length = sum.at(-1), step = length / 64, data = new Float32Array(65 * 4);
  const at = d => { let i = 1; while (i < line.length - 1 && sum[i] < d) i++; const f = clamp((d - sum[i - 1]) / Math.max(1e-6, sum[i] - sum[i - 1])); return [mix(line[i - 1][0], line[i][0], f), mix(line[i - 1][1], line[i][1], f)]; };
  for (let i = 0; i <= 64; i++) {
    const p = at(i * step), a = at(i * step - step * .5), b = at(i * step + step * .5), m = Math.hypot(b[0] - a[0], b[1] - a[1]);
    data.set([...p, (b[0] - a[0]) / m, (b[1] - a[1]) / m], i * 4);
  }
  return { data, step, length };
}

/* ------------------------------------------------------ de schakelaar */

/** De maten van het icoon, in eenheden van de hoogte van de schakelaar. */
export const KNOB = { offX: -0.357143, offW: 16 / 28, onX: 0.299, onY: 0.0188, onW: 17 / 28, run: 0.656 };

/** Stand van knop, hart en licht bij s = 0 (uit) tot 1 (aan), zoals in HeartSwitch. */
export function pose(s) {
  const slide = clamp(s), heart = ease(0.30, 0.94, slide), light = soft(0.02, 0.98, slide), speed = Math.max(0, slide * (1 - slide));
  return {
    slide, heart, light, x: mix(KNOB.offX, KNOB.onX, slide), y: KNOB.onY * heart, w: mix(KNOB.offW, KNOB.onW, heart),
    sx: 1 + 0.26 * speed, sy: 1 - 0.13 * speed
  };
}

/** Tekent de schakelaar van het icoon op (x, y), h hoog. */
export function drawSwitch(L, { x, y, h, s, bloom = 0, ring = 1, body = 1, glow = 1, knob = 1, mirror = 1 }) {
  const p = pose(s);
  L.switch({ x, y, h, light: p.light, bloom, ring, body, glow, flip: mirror });
  const kx = x + p.x * h * mirror, ky = y + p.y * h;
  L.glow({ x: kx, y: ky, rx: h * 0.85, a: 0.42 * p.light * (1 + 0.7 * bloom) * knob * glow });
  L.heart({ x: kx, y: ky, w: p.w * h, morph: p.heart, sx: p.sx, sy: p.sy, alpha: knob });
  return { x: kx, y: ky, w: p.w * h };
}

/* -------------------------------------------------- het welkomstscherm */

const HEIGHT = [[.970611, 0], [.001844, -.002562], [-.013036, .000139], [-.002374, .00402], [.011422, -.005707], [.00151, .003899]];
const CENTER = [[-.052026, 0], [.066162, .000143], [.00396, .000011], [-.012902, -.000226], [-.001795, .000444], [.002755, -.000064]];
const framing = (terms, a) => terms.reduce((v, [c, s], i) => v + c * Math.cos(i * a) + s * Math.sin(i * a), 0);

/** Hart, ringen en terug in 5,6 seconden, precies als WelcomeLightGeometry.Frame. */
export function welcome(seconds, flow = seconds) {
  const angle = t => { const p = t / 5.6 * TAU; return p + .08 * Math.sin(2 * p) + .01 * Math.sin(4 * p); };
  const a = angle(seconds), c = Math.cos(a), s = Math.sin(a);
  const turn = (1 - c) / 2, heart = 1 - ease(.05, .95, turn), front = c ** 4;
  return {
    clock: angle(flow), light: flow / 5.6 * TAU, seconds: flow, turn: a, apart: .48 * turn * turn, heart,
    volume: mix(.14, .22, heart) + .13 * heart * (1 - heart) + front * mix(.034, .019, heart),
    pose: [heart, framing(HEIGHT, a), mix(-.006, .023919, (1 - turn) ** 6) - .06 * s ** 3 * c, framing(CENTER, a)]
  };
}

/** De inkeping van het hart, waar de draden binnenkomen, in eenheden van zijn maat. */
export function notch() {
  const { data } = table(), { pose } = welcome(0);
  return { x: data[0] * .946779 + pose[2], y: data[1] * pose[1] + pose[3] };
}
