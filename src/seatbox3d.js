// Caja de los asientos, sobre el motor: plataforma con su abertura, frente inclinado, tapa central con el lomo de los cables, y consola con el
// cajón de adelante, la boca del freno de mano, el marco del fuelle y la bandeja. Formas: láminas 88, 97, 106 y 121 del catálogo. Medidas: treinta
// fotos de un furgón gemelo, enlazadas entre sí, cuatro de ellas con los asientos levantados (±5 a 10 mm).
import * as THREE from 'three';
import { fold, flank, loft, plate, smooth } from './frame3d.js';
import { inset, sheet } from './inner3d.js';
import { CAP, DECK, HUMP, LEV, fillet } from './shift3d.js';
import { Soup } from './dash3d.js';
import { STEP } from './floor3d.js';

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), S = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const tab = (T, v) => { if (v <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (v <= T[i][0]) return lerp(T[i - 1][1], T[i][1], (v - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return T[T.length - 1][1]; };   // tabla [de, a], de menor a mayor
const soft = (T, v, w) => (tab(T, v - w) + 2 * tab(T, v) + tab(T, v + w)) / 4;

// ════════ superficie: altura de la plataforma y frente de la caja, según lo que se aleja del centro ════════
// adelante la chapa baja hacia los lados, hasta quedar casi a ras con las torres de los puntales, y vuelve a subir junto a las puertas
const DIP = [[0.105, 0], [0.140, 0.004], [0.165, 0.009], [0.207, 0.014], [0.258, 0.021], [0.312, 0.029], [0.350, 0.0300], [0.390, 0.0262], [0.435, 0.0165], [0.470, 0.012], [0.510, 0.005], [0.555, 0.002], [0.640, 0.002]];
export const deckY = (x, z) => DECK - soft(DIP, Math.abs(z), 0.010) * S((x + 0.140) / 0.060);
const FRONT = [[0, 0.1000], [0.105, 0.0990], [0.130, 0.0850], [0.180, 0.0715], [0.250, 0.0640], [0.350, 0.0585], [0.450, 0.0600], [0.550, 0.0640], [0.640, 0.0640]];      // canto de adelante de la plataforma
const LOW = 0.1145;                                                               // el pie del frente va parejo; arriba se mete hacia atrás, y deja lugar para las piernas
export const boxFront = (y, z) => { const a = Math.abs(z), X = soft(FRONT, a, 0.012), Y = deckY(0.03, z); return lerp(X, LOW, tab(a < 0.392 ? [[0.585, 1], [0.620, 0.74], [0.648, 0.42], [Y - 0.030, 0.12], [Y - 0.014, 0]].map(([q, t]) => [q, t]) : [[0.640, 0.98], [0.644, 0.72], [0.651, 0.54], [0.661, 0.32], [Y - 0.027, 0.10], [Y - 0.014, 0]], y)); };   // cara de afuera del frente a la altura y
// orilla de atrás y de los lados de la abertura [x, |z|]
export const OPEN = [[-0.4320, 0], [-0.4315, 0.1000], [-0.4295, 0.2200], [-0.4210, 0.3200], [-0.4110, 0.4100], [-0.4050, 0.4700], [-0.3950, 0.5130], [-0.3760, 0.5320], [-0.3450, 0.5395], [-0.2400, 0.5400], [-0.1200, 0.5400], [-0.1020, 0.5430], [-0.0880, 0.5530], [-0.0600, 0.5560], [0.0035, 0.5560]];

export function buildSeatBox(ctx, I) {
  const { cylX, cylY, cylZ, rbox, tube } = ctx, O = [0, 0, 0], P = (geo, kind = 'floorp', p = O, o = {}) => I(geo, kind, p, { double: true, ...o });

  // ════════ FRENTE Y ORILLA DE ADELANTE: una chapa que sube del piso, se mete hacia atrás y termina en un canal junto a la abertura ════════
  const sec = (z, inner) => {
    const a = Math.abs(z), X = soft(FRONT, a, 0.012), Y = deckY(0.03, z), w = t => lerp(X, LOW, t), g = 1 - S((a - 0.330) / 0.060), n = z < 0 ? 0.0115 * S(1 - Math.abs(z + 0.158) / 0.040) : 0.0045 * S((z - 0.2040) / 0.005) * S((0.2430 - z) / 0.005), m = 1 - 0.44 * S(1 - Math.abs(a - 0.4225) / 0.034), y = x => deckY(x, z);   // n: muescas de la orilla, una a cada lado: la de la izquierda deja lugar a la tapa del radiador; m: la que rodea el perno de adelante del puntal
    const low = inner ? [[0.1270, 0.4586], [0.1160, 0.4600], [LOW, 0.5850], [w(0.74), 0.6200], [w(0.42), 0.6480]] : [[0.1172, 0.6345], [0.1090, 0.6390], [w(0.72), 0.6440], [w(0.54), 0.6510], [w(0.32), 0.6610]];
    const top = [[w(inner ? 0.12 : 0.10), Y - (inner ? 0.0300 : 0.0270)], [X, Y - 0.0140], [X - 0.0055, Y - 0.0045], [X - 0.0150, Y - 0.0004], [X - 0.0230, y(X - 0.0230)]];
    const G = [[0.0300, -0.0022], [0.0235, -0.0055], [0.0165, -0.0048], [0.0100, -0.0010], [0.0056, 0], [0.0032, -0.0016], [0.0016, -0.0060], [0.0018, -0.0120 + 0.0065 * S((a - 0.165) / 0.035)]], F = [[0.0300, 0], [0.0245, 0], [0.0190, 0], [0.0140, 0], [0.0095, 0], [0.0060, 0], [0.0035, 0], [0.0030, -0.0030]];
    const rim = G.map(([x, d], i) => { const u = lerp(0.0300 - (0.0300 - F[i][0]) * m, x + n * tab([[0, 0], [7, 1]], i), g); return [u, y(u) + lerp(F[i][1], d, g)]; });
    return [...low, ...top, ...rim].map(([x, q]) => [x, q, z]);
  };
  const M = new Soup(), ZI = [0, 0.060, 0.100, 0.115, 0.125, 0.135, 0.145, 0.155, 0.165, 0.175, 0.190, 0.203, 0.207, 0.211, 0.223, 0.236, 0.240, 0.244, 0.260, 0.290, 0.320, 0.345, 0.370, 0.392], ZO = [0.392, 0.401, 0.411, 0.4225, 0.434, 0.445, 0.460, 0.485, 0.510, 0.540, 0.570, 0.600, 0.6286];
  M.grid([...ZI.slice(1).reverse().map(z => -z), ...ZI].map(z => sec(z, true)));
  for (const s of [1, -1]) M.grid((s > 0 ? ZO : ZO.slice().reverse()).map(z => sec(s * z, false)));

  // ════════ RESTO DE LA PLATAFORMA: orillas junto a las puertas y franja de atrás, con el lomo y las dos ranuras de los enganches ════════
  const half = OPEN.filter(p => p[1] > 0).reverse(), back = [...half.map(([x, a]) => [x, a]), ...half.slice().reverse().map(([x, a]) => [x, -a])];
  const ridge = x => 0.0030 * Math.exp(-(((x + 0.4490) / 0.0085) ** 2)), map = (x, z, d) => [x, deckY(x, z) + ridge(x) + d, z];
  const slot = s => fillet([[-0.4672, s * 0.4180], [-0.4598, s * 0.4180], [-0.4598, s * 0.4555], [-0.4672, s * 0.4555]], 0.0036, 5);
  P(sheet([[0.0035, -0.6286], [STEP.x, -0.6286], [STEP.x, 0.6286], [0.0035, 0.6286], ...back], [slot(1), slot(-1)], map, 0, 0.030));
  { const L = back.map(p => map(...p, 0)), D = inset([...back, [0.10, -0.60], [0.10, 0.60]], 0).slice(0, back.length); void D;                       // canto doblado hacia abajo alrededor de la abertura
    const c = [-0.20, 0]; const down = (k, d) => back.map(([x, z]) => { const v = [c[0] - x, -z], n = Math.hypot(...v); return map(x + v[0] / n * k, z + v[1] / n * k, d); }); M.grid([L, down(0.0024, -0.0010), down(0.0040, -0.0045), down(0.0042, -0.0120)]); }
  P(M.geo(0.75));
  P(cylY(0.0036, 0.0004, 16), 'dark', [0.0110, deckY(0.0110, 0.2680) - 0.0012, 0.2680]);                                                    // agujero de la orilla de adelante, lado del copiloto
  for (const s of [1, -1]) P(cylY(0.0040, 0.0004, 14), 'dark', [-0.4870, DECK + 0.0012, s * 0.0600]);                                     // agujeros chicos de atrás

  // ════════ GUÍAS DE LOS ASIENTOS, al frente de la caja: pieza de plástico negro con un perno al medio y un cacho a cada lado, que guía el fierro del asiento al bajarlo (fotos de este furgón) ════════
  for (const s of [1, -1]) {
    const zc = s * 0.3290, x0 = boxFront(0.686, zc), Q = (geo, kind, a, b, c, r = 0) => P(geo, kind, [x0 + a, b, zc + c], { r: [0, 0, 0.42 + r] });
    Q(rbox(0.0110, 0.0330, 0.0640, 0.0024), 'dark', 0.0055, 0.6800, 0); Q(rbox(0.0060, 0.0120, 0.0300, 0.0016), 'dark', 0.0118, 0.6660, 0); Q(cylX(0.0062, 0.0024, 24), 'plated', 0.0122, 0.6815, 0); Q(cylX(0.0048, 0.0036, 6), 'plated', 0.0138, 0.6818, 0);
    for (const q of [-1, 1]) { Q(rbox(0.0130, 0.0480, 0.0105, 0.0026), 'dark', 0.0045, 0.6900, q * 0.0300);
      const L = [[0.0010, 0.7090, 0.0048], [-0.0010, 0.7150, 0.0043], [-0.0050, 0.7215, 0.0034], [-0.0105, 0.7265, 0.0022], [-0.0150, 0.7290, 0.0010]]; P(smooth(loft(L.map(([a, y, r]) => Array.from({ length: 12 }, (_, k) => { const t = k / 6 * Math.PI; return [x0 + a + r * Math.cos(t) * 0.8, y + r * Math.cos(t) * 0.3, zc + q * 0.0300 + r * Math.sin(t)]; })), true), 0.8), 'dark'); }
  }
}

// ════════ TAPA CENTRAL: plancha entre los dos asientos, con el lomo por donde bajan los cables de cambio ════════
const CZ0 = -0.112, CZ1 = 0.117, CLAMPZ = -0.006;                                    // el borde del copiloto, de tres fotos de este furgón (± 3 mm)
export function deckCap({ cylY, rbox }) {
  const { x0, x1, x2, x3, z0, z1, h } = HUMP, rect = (a, b, c, d) => [[a, c], [a, d], [b, d], [b, c]], lvl = (Q, y) => Q.map(([x, z]) => [x, y, z]), foot = fillet(rect(x0, x3, z0, z1), 0.018, 5), top = fillet(rect(x1, x2, z0 + 0.007, z1 - 0.007), 0.012, 5), a = Math.atan2(h, x0 - x1), P = [];
  P.push([plate(fillet(rect(0.0800, -0.4450, CZ0, CZ1), [0, 0, 0.012, 0.012]), DECK + 0.0004, CAP, [fillet(rect(x0 - 0.006, x3 + 0.004, z0 + 0.004, z1 - 0.004), 0.015, 5)]), 'floorp', [0, 0, 0]]);
  P.push([smooth(loft([lvl(foot, CAP), lvl(top, CAP + h)], false), 0.5), 'floorp', [0, 0, 0], { double: true }], [plate(top, CAP + h - 0.002, CAP + h, []), 'floorp', [0, 0, 0]]);
  P.push([flank(fold([[0.1092, DECK - 0.0540], [0.1060, DECK - 0.0300], [0.1032, DECK - 0.0140], [0.0985, DECK - 0.0030], [0.0900, DECK + 0.0018], [0.0790, CAP]], 0.0022), CZ0, CZ1), 'floorp', [0, 0, 0]]);   // adelante dobla sobre el canto de la caja
  for (const z of [CZ0, CZ1]) { const s = z > 0 ? 1 : -1; P.push([rbox(0.4700, 0.0120, 0.0018, 0.0006), 'floorp', [-0.1900, CAP - 0.0060, z - s * 0.0009]]); }                                   // orillas dobladas hacia abajo
  for (const [x, z] of [[-0.4316, CZ0 + 0.0105], [-0.4316, CZ1 - 0.0105]]) P.push([cylY(0.0115, 0.0014, 26), 'plated', [x, CAP + 0.0007, z]], [cylY(0.0062, 0.0056, 6), 'plated', [x, CAP + 0.0042, z]]);       // pernos con golilla ancha
  for (const [x, z] of [[-0.419, -0.038], [-0.419, 0.043]]) P.push([cylY(0.0072, 0.0014, 16), 'bar', [x, CAP + 0.0007, z]], [cylY(0.0056, 0.0045, 6), 'chrome', [x, CAP + 0.0036, z]]);
  P.push([cylY(0.0150, 0.0036, 24), 'rubber', [-0.300, CAP + h + 0.0018, 0.020]]);                                                // tapón redondo
  // abrazadera de los dos cables sobre la cara inclinada: dos chapas con sus tornillos
  const cx = (x0 + x1) / 2, cy = CAP + h / 2, on = (u, w, n = 0) => [cx - Math.cos(a) * u + Math.sin(a) * n, cy + Math.sin(a) * u + Math.cos(a) * n, CLAMPZ + w], R = [0, 0, -a];
  P.push([rbox(0.040, 0.0022, 0.090, 0.001), 'bar', on(0, 0, 0.0016), { r: R }], [rbox(0.030, 0.0050, 0.050, 0.002), 'rubber', on(0, 0, 0.0050), { r: R }]);
  for (const w of [-0.038, 0.038]) P.push([cylY(0.0050, 0.0030, 14), 'chrome', on(0, w, 0.0040), { r: R }]);
  return P;
}

// ════════ CONSOLA (106.22 a 106.24) ════════
export const MOUTH = { z: 0.0540, x0: 0.1165, x1: 0.1900 };                        // boca por donde sale el freno de mano
export const BELT = { x: -0.2100, y: 0.8550, z: 0.0610 };                          // botón de cada hebilla: salen por los costados del puente de atrás
export function buildConsole(ctx, I) {
  const { cylY, rbox } = ctx, D = (geo, kind = 'dash', p = [0, 0, 0], o = {}) => I(geo, kind, p, { double: true, ...o });
  const ZT = LEV[2] - 0.020, XT = LEV[0], HT = 0.1085, HI = 0.0345;                    // centro del fuelle, alto de la torre y media abertura
  const mix = (T, x) => { if (x >= T[0][0]) return T[0][1]; for (let i = 0; i < T.length - 1; i++) if (x >= T[i + 1][0]) return lerp(T[i][1], T[i + 1][1], (T[i][0] - x) / (T[i][0] - T[i + 1][0])); return T[T.length - 1][1]; };
  const L = x => mix([[0.1135, -0.0600], [0.078, -0.0660], [-0.110, -0.0685], [-0.362, -0.0690]], x), R = x => mix([[0.1135, 0.0560], [0.078, 0.0630], [-0.110, 0.0660], [-0.362, 0.0430]], x);
  const tl = x => mix([[0.0, ZT - 0.0515], [-0.07, -0.0545], [-0.362, -0.0610]], x), tr = x => mix([[0.0, ZT + 0.0515], [-0.07, 0.0545], [-0.117, 0.0555], [-0.223, 0.0490], [-0.319, 0.0390], [-0.362, 0.0345]], x), H = x => mix([[0.0, HT], [-0.350, 0.0800]], x);
  // corte atravesado: pared de afuera con su quiebre, borde y bandeja (f: altura del fondo; igual al borde donde no hay bandeja)
  const sec = (x, h, f, r = 0.008) => {
    const a = L(x), b = R(x), c = tl(x), d = tr(x), il = c + 0.0095, ir = d - 0.0095, flat = f > h - 0.004, y = q => (flat ? h : q), q = Math.min(r, h * 0.4), t = Math.min(1, h / 0.09), e = a + (c - a) * t, g = b + (d - b) * t, k = h > 0.075 ? 0.62 : 0.5, m = h > 0.075 ? 0.24 : 0.5;
    return [[a, 0], [a + (e - a) * m, (h - q) * k], [e, h - q], [e + 0.3 * q, h - 0.3 * q], [e + q, h], [il - 0.0020, h], [il, y(h - 0.002)], [il + 0.0030, y(Math.max(f, h - 0.024))], [il + 0.0060, y(f + 0.004)], [il + 0.0105, y(f)], [ir - 0.0105, y(f)], [ir - 0.0060, y(f + 0.004)], [ir - 0.0030, y(Math.max(f, h - 0.024))], [ir, y(h - 0.002)], [ir + 0.0020, h], [g - q, h], [g - 0.3 * q, h - 0.3 * q], [g, h - q], [b + (g - b) * m, (h - q) * k], [b, 0]].map(([z, yy]) => [x, CAP + yy, z]);
  };
  const T = new Soup();
  T.grid([[0.1140, 0.002], [0.1130, 0.022], [0.1100, 0.055], [0.1062, 0.088], [0.1036, 0.1010], [0.1008, 0.1065], [0.0965, HT], [XT + HI, HT]].map(([x, h]) => sec(x, h, h)));                                        // frente de la torre
  for (const s of [-1, 1]) {                                                           // costados de la torre, a los lados de la abertura
    const pr = x => { const q = sec(x, HT, HT), h = s < 0 ? q.slice(0, 5) : q.slice(15).reverse(); return [...h, [x, CAP + HT, ZT + s * HI], [x, CAP + HT - 0.012, ZT + s * HI]]; };
    T.grid([XT + HI, XT, XT - HI].map(pr)); T.quad([XT + s * HI, CAP + HT, ZT - HI], [XT + s * HI, CAP + HT, ZT + HI], [XT + s * HI, CAP + HT - 0.012, ZT + HI], [XT + s * HI, CAP + HT - 0.012, ZT - HI]);
  }
  const X = [[XT - HI, 1], [0.0050, 1], [-0.0040, 1], [-0.0130, 1], [-0.0205, 1], [-0.0215, 0.1035], [-0.0300, 0.0880], [-0.0400, 0.0720], [-0.0500, 0.0600], [-0.0580, 0.0555], [-0.0790, 0.0545], [-0.1200, 0.0545], [-0.1600, 0.0545], [-0.1885, 0.0545], [-0.1895, 0.0300], [-0.2400, 0.0300], [-0.2900, 0.0300], [-0.3400, 0.0300], [-0.3450, 0.0420], [-0.3465, 1]];
  const rows = X.map(([x, f]) => sec(x, H(x), Math.min(f, H(x)))), hole = (i, j) => X[i][0] < -0.1890 && X[i + 1][0] > -0.3401 && j >= 9 && j <= 9;                                  // detrás de la tapa el fondo va abierto: por ahí salen las hebillas
  T.grid([...rows, ...[[-0.3585, 0.0792], [-0.3630, 0.0772], [-0.3655, 0.0720], [-0.3675, 0.0480], [-0.3695, 0.002]].map(([x, h]) => sec(x, h, h, 0.006))], (i, j) => i < X.length - 1 && hole(i, j));
  D(T.geo(0.6));
  { const o = 0.0452, i = HI, lvl = (Q, y) => Q.map(([x, z]) => [x, y, z]), y0 = CAP + HT - 0.001, y1 = CAP + 0.1165, sq = h => fillet([[XT + h, ZT - h], [XT + h, ZT + h], [XT - h, ZT + h], [XT - h, ZT - h]], h * 0.4, 5);                               // marco donde calza el fuelle
    D(smooth(loft([lvl(sq(o), y0), lvl(sq(o), y1 - 0.002), lvl(sq(o - 0.002), y1), lvl(sq(i + 0.002), y1), lvl(sq(i), y1 - 0.002), lvl(sq(i), y0), lvl(sq(o), y0)], false), 0.6)); }

  // ——— tapa con nervios del fondo de la bandeja (106.23) y puente de atrás (106.24) ———
  D(rbox(0.1060, 0.0030, 0.0640, 0.0012), 'dash', [-0.1335, CAP + 0.0562, -0.0030]); D(rbox(0.1080, 0.0010, 0.0662, 0.0004), 'dark', [-0.1335, CAP + 0.0549, -0.0030]);
  for (let k = 0; k < 4; k++) D(rbox(0.0840, 0.0018, 0.0022, 0.0008), 'dash', [-0.1390, CAP + 0.0582, -0.0225 + k * 0.0130]);
  { const B = new Soup(), y = x => CAP + lerp(0.0740, 0.0665, (-0.1900 - x) / 0.1550), rib = (x, a, b, h = 0) => [[a, 0.030], [a + 0.0010, -0.0040 + h], [a + 0.0040, h], [b - 0.0040, h], [b - 0.0010, -0.0040 + h], [b, 0.030]].map(([z, d], i) => [x, i === 0 || i === 5 ? CAP + 0.0300 : y(x) + d, z]);
    const w = [[-0.1900, -0.0440, 0.0380], [-0.2130, -0.0430, 0.0370], [-0.2170, -0.0340, 0.0170], [-0.2600, -0.0335, 0.0150], [-0.3440, -0.0310, 0.0060]], Q = w.map(([x, a, b]) => rib(x, a, b)); B.grid([[...Q[0].map(p => [p[0] + 0.0020, Math.min(p[1], CAP + 0.0545), p[2]])], ...Q]); D(B.geo(0.55)); }

  // ════════ CAJÓN DE ADELANTE Y BOCA DEL FRENO DE MANO: cuelgan delante de la caja de los asientos ════════
  const Y0 = DECK + 0.0055, K = new Soup(), kx = x => (x - 0.0880) / 0.1015;
  // de la orilla de arriba (t = 0) al pie (t = 1): el frente sale hacia adelante y el costado se abre
  const dn = (x, z, t, wide) => [x + t * lerp(0.0340, 0.0265, kx(x)), lerp(Y0, 0.5850 + 0.0120 * kx(x), t), z + t * wide];
  const wall = (Q, wide, o = {}) => { const st = [0, 0.012, 0.030, 0.35, 0.70, 0.985, 1]; const n = Q.map((p, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d) || 1; return [-d[1] / l, d[0] / l]; });      // hacia adentro
    const R0 = st.map((t, i) => Q.map(([x, z], k) => { const e = i === 0 ? 0.0024 : i === 1 ? 0.0007 : i === 6 ? 0.0022 : 0, w = typeof wide === 'function' ? wide(x, z) : wide, p = dn(x, z, t, w); return [p[0] + n[k][0] * e * (o.s || 1), p[1], p[2] + n[k][1] * e * (o.s || 1)]; })); K.grid(R0); return R0[0].map(p => [p[0], p[2]]); };
  const left = fillet([[0.0880, -0.0900], [0.1895, -0.0800], [0.1895, 0.0335]], [0, 0.0130, 0], 7), fan = (x, z) => -0.0125 * clamp((-0.040 - z) / 0.030);
  const lip = fillet([[0.0890, 0.0935], [0.1270, 0.0895], [0.1920, 0.0825], [0.1920, 0.0712], [0.1700, 0.0712]], [0, 0, 0.0055, 0.0050, 0], 6);
  const a0 = wall(left, fan), b0 = wall(lip.slice().reverse(), (x, z) => 0.0080 * clamp((z - 0.0760) / 0.008));
  // cara de arriba: rodea el cajón y la boca, y pasa por debajo de la torre
  const mouth = [[0.1700, 0.0712], [0.1300, 0.0712], [0.1238, 0.0690], [0.1190, 0.0640], [0.1168, 0.0575], [0.1168, 0.0500], [0.1192, 0.0435], [0.1240, 0.0385], [0.1300, 0.0365], [0.1700, 0.0365], [0.1830, 0.0365]];
  const box = fillet([[0.1215, -0.0705], [0.1815, -0.0660], [0.1815, 0.0140], [0.1215, 0.0140]], 0.0070, 5), F = (x, z, d) => [x, Y0 + d, z], cw = l => { const s = l.reduce((t, p, i) => { const q = l[(i + 1) % l.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0); return s > 0 ? l : l.slice().reverse(); };
  const inner = K.pocket(F, cw(box), 0.0500, 0.0030, { draft: 0.0040 });                                       // el cajón
  K.face(F, cw([[0.1080, -0.0560], [0.0880, -0.0650], ...a0, [0.1880, 0.0352], ...mouth.slice().reverse(), ...b0.slice(1), [0.0880, 0.0640], [0.1080, 0.0530]]), [inner]);
  // paredes de la boca: abiertas hacia adelante, por donde baja la placa de la palanca
  { const Q = mouth, w = d => Q.map(([x, z]) => [x + (d > 0.001 ? 0.0010 : 0), Y0 - d, z]); K.grid([w(0), w(0.0400)]); const side = z => [[0.1700, z], [0.1830, z]]; void side;
    const dv = [[0.1300, 0.0365], [0.1500, 0.0365], [0.1700, 0.0365], [0.1865, 0.0362], [0.1895, 0.0335]]; K.grid([0, 0.05, 0.4, 0.75, 1].map(t => dv.map(([x, z]) => dn(x, z, t, 0)))); }                                                                    // costado del cajón, hacia la boca
  K.grid([[0.1300, 0.0712], [0.1700, 0.0712]].map(([x, z]) => [0, 0.35, 0.70, 1].map(t => dn(x, z, t, 0))));
  // repisa y aletas con su tornillo, a cada lado de la torre
  for (const s of [-1, 1]) { const o = s < 0 ? 0 : 0.0030, zc = s < 0 ? -0.1010 : 0.0985, C = fillet([[0.0930, s * 0.0640], [0.0880, s * 0.0900], [0.0850, s * 0.1160], [0.0520, s * 0.1160], [0.0380, s * 0.0900], [0.0200, s * 0.0650]], [0, 0.010, 0.012, 0.012, 0.018, 0], 5); void o;
    K.boss((x, z, d) => [x, CAP + d, z], cw(C), 0.0030, 0.0010); D(cylY(0.0062, 0.0016, 18), 'chrome', [0.0670, CAP + 0.0038, zc]); D(rbox(0.0075, 0.0008, 0.0012, 0.0003), 'dark', [0.0670, CAP + 0.0048, zc]); D(rbox(0.0012, 0.0008, 0.0075, 0.0003), 'dark', [0.0670, CAP + 0.0048, zc]);
    const z1 = s < 0 ? -0.0900 : 0.0935, j = [[0.1080, Y0], [0.0980, Y0 - 0.0002], [0.0930, Y0 - 0.0010], [0.0885, CAP + 0.0028]]; K.grid(j.map(([x, y]) => [[x, y, s * 0.0600], [x, y, z1]])); }
  { const C = fillet([[-0.3660, -0.0500], [-0.4300, -0.0500], [-0.4300, 0.0420], [-0.3660, 0.0420]], [0, 0.010, 0.010, 0], 5); K.boss((x, z, d) => [x, CAP + d, z], cw(C), 0.0028, 0.0010); D(cylY(0.0062, 0.0016, 18), 'chrome', [-0.4130, CAP + 0.0036, -0.0040]); D(rbox(0.0075, 0.0008, 0.0012, 0.0003), 'dark', [-0.4130, CAP + 0.0046, -0.0040]); D(rbox(0.0012, 0.0008, 0.0075, 0.0003), 'dark', [-0.4130, CAP + 0.0046, -0.0040]); }
  D(K.geo(0.6));
}
