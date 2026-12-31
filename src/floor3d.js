// Zona de carga del furgón: escalón detrás de los asientos con su tapa al motor, piso con nervios, cajas de rueda, y tapa y cajón de la batería.
// Formas y proporciones: láminas 88, 93 y 95 del catálogo del furgón. El escalón parte donde termina el travesaño bajo los asientos (plano del
// bastidor en el manual), y de ahí al portalón quedan 1,9 m, el largo de carga publicado; su pie, leído en una foto de un furgón gemelo (±1 cm). Dónde va la tapa de la batería: foto del piso y lámina 93.
import * as THREE from 'three';
import { plate, flank, fold, loft, smooth, outward } from './frame3d.js';
import { DECK, fillet } from './shift3d.js';
import { PISO } from './geom.js';

const T = 0.0022, FT = PISO, RH = 0.0060;                        // espesor dibujado de la chapa, cara de arriba del piso y alto de los nervios
export const EDGE = 0.6455;                                         // orilla del piso frente a las correderas (|z|)
export const LOAD_Y = FT + RH;                                     // la carga se apoya sobre los nervios
export const STEP = { x: -0.530, foot: -0.648, open: [-0.197, 0.155], lid: [-0.223, 0.181] };        // borde de arriba, pie, abertura al motor y tapa (|z| desde el centro)
const KINK = [-0.545, DECK - 0.038];
const LIDF = -0.7120;                                               // pie de la tapa: baja más tendida que los paños, porque el distribuidor queda justo debajo
export const stepX = y => (y > KINK[1] ? STEP.x + (KINK[0] - STEP.x) * (DECK - y) / (DECK - KINK[1]) : KINK[0] + (STEP.foot - KINK[0]) * (KINK[1] - y) / (KINK[1] - FT));   // cara del escalón a la altura y
export const STEP_N = (() => { const a = [STEP.foot - KINK[0], FT - KINK[1]], L = Math.hypot(...a); return [a[1] / L, -a[0] / L]; })();                                     // hacia dónde mira: atrás y arriba

// línea quebrada abierta con las esquinas redondeadas; r: a cuánto de la esquina parte la curva
function bend(P, r, n = 6) {
  const out = [P[0]];
  for (let i = 1; i < P.length - 1; i++) {
    const [a, p, b] = [P[i - 1], P[i], P[i + 1]], u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), k = Math.min(r[i], lu / 2.02, lv / 2.02), s = [p[0] + u[0] / lu * k, p[1] + u[1] / lu * k], e = [p[0] + v[0] / lv * k, p[1] + v[1] / lv * k];
    for (let j = 0; j <= n; j++) { const t = j / n, q = (1 - t) ** 2, w = 2 * t * (1 - t); out.push([q * s[0] + w * p[0] + t * t * e[0], q * s[1] + w * p[1] + t * t * e[1]]); }
  }
  return [...out, P[P.length - 1]];
}
const box = (x0, x1, z0, z1, r) => fillet([[x0, z0], [x0, z1], [x1, z1], [x1, z0]], r, 5);
// estampado en la chapa: el contorno sube h con los costados inclinados. grow: cuánto se angosta arriba
const emboss = (P, y, h, grow) => { const c = [0, 1].map(k => P.reduce((s, p) => s + p[k], 0) / P.length), e = [0, 1].map(k => Math.max(...P.map(p => p[k])) - Math.min(...P.map(p => p[k])));
  const at = (g, yy) => P.map(([x, z]) => [c[0] + (x - c[0]) * (1 - 2 * g / e[0]), yy, c[1] + (z - c[1]) * (1 - 2 * g / e[1])]);
  return smooth(outward(loft([at(0, y - 0.0006), at(grow * 0.75, y + h * 0.8), at(grow, y + h)])), 0.7); };
const rib = (x0, x1, z, w = 0.042) => emboss(box(x0, x1, z - w / 2, z + w / 2, w * 0.49), FT, RH, 0.0075);                       // nervio a lo largo, de puntas redondas

export function buildFloor(ctx, I) {
  const { rbox, cylX, cylY, tube } = ctx, O = [0, 0, 0], F = (geo, kind = 'floorp', p = O, o = {}) => I(geo, kind, p, o), Z = EDGE;
  const turn = (m, n) => { m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...n)); return m; };

  // ════════ ESCALÓN: dos paños que bajan inclinados de la plataforma de los asientos y siguen un tramo sobre el piso ════════
  const SP = bend([[-0.498, DECK + T], [STEP.x, DECK + T], KINK, [-0.5910, FT + T], [-0.806, FT + T]], [0, 0.009, 0.012, 0.060, 0], 9);       // el pie, tendido: así se ve en las fotos de este furgón bajo el asiento (± 5 mm)
  const LP = d => bend([[-0.508, DECK + d], [STEP.x - 0.0025, DECK + d], [KINK[0] - 0.0030, KINK[1] + 0.0010], [LIDF - 0.0030, FT + d], [-0.762, FT + d]].map((p, i) => (i === 2 || i === 3 ? [p[0] - (d - 2 * T) * 0.9, p[1]] : p)), [0, 0.009, 0.020, 0.086, 0], 9);
  const seat = LP(T), web = [...seat.filter(p => p[0] < -0.537), ...SP.filter(p => p[0] < -0.545 && p[0] > -0.762).reverse()];      // asiento de la tapa: la orilla de cada paño sigue su curva
  for (const [z0, z1, zs] of [[-Z, STEP.open[0] - 0.045, STEP.open[0]], [STEP.open[1] + 0.045, Z, STEP.open[1]]]) {
    const inner = Math.abs(z0) < Math.abs(z1) ? z0 : z1, outer = z0 + z1 - inner, s = Math.sign(outer);
    F(flank(fold(SP, T), z0, z1)); F(smooth(flank(fold(seat, T), Math.min(inner, zs), Math.max(inner, zs)), 0.5)); F(flank(web, inner - T / 2, inner + T / 2));
    F(flank([...SP.filter(p => p[0] < -0.525 && p[0] > STEP.foot - 0.030), [STEP.foot - 0.032, FT + 0.018], [STEP.foot - 0.014, FT + 0.030], [-0.563, KINK[1]], [-0.554, DECK]], outer - s * T, outer));                                                       // orilla doblada contra el costado
  }
  const RX = [STEP.foot - 0.010, -0.794];
  for (const z of [-0.530, -0.435, 0.365, 0.480]) F(emboss(box(RX[0], RX[1], z - 0.021, z + 0.021, 0.0205), FT + T, 0.0055, 0.0075));
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) F(emboss(box(-0.672, -0.722, s * (0.632 - k * 0.026) - 0.0075, s * (0.632 - k * 0.026) + 0.0075, 0.0074), FT + T, 0.0040, 0.0030));
  for (const [z, d] of [[-0.318, 1], [0.268, -1]]) for (const k of [0, 1]) F(emboss(box(-0.722, -0.776, z + d * k * 0.034 - 0.015, z + d * k * 0.034 + 0.015, 0.012), FT + T, 0.0060, 0.0050));
  // tapa de servicio: deja ver la parte de atrás del motor. Rectángulo estampado, pie curvo, sello y seis pernos de 8 × 16
  const lid = LP(2 * T), [L0, L1] = STEP.lid, zc = (L0 + L1) / 2;
  F(smooth(flank(fold(lid, T), L0, L1), 0.5));
  F(flank(fold(LP(T * 1.55).filter(p => p[0] < -0.530 && p[0] > -0.752), T * 0.8), STEP.open[0] - 0.012, STEP.open[0] + 0.004), 'rubber'); F(flank(fold(LP(T * 1.55).filter(p => p[0] < -0.530 && p[0] > -0.752), T * 0.8), STEP.open[1] - 0.004, STEP.open[1] + 0.012), 'rubber');
  { const mid = lid.filter(p => p[0] < -0.545 && p[0] > -0.722), up = (p, i, A, d) => { const a = A[Math.max(0, i - 1)], b = A[Math.min(A.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...t); return [p[0] + t[1] / L * d, p[1] - t[0] / L * d]; };
    const R = (d, g) => { const M = mid.slice(g, mid.length - g).map((p, i, A) => up(p, i, A, d)); return M; }, ring = (d, g, w) => { const M = R(d, g); return [...M.map(p => [p[0], p[1], zc - w]), ...M.slice().reverse().map(p => [p[0], p[1], zc + w])]; };
    const bead = [[0.0002, 0, 0.158], [0.0042, 0, 0.152], [0.0046, 1, 0.142]].map(a => ring(...a));                                            // paño del medio, levantado 4 mm
    const n = Math.min(...bead.map(r => r.length)), fit = r => { const h = r.length / 2, m = n / 2, half = a => Array.from({ length: m }, (_, k) => { const q = k / (m - 1) * (a.length - 1), i = Math.min(a.length - 2, Math.floor(q)), t = q - i; return a[i].map((v, j) => v + (a[i + 1][j] - v) * t); }); return [...half(r.slice(0, h)), ...half(r.slice(h))]; };
    const B = bead.map(fit), g = loft(B, false), M = B[2].slice(0, n / 2), top = loft([M, M.map(p => [p[0], p[1], 2 * zc - p[2]])], false, true); for (const q of [g, top]) F(smooth(q, 0.6), 'floorp', O, { double: true }); }
  const bolt = (p, n) => { for (const [r, h, seg, d, k] of [[0.0088, 0.0014, 20, 0.0007, 'steel'], [0.0068, 0.0052, 6, 0.0040, 'chrome']]) turn(F(cylY(r, h, seg), k, [p[0] + n[0] * d, p[1] + n[1] * d, p[2]]), [...n, 0]); };
  const lx = KINK[0] + (LIDF - KINK[0]) * (KINK[1] - DECK + 0.055) / (KINK[1] - FT), ln = [LIDF - KINK[0], FT - KINK[1]], ll = Math.hypot(...ln);
  for (const z of [L0 + 0.022, L1 - 0.022]) { bolt([lx - 0.0022, DECK - 0.055 + 0.0020, z], [ln[1] / ll, -ln[0] / ll]); bolt([-0.742, FT + 2 * T, z], [0, 1]); }
  for (const z of [zc - 0.055, zc + 0.055]) bolt([-0.750, FT + 2 * T, z], [0, 1]);

  // ════════ PISO: una sola chapa con nervios, recortada para las ruedas ════════
  const W = 0.67, H = [-1.206, -0.145];                                                                                                        // H: centro de la tapa de la batería
  F(plate([[STEP.foot - 0.004, -EDGE], [-1.437, -EDGE], [-1.440, -W], [-1.495, -W], [-1.495, -0.497], [-2.185, -0.497], [-2.185, -W], [-2.345, -0.662], [-2.375, -0.645], [-2.39, -0.620], [-2.39, 0.620], [-2.375, 0.645], [-2.345, 0.662], [-2.185, W], [-2.185, 0.497], [-1.495, 0.497], [-1.495, W], [-1.440, W], [-1.437, EDGE], [STEP.foot - 0.004, EDGE], [STEP.foot - 0.004, STEP.open[1]], [-0.735, STEP.open[1]], [-0.735, STEP.open[0]], [STEP.foot - 0.004, STEP.open[0]]], FT - 0.0025, FT, [box(H[0] - 0.126, H[0] + 0.126, H[1] - 0.084, H[1] + 0.084, 0.030).reverse(), Array.from({ length: 16 }, (_, k) => [-2.3737 + 0.0072 * Math.cos(k / 8 * Math.PI), -0.1500 - 0.0072 * Math.sin(k / 8 * Math.PI)])]));   // con el agujero del perno de la rueda de repuesto
  const X0 = -0.830, G = [-1.136, -1.006], RR = [-1.316, -1.416], X1 = -2.350;
  for (const z of [0.380, 0.245, 0.119]) F(rib(X0, G[0], z)); F(rib(X0, G[0] + 0.02, -0.005)); for (const z of [-0.115, -0.241, -0.355]) F(rib(X0, G[1], z));              // adelante: más cortos a la izquierda, por la batería
  for (const z of [0.488, -0.482]) { F(rib(X0, -1.462, z)); F(rib(-1.480, X1, z * 0.955)); }                                                                              // los dos largos
  for (const z of [0.612, -0.598]) F(rib(X0, -1.452, z, 0.038));                                                                                                          // orillas, hasta las cajas de rueda
  for (const [z, x] of [[0.360, RR[0]], [0.240, RR[0]], [0.120, RR[0]], [0, RR[0] - 0.06], [-0.120, RR[1]], [-0.240, RR[1]], [-0.360, RR[1]]]) F(rib(x, X1, z));
  for (const s of [-1, 1]) F(rib(-2.232, -2.352, s * 0.585, 0.050));                                                                                                        // esquinas de atrás

  // ════════ CAJAS DE RUEDA: chapa hueca, con lugar para que la rueda suba, y tres refuerzos estampados arriba ════════
  // Alto, largo y caída de las dos puntas: foto del piso de carga de un furgón gemelo (±1,5 cm); la de adelante baja tendida
  { const y = 0.7600, a = bend([[-1.4935, FT - 0.0022], [-1.5055, FT + 0.0200], [-1.6920, y], [-2.1240, y], [-2.1860, FT + 0.0050], [-2.1870, FT]], [0, 0.012, 0.050, 0.038, 0.003, 0], 8);
    for (const s of [1, -1]) { F(smooth(flank(fold(a, 0.004), s * 0.495, s * 0.6495), 0.5)); F(flank(a, s * 0.495, s * 0.499)); for (const x of [-1.775, -1.905, -2.035]) F(smooth(emboss(box(x - 0.021, x + 0.021, s * 0.520, s * 0.640, 0.020), y, 0.005, 0.006), 0.7)); } }

  // ════════ BATERÍA: tapa con su sello y manilla abatible, y el cajón que cuelga del piso (lámina 95) ════════
  { const [x, z] = H, L = 0.159, D = 0.131, P = (g, r) => box(x - L + g, x + L - g, z - D + g, z + D - g, r), y = FT + 0.0060;
    F(plate(P(0.002, 0.044), FT, y, [P(0.022, 0.030).reverse()]), 'rubber');                                                                                              // sello
    F(plate(P(0, 0.046), y, y + 0.0020)); F(emboss(P(0.040, 0.026), y + 0.0020, 0.0044, 0.006)); F(emboss(P(0.058, 0.016), y + 0.0064, 0.0016, 0.003));
    const yh = y + 0.0080; F(plate(box(x - 0.040, x + 0.022, z - 0.060, z - 0.010, 0.008), yh - 0.0004, yh + 0.0004), 'dark');                                              // hueco de la manilla
    F(tube([[x - 0.030, yh + 0.0032, z - 0.052], [x + 0.008, yh + 0.0032, z - 0.052], [x + 0.014, yh + 0.0032, z - 0.046], [x + 0.014, yh + 0.0032, z - 0.024], [x + 0.008, yh + 0.0032, z - 0.018], [x - 0.030, yh + 0.0032, z - 0.018]], 0.0028, false, 40), 'chrome');
    F(rbox(0.018, 0.0022, 0.046, 0.001), 'steel', [x - 0.030, yh + 0.0052, z - 0.035]);
    for (const s of [-1, 1]) { F(rbox(0.030, 0.0018, 0.022, 0.0008), 'steel', [x + s * (L - 0.019), y + 0.0028, z]); F(cylY(0.0048, 0.0024, 14), 'chrome', [x + s * (L - 0.019), y + 0.0048, z]);        // tornillo del resorte que la mantiene cerrada
      F(tube([[x + s * (L - 0.028), y - 0.0010, z], [x + s * (L - 0.036), y - 0.0100, z], [x + s * (L - 0.031), y - 0.0180, z], [x + s * (L - 0.038), y - 0.0240, z]], 0.0022, false, 16), 'spring');
      for (const q of [-1, 1]) F(cylY(0.0055, 0.0016, 14), 'rubber', [x + q * 0.062, y + 0.0028, z + s * (D - 0.017)]); }
    // cajón de chapa: más ancho arriba, con su pestaña atornillada por debajo del piso
    const c = (w, d, r, h) => box(x - w, x + w, z - d, z + d, r).map(([a, b]) => [a, h, b]), y0 = 0.3040, U = FT - 0.0025;                                          // y0: su fondo, leído en la foto de abajo de un furgón gemelo (±1 cm)
    F(smooth(loft([c(0.1245, 0.0850, 0.012, y0), c(0.1245, 0.0850, 0.012, FT - 0.0605), c(0.1330, 0.0950, 0.016, FT - 0.0305), c(0.1330, 0.0950, 0.016, U)], false), 0.6), 'floorp', O, { double: true }); F(plate(c(0.1245, 0.0850, 0.012, 0).map(p => [p[0], p[2]]), y0, y0 + 0.002));
    F(plate(fillet([[x - 0.1325, z - 0.122], [x - 0.1325, z + 0.122], [x + 0.158, z + 0.122], [x + 0.158, z - 0.122]], [0.004, 0.004, 0.022, 0.022], 5), U - 0.0022, U, [box(x - 0.1310, x + 0.1310, z - 0.0930, z + 0.0930, 0.016).reverse()]));
    for (const [a, b] of [[0.146, 0.080], [-0.108, 0.1080]]) for (const q of [-1, 1]) F(cylY(0.0062, 0.0040, 14), 'chrome', [x + a, U - 0.0042, z + q * b]);      // atrás no hay pestaña: ahí está el travesaño 5
    const st = box(0.342, 0.474, z - 0.052, z + 0.052, 0.012).map(([h, b]) => [x + 0.1245, h, b]), sc = st.map(([a, h, b]) => [a + 0.0035, 0.408 + (h - 0.408) * 0.94, z + (b - z) * 0.92]); F(smooth(loft([st, sc], 'b'), 0.7), 'floorp', O, { double: true });   // refuerzo estampado de adelante
  }
}
