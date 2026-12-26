// Volante, cubierta de la columna con sus palancas y chapa, y cubierta de la cruceta (lámina 68 del catálogo). Forma, tamaño e inclinación: medidos
// en seis fotos de un furgón gemelo (volante de 380 mm, inclinado 34°). El volante no lleva marca ni nombre.
import * as THREE from 'three';
import { smooth, loft } from './frame3d.js';
import { fillet } from './shift3d.js';
import { COLUMN } from './geom.js';
import { Soup } from './dash3d.js';

const lerp = (a, b, t) => a + (b - a) * t;
export const WHEEL = { R: 0.1781, r: 0.0118, y1: -0.0217, y0: -0.0760 };           // aro: radio al centro del tubo y grueso; y1, y0: orillas de la barra que lo cruza
// punto de la columna: a L del centro del volante, h hacia adelante y arriba, z de lado
export const onColumn = (L, h, z = 0) => [COLUMN.c[0] - COLUMN.n[0] * L + COLUMN.n[1] * h, COLUMN.c[1] - COLUMN.n[1] * L - COLUMN.n[0] * h, COLUMN.c[2] + z];

// ════════ VOLANTE. Marco propio: x a la derecha del que maneja, y hacia el parabrisas, z hacia arriba del plano ════════
export function steeringWheel(ctx, A, parent) {
  const { rbox, cylZ } = ctx, { R, r, y1, y0 } = WHEEL, O = { parent };
  A('columna', new THREE.TorusGeometry(R, r, 16, 96), 'wheel', O);
  // barra: cruza de lado a lado y se abre en curva para unirse al aro
  const Ri = R - r * 0.70, run = (yb, up, rf) => { const s = up ? 1 : -1, cy = yb + s * rf, cx = Math.sqrt((Ri - rf) ** 2 - cy * cy), th = Math.atan2(cy, cx), P = []; for (let i = 0; i <= 14; i++) P.push([cx * i / 14, yb]); for (let i = 1; i <= 9; i++) { const t = lerp(-s * Math.PI / 2, th, i / 9); P.push([cx + rf * Math.cos(t), cy + rf * Math.sin(t)]); } P.push([R * Math.cos(th), R * Math.sin(th)]); return P; };
  const U = run(y1, true, 0.0220), W = run(y0, false, 0.0140), n = U.length, prof = [[0, -0.0150], [0, -0.0062], [0.010, -0.0032], [0.034, -0.0010], [0.075, 0], [0.18, 0.0004], [0.34, 0.0010], [0.50, 0.0013], [0.66, 0.0010], [0.82, 0.0004], [0.925, 0], [0.966, -0.0010], [0.990, -0.0032], [1, -0.0062], [1, -0.0150]], S = new Soup();
  const top = x => { const k = Math.min(1, Math.abs(x) / 0.158); return lerp(-0.0088, 0.0020, k ** 3); }, half = s => U.map((u, i) => { const w = W[i], last = i === n - 1, f = i > 14 ? lerp(1, 0.46, Math.min(1, (i - 14) / 8)) : 1; return prof.map(([k, h]) => { let x = lerp(u[0], w[0], k), y = lerp(u[1], w[1], k); if (last) { const a = lerp(Math.atan2(u[1], u[0]), Math.atan2(w[1], w[0]), k); x = R * Math.cos(a); y = R * Math.sin(a); } return [s * x, y, top(x) + h * f - (1 - f) * 0.0012]; }); });
  const bar = [...half(-1).reverse(), ...half(1).slice(1)]; S.grid(bar); S.grid(bar.map(q => [q[q.length - 1], q[0]]));
  A('columna', S.geo(0.75), 'wheel', O);
  // cubo: de la barra a la cubierta de la columna
  const ring = (z, a, b, w1, w2, q) => fillet([[-w1, a], [w1, a], [w2, b], [-w2, b]], q, 6).map(([x, y]) => [x, y, z]);
  A('columna', smooth(loft([ring(-0.0120, -0.0740, 0.0340, 0.0700, 0.0480, 0.012), ring(-0.0260, -0.0700, 0.0370, 0.0680, 0.0500, 0.012), ring(-0.0440, -0.0560, 0.0390, 0.0610, 0.0540, 0.012), ring(-0.0570, -0.0510, 0.0400, 0.0590, 0.0560, 0.012)]), 0.6), 'wheel', O);
  // bocina: tapa negra de cinco costillas atravesadas, más alta que la barra. G: los surcos, de adelante hacia atrás [y, alto, ancho], medidos en dos fotos
  const G = [[0.0404, -0.0298, 0.1040], [0.0289, -0.0179, 0.1100], [0.0154, -0.0019, 0.1155], [0.0032, 0.0060, 0.1205], [-0.0083, 0.0034, 0.1245], [-0.0203, 0.0006, 0.1290]];
  for (let k = 0; k < 5; k++) {
    const a = G[k], b = G[k + 1], d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d), nn = [d[1] / L, -d[0] / L], sec = [[0.030, -0.0060], [0.045, -0.0026], [0.105, -0.0006], [0.220, 0.0003], [0.500, 0.0008], [0.780, 0.0003], [0.895, -0.0006], [0.955, -0.0026], [0.970, -0.0060]];
    A('columna', smooth(loft(sec.map(([t, h]) => { const y = a[0] + d[0] * t + nn[0] * h, z = a[1] + d[1] * t + nn[1] * h, w = lerp(a[2], b[2], t) / 2; return fillet([[-w - 0.0130, z - 0.0360], [-w, z], [w, z], [w + 0.0130, z - 0.0360]], [0, 0.0060, 0.0060, 0], 5).map(([x, q]) => [x, y, q]); }), true), 0.6), 'dark', { parent });
  }
  A('columna', cylZ(0.0050, 0.0024, 16), 'amber', { parent, p: [0, R, r + 0.0002], noAnchor: true, pick: false });   // marca de arriba: se ve cuánto se giró
}

// ════════ CUBIERTA DE LA COLUMNA: dos mitades de plástico; se abre hacia el tablero ════════
// secciones de costado: arriba, la junta de las dos mitades y abajo, cada una con su medio ancho
const COV = [[[0.0588, 0.0400, 0.0580], [0.0588, -0.0040, 0.0625], [0.0588, -0.0500, 0.0560]], [[0.0922, 0.0430, 0.0700], [0.0955, -0.0060, 0.0745], [0.1097, -0.0638, 0.0640]], [[0.1225, 0.0492, 0.0790], [0.1345, -0.0010, 0.0810], [0.1375, -0.0450, 0.0720]],
  [[0.1536, 0.0566, 0.0815], [0.1627, 0.0080, 0.0860], [0.1609, -0.0284, 0.0770]], [[0.1902, 0.0727, 0.0850], [0.2140, 0.0262, 0.0965], [0.2361, -0.0158, 0.0890]], [[0.2259, 0.0895, 0.0885], [0.2682, 0.0434, 0.1070], [0.2877, 0.0010, 0.0985]]];
export function columnCover(ctx, EX) {
  const D = (geo, kind = 'dash', o = {}) => ctx.add('columna', geo, kind, { ex: EX, double: true, body: 'int', ...o });
  const at = (C, z, q) => { const [a, b] = q < 0.5 ? [C[0], C[1]] : [C[1], C[2]], t = q < 0.5 ? q * 2 : q * 2 - 1; return onColumn(lerp(a[0], b[0], t), lerp(a[1], b[1], t), z); };
  const R = COV.map(C => { const [T, J, B] = C.map(c => c[2]), h = 0.09, P = fillet([[-B, h], [B, h], [J, h / 2], [T, 0], [-T, 0], [-J, h / 2]], [0.0150, 0.0150, 0.0200, 0.0110, 0.0110, 0.0200], 6); return P.map(([z, v]) => at(C, z, Math.max(0, Math.min(1, v / h)))); });
  D(smooth(loft(R, false), 0.75), 'dash');
  // junta de las dos mitades
  for (const s of [1, -1]) { const g = new Soup(); g.grid(COV.map(C => [-0.0007, 0.0007].map(v => at(C, s * (C[1][2] + 0.0004), 0.5 + v * 11)))); D(g.geo(), 'dark'); }
}
// lo que se acciona en la columna: balizas, luces e intermitentes y limpiaparabrisas
export function columnSwitches(ctx, EX) {
  const { rbox, cylZ, add } = ctx;
  // balizas: corredera roja sobre la cubierta, delante de la bocina
  { const g = ctx.group('interruptor_combinado', ctx.world.root, onColumn(0.1010, 0.0452), EX), q = Math.atan2(-(COLUMN.n[1] * 0.0300), COLUMN.n[1]); g.rotation.z = -0.752;
    add('interruptor_combinado', rbox(0.0260, 0.0040, 0.0190, 0.0012), 'dark', { parent: g, ex: null }); add('interruptor_combinado', rbox(0.0130, 0.0180, 0.0130, 0.0020), 'red', { parent: g, ex: null, p: [-0.0030, 0.0090, 0] }); }
  // palancas: luces e intermitentes hacia la puerta, limpiaparabrisas hacia el centro
  for (const [s, len, k0] of [[-1, 0.1980, 0.1480], [1, 0.1700, 0.1270]]) {
    const o = onColumn(0.0990, 0.0054), g = ctx.group('interruptor_combinado', ctx.world.root, [o[0], o[1], o[2]], EX); g.rotation.y = s * 0.05; g.rotation.x = -s * 0.07; const L = (geo, kind, z) => add('interruptor_combinado', geo, kind, { parent: g, ex: null, p: [0, 0, s * z] });
    L(rbox(0.0400, 0.0290, 0.0060, 0.0030), 'dark', 0.0745);
    { const T = [[0.0700, 0.0058], [0.0900, 0.0054], [0.1150, 0.0056], [k0 - 0.0060, 0.0084], [k0, 0.0100]], geo = new THREE.LatheGeometry(T.map(([z, rr]) => new THREE.Vector2(rr, z)), 20).rotateX(Math.PI / 2); if (s < 0) geo.rotateY(Math.PI); add('interruptor_combinado', geo, 'dark', { parent: g, ex: null, double: true }); }
    L(cylZ(0.0112, len - k0 - 0.0020, 26), 'plastic', (len + k0) / 2 + 0.0010); L(cylZ(0.0104, 0.0040, 26), 'dark', k0 + 0.0002); L(cylZ(0.0094, 0.0020, 26), 'dark', len);
  }
}
// cubierta de la cruceta (68.26): funda negra colgada de la punta del tubo, que baja doblando hacia el piso
export function jointCover(ctx, EX, U1, dn) {
  const { add } = ctx, V = (...a) => new THREE.Vector3(...a), ax = V(-COLUMN.n[0], -COLUMN.n[1], 0), Z = V(0, 0, 1), c0 = V(...onColumn(0.3920, 0)), R = [];
  const st = [[c0, ax, 0.0245, 0.0250, 0.0150], [V(...onColumn(0.4120, 0)), ax, 0.0265, 0.0270, 0.0170], [U1.clone().addScaledVector(ax, -0.0060), ax.clone().lerp(dn, 0.35), 0.0330, 0.0370, 0.0220], [U1.clone().addScaledVector(dn, 0.0300), ax.clone().lerp(dn, 0.75), 0.0375, 0.0430, 0.0250], [U1.clone().addScaledVector(dn, 0.0720), dn, 0.0400, 0.0440, 0.0270]];
  for (const [c, d, a, b, q] of st) { const t = d.clone().normalize(), f = Z.clone().cross(t).normalize(); R.push(fillet([[-b, -a], [b, -a], [b, a], [-b, a]], q, 6).map(([z, h]) => c.clone().addScaledVector(f, h).addScaledVector(Z, z).toArray())); }
  add('columna', smooth(loft(R, false), 0.8), 'plastic', { ex: EX, double: true, body: 'int' });
}
