// Tablero del furgón con volante a la izquierda (lámina 106 del catálogo): bandeja de arriba, visera de los relojes, guantera, franja con las
// cuatro rejillas y los mandos de la calefacción, casilleros, hueco de la radio, cenicero y la parte baja que baja frente al conductor.
// Medidas: 26 fotos de un furgón gemelo con volante a la derecha, enlazadas entre sí y con la carrocería (±5 a 10 mm). El tablero va al revés que
// aquél; lo propio del volante a la izquierda sale de las fotos de las hojas 18-29 y 18-30 del manual.
import * as THREE from 'three';
import { smooth } from './frame3d.js';
import { inset } from './inner3d.js';
import { fillet } from './shift3d.js';

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), S = t => { t = clamp(t); return t * t * (3 - 2 * t); }, ramp = (v, a, b) => S((v - a) / (b - a));
const tab = (T, v) => { const n = T.length - 1; if (v >= T[0][0]) return T[0][1]; if (v <= T[n][0]) return T[n][1]; const i = T.findIndex((r, k) => k < n && v <= r[0] && v >= T[k + 1][0]); return lerp(T[i][1], T[i + 1][1], (T[i][0] - v) / (T[i][0] - T[i + 1][0])); };   // tabla [de, a], de mayor a menor

// ════════ lugares que usan otras partes del modelo ════════
export const ZI = -0.2865;                                                        // centro de los relojes, a lo ancho
export const EDGE = z => 0.5530 - 0.1240 * z * z;                                 // orilla contra el parabrisas: sigue la curva del vidrio
// plano inclinado de la cara: punto [x, y] y hacia dónde sube
const plane = (a, b) => { const d = [a[0] - b[0], a[1] - b[1]], L = Math.hypot(...d), v = d.map(q => q / L); return { a, b, v, n: [-v[1], v[0]], at: y => lerp(b[0], a[0], (y - b[1]) / (a[1] - b[1])), L }; };
export const BAND = plane([0.3835, 1.1165], [0.3525, 1.0335]);                    // franja de las rejillas, la guantera y los mandos
const CUB = plane([0.3374, 1.0145], [0.3280, 0.9735]);                            // casilleros
const MID = plane([0.3339, 1.0200], [0.3290, 0.9475]);                            // cara de la radio y de la tapa ciega
const LOWC = plane([0.3350, 0.9395], [0.3640, 0.8640]);                           // parte baja del centro: se mete hacia adelante
const GRU = plane([0.3337, 1.0190], [0.3288, 0.9730]), GRL = plane([0.3340, 0.9620], [0.3618, 0.8705]);   // frente al conductor, junto a la puerta: rejilla de arriba y de abajo
export const VENT = { y: 1.0735, h: 0.0800, w: 0.0490, z: { cl: -0.0870, cr: 0.1415, l: -0.5180, r: 0.5180 } };   // rejillas de aire: las dos del centro y las de las puntas
export const HEAT = { z: 0.0275, w: 0.1550, y: 1.0735, h: 0.0735, d: 0.0300 };    // hueco de los mandos de la calefacción
export const RAD = { z: 0.0280, y: 0.9800, x: MID.at(0.9800) + 0.0115, tilt: Math.atan2(MID.v[0], MID.v[1]) };   // frente de la radio 1 DIN, en su hueco
export const LIGHTER = { p: [LOWC.at(0.8930) + 0.0030, 0.8930, -0.0480], n: [...LOWC.n, 0] };
export const CHOKE = { p: [0.3385, 0.9440, -0.4020], d: [-0.8200, -0.1200, 0.5600] };   // perilla del ahogador, a la izquierda de la columna: mira hacia el conductor (hoja 18-29)
// cara de los relojes: centro, y hacia arriba de su plano, que va inclinado 24°. u: hacia la derecha del que maneja
export const FACE = { c: [0.4300, 1.0635, ZI], t: 0.4171, w: 0.2150, v0: -0.0590, v1: 0.0470 };
export const onFace = (u, v, d = 0) => [FACE.c[0] + Math.sin(FACE.t) * v - Math.cos(FACE.t) * d, FACE.c[1] + Math.cos(FACE.t) * v + Math.sin(FACE.t) * d, FACE.c[2] + u];   // d: hacia el que maneja
export const DEFROST = [[-0.3400, -0.1000], [0.0980, 0.3500]];                    // ranuras del desempañador, de punta a punta
export const defrostAt = z => [EDGE(z) - 0.0118, 1.1572, z];
export const NOTCH = [ZI - 0.0790, ZI + 0.0720, 0.9650];                          // hueco por donde pasa la columna
export const RESWIN = [0.4470, 1.0780];                                          // ventana de la punta izquierda, donde asoma el depósito de frenos

// ════════ mallas ════════
export class Soup {
  constructor() { this.p = []; }
  tri(a, b, c) { this.p.push(...a, ...b, ...c); }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  grid(rows, skip) { for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[0].length; j++) if (!skip || !skip(i, j)) this.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]); }
  // cara plana con agujeros en el marco F: contorno y agujeros en [u, v]
  face(F, P, holes = [], d = 0) {
    const V2 = l => l.map(p => new THREE.Vector2(...p)), sh = new THREE.Shape(V2(P)); for (const h of holes) sh.holes.push(new THREE.Path(V2(h)));
    const g = new THREE.ShapeGeometry(sh, 1), a = g.attributes.position, I = g.index; for (let k = 0; k < I.count; k += 3) this.tri(...[0, 1, 2].map(q => { const i = I.getX(k + q); return F(a.getX(i), a.getY(i), d); }));
  }
  rings(R) { for (let i = 0; i + 1 < R.length; i++) { const n = R[i].length; for (let j = 0; j < n; j++) { const k = (j + 1) % n; this.quad(R[i][j], R[i][k], R[i + 1][k], R[i + 1][j]); } } }
  // hueco con el canto redondeado: C es la boca, contra el reloj; r, el canto; D, la hondura; fondo opcional
  pocket(F, C, D, r = 0.0025, o = {}) {
    const at = (i, d) => inset(C, i).map(([u, v]) => F(u, v, d)), n = 4, R = []; for (let k = 0; k <= n; k++) { const t = k / n * Math.PI / 2; R.push(at(-r * (1 - Math.sin(t)), -r * (1 - Math.cos(t)))); }
    R.push(at(o.draft || 0, -D)); this.rings(R); if (o.floor !== false) this.face(F, inset(C, o.draft || 0), [], -D);
    return inset(C, -r);
  }
  // resalte con el canto redondeado
  boss(F, C, h, r = 0.0020, o = {}) {
    const at = (i, d) => inset(C, i).map(([u, v]) => F(u, v, d)), n = 4, R = [at(-(o.draft || 0), 0)]; for (let k = 0; k <= n; k++) { const t = k / n * Math.PI / 2; R.push(at(r * (1 - Math.cos(t)), h - r * (1 - Math.sin(t)))); }
    this.rings(R); if (o.top !== false) this.face(F, inset(C, r), o.holes || [], h);
  }
  geo(a = 0.55) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(this.p.length / 3 * 2), 2)); return smooth(g, a); }
}
// marcos: de [u, v, d] al furgón. u corre por z; v sube por el plano; d sale hacia el que mira
const onPlane = (Q, y0) => { const o = [Q.at(y0), y0]; return (u, v, d) => [o[0] + Q.v[0] * v + Q.n[0] * d, o[1] + Q.v[1] * v + Q.n[1] * d, u]; };
const byY = Q => (u, y, d) => [Q.at(y) + Q.n[0] * d, y + Q.n[1] * d, u];         // lo mismo, con la altura en vez de v
const box = (u0, u1, v0, v1, r, n = 4) => fillet([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], r, n);

// ════════ perfiles, de la orilla contra el parabrisas hasta la de abajo ════════
const brim = z => { const e = EDGE(z); return [[e + 0.0004, 1.1390], [e + 0.0010, 1.1455], [e - 0.0012, 1.1505], [e - 0.0056, 1.1542], [e - 0.0110, 1.1564], [e - 0.0172, 1.1575]]; };
const topX = z => { const q = 0.5205 - 0.0900 * z * z, t = Math.min(q + 0.0034, EDGE(z) - 0.0182), b = Math.min(q, t - 0.0016); return [t, lerp(t, b, 0.35), lerp(t, b, 0.85), b - 0.0010, b - 0.0045, 0.4890, 0.4700, 0.4500, 0.4350]; };
const DRVX = [0.5070, 0.5035, 0.5005, 0.4965, 0.4930, 0.4620, 0.4310, 0.4255, 0.4200], DRVD = [0, 0, 0.12, 0.88, 1, 1, 0.95, 0.42, 0.04];             // bandejita junto a la puerta: dónde baja y cuánto
const drvX = z => { const t = EDGE(z) - 0.0185; return DRVX.map((x, i) => Math.min(x, t - 0.0012 * i)); };
const RIMY = [[0.5400, 1.1580], [0.5080, 1.1588], [0.4840, 1.1600], [0.4700, 1.1594], [0.4550, 1.1577], [0.4400, 1.1558], [0.4185, 1.1516], [0.3970, 1.1460]], rimY = x => tab(RIMY, x);
const floorY = [1.1560, 1.1532, 1.1385, 1.1348, 1.1329, 1.1325, 1.1331, 1.1345, 1.1358];
const NOSET = [[0.4215, 1.1370], [0.4100, 1.1370], [0.3985, 1.1359], [0.3890, 1.1336], [0.3820, 1.1303], [0.3774, 1.1262], [0.3757, 1.1222], [0.3772, 1.1192], [0.3838, 1.1178]];          // nariz sobre la guantera y los mandos
const NOSER = [[0.4185, 1.1516], [0.4065, 1.1487], [0.3970, 1.1460], [0.3882, 1.1430], [0.3808, 1.1386], [0.3752, 1.1322], [0.3722, 1.1240], [0.3742, 1.1195], [0.3838, 1.1178]];          // y sobre las rejillas de las puntas, más alta
const NOSEO = [[0.4185, 1.1516], [0.4065, 1.1487], [0.3970, 1.1460], [0.3882, 1.1430], [0.3808, 1.1390], [0.3758, 1.1343], [0.3718, 1.1280], [0.3678, 1.1212], [0.3658, 1.1178]];          // en la punta misma, donde la cara no se hunde
const mix = (A, B, t) => A.map((p, i) => p.map((v, k) => lerp(v, B[i][k], t)));
// cara de adelante hacia abajo: alturas comunes, y la x de la franja hundida con su moldura y la del contorno de la punta
const YF = [1.1165, 1.1110, 1.0950, 1.0760, 1.0550, 1.0360, 1.0335, 1.0325, 1.0312, 1.0292, 1.0264, 1.0236, 1.0212, 1.0196, 1.0180, 1.0160, 1.0145];
const MOLD = [0.3525, 0.3492, 0.3452, 0.3418, 0.3399, 0.3393, 0.3401, 0.3416, 0.3401, 0.3384, 0.3374];
const OUTX = [[1.1165, 0.3650], [1.1050, 0.3580], [1.0760, 0.3460], [1.0510, 0.3385], [1.0340, 0.3350], [1.0170, 0.3333], [0.9830, 0.3290], [0.9735, 0.3278], [0.9660, 0.3283], [0.9600, 0.3308], [0.9540, 0.3355], [0.9450, 0.3440], [0.9400, 0.3520], [0.9378, 0.3640]];
const bandX = i => (i < 6 ? BAND.at(YF[i]) : MOLD[i - 6]);
const LOWP = [[0.3280, 0.9735], [0.3262, 0.9700], [0.3260, 0.9655], [0.3280, 0.9605], [0.3322, 0.9556], [0.3395, 0.9500], [0.3470, 0.9450], [0.3560, 0.9405], [0.3660, 0.9382], [0.3800, 0.9378]];      // orilla de abajo, lado del copiloto
const LOWO = [[0.3278, 0.9735], [0.3270, 0.9700], [0.3283, 0.9655], [0.3306, 0.9605], [0.3340, 0.9556], [0.3395, 0.9500], [0.3462, 0.9450], [0.3560, 0.9405], [0.3660, 0.9382], [0.3800, 0.9378]];
// frente al conductor: la cara baja hasta el quiebre y de ahí se mete hacia adelante; junto a la columna es más pareja
const LOWD = [[0.3288, 0.9730], [0.3294, 0.9692], [0.3312, 0.9653], [0.3340, 0.9620], [0.3385, 0.9470], [0.3450, 0.9255], [0.3535, 0.8976], [0.3618, 0.8705], [0.3642, 0.8672], [0.3682, 0.8654], [0.3790, 0.8650]];
const LOWM = [[0.3290, 0.9475], [0.3299, 0.9444], [0.3320, 0.9417], [0.3350, 0.9395], [0.3408, 0.9244], [0.3466, 0.9093], [0.3553, 0.8867], [0.3640, 0.8640], [0.3664, 0.8602], [0.3705, 0.8582], [0.3810, 0.8578]];
const LOWK = [[0.3368, 0.9730], [0.3377, 0.9692], [0.3386, 0.9653], [0.3394, 0.9620], [0.3429, 0.9470], [0.3480, 0.9255], [0.3546, 0.8976], [0.3594, 0.8780], [0.3612, 0.8745], [0.3650, 0.8725], [0.3760, 0.8720]];

// curva redondeada de la visera: 0 al medio, 1 en la punta del marco
const VH = 0.0965, VW = 0.1665, vt = a => { const t = (a - VH) / (VW - VH), k = 0.10; return t <= -k ? 0 : t >= 1 ? 1 : t < k ? (t + k) ** 2 / (4 * k) : t; };
export const visor = z => { const t = vt(Math.abs(z - ZI)); return [lerp(0.3040, 0.3757, t), lerp(1.1765, 1.1222, t)]; };      // filo de la visera

export function buildDash(ctx, EX) {
  const { rbox, cylX, cylY, add } = ctx, V3 = (...a) => new THREE.Vector3(...a);
  const D = (geo, kind = 'dash', o = {}) => add(o.part || 'panel', geo, kind, { ex: EX, body: 'int', double: true, ...o });
  const M = new Soup(), DK = new Soup();                                            // piel del tablero, y lo negro que va dentro de los huecos

  // ════════ ARRIBA: orilla, bandeja con su nervio y nariz ════════
  const station = z => {
    const az = Math.abs(z), drv = z < ZI, X = drv ? drvX(z) : topX(z);
    const rim = X.map(x => [x, rimY(x)]);
    let tray = 1 - ramp(z, 0.5055, 0.5185);                                         // 1 dentro de la bandeja grande, 0 en la orilla de la punta
    let low = X.map((x, i) => [x, floorY[i]]);
    const rib = 0.0060 * (1 - ramp(Math.abs(z - 0.1650), 0.0012, 0.0042));                                                           // nervio entre la guantera y el centro
    low = low.map(([x, y], i) => [x, y + (i > 2 ? rib : 0)]);
    let P, N;
    if (drv) { const k = ramp(-z, 0.4255, 0.4345) * (1 - ramp(-z, 0.5175, 0.5265)); P = X.map((x, i) => [x, rimY(x) - k * 0.0195 * DRVD[i]]); N = NOSER; }   // bandejita junto a la puerta
    else { P = mix(rim, low, tray); N = mix(NOSER, NOSET.map(([x, y], i) => [x, y + (i < 4 ? rib * (1 - i / 4) : 0)]), tray); }
    N = mix(N, NOSEO, ramp(az, 0.5465, 0.5525));
    // visera: loma que nace en la orilla, sube hasta el filo y cae a los lados
    const a = Math.abs(z - ZI), t = vt(a), [lx, ly] = visor(z);
    if (a < VW + 0.004) {
      const hump = x => 1.1575 + 0.0305 * clamp((EDGE(z) - 0.0172 - x) / 0.1800), b = x => { const k = clamp((0.5200 - x) / 0.1700); return 1 - S((a - lerp(0.1155, VH, k)) / (lerp(0.1545, VW, k) - lerp(0.1155, VH, k))); };
      const xs = X.map((x, i) => (i < 5 ? x : lerp(x, lerp(X[4], lx + 0.0360, (i - 4) / 5), 1 - t)));
      P = P.map(([, y], i) => { const x = xs[i], base = drv ? (y - rimY(X[i])) + rimY(x) : i < 5 ? y : y; return [x, lerp(base, hump(x), b(x))]; });
      const H = [[0.0290, 0.0118], [0.0220, 0.0122], [0.0155, 0.0114], [0.0098, 0.0096], [0.0050, 0.0068], [0.0017, 0.0032], [0, 0], [0.0012, -0.0022], [0.0060, -0.0030]].map(([x, y]) => [lx + x, ly + y]);
      N = mix(H, mix(N, N, 0), t);
    }
    return [...brim(z), ...P, ...N].map(([x, y]) => [x, y, z]);
  };
  const LID = [0.1800, 0.4800], G = 0.0008;
  const ZS = [0.5525, 0.5505, 0.5485, 0.5465, 0.5380, 0.5290, 0.5185, 0.5160, 0.5135, 0.5110, 0.5085, 0.5055, 0.4920, LID[1] + G, LID[1] - G, 0.4400, 0.4000, 0.3600, 0.3560, 0.3050, 0.3000, 0.2600, 0.2200, LID[0] + G, LID[0] - G, 0.1692, 0.1677, 0.1662, 0.1638, 0.1623, 0.1608, 0.1300, 0.0800, 0.0300, -0.0200, -0.0700, -0.1000, -0.1160];
  for (let a = VW + 0.0040; a > VH - 0.0100; a -= 0.0058) ZS.push(ZI + a); for (const a of [0.0700, 0.0450, 0.0200, 0, -0.0200, -0.0450, -0.0700]) ZS.push(ZI + a);
  for (let a = VH - 0.0100; a < VW + 0.0041; a += 0.0058) ZS.push(ZI - a); ZS.push(-0.4620, -0.4900, -0.5175, -0.5205, -0.5235, -0.5265, -0.5360, -0.5465, -0.5485, -0.5505, -0.5525);
  for (const z of [-0.4255, -0.4285, -0.4315, -0.4345]) ZS.push(z);
  ZS.sort((p, q) => p - q); const zs = ZS.filter((z, i) => !i || z - ZS[i - 1] > 2e-4);
  const rows = zs.map(station), J0 = 6 + 5;                                          // desde J0, la tapa de la guantera
  const inLid = (i, z) => Math.abs((zs[i] + zs[i + 1]) / 2 - z) < G * 0.5;
  M.grid(rows, (i, j) => j >= J0 && (inLid(i, LID[0]) || inLid(i, LID[1])));

  // ════════ PUNTAS: el contorno entero, con el canto redondeado, y su tapa ════════
  const RC = 0.0110;
  for (const s of [1, -1]) {
    const lowE = s > 0 ? LOWO : LOWD, face = [...YF.map(y => [tab(OUTX, y), y]), ...(s > 0 ? lowE : [[0.3331, 1.0100], [0.3300, 0.9900], ...lowE])];
    const full = z => [...station(z).map(([x, y]) => [x, y]), ...face], base = full(s * 0.5525), n = base.length, k0 = 7;
    const nrm = base.map((p, i) => { const a = base[Math.max(0, i - 1)], b = base[Math.min(n - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d) || 1; return [-d[1] / L, d[0] / L]; });   // hacia adentro
    const at = (z, q) => full(z).map(([x, y], i) => { const w = ramp(i, k0 - 3, k0 + 2); return [x + nrm[i][0] * q * w, y + nrm[i][1] * q * w, z]; });
    const st = [[0.5525, 0], [0.5650, 0], [0.5795, 0], ...[15, 30, 45, 60, 75, 90].map(g => { const t = g * Math.PI / 180; return [0.5795 + RC * Math.sin(t), RC * (1 - Math.cos(t))]; })], R = st.map(([z, q]) => at(s * z, q));
    M.grid(s > 0 ? R : R.slice().reverse());
    // de la franja hundida a la punta
    const jamb = [0.5465, 0.5485, 0.5505, 0.5525].map(z => { const t = ramp(z, 0.5465, 0.5525); return YF.map((y, i) => [lerp(bandX(i), tab(OUTX, y), t), y, s * z]); }); M.grid(s > 0 ? jamb : jamb.slice().reverse());
    // tapa: el contorno ya redondeado, cerrado por la pestaña de adelante
    const E = R[R.length - 1].map(p => [p[0], p[1]]), z1 = s * (0.5795 + RC), F = s > 0 ? (u, v, d) => [u, v, z1 + d] : (u, v, d) => [-u, v, z1 - d], c = l => (s > 0 ? l : l.map(([x, y]) => [-x, y]));
    const X1 = 0.4965, yb = s > 0 ? 0.9372 : 0.8570, i0 = E.findIndex(p => p[0] < X1 - 0.001), top = E.slice(i0), P = [[X1, top[0][1]], ...top, [X1, yb]];
    const W = fillet([[0.4175, 1.1330], [0.4110, 1.0880], [0.4180, 1.0480], [0.4420, 1.0230], [0.4740, 1.0220], [0.4880, 1.0450], [0.4895, 1.1000], [0.4780, 1.1335]], 0.0200, 5), hole = [];
    const cw = l => { const a = l.reduce((t, p, i) => { const q = l[(i + 1) % l.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0); return a > 0 ? l : l.slice().reverse(); };
    if (s < 0) hole.push(M.pocket(F, cw(c(W)), 0.0130, 0.0030, { floor: false }));
    M.face(F, cw(c(P)), hole);
    // pestaña: va 5 mm más adentro, con el tornillo de abajo
    const X2 = y => tab([[1.1480, 0.5120], [1.0700, 0.5245], [0.9500, 0.5245], [0.8500, 0.5180]], y), ys = [1.1500, 1.1300, 1.1000, 1.0600, 1.0100, 0.9600, ...(s > 0 ? [yb - 0.0030] : [0.9100, 0.8530])], z2 = s * 0.5850;
    const R1 = ys.map(y => [X1, y, z1]), R2 = ys.map(y => [X1 + 0.0010, y, z2 + s * 0.0010]), R3 = ys.map(y => [X1 + 0.0025, y, z2]), R4 = ys.map(y => [X2(y), y, z2]), R5 = ys.map(y => [X2(y) + 0.0012, y, z2 - s * 0.0060]);
    const G5 = [R1, R2, R3, R4, R5]; M.grid(s > 0 ? G5 : G5.reverse());
    D(ctx.cylZ(0.0062, 0.0020, 20), 'dark', { p: [0.5100, 0.9510, z2 + s * 0.0008] }); D(ctx.cylZ(0.0040, 0.0036, 6), 'steel', { p: [0.5100, 0.9510, z2 + s * 0.0014] });
  }

  // ════════ FRANJA HUNDIDA: rejillas, guantera, mandos y tapas ciegas ════════
  const FB = byY(BAND), vent = k => box(VENT.z[k] - VENT.w / 2, VENT.z[k] + VENT.w / 2, VENT.y - VENT.h / 2 * BAND.v[1], VENT.y + VENT.h / 2 * BAND.v[1], 0.0060);
  const VH0 = {}; for (const k of ['r', 'cr', 'cl', 'l']) VH0[k] = M.pocket(FB, vent(k), 0.0240, 0.0022, { floor: false });
  const heat = M.pocket(FB, box(HEAT.z - HEAT.w / 2, HEAT.z + HEAT.w / 2, HEAT.y - HEAT.h / 2, HEAT.y + HEAT.h / 2, 0.0090), HEAT.d, 0.0030, { draft: 0.0030 });
  const yT = 1.1165, yB = 1.0335, yG = 1.0362;
  M.face(FB, [[LID[1] + G, yB], [0.5465, yB], [0.5465, yT], [LID[1] + G, yT]], [VH0.r]);
  M.face(FB, [[LID[0] + G, yG], [LID[1] - G, yG], [LID[1] - G, yT], [LID[0] + G, yT]]);                                                             // tapa de la guantera
  M.face(FB, [[LID[0] - G, yB], [LID[1] + G, yB], [LID[1] + G, yG - 0.0016], [LID[0] - G, yG - 0.0016]]);
  M.face(FB, [[ZI + VW, yB], [LID[0] - G, yB], [LID[0] - G, yT], [ZI + VW, yT]], [VH0.cr, heat, VH0.cl]);
  const CAPS = [box(-0.4876, -0.4592, 1.0755, 1.1130, 0.0040), box(-0.4876, -0.4592, 1.0425, 1.0712, 0.0040)], cap = CAPS.map(C => M.pocket(FB, C, 0.0050, 0.0014));
  M.face(FB, [[-0.5465, yB], [ZI - VW, yB], [ZI - VW, yT], [-0.5465, yT]], [VH0.l, ...cap]);
  for (const C of CAPS) M.boss((u, v, d) => FB(u, v, d - 0.0050), inset(C, 0.0032), 0.0046, 0.0014);                                               // tapas ciegas entre los relojes y la rejilla
  // y la línea de arriba de la franja con la nariz, y la moldura doble que la cierra por abajo
  for (const [a, b] of [[-0.5465, ZI - VW], [ZI + VW, LID[0] - G], [LID[0] + G, LID[1] - G], [LID[1] + G, 0.5465]]) M.grid([a, b].map(z => [[0.3838, 1.1178, z], [BAND.at(yT), yT, z]]));
  const mold = z => MOLD.map((x, i) => [x, YF[i + 6], z]);
  M.grid([-0.5465, ZI - VW].map(mold)); M.grid([ZI + VW, 0.1310, 0.5465].map(mold)); M.grid([-0.1300, ZI + VW].map(z => mold(z).slice(1)));
  // fondo negro detrás de las rendijas de la tapa de la guantera
  { const back = (z, o) => DK.grid([z - 0.0080, z + 0.0080].map(q => [...rows[zs.findIndex(v => Math.abs(v - (z + G)) < 1e-4)].slice(J0).map(([x, y]) => [x, y]), [BAND.at(yB), yB]].map(([x, y]) => [x + 0.0020, y - (x > 0.40 ? 0.0020 : 0), q]))); back(LID[0]); back(LID[1]);
    DK.face(FB, [[LID[0], yG - 0.0050], [LID[1], yG - 0.0050], [LID[1], yG + 0.0030], [LID[0], yG + 0.0030]], [], -0.0030); }

  // ════════ CASILLEROS, bajo la guantera ════════
  const FC = byY(CUB), cub = [[0.1720, 0.3110], [0.3170, 0.4800]].map(([a, b]) => { const C = box(a, b, 0.9785, 1.0098, 0.0055); DK.pocket((u, v, d) => FC(u, v, d - 0.0022), C, 0.0928, 0.0001, { draft: 0.0030 }); return M.pocket(FC, C, 0.0030, 0.0022, { floor: false }); });
  M.face(FC, [[0.1310, 0.9735], [0.5465, 0.9735], [0.5465, 1.0145], [0.1310, 1.0145]], cub);
  M.grid([0.1310, 0.5465].map(z => LOWP.map(([x, y]) => [x, y, z])));
  M.grid([0.5465, 0.5485, 0.5505, 0.5525].map(z => { const t = ramp(z, 0.5465, 0.5525); return [[lerp(CUB.at(1.0145), tab(OUTX, 1.0145), t), 1.0145, z], [lerp(CUB.at(0.9940), tab(OUTX, 0.9940), t), 0.9940, z], ...mix(LOWP, LOWO, t).map(([x, y]) => [x, y, z])]; }));

  // ════════ CENTRO: hueco de la radio, tapa cuadrada, cenicero y encendedor ════════
  const FM = byY(MID), ZR = 0.1310, ZL = -0.1300;
  const rad = M.pocket(FM, box(-0.0690, 0.1250, 0.9515, 1.0165, 0.0060), 0.0125, 0.0030, { draft: 0.0010 }), sq = M.pocket(FM, box(-0.1240, -0.0850, 0.9790, 1.0150, 0.0040), 0.0055, 0.0018);
  M.face(FM, [[ZL, 0.9475], [ZR, 0.9475], [ZR, 1.0200], [ZL, 1.0200]], [rad, sq]);
  M.grid([ZL, ZI + VW, ZR].map(z => [[0.3374, 1.0145, z], [0.3336, 1.0146, z]]));                                                              // de la moldura a la cara de la radio
  const FL = byY(LOWC), lp = M.pocket(FL, box(-0.0840, -0.0120, 0.8740, 0.9180, 0.0040), 0.0050, 0.0016);
  M.face(FL, [[ZL, 0.8640], [ZR, 0.8640], [ZR, 0.9395], [ZL, 0.9395]], [lp]);
  M.grid([ZL, ZR].map(z => LOWM.slice(0, 4).map(([x, y]) => [x, y, z]))); M.grid([ZL, ZR].map(z => LOWM.slice(7).map(([x, y]) => [x, y, z])));
  { // costado del bloque del centro, hacia los pies del copiloto
    const F = (u, v, d) => [u, v, ZR + d], P = [...LOWM.slice(0, 10), [0.3810, 0.8578], [0.3950, 0.9378], ...LOWP.slice(0, 9).reverse(), [0.3290, 0.9735]]; M.face(F, P); }
  // cenicero: tapa de otro tono, inclinada como la parte baja
  { const A = new Soup(), F = byY(LOWC), C = box(-0.0030, 0.1230, 0.8630, 0.9300, 0.0030); A.boss(F, C, 0.0060, 0.0016); A.boss((u, v, d) => F(u, v, d + 0.0060), box(0.0100, 0.1100, 0.9185, 0.9268, 0.0015), 0.0030, 0.0012); D(A.geo(), 'plastic'); }

  // ════════ FRENTE AL CONDUCTOR: de la radio a la puerta, con el hueco de la columna y las dos rejillas de parlante ════════
  const NL = NOTCH[0], NR = NOTCH[1];
  // borde de arriba: sigue el labio del marco de los relojes
  const lipX = z => { const a = Math.abs(z - ZI); return a < 0.0790 ? 0.3235 : lerp(0.3235, 0.3440, clamp((a - 0.0790) / (VW - 0.0790) * 2.9)); };
  const colK = z => 1 - ramp(Math.abs(z - ZI), 0.0850, 0.1500);                        // 1 junto a la columna
  const lowAt = z => {
    const k = colK(z), side = z > ZI ? LOWM.map(([x, y], i) => [lerp(x, LOWD[i][0], ramp(-z, 0.1300, 0.1700)), lerp(y, LOWD[i][1], ramp(-z, 0.1300, 0.1700))]) : LOWD;
    const up = [[lipX(z), 1.0318], [lerp(0.3440, 0.3245, k), 1.0290], [lerp(0.3366, 0.3255, k), 1.0240], [lerp(0.3339, 0.3265, k), 1.0200], [lerp(0.3316, 0.3312, k), 0.9970]];
    const dn = mix(side, LOWK, k); if (z < ZI) { const t = 1 - ramp(-z, 0.3660, 0.4300); return [...up, ...dn.map(([x, y], i) => (i < 4 ? [x, y] : [x, lerp(y, 0.9620 - (0.9620 - y) * 0.80, t)]))].map(([x, y]) => [x, y, z]); }
    return [...up, ...dn].map(([x, y]) => [x, y, z]);
  };
  const zl = [-0.4590, -0.4500, -0.4400, -0.4300, -0.4200, -0.4100, -0.4000, -0.3900, -0.3800, -0.3720, NL], zr = [NR, -0.2080, -0.2000, -0.1900, -0.1800, -0.1700, -0.1600, -0.1500, -0.1400, ZL];
  M.grid(zl.map(lowAt)); M.grid(zr.map(lowAt));
  { const cut = z => lowAt(z).filter(p => p[1] >= NOTCH[2] - 1e-6); M.grid([NL, ZI - 0.0400, ZI, ZI + 0.0400, NR].map(cut)); }
  // canto del hueco de la columna
  for (const [z, d] of [[NL, 1], [NR, -1]]) { const L = lowAt(z).filter(p => p[1] < NOTCH[2] + 0.004), Q = [L, L.map(([x, y]) => [x + 0.0030, y + 0.0006, z + d * 0.0030]), L.map(([x, y]) => [x + 0.0160, y + 0.0030, z + d * 0.0030])]; M.grid(d > 0 ? Q : Q.reverse()); }
  // junto a la puerta: dos caras planas con doce ranuras cada una
  const slots = (Q, y0, y1) => Array.from({ length: 12 }, (_, k) => { const z = -0.5425 + k * 0.0073; return box(z - 0.0021, z + 0.0021, y0, y1, 0.0020, 3); });
  for (const [Q, y0, y1, a, b] of [[GRU, 0.9762, 1.0165, 0.9730, 1.0190], [GRL, 0.9080, 0.9560, 0.8705, 0.9620]]) { const F = byY(Q), H = slots(Q, y0, y1).map(C => M.pocket(F, C, 0.0060, 0.0006, { floor: false })); M.face(F, [[-0.5525, a], [-0.4590, a], [-0.4590, b], [-0.5525, b]], H); DK.face(F, [[-0.5500, y0 - 0.012], [-0.4570, y0 - 0.012], [-0.4570, y1 + 0.002], [-0.5500, y1 + 0.002]], [], -0.0062); }
  M.grid([-0.5525, -0.4590].map(z => [...LOWD.slice(0, 4)].map(([x, y]) => [x, y, z]))); M.grid([-0.5525, -0.4590].map(z => LOWD.slice(7).map(([x, y]) => [x, y, z])));
  M.grid([-0.5525, -0.5465, -0.4590].map(z => [[z < -0.5500 ? 0.3335 : MOLD[MOLD.length - 1], 1.0205, z], [0.3337, 1.0190, z]]));

  // ════════ encima: tapas de los tornillos, ranuras del desempañador, salidas a los vidrios de las puertas y manilla de la guantera ════════
  const FT = (z0, x0, n = [0, 1]) => (u, v, d) => [x0 - v, 0, z0 + u];                 // no se usa la altura: cada pieza la toma de la superficie
  const topY = (x, z) => { const r = station(z).slice(1, 6 + 9 + 1); for (let i = 0; i + 1 < r.length; i++) if (x <= r[i][0] && x >= r[i + 1][0]) return lerp(r[i][1], r[i + 1][1], (r[i][0] - x) / (r[i][0] - r[i + 1][0] || 1)); return rimY(x); };
  const T = new Soup();
  for (const [z, x] of [[0.4400, 0.5158], [-0.0040, 0.5345], [-0.4440, 0.5148]]) { const F = (u, v, d) => { const X = x - v, Z = z + u; return [X, topY(X, Z) + d, Z]; }; T.boss((u, v, d) => F(u, v, d + 0.0002), box(-0.0215, 0.0215, -0.0110, 0.0110, 0.0030), 0.0010, 0.0006); }
  D(T.geo(), 'dash');
  for (const [a, b] of DEFROST) { const n = 16, st = Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n)); DK.grid(st.map(z => [[EDGE(z) - 0.0072, 1.1558, z], [EDGE(z) - 0.0164, 1.1580, z]])); const L = new Soup();
    for (const q of [-0.0068, -0.0118, -0.0168]) L.grid(st.map(z => [[EDGE(z) + q + 0.0009, 1.1566 + (q < -0.0100 ? 0.0012 : 0), z], [EDGE(z) + q - 0.0009, 1.1570 + (q < -0.0100 ? 0.0012 : 0), z]])); D(L.geo(), 'dash');
    for (let k = 1; k < 5; k++) { const z = lerp(a, b, k / 5); D(rbox(0.0100, 0.0022, 0.0022, 0.0006), 'dash', { p: [EDGE(z) - 0.0118, 1.1574, z], r: [0, 0, -0.20] }); } }
  for (const s of [1, -1]) { const C = [[0.4650, 1.1600, 0.5300], [0.4080, 1.1492, 0.5310], [0.4120, 1.1500, 0.5530], [0.4710, 1.1604, 0.5530]].map(([x, y, z]) => [x, y, s * z]), f = (u, v, d = 0) => { const p = C[0].map((c, i) => lerp(lerp(c, C[1][i], v), lerp(C[3][i], C[2][i], v), u)); return [p[0], p[1] + d, p[2]]; };
    const q = new Soup(); q.quad(f(0, 0, 0.0004), f(0, 1, 0.0004), f(1, 1, 0.0004), f(1, 0, 0.0004)); D(q.geo(), 'dark');
    const fr = [[0, 0], [0, 1], [1, 1], [1, 0]]; for (let k = 0; k < 4; k++) { const a = V3(...f(...fr[k], 0.0006)), b = V3(...f(...fr[(k + 1) % 4], 0.0006)), m = D(rbox(0.0034, 0.0022, a.distanceTo(b) + 0.0030, 0.0008), 'dash', { p: a.clone().lerp(b, 0.5).toArray() }); m.lookAt(b); }
    for (const [p, r] of [[[0.05, 0.36], [0.95, 0.02]], [[0.03, 0.72], [0.97, 0.36]], [[0.10, 0.99], [0.97, 0.70]]]) { const a = V3(...f(...p, 0.0010)), b = V3(...f(...r, 0.0010)), m = D(rbox(0.0030, 0.0026, a.distanceTo(b), 0.0008), 'dash', { p: a.clone().lerp(b, 0.5).toArray() }); m.lookAt(b); } }
  { const x0 = 0.4655, z0 = 0.3305, F = (u, v, d) => { const X = x0 - v, Z = z0 + u; return [X, topY(X, Z) + d, Z]; }, H = new Soup(); H.boss(F, box(-0.0260, 0.0260, -0.0150, 0.0150, 0.0030), 0.0016, 0.0010, { holes: [box(-0.0220, 0.0220, -0.0110, 0.0110, 0.0020)] }); D(H.geo(), 'dash');
    const B = new Soup(); B.face(F, box(-0.0222, 0.0222, -0.0112, 0.0112, 0.0020), [], 0.0004); D(B.geo(), 'dark'); D(rbox(0.0150, 0.0030, 0.0400, 0.0012), 'dash', { p: [x0 - 0.0010, topY(x0, z0) + 0.0016, z0], r: [0, 0, 0.12] }); }
  // rejillas de la pared de atrás de las ranuras de la guantera: dos rendijas cortas sobre la bandeja
  D(M.geo(0.62), 'dash'); D(DK.geo(), 'dark');

  // ════════ REJILLAS DE AIRE: marco negro con cuatro láminas atravesadas, tres paradas detrás y su perilla ════════
  const ang = Math.atan2(BAND.v[0], BAND.v[1]), onV = (k, v, d) => [BAND.at(VENT.y) + BAND.v[0] * v + BAND.n[0] * d, VENT.y + BAND.v[1] * v + BAND.n[1] * d, VENT.z[k]];
  for (const k of ['l', 'cl', 'cr', 'r']) {
    const B = (geo, kind, v, d, dz = 0) => { const p = onV(k, v, d); return add('calef_ductos', geo, kind, { ex: EX, p: [p[0], p[1], p[2] + dz], r: [0, 0, -ang] }); }, w = VENT.w - 0.0010, h = VENT.h - 0.0010;
    for (const q of [1, -1]) { B(rbox(0.0140, 0.0030, w, 0.0010), 'dark', q * (h / 2 - 0.0015), -0.0060); B(rbox(0.0140, h, 0.0030, 0.0010), 'dark', 0, -0.0060, q * (w / 2 - 0.0015)); }
    for (let i = 0; i < 4; i++) B(rbox(0.0120, 0.0016, w - 0.0050, 0.0005), 'dark', (i - 1.5) * 0.0152, -0.0052);
    for (let i = 0; i < 3; i++) B(rbox(0.0110, h - 0.0050, 0.0014, 0.0004), 'dark', 0, -0.0150, (i - 1) * 0.0112);
    B(rbox(0.0070, 0.0072, 0.0090, 0.0012), 'plastic', 0.0004, -0.0006); B(rbox(0.0090, 0.0026, 0.0030, 0.0006), 'plastic', 0.0004, -0.0070); B(rbox(0.0020, h + 0.0060, w + 0.0060, 0.0005), 'dark', 0, -0.0252);
  }

  // ════════ MARCO DE LOS RELOJES (106.19): visera por dentro, costados con sus dos huecos para interruptores, piso y labio ════════
  const K = new Soup(), Z = u => ZI + u, FQ = 0.1055;                                   // FQ: medio ancho del fondo, donde va el vidrio
  const top = onFace(0, FACE.v1, 0.0100), bot = onFace(0, FACE.v0, 0.0100), LT = [[1.0325, 0.3445], [1.1195, 0.3768]], lx = y => lerp(LT[0][1], LT[1][1], (y - LT[0][0]) / (LT[1][0] - LT[0][0]));
  const av = [0, 0.02, 0.04, 0.06, 0.075, 0.0865, 0.0915, 0.0965, 0.1015, FQ, 0.1072, 0.1160, 0.1250, 0.1350, 0.1450, 0.1550, VW], zv = [...av.slice(1).reverse().map(a => ZI - a), ...av.map(a => ZI + a)];
  // filo negro de la visera, su cielo y los triángulos de los lados
  K.grid(zv.map(z => { const [x, y] = visor(z), a = Math.abs(z - ZI), e = a <= FQ + 1e-6 ? [top[0], top[1], z] : [0.3772, 1.1192, z], m = [lerp(x + 0.0062, e[0], 0.5), lerp(y - 0.0074, e[1], 0.55), z]; return [[x + 0.0004, y - 0.0012, z], [x - 0.0006, y - 0.0040, z], [x + 0.0014, y - 0.0068, z], [x + 0.0062, y - 0.0074, z], m, e]; }));
  for (const s of [1, -1]) {
    const zo = Z(s * VW), zi = Z(s * 0.1070), F = (u, y, d) => [lx(y) - d * 0.937, y + d * 0.35, u], W = [Math.min(zo, zi), Math.max(zo, zi)];
    // dos marcos salientes, uno sobre otro, cada uno con su tapa
    const sw = [[1.0790, 1.1160], [1.0365, 1.0745]]; K.face(F, [[W[0], 1.0325], [W[1], 1.0325], [W[1], 1.1195], [W[0], 1.1195]]);
    for (const [a, b] of sw) { const c = s > 0 ? [W[0] + 0.0085, W[1] - 0.0075] : [W[0] + 0.0075, W[1] - 0.0085]; K.boss(F, box(c[0], c[1], a, b, 0.0050), 0.0055, 0.0022, { draft: 0.0020, holes: [box(c[0] + 0.0060, c[1] - 0.0060, a + 0.0045, b - 0.0045, 0.0025)] });
      K.pocket((u, y, d) => F(u, y, d + 0.0055), box(c[0] + 0.0066, c[1] - 0.0066, a + 0.0051, b - 0.0051, 0.0022), 0.0040, 0.0006); K.boss((u, y, d) => F(u, y, d + 0.0015), box(c[0] + 0.0098, c[1] - 0.0098, a + 0.0083, b - 0.0083, 0.0022), 0.0022, 0.0010); }
    // canto de afuera, y pared del fondo hasta el vidrio
    const col = (z, y, x) => [x, y, z], ys = [1.0325, 1.0550, 1.0800, 1.1195], edge = [ys.map(y => col(zo, y, lx(y))), ys.map(y => col(zo, y, lx(y) + 0.0120))]; K.grid(s > 0 ? edge.reverse() : edge);
    const yw = [1.0306, 1.0550, 1.0800, 1.1216];                                       // pasa un pelo sobre el cielo y bajo el piso, para que no quede rendija
    const inn = [yw.map(y => col(zi, y, lx(y))), yw.map(y => col(zi - s * 0.0016, y, lx(y) + 0.0030)), yw.map(y => { const t = (y - ys[0]) / (ys[3] - ys[0]); return [lerp(bot[0], top[0], t), lerp(bot[1], top[1], t), Z(s * FQ)]; })]; K.grid(s > 0 ? inn : inn.reverse());
  }
  // del vidrio a la cara: cuatro paños angostos
  { const q = (u, v, d) => onFace(u, v, d), a = [[-FQ, FACE.v0], [FQ, FACE.v0], [FQ, FACE.v1], [-FQ, FACE.v1]]; for (let i = 0; i < 4; i++) { const [u, v] = a[i], [U, W] = a[(i + 1) % 4]; K.quad(q(u, v, 0.0100), q(u, v, -0.0006), q(U, W, -0.0006), q(U, W, 0.0100)); } }
  for (const s of [1, -1]) { const z0 = Z(s * VW), z1 = Z(s * 0.1070), R = [Math.min(z0, z1), Math.max(z0, z1)].map(z => [[lx(1.0325), 1.0325, z], [lx(1.0325) + 0.0140, 1.0305, z]]); K.grid(R.reverse()); }
  // piso, que sale en un labio sobre la columna, y la pestaña con dos tornillos que cuelga por dentro
  const lip = z => { const a = Math.abs(z - ZI); return a <= 0.0790 ? [0.3222, 1.0376] : [lerp(0.3222, 0.3446, clamp((a - 0.0790) / 0.0280)), lerp(1.0376, 1.0335, clamp((a - 0.0790) / 0.0280))]; };
  K.grid([-0.1070, -0.0930, -0.0790, -0.0400, 0, 0.0400, 0.0790, 0.0930, 0.1070].map(u => { const z = Z(u), [x, y] = lip(z), q = Math.min(1, FQ / Math.max(1e-6, Math.abs(u))), zz = ZI + u * (Math.abs(u) > FQ ? q : 1); return [[bot[0], bot[1], zz], [lerp(bot[0], x, 0.5), lerp(bot[1], y, 0.52), z], [x + 0.0040, y + 0.0002, z], [x + 0.0008, y - 0.0006, z], [x, y - 0.0030, z], [x + 0.0008, y - 0.0052, z], [x + 0.0050, y - 0.0062, z], [x + 0.0062, y - 0.0140, z]]; }));
  D(K.geo(0.55), 'bezel', { part: 'tablero' });
  // vidrio, y caja del instrumento detrás de la cara
  { const g = new Soup(); g.quad(onFace(-FQ, FACE.v0, 0.0100), onFace(FQ, FACE.v0, 0.0100), onFace(FQ, FACE.v1, 0.0100), onFace(-FQ, FACE.v1, 0.0100)); D(g.geo(), 'glassc', { part: 'tablero', op: 0.07, pick: false, body: undefined });
    const c = onFace(0, (FACE.v0 + FACE.v1) / 2, -0.0235); D(rbox(0.0430, 0.1060, 0.2110, 0.0060), 'white', { part: 'tablero', p: c, r: [0, 0, -FACE.t] }); D(rbox(0.0010, 0.1064, 0.2140, 0.0004), 'dark', { part: 'tablero', p: onFace(0, (FACE.v0 + FACE.v1) / 2, -0.0012), r: [0, 0, -FACE.t] });
    for (const [u, r, h] of [[-0.0479, 0.0230, 0.0150]]) D(cylX(r, h, 28), 'dark', { part: 'tablero', p: onFace(u, -0.0075, -0.0500), r: [0, 0, -FACE.t] }); }

  // ════════ BASE DE LA PERILLA DEL AHOGADOR: cono hundido que mira hacia el conductor (hoja 18-29 del manual) ════════
  { const g = new THREE.LatheGeometry([[0.0080, -0.0060], [0.0098, -0.0010], [0.0138, 0.0034], [0.0160, 0.0044], [0.0176, 0.0032], [0.0186, -0.0010], [0.0196, -0.0100], [0.0200, -0.0200]].map(p => new THREE.Vector2(...p)), 40), m = D(g, 'dash', { p: CHOKE.p }); m.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(...CHOKE.d).normalize()); }

  // ════════ ENCENDEDOR ════════
  { const g = ctx.group('panel', ctx.world.root, LIGHTER.p, EX), q = new THREE.Quaternion().setFromUnitVectors(V3(1, 0, 0), V3(...LIGHTER.n)); g.quaternion.copy(q); const L = (geo, kind, d) => add('panel', geo, kind, { parent: g, p: [d, 0, 0], ex: null });
    L(cylX(0.0150, 0.0030, 28), 'chrome', 0.0010); L(cylX(0.0108, 0.0400, 24), 'steel', -0.0190); L(cylX(0.0088, 0.0100, 24), 'chrome', 0.0050); L(cylX(0.0128, 0.0085, 28), 'dark', 0.0140); L(cylX(0.0108, 0.0012, 28), 'plastic', 0.0187); }
}
