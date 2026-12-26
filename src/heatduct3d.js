// Ductos de la calefacción (lámina 108 del catálogo) y caja de admisión (lámina 109), en los lugares que muestran las fotos de un furgón gemelo.
// De los hombros de la caja suben los dos ductos del centro (11 y 12), que doblan hacia sus rejillas; de cada uno sale, por una junta corrugada, el que
// va a la rejilla de la punta (6 y 7). De las bocas de los costados salen los del desempañador (4 y 5), a dos boquillas que se abren como embudo bajo el
// parabrisas (1 y 2); de éstas cuelgan los que llegan a las salidas de los vidrios de las puertas (13 y 14).
import * as THREE from 'three';
import { smooth, loft } from './frame3d.js';
import { Soup, VENT, BAND, DEFROST, defrostAt } from './dash3d.js';
import { inset } from './inner3d.js';
import { fillet } from './shift3d.js';
import { BX, VENTO, DEFO, NV, shoulder } from './heatbox3d.js';

const lerp = (a, b, t) => a + (b - a) * t, V3 = p => new THREE.Vector3(...p), Z = BX.z, W = BX.w, [FX, FY] = BX.F;
// ducto que pasa por estaciones y va cambiando de sección. Cada una: p, centro; u, hacia dónde va su medio ancho a (sin él, sigue la anterior); b, el otro medio; r, radio de las esquinas (r = a = b es un tubo);
// t, hacia dónde mira (si no, la da el recorrido); k: [cuánto se angosta un costado, de qué lado], para bocas en trapecio. rib: tramos corrugados [desde, hasta, paso, alto], contados en estaciones
export function duct(S, o = {}) {
  const n = S.length, C = new THREE.CatmullRomCurve3(S.map(s => V3(s.p)), false, 'catmullrom', o.tens ?? 0.5), K = 5, seg = o.seg || 7, T = [];
  for (let i = 0; i + 1 < n; i++) { const L = V3(S[i].p).distanceTo(V3(S[i + 1].p)), rb = (o.rib || []).find(q => i + 0.5 > q[0] && i + 0.5 < q[1]), m = rb ? Math.max(4, Math.round(L / rb[2]) * 4) : seg; for (let j = 0; j < m; j++) T.push([i + j / m, rb ? (j % 4 === 1 || j % 4 === 2 ? rb[3] : 0) : 0]); } T.push([n - 1, 0]);
  const dir = S.map((s, i) => (s.t ? V3(s.t).normalize() : C.getTangent(i / (n - 1)))), U = [], Q = [], R = [], flat = (u, t) => u.clone().addScaledVector(t, -u.dot(t)).normalize();
  S.forEach((s, i) => {                                                            // la sección sigue al recorrido sin torcerse; donde la estación pide su orientación, toma la más parecida (de lado o de canto)
    const q = i ? flat(U[i - 1].clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(dir[i - 1], dir[i])), dir[i]) : null; if (!s.u) { U.push(q); Q.push(s.a); R.push(s.b); return; }
    const u = flat(V3(s.u), dir[i]), v = dir[i].clone().cross(u); if (!q) { U.push(u); Q.push(s.a); R.push(s.b); return; }
    const c = [[u, s.a, s.b], [u.clone().negate(), s.a, s.b], [v, s.b, s.a], [v.clone().negate(), s.b, s.a]].sort((x, y) => y[0].dot(q) - x[0].dot(q))[0]; U.push(c[0]); Q.push(c[1]); R.push(c[2]); });
  return smooth(loft(T.map(([q, h]) => {
    const i = Math.min(n - 2, Math.floor(q)), f = q - i, e = f * f * (3 - 2 * f), A = S[i], B = S[i + 1], p = C.getPoint(q / (n - 1)), t = dir[i].clone().lerp(dir[i + 1], f).normalize(), u = U[i].clone().lerp(U[i + 1], e); u.addScaledVector(t, -u.dot(t)).normalize(); const v = t.clone().cross(u);
    const a = lerp(Q[i], Q[i + 1], e) + h, b = lerp(R[i], R[i + 1], e) + h, r = Math.min(a, b, lerp(A.r, B.r, e) + h), w = lerp(A.k ? A.k[0] : 0, B.k ? B.k[0] : 0, e), ws = (A.k || B.k || [0, 1])[1], P = [];
    for (const [sx, sy, g0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let j = 0; j <= K; j++) { const g = (g0 + 90 * j / K) * Math.PI / 180; const V = sy * (b - r) + r * Math.sin(g); let q = sx * (a - r) + r * Math.cos(g); q -= w * (q / a + 1) / 2 * (V * ws / b + 1) / 2; P.push(p.clone().addScaledVector(u, q).addScaledVector(v, V).toArray()); }
    return P;
  }), false), o.crease ?? 0.7);
}

// ════════ recorridos (también los usan las partículas del aire) ════════
const mid = P => P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]), [vx, vy] = mid(VENTO), sd = shoulder(vy), XV = BAND.at(VENT.y) + 0.0235;
const hop = [(DEFO.x[0] + DEFO.x[1]) / 2, (DEFO.a[1] + DEFO.b[1]) / 2, (DEFO.a[0] + DEFO.b[0]) / 2];
export const NECK = { r: [0.5285, 1.0120, 0.1700], l: [0.5285, 1.0080, -0.1540] };   // cuello de cada boquilla
const along = (s, t) => [t ? 0.4205 : vx + 0.0040, vy + NV[1] * t, Z + s * (sd + NV[2] * t)];            // desde la boca del hombro, derecho hacia afuera y arriba
export const PATH = {
  cr: [along(1, 0), along(1, 0.0330), along(1, 0.0520), [0.4205, 0.8850, 0.1425], [0.4230, 0.9250, 0.1465], [0.4200, 0.9750, 0.1440], [0.4140, 1.0240, 0.1420], [0.4060, 1.0600, 0.1415], [XV, VENT.y, 0.1415]],
  cl: [along(-1, 0), along(-1, 0.0330), along(-1, 0.0520), [0.4205, 0.8850, -0.0570], [0.4230, 0.9250, -0.0800], [0.4200, 0.9750, -0.0875], [0.4140, 1.0240, -0.0875], [0.4060, 1.0600, -0.0870], [XV, VENT.y, -0.0870]],
  r: [[0.4310, 0.9420, 0.1560], [0.4380, 0.9450, 0.1760], [0.4500, 0.9470, 0.2050], [0.4700, 0.9360, 0.2620], [0.4900, 0.9120, 0.3300], [0.5080, 0.9020, 0.4000], [0.5210, 0.9280, 0.4600], [0.5230, 0.9820, 0.5040], [0.4900, 1.0360, 0.5210], [0.4400, 1.0660, 0.5195], [XV, VENT.y, 0.5180]],
  l: [[0.4310, 0.9400, -0.0900], [0.4410, 0.9460, -0.1180], [0.4500, 0.9500, -0.1560], [0.4700, 0.9600, -0.2120], [0.5040, 0.9790, -0.2900], [0.5270, 1.0120, -0.3600], [0.5210, 1.0330, -0.4180], [0.4830, 1.0640, -0.4550], [0.4320, 1.0735, -0.4850], [XV, VENT.y, -0.5180]],
  dr: [[hop[0], hop[1], Z + hop[2]], [0.4610, 0.6940, 0.1450], [0.4580, 0.7440, 0.1560], [0.4555, 0.7880, 0.1710], [0.4560, 0.8340, 0.1900], [0.4680, 0.8820, 0.2060], [0.4960, 0.9340, 0.2030], [0.5180, 0.9760, 0.1880], NECK.r],
  dl: [[hop[0], hop[1], Z - hop[2]], [0.4642, 0.6940, -0.0590], [0.4660, 0.7440, -0.0780], [0.4690, 0.7980, -0.1140], [0.4800, 0.8460, -0.1400], [0.4980, 0.8900, -0.1520], [0.5140, 0.9320, -0.1580], [0.5240, 0.9740, -0.1570], NECK.l],
  sr: [[0.5340, 1.0790, 0.2240], [0.5400, 1.0800, 0.2800], [0.5350, 1.0890, 0.3500], [0.5230, 1.1040, 0.4150], [0.5050, 1.1180, 0.4720], [0.4760, 1.1340, 0.5180], [0.4395, 1.1480, 0.5415]],
  sl: [[0.5340, 1.0770, -0.2100], [0.5400, 1.0780, -0.2800], [0.5350, 1.0870, -0.3500], [0.5230, 1.1020, -0.4100], [0.5050, 1.1170, -0.4600], [0.4760, 1.1340, -0.5120], [0.4395, 1.1480, -0.5415]],
};

export function buildDucts(ctx, EX) {
  const { rbox, cylX, cylZ, tube, add } = ctx, A = (part, geo, kind, o = {}) => add(part, geo, kind, { ex: 'ex' in o ? o.ex : EX[part], double: true, ...o }), E = 'calef_ductos';
  const st = (P, S) => S.map(([i, u, a, b, r, t, k]) => ({ p: P[i], u, a, b, r, t, k }));
  // ductos del centro: del hombro a la rejilla. Calzan sobre toda la boca, siguen en un fuelle de tres anillos y suben hasta el codo de arriba
  for (const [k, s] of [['cr', 1], ['cl', -1]]) {
    const P = PATH[k], n = [0, NV[1], NV[2] * s], X = [1, 0, 0];
    A(E, duct(st(P, [[0, X, 0.0194, 0.0375, 0.0040, n, [0.0155, s]], [1, X, 0.0205, 0.0365, 0.0050, n, [0.0105, s]], [2, X, 0.0212, 0.0350, 0.0060, n, [0.0050, s]]]), { rib: [[1, 2, 0.0063, 0.0026]] }), 'abs');
    A(E, duct(st(P, [[2, X, 0.0212, 0.0350, 0.0060, n, [0.0050, s]], [3, X, 0.0226, 0.0275, 0.0060], [4, X, 0.0230, 0.0228, 0.0060, [0, 1, 0]], [5, X, 0.0230, 0.0222, 0.0060, [0, 1, 0]], [6, [1, 0.12, 0], 0.0260, 0.0225, 0.0050, [-0.12, 1, 0]], [7, [0.72, 0.70, 0], 0.0330, 0.0232, 0.0040, [-0.70, 0.72, 0]], [8, [BAND.v[0], BAND.v[1], 0], 0.0385, 0.0236, 0.0030, [BAND.n[0], BAND.n[1], 0]]])), 'abs');
    const at = h => ({ p: P[0].map((v, i) => v + n[i] * h), u: X, a: 0.0208, b: 0.0390, r: 0.0044, t: n, k: [0.0155, s] }); A(E, duct([at(-0.0010), at(0.0050)], { seg: 1 }), 'dark');   // pestaña con que calza en la caja
  }
  { const up = [0, 1, 0], R = PATH.r, L = PATH.l;                                    // a la punta derecha: pasa por encima de la caja del foco
    A(E, duct(st(R, [[0, up, 0.0230, 0.0190, 0.0050, [0, 0.15, 1]], [1, up, 0.0235, 0.0190, 0.0060, [0, 0.15, 1]]])), 'abs');
    A(E, duct(st(R, [[1, up, 0.0250, 0.0205, 0.0080, [0, 0.12, 1]], [2, up, 0.0250, 0.0205, 0.0100], [3, up, 0.0250, 0.0230, 0.0160], [4, up, 0.0250, 0.0250, 0.0230], [5, null, 0.0250, 0.0250, 0.0230], [6, null, 0.0250, 0.0250, 0.0230]]), { rib: [[0, 5, 0.0085, 0.0028]] }), 'rubber');
    A(E, duct(st(R, [[6, [0, 0, 1], 0.0268, 0.0268, 0.0240], [7, [0, 0, 1], 0.0250, 0.0270, 0.0200], [8, [0, 0, 1], 0.0240, 0.0310, 0.0120], [9, [0, 0, 1], 0.0238, 0.0370, 0.0050], [10, [BAND.v[0], BAND.v[1], 0], 0.0385, 0.0236, 0.0030, [BAND.n[0], BAND.n[1], 0]]])), 'abs');
    A(E, duct(st(L, [[0, up, 0.0210, 0.0190, 0.0050, [0.1, 0.2, -1]], [1, up, 0.0215, 0.0190, 0.0060], [2, up, 0.0225, 0.0195, 0.0070]])), 'abs');   // a la punta izquierda: pasa bajo los relojes y sobre el servofreno
    A(E, duct(st(L, [[2, up, 0.0240, 0.0205, 0.0090], [3, up, 0.0235, 0.0220, 0.0160], [4, null, 0.0230, 0.0230, 0.0210], [5, null, 0.0230, 0.0230, 0.0210], [6, null, 0.0230, 0.0230, 0.0210]]), { rib: [[0, 4, 0.0085, 0.0028]] }), 'rubber');
    A(E, duct(st(L, [[6, up, 0.0248, 0.0248, 0.0220], [7, up, 0.0290, 0.0230, 0.0140], [8, up, 0.0365, 0.0222, 0.0060], [9, [BAND.v[0], BAND.v[1], 0], 0.0385, 0.0236, 0.0030, [BAND.n[0], BAND.n[1], 0]]])), 'abs'); }
  // desempañadores: el derecho es un ducto rígido; el izquierdo, el tubo blanco que sigue en una manguera beige
  { const n = s => [0, 0.8290, 0.5592 * s], X = [1, 0, 0];
    A(E, duct(st(PATH.dr, [[0, X, 0.0285, 0.0190, 0.0040, n(1)], [1, X, 0.0290, 0.0190, 0.0060], [2, X, 0.0280, 0.0190, 0.0070], [3, X, 0.0255, 0.0190, 0.0070], [4, X, 0.0230, 0.0190, 0.0070], [5, [1, -0.35, 0], 0.0220, 0.0200, 0.0070], [6, [1, -0.55, 0], 0.0210, 0.0215, 0.0060], [7, [1, -0.3, 0], 0.0200, 0.0220, 0.0055], [8, X, 0.0185, 0.0222, 0.0050, [0, 1, 0]]])), 'abs');
    A('calef_tubo', duct(st(PATH.dl, [[0, X, 0.0285, 0.0190, 0.0040, n(-1)], [1, X, 0.0272, 0.0190, 0.0060], [2, X, 0.0276, 0.0190, 0.0080], [3, X, 0.0272, 0.0200, 0.0100], [4, X, 0.0255, 0.0215, 0.0140], [5, X, 0.0240, 0.0230, 0.0190]])), 'white', { cut: 'xray' });
    A('calef_tubo', duct(st(PATH.dl, [[4, X, 0.0275, 0.0240, 0.0180], [5, X, 0.0265, 0.0255, 0.0230], [6, X, 0.0255, 0.0255, 0.0235], [7, X, 0.0240, 0.0250, 0.0220], [8, X, 0.0215, 0.0250, 0.0120, [0, 1, 0]]]), { rib: [[0, 4, 0.0080, 0.0026]] }), 'beige', { cut: 'xray' });
    for (const s of [1, -1]) A(s > 0 ? E : 'calef_tubo', duct([-0.0010, 0.0062].map(h => ({ p: [hop[0], hop[1] + n(s)[1] * h, Z + s * hop[2] + n(s)[2] * h], u: X, a: 0.0312, b: 0.0214, r: 0.0036, t: n(s) })), { seg: 1 }), s > 0 ? 'dark' : 'white', s > 0 ? {} : { cut: 'xray' }); }
  // boquillas: bajo cada ranura, un embudo con el cuello corrido hacia el centro
  for (const [[z0, z1], N, s] of [[DEFROST[1], NECK.r, 1], [DEFROST[0], NECK.l, -1]]) {
    const zi = s > 0 ? z0 : z1, ze = s > 0 ? z1 : z0, y1 = 1.1535, Q = [0, 0.05, 0.16, 0.32, 0.50, 0.68, 0.84, 1];   // de la ranura al cuello
    const R = Q.map(q => { const y = lerp(y1, N[1] + 0.0230, q), e = q ** 0.62, a = lerp(zi, N[2] - s * 0.0225, Math.min(1, q * 1.5)), b = lerp(ze, N[2] + s * 0.0225, e), w = lerp(0.0065, 0.0185, q * q * (3 - 2 * q)), P = fillet([[-1, -1], [1, -1], [1, 1], [-1, 1]], 0.16, 4);
      return P.map(([u, v]) => { const z = (a + b) / 2 + u * (b - a) / 2, [ex, ey] = defrostAt(z); return [lerp(ex, N[0], q * q * (3 - 2 * q)) + v * w, q ? y : ey - 0.0040, z]; }); });
    const lo = [N[1] + 0.0100, N[1] - 0.0040].map(y => R[R.length - 1].map(p => [p[0], y, p[2]])); A(E, smooth(loft([...R, ...lo], false), 0.7), 'abs');
    A(E, rbox(0.0110, 0.0022, 0.0160, 0.0008), 'abs', { p: [N[0] + 0.0020, 1.1490, zi - s * 0.0060] });
  }
  // y de cada una, el ramal a la salida del vidrio de la puerta: manguera corta y embudo aplastado
  for (const [k, s] of [['sr', 1], ['sl', -1]]) { const P = PATH[k], X = [1, 0, 0], q = V3([0.0630, 0.0109, 0]).normalize().toArray();
    A(E, duct(st(P, [[0, X, 0.0135, 0.0135, 0.0134], [1, X, 0.0135, 0.0135, 0.0134]])), 'abs');
    A(E, duct(st(P, [[1, X, 0.0150, 0.0150, 0.0148], [2, X, 0.0150, 0.0150, 0.0148], [3, X, 0.0150, 0.0150, 0.0148]]), { rib: [[0, 2, 0.0070, 0.0020]] }), 'rubber');
    A(E, duct(st(P, [[3, X, 0.0160, 0.0150, 0.0140], [4, [1, 0, 0.2 * s], 0.0190, 0.0135, 0.0110], [5, [1, 0.1, 0.3 * s], 0.0250, 0.0115, 0.0060], [6, q, 0.0300, 0.0100, 0.0030, [-0.17, 1, 0]]])), 'abs'); }
  // placa que tapa la espalda de cada salida
  for (const s of [1, -1]) A(E, rbox(0.0110, 0.0022, 0.0100, 0.0008), 'abs', { p: [0.4000, 1.1444, s * 0.5300] });
}

// ════════ CAJA DE ADMISIÓN: a la derecha de la caja. Toma aire de la cabina por una rejilla con esponja o de afuera por la pared de adelante ════════
export const INTAKE = { x: [0.5000, 0.5970], y: [0.7030, 0.8020], z: [0.1120, 0.2020], wall: [0.6480, 0.5930, 0.1600], ax: [0.7060, 0.1945] };   // cuerpo; placa de la pared; eje de la compuerta (y, z)
export const AIRV = { rec: 0, ext: 88 };                                          // giro de la compuerta: acostada tapa la entrada de afuera; parada, la rejilla
export function buildIntake(ctx, EX) {
  const { rbox, cylX, cylZ, tube, add, group } = ctx, root = ctx.world.root, E = 'calef_admision', A = (geo, kind, o = {}) => add(E, geo, kind, { ex: 'ex' in o ? o.ex : EX[E], double: true, ...o }), H = {}, { x: [x0, x1], y: [y0, y1], z: [z0, z1], wall } = INTAKE, G = Math.PI / 180;
  const rr = (cx, cy, a, b, r, k = 6) => { const P = []; for (const [sx, sy, g0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let j = 0; j <= k; j++) { const g = (g0 + 90 * j / k) * G, q = Math.min(r, a, b); P.push([cx + sx * (a - q) + q * Math.cos(g), cy + sy * (b - q) + q * Math.sin(g)]); } return P; };
  // aro contra la boca del ventilador, con su sello de esponja y la oreja de arriba
  const R = (r, z) => Array.from({ length: 44 }, (_, i) => { const a = i / 44 * Math.PI * 2; return [FX + r * Math.cos(a), FY + r * Math.sin(a), z]; }), zc = Z + W;
  A(loft([R(0.0500, zc + 0.0026), R(0.0565, zc + 0.0026), R(0.0565, zc + 0.0066), R(0.0500, zc + 0.0066), R(0.0500, zc + 0.0026)], false), 'foamD'); A(loft([R(0.0515, zc + 0.0068), R(0.0574, zc + 0.0068), R(0.0574, zc + 0.0086), R(0.0530, zc + 0.0086), R(0.0530, z0)], false), 'abs');
  A(rbox(0.0220, 0.0260, 0.0026, 0.0012), 'abs', { p: [FX, FY + 0.0690, zc + 0.0078] }); A(cylZ(0.0042, 0.0050, 6), 'steel', { p: [FX - 0.0050, FY + 0.0760, zc + 0.0110] });
  // codo del aro al cuerpo: del círculo, parado, al rectángulo, acostado
  // (los puntos de cada sección se reparten por ángulo: así la chapa pasa pareja de una forma a la otra, sin pliegues)
  const reparte = (c, P, n = 72) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, u = Math.cos(a), v = Math.sin(a); let m = 0; P.forEach((p, k) => { const q = P[(k + 1) % P.length], dx = q[0] - p[0], dy = q[1] - p[1], D = u * dy - v * dx; if (Math.abs(D) < 1e-12) return; const s = ((p[0] - c[0]) * dy - (p[1] - c[1]) * dx) / D, t = ((p[0] - c[0]) * v - (p[1] - c[1]) * u) / D; if (s > 0 && t > -1e-9 && t < 1 + 1e-9) m = Math.max(m, s); }); return [c[0] + u * m, c[1] + v * m]; });
  const dy = 0.0300, ya = y1 - dy, el = []; for (let i = 0; i <= 16; i++) { const t = i / 16, g = 90 * t * G, e = t * t * (3 - 2 * t), c = [lerp(FX, (x0 + x1) / 2, e), lerp(FY - ya, (z1 - z0) / 2, e)], P = rr(...c, lerp(0.0530, (x1 - x0) / 2, e), lerp(0.0530, (z1 - z0) / 2, e), lerp(0.0530, 0.0100, e)); el.push(reparte(c, P).map(([x, q]) => [x, ya + q * Math.cos(g) + t * dy, z0 + q * Math.sin(g)])); }
  // cuerpo y, abajo, el ducto que dobla hacia la placa de la pared
  const bx = (x0 + x1) / 2, bz = (z0 + z1) / 2, ha = (x1 - x0) / 2, hb = (z1 - z0) / 2, body = [y1 - 0.0100, y0].map(y => rr(bx, bz, ha, hb, 0.0100).map(([x, z]) => [x, y, z]));
  A(smooth(loft(el, false), 0.6), 'abs', { cut: 'xray' });
  { const M = new Soup(), at = (P, y) => P.map(([x, z]) => [x, y, z]), P = rr(bx, bz, ha, hb, 0.0100), n = P.length; const g0 = [x0 + 0.0040, x1 - 0.0040, y0 + 0.0040, y1 - 0.0050];          // tres costados cerrados; el de la derecha lleva la ventana de la rejilla
    for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; if (Math.abs(a[1] - z1) < 1e-6 && Math.abs(b[1] - z1) < 1e-6 && Math.abs(a[0] - b[0]) > 0.02) { const [xa, xb] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])]; M.face((x, y) => [x, y, z1], [[xa, y0], [xb, y0], [xb, y1], [xa, y1]], [fillet([[g0[0] + 0.006, g0[2]], [g0[1] - 0.006, g0[2]], [g0[1] - 0.006, g0[3]], [g0[0] + 0.006, g0[3]]], 0.0040, 3)]); } else M.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]); }
    A(M.geo(0.5), 'abs', { cut: 'xray' }); }
  { const L = [], c = [0.6100, 0.6820]; for (let i = 0; i <= 9; i++) { const t = i / 9, g = 90 * t * G, e = t * t * (3 - 2 * t), P = rr(lerp(c[0] - bx, c[1] - wall[1], e), lerp(bz, wall[2], e), lerp(ha, 0.0440, e), lerp(hb, 0.0460, e), 0.0090); L.push(P.map(([q, z]) => [c[0] - q * Math.cos(g) + t * (wall[0] - c[0]), c[1] - q * Math.sin(g) + (1 - t) * (y0 - c[1]), z])); } A(smooth(loft(L, false), 0.7), 'abs', { cut: 'xray' });
    // placa contra la pared, con sus cuatro pernos
    const S = [[-0.0540, -0.0530], [0.0540, -0.0530], [0.0540, 0.0500], [-0.0540, 0.0500]], sh = new THREE.Shape(fillet(S, 0.0080, 4).map(p => new THREE.Vector2(...p))); sh.holes.push(new THREE.Path(rr(0, 0, 0.0440, 0.0420, 0.0090).map(p => new THREE.Vector2(...p)))); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.0022, bevelEnabled: false }); g.rotateY(Math.PI / 2); A(g, 'abs', { p: [wall[0], wall[1], wall[2]] });
    for (const [a, b] of [[-0.0485, -0.0475], [0.0485, -0.0475], [0.0485, 0.0445], [-0.0485, 0.0445]]) { A(cylX(0.0042, 0.0034, 6), 'steel', { p: [wall[0] - 0.0018, wall[1] + b, wall[2] + a] }); A(cylX(0.0062, 0.0008, 16), 'steel', { p: [wall[0] - 0.0002, wall[1] + b, wall[2] + a] }); } }
  // rejilla cuadrada de la derecha, con la esponja detrás
  A(rbox(x1 - x0 - 0.0220, y1 - y0 - 0.0100, 0.0050, 0.0015), 'foam', { p: [bx, (y0 + y1) / 2, z1 - 0.0042] }); for (let k = 0; k <= 8; k++) A(rbox(0.0020, y1 - y0 - 0.0060, 0.0050, 0.0006), 'dark', { p: [lerp(x0 + 0.0110, x1 - 0.0110, k / 8), (y0 + y1) / 2, z1 + 0.0010] }); for (let k = 0; k <= 8; k++) A(rbox(x1 - x0 - 0.0200, 0.0020, 0.0050, 0.0006), 'dark', { p: [bx, lerp(y0 + 0.0040, y1 - 0.0050, k / 8), z1 + 0.0010] });
  // compuerta: su eje corre a lo largo, al pie de la rejilla, y asoma atrás con una manivela corta
  const [ay, az] = INTAKE.ax, fl = group(E, root, [bx, ay, az], EX[E]); H.flap = fl; const B = (geo, kind, o = {}) => A(geo, kind, { parent: fl, ex: null, ...o });
  B(rbox(x1 - x0 - 0.0060, 0.0016, 0.0780, 0.0006), 'steel', { p: [0, 0, -0.0390] }); for (const k of [-1, 1]) B(rbox(x1 - x0 - 0.0090, 0.0022, 0.0760, 0.0008), 'foamD', { p: [0, k * 0.0019, -0.0395] }); B(cylX(0.0030, x1 - x0 + 0.0140, 14), 'steel', { p: [-0.0040, 0, 0] });
  const Y = -0.0110, ZA = -0.0114, xa = x0 - 0.0112;                               // manivela: al tirar el alambre hacia arriba, la compuerta se para
  B(rbox(0.0026, 0.0230, 0.0074, 0.0012), 'zinc', { p: [x0 - bx - 0.0060, Y / 2, ZA / 2], r: [Math.atan2(ZA, Y), 0, 0] }); B(cylX(0.0018, 0.0080, 10), 'steel', { p: [x0 - bx - 0.0095, Y, ZA] });
  H.guide = [xa, 0.8000, az + ZA]; A(rbox(0.0110, 0.0110, 0.0090, 0.0014), 'dark', { p: [x0 - 0.0085, 0.8000, az + ZA] });                                              // guía del alambre, en la cara de atrás
  H.set = g => { fl.rotation.x = g * G; const c = Math.cos(g * G), k = Math.sin(g * G); H.eye = [xa, ay + Y * c - ZA * k, az + Y * k + ZA * c]; };                    // punta de la manivela
  return H;
}
