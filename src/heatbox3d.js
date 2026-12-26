// Caja de la calefacción (lámina 109 del catálogo, hojas 7-3 a 7-6 del manual y fotos de un furgón gemelo): dos mitades de plástico negro unidas
// al medio con grapas. Arriba va el ventilador de jaula en su caracol; al medio, acostado en una bandeja, el radiador; abajo, la cámara que reparte
// a los pies y al parabrisas. Dos compuertas eligen el camino del aire y las mueve una sola palanca del costado izquierdo, tirada por una piola:
// cada brazo de la palanca lleva un buje dentro de una ranura de la caja, y la forma de la ranura decide cuándo se mueve cada compuerta.
// La forma de las ranuras, el largo de la varilla y el de las manivelas están leídos del dibujo del manual (±3 mm) y calzan entre sí.
import * as THREE from 'three';
import { smooth, loft } from './frame3d.js';
import { Soup } from './dash3d.js';
import { inset } from './inner3d.js';
import { fillet } from './shift3d.js';

const G = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t;
export const BX = { z: 0.0435, w: 0.0605, F: [0.4990, 0.8290], P: [0.5180, 0.6910], D4: [0.4310, 0.7110], D5: [0.5300, 0.6225], pipe: [0.0095, 0.0775], xp: 0.5725 };   // centro y medio ancho; ejes: ventilador, palanca y compuertas de arriba y de abajo; tubos del radiador
const Z = BX.z, W = BX.w, [FX, FY] = BX.F, ZL = Z - W;

// ════════ la leva: giro de la palanca en grados → bujes, manivelas y compuertas ════════
export const LEVA = { cara: 0, bi: 20.5, pies: 38.2, vidrio: 52 };                 // dónde queda la palanca en cada modo
const L6 = 0.0730, C4 = 0.0215, L5 = 0.0270, C5 = 0.0166, A0 = 63.4, B0 = -71;    // varilla y manivela de arriba, alambre y manivela de abajo; ángulo de cada brazo con la palanca en Cara, desde atrás hacia arriba
const R1 = [37.6, 36.1, 34.5, 32.9, 31.7, 31.2, 31.3, 31.7, 32.0, 32.5, 32.9, 33.5, 34.1, 34.7, 35.4, 36.2, 37.1, 38.1, 39.0, 39.3, 38.9, 38.5, 38.2, 37.9, 37.7, 37.6, 37.5, 37.5, 37.6, 37.8, 38.0];   // radio de la ranura de arriba, en mm, cada 2° desde −4°
const R3 = [38.9, 38.9, 38.9, 38.9, 39.0, 39.0, 39.1, 39.2, 39.4, 39.6, 39.9, 40.3, 40.6, 41.0, 41.4, 41.8, 42.2, 42.7, 43.1, 43.6, 44.1, 44.6, 45.2, 45.8, 46.3, 46.9, 47.4, 47.9, 48.4, 48.9, 49.2];   // y de la de abajo
const tab = (T, s) => { const q = Math.max(0, Math.min(T.length - 1.001, (s + 4) / 2)), i = Math.floor(q); return lerp(T[i], T[i + 1], q - i) / 1000; };
const pin = (T, a, s) => [BX.P[0] - tab(T, s) * Math.cos((a - s) * G), BX.P[1] + tab(T, s) * Math.sin((a - s) * G)];
const meet = (p, l, q, c) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]), k = (c * c - l * l + d * d) / (2 * d), h = Math.sqrt(Math.max(0, c * c - k * k)), e = [(p[0] - q[0]) / d, (p[1] - q[1]) / d]; return [q[0] + e[0] * k - e[1] * h, q[1] + e[1] * k + e[0] * h]; };   // punta de la manivela
export const buje = { a: s => pin(R1, A0, s), b: s => pin(R3, B0, s) };             // por dónde corre cada buje dentro de su ranura
const deg = (q, c) => Math.atan2(q[1] - c[1], c[0] - q[0]) / G;                     // ángulo de la manivela, desde atrás hacia arriba
export function leva(s) {
  const a = pin(R1, A0, s), b = pin(R3, B0, s), q4 = meet(a, L6, BX.D4, C4), q5 = meet(b, L5, BX.D5, C5);
  return { a, b, q4, q5, up: 88.4 - deg(q4, BX.D4), open: 57.9 - deg(q5, BX.D5) };      // up: cuánto está levantada la de arriba (0 a 66°); open: cuánto cuelga la de abajo (0 a 53°)
}

// ════════ caracol ════════
const AT = 238.6;                                                                 // la lengüeta, donde empieza
export const spiral = (a, k = 0) => { const r = (a >= 0 ? 0.066 + 0.022 * (AT - a) / AT : 0.088 - 0.024 * a / 65) + k; return [FX + r * Math.cos(a * G), FY + r * Math.sin(a * G)]; };
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
const ring = (c, r, n = 40) => range(0, 360, n).slice(0, n).map(t => [c[0] + r * Math.cos(t * G), c[1] + r * Math.sin(t * G)]);
const REAR = [[0.4176, 0.6920], [0.4080, 0.7400], [0.4025, 0.7840], [0.3995, 0.8280], [0.3990, 0.8365]];   // pared de atrás, sobre la bandeja
const xRear = y => { const i = Math.max(0, REAR.findIndex((p, k) => k < REAR.length - 1 && y <= REAR[k + 1][1])), [a, b] = [REAR[i], REAR[i + 1]]; return lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])); };
const YS = 0.7840, YT = 0.8280, YR = 0.8365, HT = 0.0200, HB = 0.0855;             // hombros: alto donde empiezan, donde terminan y del techo; a qué distancia del medio van arriba y abajo
const flare = y => 0.0630 + 0.0225 * Math.max(0, (y - 0.7000) / 0.0840) ** 1.5;   // el costado de la subida se abre hacia afuera, hasta el hombro
export const shoulder = y => HB - (y - YS) / (YT - YS) * (HB - HT), NV = [0, (HB - HT) / Math.hypot(HB - HT, YT - YS), (YT - YS) / Math.hypot(HB - HT, YT - YS)];   // y hacia dónde mira la boca
const LOW = [[0.4200, 0.6510], [0.4310, 0.6150], [0.4430, 0.5740], [0.4600, 0.5540], [0.4790, 0.5125], [0.5000, 0.5125], [0.5230, 0.5560], [0.5345, 0.5900], [0.5440, 0.6510]];   // cámara de abajo, de costado
export const VENTO = [[0.4065, 0.7880], [0.4405, 0.7880], [0.4240, 0.8240], [0.4035, 0.8240]];      // bocas de los hombros, donde calzan los ductos del centro
export const DEFO = { x: [0.4330, 0.4910], a: [0.0700, 0.6690], b: [0.1070, 0.6440] };              // bocas de los costados, donde calzan los del desempañador: de la orilla de adentro a la de afuera
// contorno de la caja, por la junta de las dos mitades
export const PERFIL = [[0.4790, 0.5125], [0.4600, 0.5540], [0.4430, 0.5740], [0.4310, 0.6150], [0.4205, 0.6460], [0.4176, 0.6560], [0.4176, 0.6920], [0.4080, 0.7400], [0.4025, 0.7840], [0.3990, 0.8365], [0.4275, 0.8370], ...range(173, -65, 40).map(a => spiral(a)), [0.5450, 0.6920], [0.5445, 0.6500], [0.5345, 0.5900], [0.5230, 0.5560], [0.5000, 0.5125]];
// punto del contorno más cercano a uno de afuera, y hacia dónde mira ahí
const borde = q => { let m = [1e9]; PERFIL.forEach((a, i) => { const b = PERFIL[(i + 1) % PERFIL.length], d = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * d[0] + (q[1] - a[1]) * d[1]) / (d[0] * d[0] + d[1] * d[1] || 1))), p = [a[0] + d[0] * t, a[1] + d[1] * t], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < m[0]) m = [l, p]; }); return [...m[1], Math.atan2(q[1] - m[1][1], q[0] - m[1][0])]; };
// ranura con el canto parado a lo largo de una línea
const groove = (M, F, C, r, t, h) => {
  const n = C.length, dir = i => { const a = C[Math.max(0, i - 1)], b = C[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const loop = k => { const P = []; for (let i = 0; i < n; i++) { const [x, y] = dir(i); P.push([C[i][0] - y * k, C[i][1] + x * k]); } const e = dir(n - 1), a1 = Math.atan2(e[0], -e[1]); for (let j = 1; j < 8; j++) { const a = a1 - Math.PI * j / 8; P.push([C[n - 1][0] + k * Math.cos(a), C[n - 1][1] + k * Math.sin(a)]); }
    for (let i = n - 1; i >= 0; i--) { const [x, y] = dir(i); P.push([C[i][0] + y * k, C[i][1] - x * k]); } const f = dir(0), a0 = Math.atan2(-f[0], f[1]); for (let j = 1; j < 8; j++) { const a = a0 - Math.PI * j / 8; P.push([C[0][0] + k * Math.cos(a), C[0][1] + k * Math.sin(a)]); } return P; };
  const at = (k, d) => loop(k).map(([x, y]) => F(x, y, d)); M.rings([at(r + t, 0), at(r + t, h - 0.0005), at(r + t - 0.0005, h), at(r + 0.0004, h), at(r, h - 0.0004), at(r, 0)]); return loop(r);
};
// placa recortada de espesor t, en el plano de la caja
const plate = (P, t, holes = []) => { const s = new THREE.Shape(P.map(p => new THREE.Vector2(...p))); for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(...p)))); const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 8 }); g.translate(0, 0, -t / 2); return g; };
const slot = (c, a, l, r) => { const u = [Math.cos(a), Math.sin(a)], P = []; for (const [k, t0] of [[l / 2, a - Math.PI / 2], [-l / 2, a + Math.PI / 2]]) for (let j = 0; j <= 7; j++) { const t = t0 + Math.PI * j / 7; P.push([c[0] + u[0] * k + r * Math.cos(t), c[1] + u[1] * k + r * Math.sin(t)]); } return P; };

// palanca de plancha con tres brazos, vista de costado y con el eje en el origen: el de arriba y el de abajo llevan un ojo alargado para el buje; el de
// adelante, el pasador de la piola (STUD)
const thDe = a => Math.atan2(Math.sin(a * G), -Math.cos(a * G));                   // de atrás-arriba al dibujo de la caja
export const STUD = [-Math.cos(224.7 * G) * 0.0275, Math.sin(224.7 * G) * 0.0275];
export const PALANCA = (() => {
  const S3 = [[224.7, 0.0320, 0.0120], [A0, 0.0290, 0.0165], [B0, 0.0300, 0.0145]].map(([a, l, w]) => ({ t: thDe(a), l, w })).sort((p, q) => p.t - q.t), star = [];
  S3.forEach((q, i) => { const n = S3[(i + 1) % 3], u = [Math.cos(q.t), Math.sin(q.t)], v = [-u[1], u[0]], u2 = [Math.cos(n.t), Math.sin(n.t)], v2 = [-u2[1], u2[0]]; star.push([u[0] * q.l - v[0] * q.w / 2, u[1] * q.l - v[1] * q.w / 2], [u[0] * q.l + v[0] * q.w / 2, u[1] * q.l + v[1] * q.w / 2]);
    const c = u[0] * u2[1] - u[1] * u2[0], p = [v[0] * q.w / 2, v[1] * q.w / 2], r = [-v2[0] * n.w / 2, -v2[1] * n.w / 2], k = ((r[0] - p[0]) * u2[1] - (r[1] - p[1]) * u2[0]) / c; star.push([p[0] + u[0] * k, p[1] + u[1] * k]); });
  const ojos = [[A0, 0.0245, 0.0445, 0.0165], [B0, 0.0325, 0.0545, 0.0145]].map(([a, r0, r1, w]) => { const t = thDe(a), u = [Math.cos(t), Math.sin(t)], v = [-u[1], u[0]], q = (r, k) => [u[0] * r + v[0] * k, u[1] * r + v[1] * k];
    return { t, u, r0, w, borde: fillet([q(r0, -w / 2), q(r1, -w / 2), q(r1, w / 2), q(r0, w / 2)], [0.0010, 0.0060, 0.0060, 0.0010], 5), hoyo: slot([u[0] * (r0 + r1 + 0.0010) / 2, u[1] * (r0 + r1 + 0.0010) / 2], t, (r1 - r0) * 0.52, 0.0036) }; });
  return { star: fillet(star, 0.0045, 4), ojos };
})();

// EX: hacia dónde se separa cada pieza en el despiece. Devuelve lo que se mueve
export function buildBox(ctx, EX) {
  const { V, rbox, cylX, cylY, cylZ, tube, helix, add, group } = ctx, root = ctx.world.root;
  const A = (part, geo, kind, o = {}) => add(part, geo, kind, { ex: 'ex' in o ? o.ex : EX[part], ...o });
  const CASE = { cut: 'case', double: true }, H = {};

  // ════════ LAS DOS MITADES ════════
  for (const s of [-1, 1]) {
    const M = new Soup(), DK = new Soup(), ex = s < 0 ? EX.izq : EX.der, out = (u, v, d) => [u, v, Z + s * (W + d)], zz = d => Z + s * d;   // d: distancia al medio
    const put = (geo, kind, o = {}) => A('calefactor', geo, kind, { ex, ...o });
    // costado y pared que lo rodea, con el canto redondeado
    const SP = range(AT, -65, 60).map(a => spiral(a)), PAD = [[0.4140, 0.6920], [0.4250, 0.7040], [0.4430, 0.7190], [0.4865, 0.7440], [0.4720, 0.7600]], S0 = range(222.2, -65, 58).map(a => spiral(a)), side = [[0.5450, 0.6875], [0.4180, 0.6875], ...PAD, ...S0], rO = s < 0 ? 0.0525 : 0.0500, RC = 0.0045;
    const roll = P => { const at = (i, d) => inset(P, i).map(([x, y]) => [x, y, zz(d)]); M.rings([at(0, W - RC), at(RC * 0.29, W - RC * 0.29), at(RC, W)]); return inset(P, RC); };
    const RES = fillet([[0.5150, 0.7150], [0.5360, 0.7150], [0.5360, 0.7470], [0.5150, 0.7470]], 0.0020, 2);
    M.face((u, v) => [u, v, zz(W)], roll(side), [ring(BX.F, rO), ...(s < 0 ? [RES] : [])]);
    M.grid(SP.map(([x, y]) => [0, 0.020, 0.040, W - RC].map(d => [x, y, zz(d)])));
    M.grid([SP[SP.length - 1], [0.5450, 0.6920]].map(([x, y]) => [0, W - RC].map(d => [x, y, zz(d)])));
    // boca del ventilador: labio y, por fuera, el resalte del caracol
    { const L = (r, d) => ring(BX.F, r).map(([x, y]) => [x, y, zz(W + d)]); M.rings([L(rO + 0.0046, 0), L(rO + 0.0042, 0.0020), L(rO + 0.0012, 0.0020), L(rO, 0.0014), L(rO, -0.0060)]); }
    if (s < 0) { const C = range(166, 84, 14).map(a => [FX + 0.0735 * Math.cos(a * G), FY + 0.0735 * Math.sin(a * G)]); groove(M, out, C, 0.0028, 0.0014, 0.0022); }
    // subida de atrás: su costado se abre hacia afuera desde un quiebre en diagonal; arriba, el hombro con su boca, y el techo
    { const Y = range(0.6920, YS, 8), wall = q => q.map(([x, y]) => [zz(W - RC), zz(flare(y))].map(z => [x, y, z])), up = range(AT, 176, 40).map(a => spiral(a)).filter(p => p[1] > YS && p[1] < YT);
      M.grid(Y.map(y => [0, flare(y) - 0.0030, flare(y)].map((d, i) => [xRear(y) + (i === 2 ? 0.0030 : 0), y, zz(d)]))); M.grid(wall([[0.4176, 0.6920], ...PAD.slice(1), [0.4600, 0.7702], [0.4440, YS]]));
      const FP = [[xRear(0.6920) + 0.0030, 0.6920], ...PAD.slice(1), [0.4600, 0.7702], [0.4440, YS], ...range(YS, 0.7000, 5).map(y => [xRear(y) + 0.0030, y])]; for (const t of THREE.ShapeUtils.triangulateShape(FP.map(p => new THREE.Vector2(...p)), [])) M.tri(...t.map(i => [FP[i][0], FP[i][1], zz(flare(FP[i][1]))]));
      M.face((d, y) => [xRear(y), y, zz(d)], [[0, YS], [HB - 0.0020, YS], [HT, YT], [HT, YR], [0, YR]]);
      const VO = fillet(VENTO, 0.0030, 3), PS = [[0.4025, YS], [0.4440, YS], ...up, [0.4278, YT], [0.3995, YT]]; M.face((x, y) => [x, y, zz(shoulder(y))], PS, [VO]); M.grid([[0.4440, YS], ...up].filter(p => shoulder(p[1]) > W - RC).map(([x, y]) => [zz(W - RC), zz(shoulder(y))].map(z => [x, y, z])));
      const at = (k, h) => inset(VO, -k).map(([x, y]) => [x, y + NV[1] * h, zz(shoulder(y)) + s * NV[2] * h]); M.rings([at(0.0030, 0), at(0.0030, 0.0036), at(0, 0.0036), at(0, -0.0020)]);
      M.grid([YT, YR].map(y => [[xRear(y), y, zz(HT)], [0.4278, y, zz(HT)]])); M.grid([0, HT].map(d => [[0.3990, YR, zz(d)], [0.4282, YR, zz(d)]])); }
    put(tube([0.6925, 0.7150, 0.7400, 0.7620, YS].map(y => [xRear(y) - 0.0002, y, zz(0.0600)]), 0.0011, false, 16, 6), 'abs', CASE);                         // canto que separa la pared de atrás del costado abierto
    // bandeja del radiador: sobresale hacia atrás y un poco en las esquinas; por delante sigue al ras del costado
    const half = (y, x0, h, r, w) => { const xm = Math.max(x0, 0.4176), P = [[xm, y, zz(0)], [xm, y, zz(0.0036)], [x0 + 0.0020, y, zz(0.0042)], [x0, y, zz(0.0070)], [x0, y, zz(h - r)]]; for (let j = 1; j <= 5; j++) { const t = (180 - 90 * j / 5) * G; P.push([x0 + r + r * Math.cos(t), y, zz(h - r + r * Math.sin(t))]); } P.push([0.4360, y, zz(h)], [0.4420, y, zz(lerp(h, w, 0.75))], [0.4460, y, zz(w)], [0.4900, y, zz(w)], [0.5450 - RC, y, zz(w)], [0.5450 - RC * 0.29, y, zz(w - RC * 0.29)], [0.5450, y, zz(w - RC)], [0.5450, y, zz(0)]); return P; };
    M.grid([[0.6926, 0.4186, W, 0.0045, W], [0.6892, 0.4118, 0.0640, 0.0065, W], [0.6865, 0.4100, 0.0655, 0.0075, W], [0.6535, 0.4100, 0.0655, 0.0075, W], [0.6503, 0.4118, 0.0640, 0.0065, W], [0.6465, 0.4200, 0.0603, 0.0045, 0.0603]].map(q => half(...q)));
    // cámara de abajo: costado con la salida a los pies, y la pared con la otra salida, hacia la cabina
    const LW = 0.0603, FT = fillet([[0.4760, 0.5530], [0.5160, 0.5530], [0.4980, 0.5185], [0.4825, 0.5185]], 0.0020, 2), DI = fillet([[0.4370, 0.6250], [0.4880, 0.6250], [0.4880, 0.6430], [0.4370, 0.6430]], 0.0020, 2);
    { const at = (i, d) => inset(LOW, i).map(([x, y]) => [x, y, zz(d)]); M.rings([at(0, LW - RC), at(RC * 0.29, LW - RC * 0.29), at(RC, LW)]); M.face((u, v) => [u, v, zz(LW)], inset(LOW, RC), [FT, DI]); }
    for (let i = 0; i + 1 < LOW.length; i++) { const [a, b] = [LOW[i], LOW[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), F = (d, q) => [lerp(a[0], b[0], q / l), lerp(a[1], b[1], q / l), zz(d)]; M.face(F, [[0, 0], [LW - RC, 0], [LW - RC, l], [0, l]], i === 1 ? [fillet([[0.0190, 0.0060], [0.0440, 0.0060], [0.0440, 0.0300], [0.0190, 0.0300]], 0.0020, 2)] : []); }
    for (let k = 0; k < 4; k++) put(rbox(0.0380 - k * 0.0062, 0.0014, 0.0060, 0.0005), 'abs', { p: [0.4958 - k * 0.0012, 0.5480 - k * 0.0076, zz(LW - 0.0020)], r: [s * 0.5, 0, 0], ...CASE });   // láminas de la salida a los pies
    // boca del desempañador: tolva que sale del costado y mira hacia arriba y afuera
    const [x0, x1] = DEFO.x, HP = [[0.0590, 0.6000], [0.0800, 0.6000], [0.0950, 0.6035], [0.1035, 0.6125], [0.1080, 0.6270], [0.1085, 0.6430]], IN = [[0.0690, 0.6695], [0.0655, 0.6620], [0.0595, 0.6465]];
    M.grid([x0, x0 + 0.0010, x1 - 0.0010, x1].map((x, i) => HP.map(([d, y]) => [x, y, zz(d)]))); for (const x of [x0, x1]) M.face((d, y) => [x, y, zz(d)], [...HP, ...IN]); M.grid([x0, x1].map(x => IN.map(([d, y]) => [x, y, zz(d)])));
    { const q = (x, t, h) => { const [a, b] = [DEFO.a, DEFO.b], n = [b[1] - a[1], a[0] - b[0]], l = Math.hypot(...n); return [x, lerp(a[1], b[1], t) + (-n[1] / l) * h, zz(lerp(a[0], b[0], t) + (-n[0] / l) * h)]; }, R = (k, h) => fillet([[x0 - k, -0.03 - k * 22], [x1 + k, -0.03 - k * 22], [x1 + k, 1.03 + k * 22], [x0 - k, 1.03 + k * 22]], 0.0020, 3).map(([x, t]) => q(x, t, h)); M.rings([R(0.0028, -0.0030), R(0.0028, 0.0022), R(-0.0008, 0.0022), R(-0.0008, -0.0060)]); }
    // salida a los pies del costado: boquilla corta bajo la tolva, que mira hacia afuera y abajo
    { const Q = (d, k) => fillet([[0.4470 - k, 0.5730 - k], [0.4800 + k, 0.5730 - k], [0.4800 + k, 0.5980 + k], [0.4470 - k, 0.5980 + k]], 0.0030, 3).map(([x, y]) => [x, y - (d - 0.0590) * 0.10, zz(d + (y - 0.5730) * 0.35)]); M.rings([Q(0.0590, 0), Q(0.0880, 0.0010), Q(0.0880, 0.0030), Q(0.0905, 0.0030), Q(0.0905, 0.0008), Q(0.0700, 0)]); const w = new Soup(), B = Q(0.0700, 0), c = [0.4635, 0.5845, zz(0.0720)]; B.forEach((q, i) => w.tri(c, q, B[(i + 1) % B.length])); put(w.geo(), 'rubber', CASE); }
    // repisas de adentro, donde asientan las compuertas
    M.face((x, d) => [x, 0.7072, zz(d)], [[0.4985, 0], [0.5445, 0], [0.5445, W - 0.0010], [0.4985, W - 0.0010]]); M.face((x, d) => [x, 0.6190, zz(d)], [[0.4300, 0], [0.4765, 0], [0.4765, LW - 0.0010], [0.4300, LW - 0.0010]]);
    put(M.geo(0.5), 'abs', CASE);
    // junta del medio: pestaña que corre por todo el contorno
    { const O = inset(PERFIL, -0.0034), I = inset(PERFIL, 0.0002), R = PERFIL.map((_, i) => [[...I[i], zz(0.0003)], [...O[i], zz(0.0003)], [...O[i], zz(0.0038)], [...I[i], zz(0.0044)]]); put(loft([...R, R[0]], false), 'dark', { cut: 'case' }); }
    // cinco grapas de acero abrochan las mitades: tres a la vista en la lámina, por atrás, y dos adelante. Arriba, el brazo con su ranura para el perno
    if (s > 0) for (const q of [[0.4500, 0.9020], [0.3950, 0.7400], [0.4150, 0.6240], [0.6000, 0.8240], [0.5650, 0.6600]]) { const [x, y, a] = borde(q); put(rbox(0.0040, 0.0125, 0.0190, 0.0012), 'steel', { p: [x + 0.0030 * Math.cos(a), y + 0.0030 * Math.sin(a), Z], r: [0, 0, a], ex: EX.der }); }
    { const b = [[-0.0110, 0], [0.0110, 0], [0.0085, 0.0420], [0.0085, 0.0500], [-0.0085, 0.0500], [-0.0085, 0.0420]].map(([d, y]) => [d + 0.0150, y]), g = plate(b, 0.0026); g.rotateY(Math.PI / 2); put(g, 'abs', { p: [0.5160, 0.9060, s < 0 ? Z : Z + 0.0300], ...CASE }); put(rbox(0.0140, 0.0026, 0.0200, 0.0010), 'abs', { p: [0.5225, 0.9560, zz(0.0150)], ...CASE }); put(rbox(0.0060, 0.0400, 0.0024, 0.0008), 'abs', { p: [0.5195, 0.9300, zz(0.0150)], ...CASE }); }
    // tapón de los ejes de las compuertas, en el costado derecho
    if (s > 0) for (const [c, r] of [[BX.D4, 0.0062], [BX.D5, 0.0055]]) put(cylZ(r, c === BX.D4 ? 0.0180 : 0.0050, 16), 'abs', { p: [...c, zz(W + (c === BX.D4 ? 0.0100 : 0.0040))] });

    // ════════ costado izquierdo: ranuras de la leva, tetón de la palanca y nervios ════════
    if (s < 0) {
      const K = new Soup(), run = (T, a, s0, s1) => range(s0, s1, 26).map(q => pin(T, a, q)), F = (u, v, d) => out(u, v, d);
      for (const C of [run(R1, A0, -2, 56), run(R3, B0, -2, 55)]) { const I = groove(K, F, C, 0.0036, 0.0018, 0.0036), w = new Soup(); w.face((u, v) => out(u, v, 0.0004), I); put(w.geo(), 'rubber', CASE); }
      const rib = (a, b, w, h) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.atan2(b[1] - a[1], b[0] - a[0]); put(rbox(l, w, h * 2, Math.min(w, h) * 0.45), 'abs', { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, zz(W)], r: [0, 0, t], ...CASE }); };
      rib([0.4816, 0.7327], [0.4680, 0.7112], 0.0040, 0.0040); rib([0.5080, 0.6925], [0.4400, 0.7080], 0.0018, 0.0020); rib([0.5180, 0.6820], [0.5270, 0.6640], 0.0018, 0.0020);
      put(K.geo(0.5), 'abs', CASE); put(cylZ(0.0078, 0.0044, 24), 'abs', { p: [...BX.P, zz(W + 0.0022)], ...CASE }); put(cylZ(0.0048, 0.0100, 18), 'abs', { p: [...BX.P, zz(W + 0.0050)], ...CASE });
      for (const c of [BX.D4, BX.D5]) put(cylZ(0.0066, c === BX.D4 ? 0.0090 : 0.0060, 18), 'abs', { p: [...c, zz(W + (c === BX.D4 ? 0.0040 : 0.0030))], ...CASE });
    }
  }

  // ════════ VENTILADOR: motor al costado izquierdo, con su plancha de tres tornillos, y rotor de jaula adentro del caracol ════════
  { const MT = (geo, kind, o = {}) => A('calef_ventilador', geo, kind, { cut: 'case', ...o }), OR = [[83, 0.0622], [221, 0.0590], [323, 0.0622]], EA = OR.map(([a, r]) => [r * Math.cos(a * G), r * Math.sin(a * G)]), out = []; OR.forEach(([a, R], i) => { const b = OR[(i + 1) % 3][0] + (i === 2 ? 360 : 0); for (const [t, r] of [[a - 25, 0.0545], [a - 8, R + 0.0072], [a + 8, R + 0.0072], [a + 25, 0.0545], [(a + b) / 2 - 12, 0.0535], [(a + b) / 2 + 12, 0.0535]]) out.push([r * Math.cos(t * G), r * Math.sin(t * G)]); });
    const zf = ZL - 0.0042; MT( plate(fillet(out, 0.0060, 3), 0.0016), 'plated', { p: [FX, FY, zf] }); MT( plate(fillet(out, 0.0060, 3), 0.0016, [ring([0, 0], 0.0500)]), 'rubber', { p: [FX, FY, zf + 0.0017] });
    for (const [x, y] of EA) { MT( cylZ(0.0046, 0.0030, 6), 'steel', { p: [FX + x, FY + y, zf - 0.0022] }); MT( cylZ(0.0062, 0.0010, 16), 'steel', { p: [FX + x, FY + y, zf - 0.0011] }); }
    const prof = [[0.0440, 0], [0.0425, -0.0030], [0.0388, -0.0050], [0.0380, -0.0080], [0.0380, -0.0430], [0.0370, -0.0480], [0.0340, -0.0515], [0.0290, -0.0530], [0.0120, -0.0530], [0.0112, -0.0560], [0.0095, -0.0580], [0, -0.0585]].map(([r, z]) => new THREE.Vector2(r, z)), can = new THREE.LatheGeometry(prof, 36); can.rotateX(Math.PI / 2);
    MT( can, 'dark', { p: [FX, FY, zf], double: true }); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; MT( rbox(0.0070, 0.0042, 0.0014, 0.0005), 'rubber', { p: [FX + 0.0275 * Math.cos(a), FY + 0.0275 * Math.sin(a), zf - 0.0527], r: [0, 0, a] }); MT( rbox(0.0012, 0.0048, 0.0070, 0.0004), 'rubber', { p: [FX + 0.0378 * Math.cos(a), FY + 0.0378 * Math.sin(a), zf - 0.0405], r: [0, 0, a] }); }
    MT( cylZ(0.0370, 0.0300, 30), 'steel', { p: [FX, FY, zf + 0.0150] });
    const f = group('calef_ventilador', root, [FX, FY, Z], EX.calef_ventilador), B = (geo, kind, o = {}) => A('calef_ventilador', geo, kind, { parent: f, ex: null, ...o }), z0 = -0.0230, z1 = 0.0520, NB = 38; H.fan = f;
    B(new THREE.CylinderGeometry(0.0485, 0.0430, 0.0040, 40).rotateX(Math.PI / 2), 'dark', { p: [0, 0, z0] }); B(cylZ(0.0090, 0.0220, 18), 'dark', { p: [0, 0, z0 + 0.0100] }); B(cylZ(0.0030, 0.0400, 10), 'steel', { p: [0, 0, z0 + 0.0060] }); B(cylZ(0.0058, 0.0040, 6), 'steel', { p: [0, 0, z0 + 0.0240] });
    for (let k = 0; k < 6; k++) { const a = k * 60 * G; B(rbox(0.0300, 0.0028, 0.0070, 0.0010), 'dark', { p: [0.0220 * Math.cos(a), 0.0220 * Math.sin(a), z0 + 0.0048], r: [0, 0, a] }); }
    for (const z of [z1, (z0 + z1) / 2]) B(new THREE.TorusGeometry(z === z1 ? 0.0468 : 0.0484, z === z1 ? 0.0019 : 0.0010, 6, 44), 'dark', { p: [0, 0, z] });
    const bl = new THREE.ExtrudeGeometry(new THREE.Shape([[0.0405, -0.0022], [0.0440, 0.0008], [0.0482, 0.0022], [0.0482, 0.0029], [0.0438, 0.0016], [0.0400, -0.0015]].map(p => new THREE.Vector2(...p))), { depth: z1 - z0, bevelEnabled: false }); for (let k = 0; k < NB; k++) B(bl.clone().rotateZ(k / NB * Math.PI * 2), 'dark', { p: [0, 0, z0], double: true });
  }

  // ════════ RESISTENCIA: placa con el enchufe, atornillada al costado, y sus dos espirales metidas en el aire ════════
  { const c = [0.5255, 0.7310], z = ZL - 0.0014, P = fillet([[-0.0135, -0.0195], [0.0135, -0.0195], [0.0135, 0.0170], [0.0045, 0.0300], [-0.0045, 0.0300], [-0.0135, 0.0170]], 0.0025, 3), E = 'calef_resistencia'; A(E, plate(P, 0.0026), 'dark', { p: [...c, z] });
    A(E, cylZ(0.0044, 0.0030, 14), 'steel', { p: [c[0], c[1] + 0.0235, z - 0.0026] }); A(E, rbox(0.0190, 0.0240, 0.0110, 0.0015), 'dark', { p: [c[0], c[1] - 0.0010, z - 0.0060] }); A(E, rbox(0.0160, 0.0210, 0.0200, 0.0020), 'white', { p: [c[0], c[1] - 0.0010, z - 0.0190] });
    A(E, rbox(0.0170, 0.0270, 0.0030, 0.0008), 'ceramic', { p: [c[0], c[1], ZL + 0.0010] }); for (const [x, y] of [[-0.0060, -0.0100], [0.0060, -0.0100], [-0.0060, 0.0100], [0.0060, 0.0100]]) A(E, cylZ(0.0011, 0.0140, 8), 'brass', { p: [c[0] + x, c[1] + y, ZL + 0.0090] });
    H.coil = A(E, helix(0.0038, 0.0190, 8, 0.0008), 'copper', { p: [c[0] - 0.0060, c[1], ZL + 0.0160] }); H.coil.userData.dyn = true; A(E, helix(0.0038, 0.0190, 6, 0.0008), 'copper', { p: [c[0] + 0.0060, c[1], ZL + 0.0160] });
    for (const [dx, k] of [[-0.0040, 0], [0.0040, 1]]) A(E, tube([[c[0] + dx, c[1] + 0.0060, z - 0.0290], [c[0] + dx * 0.8, c[1] + 0.0200, z - 0.0400], [c[0] - 0.0130, c[1] + 0.0480, z - 0.0480], [FX + 0.0100 - k * 0.0050, FY - 0.0250, ZL - 0.0585]], 0.0015, false, 26), k ? 'wire' : 'wireR', { cut: 'case' }); }

  // ════════ RADIADOR DE CALEFACCIÓN: acostado en la bandeja, con los dos tubos adelante ════════
  const core = new THREE.Group(); core.position.set(0.4712, 0.6700, Z); root.add(core); H.core = core;
  { const E = 'calef_radiador', C = (geo, kind, o = {}) => A(E, geo, kind, { parent: core, ...o }), hx = 0.0365, hz = 0.0530, N = 10; for (let i = 0; i <= N; i++) C(rbox(hx * 2, 0.0270, 0.0021, 0.0008), 'brass', { p: [0, 0, lerp(-hz + 0.0015, hz - 0.0015, i / N)] });
    { const F = new Soup(), st = (2 * hz - 0.0030) / N; for (let i = 0; i < N; i++) { const a = -hz + 0.0015 + i * st + 0.0010, b = a + st - 0.0020; let q = 0; for (let x = -hx; x < hx - 1e-6; x += 0.0018, q ^= 1) { const [u, w] = q ? [b, a] : [a, b]; F.quad([x, -0.0128, u], [x + 0.0018, -0.0128, w], [x + 0.0018, 0.0128, w], [x, 0.0128, u]); } } C(F.geo(0.2), 'copper', { double: true }); }   // aletas en zigzag entre los tubos planos
    for (const k of [-1, 1]) { C(rbox(0.0150, 0.0310, 2 * hz + 0.0040, 0.0045), 'brass', { p: [k * (hx + 0.0070), 0, 0] }); C(rbox(0.0022, 0.0325, 2 * hz + 0.0050, 0.0008), 'brass', { p: [k * (hx + 0.0005), 0, 0] }); }
    for (const z of [-0.026, 0.026]) C(cylX(0.0068, 0.0020, 20), 'brass', { p: [-hx - 0.0148, 0, z] });
    for (const k of [-1, 1]) C(rbox(2 * hx + 0.0300, 0.0290, 0.0060, 0.0015), 'foam', { p: [0, 0, k * (hz + 0.0042)] });                                 // esponja contra la caja
    const x1 = core.position.x + hx + 0.0140, y = core.position.y, XP = BX.xp, [zi, zr] = BX.pipe, el = (z, y1) => [[x1 - 0.0040, y, z], [x1 + 0.0200, y, z], [XP - 0.0150, y - 0.0004, z], [XP - 0.0044, y - 0.0046, z], [XP, y - 0.0160, z], [XP, y - 0.0300, z], [XP, y1, z]];
    A(E, tube(el(zi, 0.6085), 0.0075, false, 60, 14), 'brass'); A(E, tube(el(zr, 0.4400), 0.0075, false, 90, 14), 'brass'); for (const [z, y] of [[zi, 0.6110], [zr, 0.4425]]) A(E, new THREE.TorusGeometry(0.0074, 0.0011, 6, 20).rotateX(Math.PI / 2), 'brass', { p: [XP, y, z] });
    for (const z of [zi, zr]) A('calefactor', new THREE.TorusGeometry(0.0092, 0.0022, 8, 22).rotateY(Math.PI / 2), 'rubber', { p: [0.5455, y, z], ex: z === zi ? EX.izq : EX.der, cut: 'case' });                                      // pasada por la pared de la bandeja
    A('calef_radiador', rbox(0.0220, 0.0300, 0.0220, 0.0050), 'foam', { p: [XP, 0.5450, zr] }); A('calef_radiador', cylY(0.0145, 0.0060, 22), 'rubber', { p: [XP, 0.4680, zr] }); A('calef_radiador', cylY(0.0115, 0.0200, 22), 'rubber', { p: [XP, 0.4570, zr] }); }   // pasada por el piso

  // ════════ COMPUERTAS: la de arriba manda el aire a la cara o al radiador; la de abajo, a los pies o al parabrisas ════════
  { const E = 'calef_compuertas', up = group(E, root, [...BX.D4, Z], EX.arriba), dn = group(E, root, [...BX.D5, Z], EX.abajo), w = W - 0.0035; H.up = up; H.dn = dn;
    const P4 = fillet([[-0.0020, -w], [0.0560, -w], [0.0560, -0.0300], [0.0700, -0.0270], [0.0700, 0.0270], [0.0560, 0.0300], [0.0560, w], [-0.0020, w]], 0.0020, 2), P5 = fillet([[0.0020, -w], [-0.0570, -w], [-0.0570, w], [0.0020, w]], 0.0020, 2), lay = (P, t) => { const g = plate(P, t); g.rotateX(Math.PI / 2); return g; };
    for (const [g, P, z0, z1, r] of [[up, P4, -0.0905, W + 0.0220, 0.0034], [dn, P5, -0.0745, W + 0.0060, 0.0031]]) { A(E, lay(P, 0.0016), 'steel', { parent: g, ex: null }); for (const k of [-1, 1]) A(E, lay(inset(P, 0.0025), 0.0022), 'foamD', { parent: g, p: [0, k * 0.0019, 0], ex: null }); A(E, cylZ(r, z1 - z0, 16), 'steel', { parent: g, p: [0, 0, (z0 + z1) / 2], ex: null }); }
  }

  // ════════ PALANCA Y VARILLAS, por fuera del costado izquierdo ════════
  { const E = 'calef_varillaje', fr = group(E, root, [0, 0, 0], EX[E]), O = (geo, kind, o = {}) => A(E, geo, kind, { parent: fr, ex: null, ...o }), ZP = ZL - 0.0088; H.link = fr;
    const lev = new THREE.Group(); lev.position.set(...BX.P, 0); fr.add(lev); H.lever = lev; const I = (geo, kind, o = {}) => O(geo, kind, { parent: lev, ...o });
    I(plate(PALANCA.star, 0.0016, [ring([0, 0], 0.0050, 18)]), 'plated', { p: [0, 0, ZP] });
    for (const { t, u, r0, w, borde, hoyo } of PALANCA.ojos) { I(plate(borde, 0.0016, [hoyo]), 'plated', { p: [0, 0, ZP + 0.0030] }); I(rbox(0.0050, w - 0.0010, 0.0014, 0.0005), 'plated', { p: [u[0] * (r0 + 0.0030), u[1] * (r0 + 0.0030), ZP + 0.0015], r: [0, 0.62, t] }).rotation.order = 'ZYX'; }
    { const [x, y] = STUD; I(cylZ(0.0024, 0.0110, 12), 'steel', { p: [x, y, ZP - 0.0055] }); I(cylZ(0.0034, 0.0008, 12), 'steel', { p: [x, y, ZP - 0.0096] }); H.stud = [x, y, ZP - 0.0068]; }
    O(cylZ(0.0078, 0.0034, 26), 'plated', { p: [...BX.P, ZP - 0.0030] }); for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2; O(rbox(0.0014, 0.0014, 0.0034, 0.0003), 'plated', { p: [BX.P[0] + 0.0079 * Math.cos(a), BX.P[1] + 0.0079 * Math.sin(a), ZP - 0.0030], r: [0, 0, a + 0.785] }); } O(cylZ(0.0036, 0.0026, 16), 'steel', { p: [...BX.P, ZP - 0.0058] }); O(rbox(0.0052, 0.0010, 0.0004, 0.0001), 'dark', { p: [...BX.P, ZP - 0.0072], r: [0, 0, 0.6] });   // golilla estriada y tornillo del eje
    // bujes que corren por las ranuras, varilla de arriba (con hilo en la punta para regularla) y alambre de abajo
    const bush = () => { const g = new THREE.Group(); fr.add(g); O(cylZ(0.0032, 0.0120, 14), 'white', { parent: g, p: [0, 0, ZL - 0.0066] }); O(cylZ(0.0052, 0.0012, 18), 'white', { parent: g, p: [0, 0, ZL - 0.0112] }); return g; }; H.b1 = bush(); H.b3 = bush();
    const RZ = ZL - 0.0204, WZ = ZL - 0.0156, rod = new THREE.Group(), wire = new THREE.Group(); fr.add(rod, wire); H.rod = rod; H.wire = wire;   // el origen, en el buje; +x hacia la manivela
    O(cylX(0.0016, L6, 10), 'steel', { parent: rod, p: [L6 / 2, 0, RZ] }); O(cylX(0.0019, 0.0200, 10), 'plated', { parent: rod, p: [L6 - 0.0040, 0, RZ] }); for (let k = 0; k < 8; k++) O(cylX(0.0021, 0.0008, 10), 'steel', { parent: rod, p: [L6 - 0.0130 + k * 0.0024, 0, RZ] }); O(cylZ(0.0016, 0.0120, 10), 'steel', { parent: rod, p: [0, 0, RZ + 0.0056] }); O(new THREE.SphereGeometry(0.0016, 10, 8), 'steel', { parent: rod, p: [0, 0, RZ] });
    O(cylX(0.0013, L5, 8), 'steel', { parent: wire, p: [L5 / 2, 0, WZ] }); O(cylZ(0.0013, 0.0070, 8), 'steel', { parent: wire, p: [0, 0, WZ + 0.0032] }); O(cylZ(0.0013, 0.0100, 8), 'steel', { parent: wire, p: [L5, 0, WZ + 0.0050] }); for (const x of [0, L5]) O(new THREE.SphereGeometry(0.0013, 8, 6), 'steel', { parent: wire, p: [x, 0, WZ] });
    // manivelas de los ejes: la de arriba toma la varilla con una grapa giratoria
    const c4 = new THREE.Group(), c5 = new THREE.Group(); c4.position.set(...BX.D4, 0); c5.position.set(...BX.D5, 0); fr.add(c4, c5); H.c4 = c4; H.c5 = c5; const Z4 = RZ - 0.0002, Z5 = ZL - 0.0082, bone = (l, a, b) => { const P = []; for (let j = 0; j <= 10; j++) { const t = (90 + 18 * j) * G; P.push([a * Math.cos(t), a * Math.sin(t)]); } for (let j = 0; j <= 10; j++) { const t = (-90 + 18 * j) * G; P.push([l + b * Math.cos(t), b * Math.sin(t)]); } return P; };
    O(plate(bone(C4, 0.0062, 0.0050), 0.0040), 'plated', { parent: c4, p: [0, 0, Z4 + 0.0052] }); O(cylZ(0.0058, 0.0125, 18), 'plated', { parent: c4, p: [0, 0, Z4 + 0.0054] }); O(cylZ(0.0046, 0.0060, 16), 'plated', { parent: c4, p: [C4, 0, Z4 + 0.0010] }); O(rbox(0.0058, 0.0100, 0.0050, 0.0010), 'plated', { parent: c4, p: [C4, 0, Z4 - 0.0010] }); O(cylX(0.0020, 0.0100, 8), 'steel', { parent: c4, p: [-0.0088, 0, Z4 + 0.0050] }); O(cylX(0.0036, 0.0030, 8), 'steel', { parent: c4, p: [-0.0135, 0, Z4 + 0.0050] });
    O(plate(bone(C5, 0.0060, 0.0042), 0.0030, [ring([C5, 0], 0.0015, 10)]), 'plated', { parent: c5, p: [0, 0, Z5] }); O(cylZ(0.0050, 0.0070, 16), 'plated', { parent: c5, p: [0, 0, Z5 - 0.0010] });
  }
  // s: giro de la palanca en grados. Acomoda palanca, bujes, varillas, manivelas y compuertas
  H.set = s => {
    const q = leva(s), aim = (g, a, b) => { g.position.set(a[0], a[1], 0); g.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]); }; H.lever.rotation.z = s * G; H.b1.position.set(q.a[0], q.a[1], 0); H.b3.position.set(q.b[0], q.b[1], 0); aim(H.rod, q.a, q.q4); aim(H.wire, q.b, q.q5);
    H.c4.rotation.z = Math.atan2(q.q4[1] - BX.D4[1], q.q4[0] - BX.D4[0]); H.c5.rotation.z = Math.atan2(q.q5[1] - BX.D5[1], q.q5[0] - BX.D5[0]); H.up.rotation.z = q.up * G; H.dn.rotation.z = q.open * G;
    const c = Math.cos(s * G), k = Math.sin(s * G), [x, y, z] = H.stud; H.eye = [BX.P[0] + x * c - y * k, BX.P[1] + x * k + y * c, z]; return q;
  };
  return H;
}
