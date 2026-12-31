// Suspensión y dirección del SK410: geometría del manual (alineación, ángulos de giro, radio de giro), la cadena de la
// dirección (volante → piñón → cremallera → varilla → palanca central → barras → manguetas), un modelo de la carrocería
// sobre sus cuatro ruedas para baches, lomos de toro y curvas, y los neumáticos (carga, presión, huella y desgaste).
// Del manual: ángulos 34° / 28°, radio de giro 4,1 m, convergencia, caída, avance y pivote, los aprietes y, medidos en sus
// dibujos, las palancas de la dirección, los puntos de la suspensión y la luz a los topes. De la tabla de carga: lo que lleva
// un neumático 82 a cada presión. La rigidez de los resortes está calculada con sus medidas (alambre, diámetro y vueltas del
// espiral; ancho, largo y espesor de las hojas). El resto (amortiguadores, masas, centros de balanceo) son valores típicos de
// un furgón así, para que las proporciones se vean bien. La carga la comparten las vistas Frenos y Transmisión, y la presión de los neumáticos, la de Transmisión.
import { MOTOR } from './motor.js';
import { WB, TF, RW, PISO, LIFT } from './geom.js';

const G = 9.81, D2R = Math.PI / 180;
export const PSI_KPA = 6.894757;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ═══ Lo que comparten las vistas: la carga y la presión de los neumáticos (psi, en frío) ═══
export const LOAD = { cargo: 50, high: false, pass: false };          // carga liviana: lo habitual en este furgón
export const TIREP = { f: 26, r: 26 };                                 // 26 psi en las cuatro (dato del dueño)

export const VEH = {
  m0: MOTOR.mass, front0: 0.48, h0: 0.65,                             // vacío con conductor: reparto y altura del centro de gravedad (est.)
  mUf: 30, mUr: 75,                                                    // no suspendidas: cada rueda delantera con su mangueta y freno; el puente completo
  pass: { m: 75, x: -0.2, y: 0.95, z: 0.33 },
  cargo: { x: -1.45, yLow: PISO + 0.15, yHigh: PISO + 0.45 },          // carga en el piso o apilada hasta el techo
  payload: 550, driver: 75,                                            // carga útil con el conductor (prueba de 1986)
  kf: 33000, kr: 36000,                                                // N/m en la rueda, calculados con las medidas de los resortes (± 25 %): ≈ 2 Hz vacío
  help: { c: 0.037, k: 90000 },                                        // la hoja de abajo de cada paquete, más gruesa y recta: entra a trabajar cuando atrás baja unos 4 cm
  zf: 0.58, zs: 0.451, zw: 0.60,                                        // brazos en balanceo: puntal, paquetes de resortes y ruedas traseras
  karb: 5000,                                                          // barra estabilizadora (N/m entre las dos ruedas, est.)
  gapF: 0.058, gapR: 0.075, droopF: 0.06, droopR: 0.10,                 // luz a los topes de goma (dibujos del manual) y extensión máxima, vacío
  hrcF: 0.08, hrcR: 0.30, hpc: 0.25,                                   // centros de balanceo y de cabeceo (est.)
  mu: 0.8, kus: 2 * D2R / G,                                           // agarre en seco y subviraje (2° por g, est.)
};
const XS0 = -WB * (1 - VEH.front0);

// masa y centro de gravedad con la carga del momento
export function massProps(L = LOAD) {
  const ps = [[VEH.m0, XS0, VEH.h0, -0.02]];
  if (L.pass) ps.push([VEH.pass.m, VEH.pass.x, VEH.pass.y, VEH.pass.z]);
  if (L.cargo > 0) ps.push([L.cargo, VEH.cargo.x, L.high ? VEH.cargo.yHigh : VEH.cargo.yLow, 0]);
  let m = 0, x = 0, h = 0, z = 0;
  for (const [a, b, c, d] of ps) { m += a; x += a * b; h += a * c; z += a * d; }
  x /= m; h /= m; z /= m;
  const front = (x + WB) / WB;
  return { m, x, h, z, front, extra: ps.slice(1), used: VEH.driver + (L.pass ? VEH.pass.m : 0) + L.cargo };
}
export const vehMass = () => massProps().m;

// ═══ Neumáticos 175/70 R13 82T: capacidad según la presión (tabla de carga, kg a cada kPa en frío) ═══
const CAP_P = [140, 150, 160, 170, 180, 190, 200, 210, 220, 230, 240], CAP_K = [335, 350, 365, 380, 394, 408, 422, 436, 449, 462, 475];
export const TIRE = {
  li: 82, max: 475, pMax: 240,
  capAt(psi) {
    const p = psi * PSI_KPA;
    if (p >= CAP_P[10]) return CAP_K[10];
    if (p <= CAP_P[0]) return Math.max(0, CAP_K[0] - (CAP_P[0] - p) * 1.5);
    const i = Math.min(9, Math.floor((p - 140) / 10)), k = (p - CAP_P[i]) / 10;
    return CAP_K[i] + (CAP_K[i + 1] - CAP_K[i]) * k;
  },
  needPsi(kg) {                                                        // la presión mínima de la tabla para llevar esa carga
    if (kg <= CAP_K[0]) return CAP_P[0] / PSI_KPA;
    if (kg > CAP_K[10]) return Infinity;
    const i = CAP_K.findIndex(v => v >= kg); const k = (kg - CAP_K[i - 1]) / (CAP_K[i] - CAP_K[i - 1]);
    return (CAP_P[i - 1] + 10 * k) / PSI_KPA;
  },
  kt: psi => 0.75e3 * psi * PSI_KPA + 25e3,                            // rigidez vertical (N/m, est.)
  rr: (psi, kmh = 40) => 0.005 + (0.01 + 0.0095 * (kmh / 100) ** 2) / Math.max(0.6, psi * PSI_KPA / 100),   // resistencia al rodar (fórmula empírica)
  width: 0.14,                                                         // banda de rodado (m)
};
// presión de cada rueda [del. izq., del. der., tras. izq., tras. der.]: un neumático bajo cambia sólo el suyo
export const wheelPsi = (fail = SUS_FAIL.f) => [TIREP.f, fail === 'neumatico' ? 14 : TIREP.f, TIREP.r, TIREP.r];
// cuánto más cuesta rodar que con 26 psi (la vista Transmisión usa este factor)
export function rrK(kmh = 40) { const p = wheelPsi(); return p.reduce((a, q) => a + TIRE.rr(q, kmh), 0) / 4 / TIRE.rr(26, kmh); }

// ═══ Dirección (vista en planta: x adelante, z a la derecha; volante a la izquierda) ═══
// Medida en el dibujo del manual (hoja 16-2), al revés porque es de volante a la derecha: la caja va al lado del conductor,
// oblicua, con el piñón hacia la punta de afuera; la cremallera empuja una varilla que gira la palanca central (sobre el
// marco de la suspensión) y ésta mueve las dos barras, que van detrás del eje, hasta los brazos de las manguetas.
export const STEER = {
  PV: [0.117, 0], lf: 0.155, beta: 30 * D2R, lr: 0.157, tz: 0.0255,     // palanca central: pivote, brazo de adelante (y su ángulo) y de atrás, rótulas de las barras
  Eout: [0.523, -0.403], Ein: [0.315, -0.041],                         // eje de la cremallera: punta de afuera y unión con la varilla (al centro)
  K: [-0.0085, 0.540], ra: 0.119, alpha: 10.5 * D2R,                   // eje del pivote a la altura de las barras; brazo de la mangueta
  turns: 3.7,                                                          // vueltas del volante de tope a tope: ≈ 34 mm de cremallera por vuelta (piñón medido en el manual, aprox.)
  lockIn: 34 * D2R, lockOut: 28 * D2R,                                 // manual
  y: { rackIn: 0.357 + LIFT, rackOut: 0.372 + LIFT, drag: 0.372 + LIFT, lever: 0.350 + LIFT, tieIn: 0.263 + LIFT, tieOut: 0.2265 },   // alturas: cremallera (adentro y afuera), varilla, palanca y rótulas de las barras
};
{
  const S = STEER, sub = (a, b) => [a[0] - b[0], a[1] - b[1]], len = a => Math.hypot(a[0], a[1]);
  const d = sub(S.Ein, S.Eout), dl = len(d); S.dir = [d[0] / dl, d[1] / dl];
  S.F0 = [S.PV[0] + S.lf * Math.cos(S.beta), S.lf * Math.sin(S.beta)]; S.T0 = [S.PV[0] - S.lr, 0];
  S.Ldrag = len(sub(S.F0, S.Ein));
  S.side = {};
  for (const s of [-1, 1]) {
    const K = [S.K[0], s * S.K[1]], A0 = [K[0] - S.ra * Math.cos(S.alpha), K[1] - s * S.ra * Math.sin(S.alpha)], J0 = [S.T0[0], s * S.tz];
    S.side[s] = { K, A0, J0, L: len(sub(A0, J0)) };
  }
}
const rot2 = ([x, z], a) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];   // giro alrededor de +y (positivo: hacia la izquierda)
function bisect(f, lo, hi) { let flo = f(lo); for (let i = 0; i < 44; i++) { const m = (lo + hi) / 2, fm = f(m); if ((fm > 0) === (flo > 0)) { lo = m; flo = fm; } else hi = m; } return (lo + hi) / 2; }
// u: lo que se corre la cremallera hacia su rótula (m). Devuelve el giro de la palanca y de cada rueda (positivo: a la izquierda)
export function linkage(u) {
  const S = STEER, R = [S.Ein[0] + S.dir[0] * u, S.Ein[1] + S.dir[1] * u];
  const fp = p => { const F = rot2([S.F0[0] - S.PV[0], S.F0[1] - S.PV[1]], p); return Math.hypot(S.PV[0] + F[0] - R[0], S.PV[1] + F[1] - R[1]) - S.Ldrag; };
  const phi = bisect(fp, -0.9, 0.9);
  const out = { u, phi, R };
  for (const s of [-1, 1]) {
    const sd = S.side[s], Jl = rot2([sd.J0[0] - S.PV[0], sd.J0[1] - S.PV[1]], phi), J = [S.PV[0] + Jl[0], S.PV[1] + Jl[1]];
    const f = dl => { const A = rot2([sd.A0[0] - sd.K[0], sd.A0[1] - sd.K[1]], dl); return Math.hypot(sd.K[0] + A[0] - J[0], sd.K[1] + A[1] - J[1]) - sd.L; };
    out[s < 0 ? 'dL' : 'dR'] = bisect(f, -0.95, 0.95);
  }
  return out;
}
// topes de la cremallera: donde la rueda de adentro llega a 34° (más allá la cadena se pasa de punto: por eso no se busca más lejos)
STEER.uMax = bisect(u => -linkage(u).dR - STEER.lockIn, 0, 0.085);        // a la derecha
STEER.uMin = bisect(u => linkage(u).dL - STEER.lockIn, -0.085, 0);        // a la izquierda
STEER.C = (STEER.uMax - STEER.uMin) / STEER.turns;                       // m de cremallera por vuelta del volante
STEER.swMax = -STEER.uMin / STEER.C * 360; STEER.swMin = -STEER.uMax / STEER.C * 360;   // grados del volante en cada tope (positivo: a la izquierda)
STEER.rPin = STEER.C / (2 * Math.PI);                                    // radio del piñón equivalente
// la curva de la vista Transmisión va con el volante a tope: la rueda trasera de afuera gira esta fracción más que el promedio
export const KTURN = (() => { const l = linkage(STEER.uMin); return 0.6 / turnGeo(l.dL, l.dR).Rc; })();
// el volante (grados, positivo a la izquierda) corre la cremallera hacia la izquierda: hacia su punta de afuera
export const rackOf = swDeg => clamp(-swDeg / 360 * STEER.C, STEER.uMin, STEER.uMax);
export const swOf = u => -u / STEER.C * 360;
// centro de giro sobre la línea del eje trasero y radio de la rueda delantera de afuera (geometría, sin deslizar)
export function turnGeo(dL, dR) {
  const avg = (dL + dR) / 2;
  if (Math.abs(avg) < 0.4 * D2R) return { straight: true, R: Infinity, zc: Infinity, Rc: Infinity, kappa: 0 };
  const zL = -TF / 2 - WB / Math.tan(dL), zR = TF / 2 - WB / Math.tan(dR), zc = (zL + zR) / 2;
  const outerZ = avg > 0 ? TF / 2 : -TF / 2;
  return { straight: false, zc, Rc: Math.abs(zc), kappa: -1 / zc, R: Math.hypot(WB, outerZ - zc), avg };
}

// ═══ Fallas (una a la vez; las piezas que cambió el dueño están nuevas) ═══
export const SFAILS = {
  ok: { name: 'Todo bien' },
  amort: { name: 'Amortiguadores gastados' },
  terminal: { name: 'Terminales de la dirección con juego' },
  rotula: { name: 'Rótula de la bandeja gastada' },
  estab: { name: 'Bujes de la barra estabilizadora gastados' },
  espiral: { name: 'Espiral delantero derecho cortado' },
  resorte: { name: 'Paquetes de resortes traseros vencidos' },
  neumatico: { name: 'Neumático delantero derecho bajo (14 psi)' },
};
export const SUS_FAIL = { f: 'ok' };    // la falla activa (la usan la presión y el roce al rodar)

// ═══ Caminos: alto bajo cada rueda según la distancia recorrida (m) ═══
export const ROADS = {
  plano: { name: 'Plano' },
  lomo: { name: 'Lomo de toro', every: 22, first: 7, len: 1.5, h: 0.08 },
  bache: { name: 'Bache', every: 16, first: 6, len: 0.6, h: -0.06, side: 1 },     // del lado de la cuneta: derecho
  calamina: { name: 'Calamina', wave: 0.75, h: 0.014 },
};
// x: distancia recorrida por esa rueda; s: lado (−1 izquierda, 1 derecha)
export function roadH(road, x, s) {
  const R = ROADS[road];
  if (!R || road === 'plano') return 0;
  if (road === 'calamina') { const ph = s > 0 ? 0.9 : 0; return R.h * 0.5 * (1 + Math.sin(2 * Math.PI * x / R.wave + ph)) * (0.85 + 0.15 * Math.sin(x * 0.37 + s)); }
  if (R.side && R.side !== s) return 0;
  if (x < R.first) return 0;
  const k = (x - R.first) % R.every;
  if (k > R.len) return 0;
  const e = Math.sin(Math.PI * k / R.len);
  return road === 'bache' ? R.h * Math.min(1, e * 2.2) : R.h * e * e;   // el bache tiene bordes casi verticales; el neumático los redondea
}
// posiciones de los obstáculos visibles cerca del furgón (para dibujarlos): distancia en el camino de su comienzo
export function roadMarks(road, dist, from = -4, to = 9) {
  const R = ROADS[road]; if (!R || !R.every) return [];
  const out = []; const k0 = Math.floor((dist + from - R.first) / R.every), k1 = Math.ceil((dist + to - R.first) / R.every);
  for (let k = Math.max(0, k0); k <= k1; k++) out.push(R.first + k * R.every - dist);   // x respecto al eje delantero
  return out;
}

// ═══ El modelo: carrocería (sube, cabecea, se inclina), dos ruedas delanteras y el puente trasero ═══
export function createSus() {
  const P = {};
  // estado: desplazamientos desde el equilibrio vacío (m, rad) y sus velocidades
  const X = { z: 0, th: 0, ph: 0, wL: 0, wR: 0, wr: 0, ps: 0 }, Vv = { z: 0, th: 0, ph: 0, wL: 0, wR: 0, wr: 0, ps: 0 };
  const st = {
    road: 'lomo', target: 20, v: 0, moving: false, dist: 0, steer: 0, u: 0, uPlay: 0, ax: 0, ay: 0, ayF: 0, slide: false,
    fail: 'ok', show: { patch: true, path: true }, time: 0, clunk: 0, wander: 0, toe: 3.0, last: null, lift: 0, zLP: 0,
  };
  // parámetros que dependen de la carga, la falla y las presiones
  function params() {
    const mp = massProps(), f = st.fail;
    const m0s = VEH.m0 - 2 * VEH.mUf - VEH.mUr;
    const xr = (VEH.m0 * XS0 + VEH.mUr * WB) / m0s, hr = (VEH.m0 * VEH.h0 - (2 * VEH.mUf + VEH.mUr) * RW) / m0s;
    const shF = (xr + WB) / WB;
    P.xr = xr; P.hr = hr; P.m0s = m0s;
    P.F0f = m0s * G * shF / 2; P.F0r = m0s * G * (1 - shF) / 2;          // resorte delantero y paquete trasero, vacío
    P.F0tf = P.F0f + VEH.mUf * G; P.F0tr = P.F0r + VEH.mUr * G / 2;       // neumáticos, vacío
    P.extra = mp.extra; P.mp = mp;
    let dm = 0, Ith = m0s * 1.0, Iph = m0s * 0.25, hs = m0s * hr, xs = m0s * xr;
    for (const [m, x, y, z] of mp.extra) { dm += m; Ith += m * ((x - xr) ** 2 + 0.03); Iph += m * (z * z + 0.6 * (y - hr) ** 2 + 0.04); hs += m * y; xs += m * x; }
    P.ms = m0s + dm; P.Ith = Ith; P.Iph = Iph; P.hs = hs / P.ms; P.xs = xs / P.ms;
    P.hrc = VEH.hrcF + (VEH.hrcR - VEH.hrcF) * clamp(-P.xs / WB, 0, 1);
    const damp = f === 'amort' ? 0.22 : 1, cF = 1350 * damp, cR = 1470 * damp;
    P.cbF = 0.7 * cF; P.crF = 1.3 * cF; P.cbR = 0.7 * cR; P.crR = 1.3 * cR;
    P.kf = [VEH.kf, f === 'espiral' ? VEH.kf * 0.9 : VEH.kf];
    P.pf = [0, f === 'espiral' ? -VEH.kf * 0.03 : 0];                    // espiral cortado: esa esquina baja unos 3 cm
    P.pr = f === 'resorte' ? -VEH.kr * 0.035 : 0;                         // paquetes vencidos: atrás baja unos 3,5 cm
    P.karb = VEH.karb * (f === 'estab' ? 0.15 : 1);
    const ps = wheelPsi(f); P.psi = ps; P.kt = ps.map(TIRE.kt); P.ct = 150;
    P.Iur = 2 * 19 * VEH.zw ** 2 + 40 * 0.09;
    // lo que baja cada esquina con esta carga, quieto (para medir el movimiento desde ahí)
    let fF = 0, fR = 0; for (const [m, x] of mp.extra) { const fr = clamp((x + WB) / WB, 0, 1); fF += m * G * fr / 2; fR += m * G * (1 - fr) / 2; }
    const down = F => { const c = F / VEH.kr, H = VEH.help; return c <= H.c ? c : (F + H.k * H.c) / (VEH.kr + H.k); }, cr0 = down(fR - P.pr);
    P.c0 = [fF / VEH.kf - P.pf[0] / VEH.kf, fF / P.kf[1] - P.pf[1] / P.kf[1], cr0, cr0];
  }
  params();
  const stops = (c, gap, droop) => (c > gap ? 6e4 * (c - gap) + 3e6 * (c - gap) ** 2 : 0) + (c < -droop ? 2e5 * (c + droop) : 0);
  const dampF = (cd, cb, cr) => (cd > 0 ? cb : cr) * cd;
  const road = { h: [0, 0, 0, 0], v: [0, 0, 0, 0] };
  function readRoad(dt) {
    const turning = Math.abs(st.steer) > 8;                             // en curva el camino es plano
    for (let i = 0; i < 4; i++) {
      const s = i % 2 ? 1 : -1, x = st.dist + (i < 2 ? 0 : -WB);
      const h = st.moving || st.v > 0.05 ? (turning ? 0 : roadH(st.road, x, s)) : 0;
      road.v[i] = dt > 0 ? (h - road.h[i]) / dt : 0; road.h[i] = h;
    }
  }
  let lastL = { dL: 0, dR: 0, phi: 0, u: 0 };
  // un paso de integración (semi-implícito)
  const F = { s: [0, 0, 0, 0], t: [0, 0, 0, 0], c: [0, 0, 0, 0], cd: [0, 0, 0, 0], bs: [0, 0, 0, 0] };
  function sub(dt) {
    const { z, th, ph } = X, vz = Vv.z, vth = Vv.th, vph = Vv.ph;
    let Qz = 0, Qth = 0, Qph = 0;
    // adelante
    const cs = [0, 0], fs = [0, 0];
    for (const [i, s] of [[0, -1], [1, 1]]) {
      const ub = z - P.xr * th - s * VEH.zf * ph, vb = vz - P.xr * vth - s * VEH.zf * vph;
      const w = i ? X.wR : X.wL, vw = i ? Vv.wR : Vv.wL;
      const c = w - ub, cd = vw - vb; cs[i] = c;
      const bs = stops(c, VEH.gapF + P.pf[i] / VEH.kf, VEH.droopF - P.pf[i] / VEH.kf);
      fs[i] = P.kf[i] * c + P.pf[i] + dampF(cd, P.cbF, P.crF) + bs;
      F.c[i] = c; F.cd[i] = cd; F.bs[i] = bs;
    }
    const arb = P.karb * (cs[0] - cs[1]); fs[0] += arb; fs[1] -= arb;
    for (const [i, s] of [[0, -1], [1, 1]]) {
      const w = i ? X.wR : X.wL, vw = i ? Vv.wR : Vv.wL;
      let ft = P.F0tf + P.kt[i] * (road.h[i] - w) + P.ct * (road.v[i] - vw); ft = Math.max(0, ft);
      F.t[i] = ft; F.s[i] = fs[i];
      const a = (ft - P.F0tf - fs[i]) / VEH.mUf;
      if (i) Vv.wR += a * dt; else Vv.wL += a * dt;
      Qz += fs[i]; Qth += fs[i] * (-P.xr); Qph += fs[i] * (-s * VEH.zf);
    }
    // atrás: el puente es una sola pieza (sube y se inclina)
    let Fax = 0, Max = 0;
    for (const [i, s] of [[2, -1], [3, 1]]) {
      const ua = X.wr - s * VEH.zs * X.ps, va = Vv.wr - s * VEH.zs * Vv.ps;
      const ub = z + (-WB - P.xr) * th - s * VEH.zs * ph, vb = vz + (-WB - P.xr) * vth - s * VEH.zs * vph;
      const c = ua - ub, cd = va - vb;
      const bs = stops(c, VEH.gapR + P.pr / VEH.kr, VEH.droopR - P.pr / VEH.kr);
      const fsp = VEH.kr * c + VEH.help.k * Math.max(0, c - VEH.help.c) + P.pr + dampF(cd, P.cbR, P.crR) + bs;
      F.c[i] = c; F.cd[i] = cd; F.bs[i] = bs; F.s[i] = fsp;
      const uw = X.wr - s * VEH.zw * X.ps, vw = Vv.wr - s * VEH.zw * Vv.ps;
      let ft = P.F0tr + P.kt[i] * (road.h[i] - uw) + P.ct * (road.v[i] - vw); ft = Math.max(0, ft);
      F.t[i] = ft;
      Fax += (ft - P.F0tr) - fsp;
      Max += (ft - P.F0tr) * (-s * VEH.zw) - fsp * (-s * VEH.zs);
      Qz += fsp; Qth += fsp * (-WB - P.xr); Qph += fsp * (-s * VEH.zs);
    }
    Vv.wr += Fax / VEH.mUr * dt; Vv.ps += Max / P.Iur * dt;
    // carga y pasajero: su peso; curvas y frenadas: la inercia de toda la masa suspendida
    for (const [m, x, , zz] of P.extra) { Qz -= m * G; Qth -= m * G * (x - P.xr); Qph += m * G * zz; }
    Qph += -P.ms * st.ayF * (P.hs - P.hrc);
    Qth += P.ms * st.ax * (P.hs - VEH.hpc);
    Vv.z += Qz / P.ms * dt; Vv.th += Qth / P.Ith * dt; Vv.ph += Qph / P.Iph * dt;
    for (const k in X) X[k] += Vv[k] * dt;
  }
  // un paso de la simulación: dt real (s)
  function step(dt) {
    dt = Math.min(dt, 0.05);
    st.time += dt;
    // la cremallera sigue al volante, con el juego de los terminales
    const cmd = rackOf(st.steer), play = st.fail === 'terminal' ? 0.0022 : 0.0001;
    if (cmd > st.uPlay + play) st.uPlay = cmd - play; else if (cmd < st.uPlay - play) st.uPlay = cmd + play;
    if (Math.abs(cmd) < 1e-6 && st.fail !== 'terminal') st.uPlay = 0;
    let wander = 0;
    if (st.fail === 'terminal' && st.v > 1) { st.wander += (Math.random() - 0.5) * dt * 0.02 - st.wander * dt * 0.8; wander = st.wander; }
    st.u = clamp(st.uPlay + wander, STEER.uMin, STEER.uMax);
    lastL = linkage(st.u);
    // velocidad: acelera o frena suave hacia la pedida
    const vT = st.moving ? st.target / 3.6 : 0, dv = vT - st.v;
    const acc = dv > 0 ? Math.min(1.4, dv * 1.2 + 0.3) : Math.max(-3.4, dv * 2.2 - 0.4);
    const prevV = st.v; st.v = dv > 0 ? Math.min(vT, st.v + acc * dt) : Math.max(vT, st.v + acc * dt);
    st.ax = dt > 0 ? (st.v - prevV) / dt : 0;
    st.dist += st.v * dt;
    // curva: radio por la geometría, con subviraje y el límite de agarre
    const tg = turnGeo(lastL.dL, lastL.dR);
    let ay = 0; st.slide = false;
    if (!tg.straight && st.v > 0.1) {
      const k = tg.kappa * WB / (WB + VEH.kus * st.v * st.v);          // δ = WB·κ + K·ay (κ positiva: curva a la izquierda)
      ay = -st.v * st.v * k;                                           // ay positiva: hacia la derecha
      const lim = VEH.mu * G;
      if (Math.abs(ay) > lim) { ay = Math.sign(ay) * lim; st.slide = true; }
    }
    st.ay = ay; st.ayF += (ay - st.ayF) * Math.min(1, dt / 0.35);
    readRoad(dt);
    const n = Math.max(1, Math.ceil(dt / 0.001)), h = dt / n;
    for (let i = 0; i < n; i++) sub(h);
    st.zLP += (X.z - st.zLP) * Math.min(1, dt / 1.5);
    st.clunk = Math.max(0, st.clunk - dt);
    if ((st.fail === 'rotula' || st.fail === 'estab') && (Math.abs(F.cd[0]) > 0.35 || Math.abs(F.cd[1]) > 0.35)) st.clunk = 0.6;
    return result();
  }
  // cargas en cada neumático (kg), con el traspaso que va por los centros de balanceo (no comprime resortes)
  function wheelKg() {
    const mp = P.mp, ay = st.ayF, frontSprung = P.ms * clamp((P.xs + WB) / WB, 0, 1);
    const geoF = (frontSprung * VEH.hrcF + 2 * VEH.mUf * RW) * ay / TF, geoR = ((P.ms - frontSprung) * VEH.hrcR + VEH.mUr * RW) * ay / VEH.zw / 2;
    return [F.t[0] + geoF, F.t[1] - geoF, F.t[2] + geoR, F.t[3] - geoR].map(f => Math.max(0, f) / G);
  }
  function result() {
    const kg = wheelKg(), cap = P.psi.map(TIRE.capAt), tg = turnGeo(lastL.dL, lastL.dR);
    const { last, ...now } = st;                                         // sin el resultado anterior: no se encadenan
    const r = {
      ...now, show: { ...st.show }, l: lastL, tg, kg, cap, psi: P.psi, mp: P.mp,
      z: X.z, th: X.th, ph: X.ph, wL: X.wL, wR: X.wR, wr: X.wr, ps: X.ps, vz: Vv.z,
      c: F.c.slice(), cd: F.cd.slice(), bump: F.bs.map(b => b > 1), lifted: kg.map(k => k < 3),
      sw: st.steer, pivot: [P.xr, P.hr], hs: P.hs, xs: P.xs, c0: P.c0.slice(), zDyn: X.z - st.zLP, rest: Math.max(...Object.values(Vv).map(Math.abs)) < 0.002,
    };
    st.last = r; return r;
  }
  function set(o = {}) {
    let re = false;
    for (const k of ['road', 'target', 'moving', 'steer', 'toe']) if (k in o) st[k] = o[k];
    if ('fail' in o && SFAILS[o.fail]) { st.fail = o.fail; SUS_FAIL.f = o.fail; re = true; if (o.fail !== 'terminal') st.wander = 0; }
    if ('load' in o) { Object.assign(LOAD, o.load); re = true; }
    if ('psi' in o) { Object.assign(TIREP, o.psi); re = true; }
    if ('steer' in o) st.steer = clamp(o.steer, STEER.swMin, STEER.swMax);
    if (o.show) Object.assign(st.show, o.show);
    if (re) params();
    if (!st.moving && 'moving' in o) { /* frena solo */ }
    lastL = linkage(st.uPlay);
    return result();
  }
  // deja todo en su lugar (vacío y sin velocidad) o asentado con la carga del momento
  function reset() { for (const k in X) { X[k] = 0; Vv[k] = 0; } st.v = 0; st.ay = st.ayF = st.ax = 0; st.moving = false; st.uPlay = 0; st.u = 0; st.steer = 0; lastL = linkage(0); }
  function settle(sec = 4) { const was = st.moving; for (let t = 0; t < sec; t += 1 / 60) step(1 / 60); st.moving = was; st.zLP = X.z; return result(); }
  // frecuencia propia de cada eje con la carga del momento (Hz)
  function freq() {
    const fs = P.ms * clamp((P.xs + WB) / WB, 0, 1) / 2, rs = P.ms / 2 - fs;
    const help = (P.c0[2] + P.c0[3]) / 2 > VEH.help.c, kr = VEH.kr + (help ? VEH.help.k : 0);   // ¿ya se apoya en la hoja gruesa?
    const kF = VEH.kf * P.kt[0] / (VEH.kf + P.kt[0]), kR = kr * P.kt[2] / (kr + P.kt[2]);
    return { f: Math.sqrt(kF / fs) / (2 * Math.PI), r: Math.sqrt(kR / rs) / (2 * Math.PI), help };
  }
  // luz que queda a los topes atrás (m), con la carga asentada
  const rearGap = () => VEH.gapR + P.pr / VEH.kr - (P.c0[2] + P.c0[3]) / 2;   // quieto, con la carga del momento
  return { st, step, set, reset, settle, freq, rearGap, result, params: () => P, linkage: () => lastL };
}

// ═══ Huella y desgaste de cada neumático (presión, carga, caída y convergencia) ═══
// Devuelve la presión de contacto a lo ancho de la banda (de adentro hacia afuera) y el tipo de desgaste que deja.
export function treadOf({ psi, kg, camber = 0, toe = 3, front = true }) {
  const need = Math.max(26, TIRE.needPsi(kg * 1.05));
  const under = clamp((need - psi) / 12, -1, 1);                       // + falta aire (bordes), − sobra (centro)
  const cam = front ? camber : 0, toeDev = front ? (toe - 3.5) / 6 : 0;
  const prof = [];
  for (let i = 0; i < 9; i++) {
    const u = -1 + i / 4;                                              // −1 adentro, 1 afuera
    let p = 1 + under * (0.55 * u * u - 0.25) + cam * 0.22 * u + toeDev * 0.25 * u;
    prof.push(Math.max(0.15, p));
  }
  const area = kg * G / (psi * PSI_KPA * 1000 * 0.92 + 25e3);           // m² (la carcasa también sostiene algo)
  let kind = 'parejo';
  if (under > 0.25) kind = 'bordes'; else if (under < -0.3) kind = 'centro';
  if (Math.abs(toeDev) > 0.4) kind = toeDev > 0 ? 'convergencia' : 'divergencia';
  if (Math.abs(cam) > 2.2) kind = cam > 0 ? 'afuera' : 'adentro';
  return { prof, area, len: area / TIRE.width, kind, need, under };
}
