// Cabina: asientos con su reclinador, cinturones de tres puntas, parasoles, espejo interior y agarraderas. Formas de las láminas 116, 130
// y 137 del catálogo; proporciones y lugar, de fotos de un furgón gemelo, con la ventana de la puerta y la plataforma por escala (±2 cm).
import * as THREE from 'three';
import { flank, loft, outward, plate, smooth } from './frame3d.js';
import { lathe } from './engine3d.js';
import { CAP, DECK, fillet } from './shift3d.js';
import { BELT, deckY } from './seatbox3d.js';
import { FRAME, inset, onSideIn } from './inner3d.js';
import { sweep, thin } from './doors3d.js';

const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, V = (...a) => new THREE.Vector3(...a), S = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
// tabla suave [t, valor]: une los puntos con curvas que no se pasan
const curve = T => t => { let i = 1; while (i < T.length - 1 && T[i][0] < t) i++; const a = T[i - 1], b = T[i], u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), p = T[i - 2] || a, q = T[i + 1] || b, h = b[0] - a[0], m0 = (b[1] - p[1]) / ((b[0] - p[0]) || 1) * h, m1 = (q[1] - a[1]) / ((q[0] - a[0]) || 1) * h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a[1] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[1] + (u3 - u2) * m1; };
// contorno cerrado con n puntos a la misma distancia
const even = (P, n) => { const c = [0]; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; c.push(c[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); }); return Array.from({ length: n }, (_, k) => { const L = k / n * c[P.length]; let i = 1; while (c[i] < L) i++; const a = P[i - 1], b = P[i % P.length], t = (L - c[i - 1]) / ((c[i] - c[i - 1]) || 1); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; }); };

const ZS = 0.330;                                                                   // centro de cada asiento
// ——— cojín: anillos en planta que suben por el costado y se cierran arriba; el paño baja un poco hacia atrás y los bordes quedan más altos ———
const CUSH = even(fillet([[0.050, -0.200], [0.050, 0.200], [-0.060, 0.222], [-0.300, 0.217], [-0.448, 0.196], [-0.448, -0.196], [-0.300, -0.217], [-0.060, -0.222]], [0.075, 0.075, 0.12, 0.12, 0.045, 0.045, 0.12, 0.12], 8), 72);
const cushTop = (x, z) => 0.9000 - 0.0200 * S((-0.02 - x) / 0.40) - 0.0050 * S((x + 0.03) / 0.08) + 0.0075 * (Math.abs(z) / 0.21) ** 3 - 0.0035;
function cushion() {
  const cx = -0.200, ring = ([d, h]) => CUSH.map(([x, z]) => { const X = cx + (x - cx) * (1 - d / 0.250), Z = z * (1 - d / 0.215), y0 = 0.8060; return [X, y0 + (cushTop(X, Z) - y0) * h, Z]; });
  return smooth(outward(loft([[0.020, 0], [0.006, 0.015], [0, 0.10], [-0.0030, 0.34], [-0.0025, 0.58], [0.0030, 0.78], [0.0115, 0.905], [0.0250, 0.975], [0.0480, 1], [0.0850, 1.002], [0.120, 1.001], [0.160, 1], [0.195, 1], [0.2146, 1]].map(ring), false)), 0.8);
}
// ——— respaldo con la cabecera integrada: hombros anchos, cuello y cabecera angosta; reclinado unos 10° ———
const LB = 0.745, LEAN = t => 0.105 + 0.130 * t, AX = (() => { const n = 60, P = [[-0.4680, 0.8600]]; for (let k = 0; k < n; k++) { const a = LEAN((k + 0.5) / n), q = P[k]; P.push([q[0] - Math.sin(a) * LB / n, q[1] + Math.cos(a) * LB / n]); } return t => { const k = Math.min(n - 1, Math.floor(t * n)), u = t * n - k; return [lerp(P[k][0], P[k + 1][0], u), lerp(P[k][1], P[k + 1][1], u)]; }; })();
const BW = curve([[0, 0.176], [0.05, 0.194], [0.15, 0.210], [0.35, 0.220], [0.50, 0.215], [0.60, 0.202], [0.675, 0.180], [0.725, 0.152], [0.760, 0.136], [0.82, 0.130], [0.90, 0.128], [0.955, 0.121], [0.985, 0.105], [1, 0.080]]);
const BF = curve([[0, 0.036], [0.06, 0.050], [0.20, 0.060], [0.40, 0.055], [0.62, 0.047], [0.74, 0.044], [0.83, 0.050], [0.93, 0.047], [0.985, 0.034], [1, 0.018]]), BR = curve([[0, 0.030], [0.06, 0.040], [0.30, 0.044], [0.60, 0.040], [0.74, 0.036], [0.90, 0.036], [0.985, 0.027], [1, 0.015]]);
const backAt = (t, z, n) => { const [x, y] = AX(t), a = LEAN(t); return [x + Math.cos(a) * n, y + Math.sin(a) * n, z]; };                                    // n: hacia adelante del eje
const bow = (t, z) => 1 + 0.13 * (Math.min(1, Math.abs(z) / BW(t)) ** 2 - 0.4) * S((0.72 - t) / 0.12), frontN = (t, z) => BF(t) * bow(t, z) * (1 - Math.min(1, Math.abs(z) / BW(t)) ** 4) ** 0.25;
function backrest() {
  const T = [0, 0.012, 0.03, 0.06, 0.10, 0.16, 0.23, 0.31, 0.39, 0.47, 0.54, 0.60, 0.645, 0.685, 0.715, 0.740, 0.765, 0.80, 0.85, 0.90, 0.94, 0.965, 0.983, 0.994, 1], N = 44, sg = Math.sign;
  return smooth(outward(loft(T.map(t => Array.from({ length: N }, (_, k) => { const a = k / N * TAU, c = Math.cos(a), q = Math.sin(a), z = BW(t) * sg(c) * Math.abs(c) ** 0.5, h = sg(q) * Math.abs(q) ** 0.5; return backAt(t, z, h > 0 ? BF(t) * bow(t, z) * h : BR(t) * h); })))), 0.9);
}

export function buildCabin(ctx, EX) {
  const { rbox, cylX, cylY, cylZ, tube } = ctx, O = [0, 0, 0], put = (part, body) => (geo, kind, p = O, o = {}) => ctx.add(part, geo, kind, { p, body, ex: EX[part], ...o });
  const D0 = 0.790, LIFT = DECK - D0, A = (geo, kind, p = O, o = {}) => ctx.add('asientos', geo, kind, { p: [p[0], p[1] + LIFT, p[2]], body: 'seat', ex: EX.asientos, ...o }), C = put('cinturones', 'seat'), P = put('parasoles', 'int'), at = (m, from, to) => { m.quaternion.setFromUnitVectors(V(...from).normalize(), V(...to).normalize()); return m; };

  // ════════ ASIENTOS (lámina 130) ════════
  for (const s of [1, -1]) {
    const Z = s * ZS, seam = (pts, r = 0.0014) => A(thin(pts, r, pts.length * 2, false, 4), 'seam');
    A(cushion().translate(0, 0, Z), 'seat'); A(backrest().translate(0, 0, Z), 'seat');
    // costuras: el cordón de la orilla del cojín, el paño del medio y, en el respaldo, dos largas y dos atravesadas
    { const e = CUSH.map(([x, z]) => { const X = -0.200 + (x + 0.200) * (1 - 0.0118 / 0.250), q = z * (1 - 0.0118 / 0.215), y0 = 0.8060; return V(X, y0 + (cushTop(X, q) - y0) * 0.913, Z + q); }); A(thin(e, 0.0019, 96, true, 5), 'seam');
      const on = (x, z) => [x, cushTop(x, z) + 0.0004, Z + z]; seam([[-0.405, -0.112], [-0.30, -0.114], [-0.18, -0.115], [-0.075, -0.114], [-0.045, -0.106], [-0.034, -0.085], [-0.031, 0], [-0.034, 0.085], [-0.045, 0.106], [-0.075, 0.114], [-0.18, 0.115], [-0.30, 0.114], [-0.405, 0.112]].map(p => on(...p)));
      const f = (t, z) => { const p = backAt(t, z, frontN(t, z) + 0.0003); return [p[0], p[1], Z + p[2]]; }, line = (z, a, b) => seam(Array.from({ length: 13 }, (_, k) => f(lerp(a, b, k / 12), z)));
      for (const z of [-0.116, 0.116]) line(z, 0.045, 0.695); for (const [t, w] of [[0.385, 0.116], [0.700, 0.160]]) seam(Array.from({ length: 11 }, (_, k) => f(t + (w > 0.12 ? 0.012 * Math.abs(k - 5) / 5 : 0), lerp(-w, w, k / 10)))); }
    // base: bandeja de chapa negra que tapa la abertura de la plataforma. Se levanta con el asiento para llegar al motor; un fierro la toma por delante al gancho
    { const t = fillet([[0.0420, 0.124], [0.0420, 0.590], [-0.2860, 0.590], [-0.3090, 0.5480], [-0.452, 0.5480], [-0.452, 0.124]], [0.045, 0.075, 0.020, 0.030, 0.030, 0.030], 7), R = (d, y) => inset(t, d).map(([x, z]) => [x, y, s * z]);
      A(smooth(outward(loft([R(0.0022, D0 + 0.0002), R(0, D0 + 0.0006), R(0, D0 + 0.0085), R(0.0035, D0 + 0.0115), R(0.0110, D0 + 0.0120), R(0.0230, D0 + 0.0118)], 'b')), 0.6), 'trim', O, { double: true });
      for (const x of [-0.280, -0.175, -0.070]) A(rbox(0.034, 0.0036, 0.060, 0.0016), 'trim', [x, D0 + 0.0100, s * 0.548]);                          // estampados de la orilla que se ve junto a la puerta
      for (const z of [0.170, 0.490]) A(rbox(0.430, 0.0130, 0.026, 0.002), 'dark', [-0.200, D0 + 0.0178, s * z]);                                      // rieles sobre los que va el cojín
      A(thin([[0.0200, D0 + 0.0170, Z - 0.0420], [0.0400, D0 + 0.0170, Z - 0.0420], [0.0540, D0 + 0.0150, Z - 0.0400], [0.0800, D0 + 0.0040, Z - 0.0340], [0.0900, D0 - 0.0060, Z - 0.0270], [0.0905, D0 - 0.0180, Z - 0.0190], [0.0890, D0 - 0.0230, Z - 0.0140], [0.0885, D0 - 0.0235, Z], [0.0890, D0 - 0.0230, Z + 0.0140], [0.0905, D0 - 0.0180, Z + 0.0190], [0.0900, D0 - 0.0060, Z + 0.0270], [0.0800, D0 + 0.0040, Z + 0.0340], [0.0540, D0 + 0.0150, Z + 0.0400], [0.0400, D0 + 0.0170, Z + 0.0420], [0.0200, D0 + 0.0170, Z + 0.0420]], 0.0027, 90, false, 8), 'steel'); }   // fierro que se engancha adelante
    // reclinador, por el lado de la puerta: brazo al respaldo, tapa gris y palanca corta. Al otro lado, una bisagra simple
    { const z = 0.330 + 0.2150, q = [-0.4600, 0.8690], F = (l, a, b, k) => A(flank(l, s * a, s * b), k), arm = t => { const p = backAt(t, 0, 0); return [p[0], p[1]]; }, u = arm(0.20);
      F(fillet([[-0.4180, 0.8020], [-0.4180, 0.8420], [-0.4420, 0.8860], [-0.4760, 0.8860], [-0.4960, 0.8560], [-0.4960, 0.8020]], 0.010), z, z + 0.0030, 'dark');
      F(fillet([[q[0] + 0.0190, q[1] - 0.0100], [u[0] + 0.0130, u[1]], [u[0] - 0.0130, u[1] + 0.0020], [q[0] - 0.0220, q[1] + 0.0040], [q[0] - 0.0060, q[1] - 0.0220]], 0.008), z + 0.0032, z + 0.0062, 'dark'); for (const t of [0.10, 0.17]) { const p = arm(t); A(cylZ(0.0066, 0.0050, 6), 'chrome', [...p, s * (z + 0.0086)]); }
      { const D = even(fillet([[q[0] + 0.0400, 0.8260], [q[0] + 0.0420, 0.8800], [q[0] + 0.0200, 0.9130], [q[0] - 0.0220, 0.9130], [q[0] - 0.0430, 0.8800], [q[0] - 0.0400, 0.8260]], [0.010, 0.026, 0.026, 0.026, 0.026, 0.010], 6), 44); A(smooth(outward(loft([[0, 0.0066], [0, 0.0200], [0.0020, 0.0236], [0.0060, 0.0252], [0.0140, 0.0258]].map(([d, w]) => inset(D, d).map(([x, y]) => [x, y, s * (z + w)])))), 0.6), 'handle'); }
      A(sweep([[q[0] + 0.0060, 0.8560, s * (z + 0.0270)], [q[0] + 0.0200, 0.8590, s * (z + 0.0300)], [q[0] + 0.0480, 0.8660, s * (z + 0.0320)], [q[0] + 0.0820, 0.8700, s * (z + 0.0320)]], t => lerp(0.0200, 0.0150, t), t => lerp(0.0100, 0.0080, t), [0, 1, 0], 16), 'handle'); A(cylZ(0.0062, 0.0360, 16), 'chrome', [q[0] + 0.0060, 0.8560, s * (z + 0.0100)]);
      const w = 0.330 - 0.2060; F(fillet([[-0.4300, 0.7940], [-0.4300, 0.8350], [-0.4600, 0.9000], [-0.4800, 0.9000], [-0.4860, 0.8350], [-0.4780, 0.7940]], 0.008), w - 0.0030, w, 'dark'); A(cylZ(0.0085, 0.0090, 18), 'chrome', [-0.4620, 0.8690, s * (w - 0.0030)]); }
  }

  // ════════ CINTURONES (lámina 137) ════════
  for (const s of [1, -1]) {
    const M = onSideIn(s), X = -0.4920, web = (pts, n = 40) => C(sweep(pts.map(p => M(...p)), 0.0470, 0.0014, [1, 0, 0], n, 0), 'belt'), F0 = FRAME;
    // carrete en el pilar, con su tapa; por dentro del pilar, el protector
    { const box = (y0, y1, x, d) => fillet([[X - x, y0], [X - x, y1], [X + x, y1], [X + x, y0]], 0.010, 4).map(([a, b]) => M(a, b, d));
      C(smooth(outward(loft([box(0.990, 1.206, 0.0300, F0 - 0.0002), box(0.990, 1.206, 0.0300, F0 + 0.0240), box(1.000, 1.206, 0.0285, F0 + 0.0370), box(1.030, 1.202, 0.0255, F0 + 0.0450), box(1.050, 1.196, 0.0200, F0 + 0.0470)])), 0.6), 'trim'); C(rbox(0.0500, 0.0040, 0.0100, 0.001), 'dark', M(X, 1.2070, F0 + 0.0140));
      for (const y of [1.066, 1.182]) C(cylZ(0.0036, 0.0020, 12), 'dark', M(X, y, F0 + 0.0474)); C(rbox(0.0660, 0.1250, 0.0260, 0.006), 'trim', M(X, 1.1000, F0 - 0.0140)); }
    // guía de arriba: placa con ranura, perno y su capuchón
    { const y = 1.4200, dw = (M(X, y + 0.02, 0)[2] - M(X, y - 0.02, 0)[2]) / 0.04, cap = [[-0.0230, -0.0330], [-0.0230, 0.0060], [-0.0150, 0.0260], [0.0150, 0.0260], [0.0230, 0.0060], [0.0230, -0.0330]], K = even(fillet(cap, [0.006, 0.010, 0.012, 0.012, 0.010, 0.006], 5), 40); void dw;
      C(smooth(outward(loft([[0, F0 + 0.0002], [0, F0 + 0.0130], [0.0020, F0 + 0.0180], [0.0065, F0 + 0.0205]].map(([d, w]) => inset(K, d).map(([a, b]) => M(X + a, y + b, w))))), 0.6), 'trim'); C(rbox(0.0540, 0.0070, 0.0110, 0.003), 'chrome', M(X, y - 0.0310, F0 + 0.0170)); }
    web([[X, 1.2040, F0 + 0.0140], [X, 1.2600, F0 + 0.0130], [X, 1.3300, F0 + 0.0120], [X, 1.3870, F0 + 0.0115]]); C(sweep([...[[X, 1.3870, F0 + 0.0225], [X + 0.0006, 1.3400, F0 + 0.0330], [X + 0.0014, 1.2500, F0 + 0.0510], [X + 0.0022, 1.1300, F0 + 0.0560], [X + 0.0040, 1.0100, F0 + 0.0540], [X + 0.0090, 0.9300, F0 + 0.0500]].map(p => M(...p)), [-0.4680, 0.8720, s * 0.6020], [-0.4400, 0.8180, s * 0.6000], [-0.4050, 0.7660, s * 0.5900], [-0.3780, 0.7330, s * 0.5760]], 0.0470, 0.0014, [1, 0, 0], 72, 0), 'belt');
    C(sweep([[X, 1.3870, F0 + 0.0115], [X, 1.3950, F0 + 0.0130], [X, 1.3965, F0 + 0.0170], [X, 1.3950, F0 + 0.0212], [X, 1.3870, F0 + 0.0225]].map(p => M(...p)), 0.0470, 0.0014, [1, 0, 0], 16, 0), 'belt');   // pasa por la ranura y vuelve
    // lengüeta, botón que la sujeta y anclaje de abajo
    C(rbox(0.0600, 0.0230, 0.0110, 0.004), 'trim', M(X + 0.0030, 0.9950, F0 + 0.0535)); C(rbox(0.0240, 0.0480, 0.0022, 0.004), 'chrome', M(X + 0.0030, 0.9640, F0 + 0.0560)); C(cylZ(0.0065, 0.0050, 16), 'trim', M(X + 0.0044, 0.9250, F0 + 0.0462));
    // anclaje de abajo: orejeta doblada con su perno, sobre la plataforma, entre el asiento y la puerta
    { const m = C(rbox(0.0300, 0.0030, 0.0480, 0.0012), 'dark', [-0.3700, 0.7270, s * 0.5735]); m.rotation.z = -0.88; C(rbox(0.0480, 0.0030, 0.0360, 0.0012), 'dark', [-0.3420, deckY(-0.342, 0.571) + 0.0024, s * 0.5710]); C(cylY(0.0120, 0.0018, 20), 'steel', [-0.3420, DECK + 0.0048, s * 0.5710]); C(cylY(0.0092, 0.0070, 6), 'chrome', [-0.3420, DECK + 0.0092, s * 0.5710]); }
    // hebilla: sale por el costado del puente de la consola, inclinada hacia adelante, y va tomada atrás a la plataforma
    { const b = V(BELT.x - 0.0420, BELT.y - 0.0440, s * (BELT.z - 0.0035)), a = V(-0.3480, DECK + 0.0070, s * 0.0300), d = V(BELT.x, BELT.y, s * BELT.z).sub(b), u = d.clone().normalize().toArray(), q = d.clone().normalize();
      C(sweep([a.toArray(), [-0.3300, DECK + 0.0220, s * 0.0330], [-0.2900, DECK + 0.0640, s * 0.0430], b.clone().addScaledVector(q, 0.0040).toArray()], 0.0240, 0.0120, [0, 0, 1], 24), 'trim'); C(rbox(0.0400, 0.0034, 0.0260, 0.001), 'dark', [a.x - 0.0040, CAP + 0.0017, a.z]); C(cylY(0.0082, 0.0070, 6), 'chrome', [a.x - 0.0060, CAP + 0.0066, a.z]);
      const c = b.clone().addScaledVector(q, 0.0300).toArray(), e = b.clone().addScaledVector(q, 0.0600).toArray(); at(C(rbox(0.0340, 0.0620, 0.0215, 0.006), 'trim', c), [0, 1, 0], u); at(C(rbox(0.0220, 0.0050, 0.0130, 0.002), 'red', e), [0, 1, 0], u); }
  }

  // ════════ PARASOLES, ESPEJO INTERIOR Y AGARRADERAS (lámina 116) ════════
  for (const s of [1, -1]) {
    // parasol gris, levantado contra el techo, con su varilla y el soporte del rincón
    const A0 = [0.1720, 1.6375], B0 = [0.0380, 1.6965], LV = Math.hypot(B0[0] - A0[0], B0[1] - A0[1]), eb = [(B0[0] - A0[0]) / LV, (B0[1] - A0[1]) / LV], nn = [eb[1], -eb[0]].map(v => -v), T = 0.0078, map = (a, b, c) => [A0[0] + eb[0] * b + nn[0] * c, A0[1] + eb[1] * b + nn[1] * c, s * a];
    const W = even(fillet([[0.0980, 0], [0.3860, 0], [0.3960, 0.0150], [0.4600, 0.0150], [0.4600, LV], [0.0980, LV]], [0.026, 0.008, 0.008, 0.014, 0.026, 0.026], 6), 80);
    P(smooth(outward(loft([[0.0090, -T], [0.0030, -T * 0.86], [0.0005, -T * 0.45], [0, 0], [0.0005, T * 0.45], [0.0030, T * 0.86], [0.0090, T]].map(([d, c]) => inset(W, d).map(([a, b]) => map(a, b, c))))), 0.7), 'lining2'); P(thin(inset(W, 0.0070).map(([a, b]) => map(a, b, T * 0.97)), 0.0010, 80, true, 4), 'vinyl');
    P(tube([map(0.3300, 0.0070, 0), map(0.4000, 0.0070, 0), map(0.4600, 0.0070, 0), map(0.4720, 0.0062, -0.0008), map(0.4790, 0.0030, -0.0060)], 0.0036, false, 30), 'chrome'); { const c = map(0.4790, 0.0020, -0.0105), m = P(rbox(0.0300, 0.0070, 0.0260, 0.002), 'lining2', c); m.rotation.z = Math.atan2(eb[1], eb[0]) + Math.PI; for (const dx of [-0.0095, 0.0095]) at(P(cylY(0.0034, 0.0022, 12), 'chrome', [c[0] + eb[0] * dx + nn[0] * 0.0040, c[1] + eb[1] * dx + nn[1] * 0.0040, c[2]]), [0, 1, 0], [nn[0], nn[1], 0]); }
    // agarradera negra en el pilar del parabrisas, para subir
    { const p0 = V(0.4080, 1.3440, s * 0.5760), p1 = V(0.2600, 1.5120, s * 0.5300), d = p1.clone().sub(p0).normalize(), n = V(-0.70, -0.62, -s * 0.42), o = n.addScaledVector(d, -n.dot(d)).normalize(), q = (p, a, b) => p.clone().addScaledVector(o, a).addScaledVector(d, b).toArray(), L = p0.distanceTo(p1); void L;
      P(sweep([q(p0, 0, 0), q(p0, 0.0200, 0.0030), q(p0, 0.0400, 0.0160), q(p0, 0.0480, 0.0420), q(p0, 0.0480, 0.1100), q(p1, 0.0480, -0.0420), q(p1, 0.0400, -0.0160), q(p1, 0.0200, -0.0030), q(p1, 0, 0)], 0.0230, 0.0160, d.clone().cross(o).toArray(), 46), 'trim');
      for (const [p, e] of [[p0, -1], [p1, 1]]) { at(P(new THREE.CylinderGeometry(0.0150, 0.0175, 0.0100, 20), 'trim', q(p, 0.0040, e * 0.0040)), [0, 1, 0], o.toArray()); at(P(cylY(0.0056, 0.0030, 14), 'chrome', q(p, 0.0100, e * 0.0110)), [0, 1, 0], o.toArray()); } }
  }
  // espejo: base atornillada al frente del techo, brazo con rótula y cabeza ancha, vuelta hacia el conductor
  { const b = V(0.2120, 1.6490, 0), n = V(-0.55, -0.835, 0).normalize(), h = V(0.1740, 1.5640, -0.0060), f = V(-0.955, -0.030, -0.295).normalize(); at(P(rbox(0.0440, 0.0090, 0.0340, 0.003), 'trim', b.clone().addScaledVector(n, 0.0040).toArray()), [0, 1, 0], n.toArray()); for (const dx of [-0.0140, 0.0140]) at(P(cylY(0.0036, 0.0024, 12), 'chrome', [b.x + 0.835 * dx + n.x * 0.0092, b.y - 0.55 * dx + n.y * 0.0092, 0]), [0, 1, 0], n.toArray());
    P(sweep([b.clone().addScaledVector(n, 0.0060).toArray(), [0.2030, 1.6300, 0], [0.1960, 1.6020, -0.0010], [0.1880, 1.5780, -0.0030], h.clone().addScaledVector(f, -0.0110).toArray()], t => lerp(0.0150, 0.0110, t), t => lerp(0.0110, 0.0090, t), [0, 0, 1], 20), 'trim'); P(new THREE.SphereGeometry(0.0085, 18, 12), 'trim', h.clone().addScaledVector(f, -0.0100).toArray());
    const u = V(0, 1, 0).addScaledVector(f, -f.y).normalize(), w = u.clone().cross(f), K = even(fillet([[-0.1000, -0.0230], [-0.1020, 0.0060], [-0.0900, 0.0260], [0.0900, 0.0260], [0.1020, 0.0060], [0.1000, -0.0230]], [0.014, 0.02, 0.018, 0.018, 0.02, 0.014], 6), 60), R = (d, c) => inset(K, d).map(([a, e]) => h.clone().addScaledVector(w, a).addScaledVector(u, e).addScaledVector(f, c).toArray());
    P(smooth(outward(loft([R(0.0140, -0.0125), R(0.0060, -0.0112), R(0.0010, -0.0060), R(0, 0), R(0, 0.0060), R(0.0014, 0.0078), R(0.0034, 0.0078), R(0.0038, 0.0062)])), 0.7), 'trim'); P(smooth(outward(loft([R(0.0038, 0.0040), R(0.0038, 0.0066)])), 0.5), 'mirror'); }
}
