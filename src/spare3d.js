// Rueda de repuesto bajo la cola del piso, acostada en su cuna de tubo: dos bisagras en el travesaño que va sobre el eje y, atrás, un gancho que se sube y se
// baja con un perno largo desde el piso de carga (lámina 101 del catálogo del furgón). Lugar, inclinación y forma de la cuna: foto de abajo de un furgón
// gemelo (±1 cm); queda casi a nivel y su orilla de atrás asoma bajo el parachoques. Medida: 155 R12 en llanta de 4.00B × 12, la de fábrica.
import * as THREE from 'three';
import { PCD, PISO } from './geom.js';
import { tireGeo } from './tire3d.js';
import { lathe } from './engine3d.js';
import { flank, smooth, plate, loft, outward } from './frame3d.js';
import { fillet } from './shift3d.js';

const TAU = Math.PI * 2;
export const SPARE = { c: [-2.211, 0.399, 0.118], tilt: 0.0314, side: 0.0260, R: 0.2750, W: 0.155 };   // centro, inclinación a lo largo (2°, con la parte de atrás más baja) y a lo ancho (1,5°, con el lado derecho más bajo), radio y ancho
const S = Math.sin(SPARE.tilt), C = Math.cos(SPARE.tilt), B = SPARE.side, TR = 0.0095;           // TR: radio del tubo de la cuna
const low = (x, z) => SPARE.c[1] + (x - SPARE.c[0]) * S / C - (z - SPARE.c[2]) * B - (SPARE.W / 2 + TR) / C;      // eje de los tubos: apoyan la rueda por debajo

export function buildSpare(ctx, ex) {
  const { V, rbox, cylX, cylY, cylZ, tube, add, group } = ctx, root = ctx.world.root;
  const A = (geo, kind, p, o = {}) => add('rueda_repuesto', geo, kind, { p, ex, ...o }), ring2 = (r, n = 24, c = [0, 0]) => Array.from({ length: n }, (_, k) => [c[0] + r * Math.cos(k / n * TAU), c[1] + r * Math.sin(k / n * TAU)]);

  // ════════ RUEDA: neumático y llanta de acero, con la cara de afuera hacia el suelo ════════
  const G = group('rueda_repuesto', root, SPARE.c, ex); G.quaternion.setFromUnitVectors(V(0, 0, 1), V(S, -C, -B).normalize());                                       // z del grupo: hacia afuera de la llanta
  const W = (geo, kind, p, o = {}) => A(geo, kind, p, { parent: G, ex: null, ...o }), lz = pf => lathe(pf, 56, 0.6).rotateY(-Math.PI / 2);                   // perfil [radio, z]
  W(tireGeo({ R: SPARE.R, hw: SPARE.W / 2, tw: 0.0560, rb: 0.1560, zb: 0.0490, P: 42 }), 'tire');
  W(lz([[0.1668, -0.0578], [0.1690, -0.0555], [0.1678, -0.0520], [0.1570, -0.0498], [0.1535, -0.0440], [0.1500, -0.0330], [0.1330, -0.0230], [0.1325, 0.0050], [0.1500, 0.0190], [0.1535, 0.0440], [0.1570, 0.0498], [0.1678, 0.0520], [0.1690, 0.0555], [0.1668, 0.0578]]), 'brushed', undefined, { double: true });
  W(lz([[0.1330, -0.0060], [0.1325, 0.0060], [0.1270, 0.0150], [0.1160, 0.0205], [0.1000, 0.0190], [0.0900, 0.0165], [0.0830, 0.0210], [0.0765, 0.0245], [0.0730, 0.0250]]), 'brushed', undefined, { double: true });
  W(flank(ring2(0.0735, 48), 0.0220, 0.0250, [ring2(0.0300, 32), ...[0, 1, 2, 3].map(k => ring2(0.0078, 16, [PCD * Math.cos(k / 4 * TAU + 0.4), PCD * Math.sin(k / 4 * TAU + 0.4)]))]), 'brushed');
  W(lz([[0.0300, 0.0250], [0.0315, 0.0290], [0.0345, 0.0262]]), 'brushed', undefined, { double: true });                                                      // reborde del agujero del centro
  for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * TAU, m = W(cylZ(0.0105, 0.0010, 20), 'dark', [0.1085 * Math.cos(a), 0.1085 * Math.sin(a), 0.0202]); m.rotation.y = 0.09 * Math.cos(a); m.rotation.x = -0.09 * Math.sin(a); }   // ventilación
  { const a = 1.05, P = (r, z) => V(r * Math.cos(a), r * Math.sin(a), z); W(tube([P(0.1430, 0.0135), P(0.1380, 0.0230), P(0.1345, 0.0320)], 0.0042, false, 10), 'rubber'); W(cylZ(0.0046, 0.0075, 12), 'dark', P(0.1335, 0.0350).toArray()); }      // válvula

  // ════════ CUNA: un tubo doblado en U, con bisagras adelante, y otro soldado por detrás en su mitad izquierda, de donde toma el gancho ════════
  // los dos brazos se abren hacia adelante: la U mide 22 cm de ancho atrás y 37 en las bisagras
  const XH = -1.921, YH = 0.474, XR = -2.402, H = [-0.082, 0.288], K = [-0.062, 0.158], q = (x, z) => [x, low(x, z), z], arm = (i, x) => H[i] + (K[i] - H[i]) * Math.min(1, Math.max(0, (XH - 0.040 - x) / (XH - XR - 0.040)));
  const up = i => [[XH, YH - 0.004, H[i]], [XH - 0.0015, YH - 0.020, H[i]], [XH - 0.0070, YH - 0.060, H[i]], [XH - 0.0170, YH - 0.105, H[i]], [XH - 0.0310, low(XH - 0.031, H[i]) + 0.0140, H[i]], [XH - 0.0540, low(XH - 0.054, H[i]) + 0.0018, H[i]], q(XH - 0.095, arm(i, XH - 0.095)), q(-2.120, arm(i, -2.120)), q(-2.260, arm(i, -2.260))];
  A(tube([...up(0), q(XR + 0.044, K[0]), q(XR + 0.018, K[0] + 0.004), q(XR + 0.004, K[0] + 0.018), q(XR, K[0] + 0.044), q(XR, 0.048), q(XR, K[1] - 0.044), q(XR + 0.004, K[1] - 0.018), q(XR + 0.018, K[1] - 0.004), q(XR + 0.044, K[1]), ...up(1).reverse()], TR, false, 220), 'steel');
  for (const z of H) {
    const s = z < 0 ? 1 : -1;                                                                                                                                 // s: hacia dónde dobla la pestaña
    A(flank(fillet([[-1.906, 0.5145], [-1.826, 0.5145], [-1.826, 0.5040], [-1.886, 0.4740], [-1.918, 0.4590], [-1.936, 0.4620], [-1.937, 0.4860]], [0.004, 0.004, 0.005, 0.014, 0.012, 0.010, 0.012]), z + s * 0.0120, z + s * 0.0145), 'steel');
    A(rbox(0.0760, 0.0025, 0.0240, 0.001), 'steel', [-1.861, 0.51325, z + s * 0.0260]); A(cylY(0.0100, 0.0014, 20), 'steel', [-1.860, 0.5113, z + s * 0.0280]); A(cylY(0.0056, 0.0044, 6), 'chrome', [-1.860, 0.5084, z + s * 0.0280]);     // perno de 6 × 12 en el travesaño
    A(rbox(0.0200, 0.0400, 0.0060, 0.0026), 'steel', [XH, YH - 0.006, z + s * 0.0075]); A(cylZ(0.0042, 0.0260, 12), 'machined', [XH, YH, z + s * 0.0090]); A(cylZ(0.0078, 0.0030, 18), 'steel', [XH, YH, z + s * 0.0165]);                       // punta aplastada del tubo y su pasador
  }
  const XB = -2.3737, YT = 0.402, ZB = -0.150, bk = [XR - 0.0186, low(XR, 0) - 0.0010];                                                                                 // XB, ZB: eje del perno largo
  A(tube([[...bk, 0.044], [...bk, -0.010], [bk[0], bk[1] + 0.002, -0.040], [bk[0] + 0.001, bk[1] + 0.011, -0.060], [bk[0] + 0.004, bk[1] + 0.032, -0.073], [bk[0] + 0.012, bk[1] + 0.060, -0.078], [XB - 0.018, YT - 0.018, -0.085], [XB - 0.007, YT - 0.005, -0.099], [XB - 0.001, YT, -0.120], [XB, YT, -0.140], [XB, YT, -0.170]], TR, false, 90), 'steel');
  A(rbox(0.0220, 0.0060, 0.0300, 0.0026), 'steel', [XB, YT, -0.183]); for (const z of [-0.178, -0.190]) A(cylY(0.0032, 0.0064, 12), 'dark', [XB, YT, z]);          // punta aplastada, con dos agujeros
  for (const y of [1, -1]) A(tube([-0.012, 0.040].map(z => [(XR + bk[0]) / 2, (low(XR, z) + bk[1]) / 2 + y * 0.0050, z]), 0.0026, false, 6), 'steel');   // cordones de soldadura
  // gancho: chapa doblada con un cubo con hilo arriba; sube y baja al girar el perno, que tiene la cabeza en el piso de carga, junto al portalón
  A(lathe([[0.0052, -0.0090], [0.0125, -0.0090], [0.0125, 0.0090], [0.0052, 0.0090]], 28).rotateZ(Math.PI / 2), 'steel', [XB, 0.4590, ZB]);
  { const w = 0.0125, L = [[0.0112, 0.0790], [0.0112, 0.0650], [0.0128, 0.0570], [0.0135, 0.0200], [0.0105, 0.0060], [0.0020, -0.0010], [-0.0080, -0.0010], [-0.0150, 0.0050], [-0.0175, 0.0140]], O = L.map(([a, b], i) => { const p = L[Math.max(0, i - 1)], n = L[Math.min(L.length - 1, i + 1)], d = [n[0] - p[0], n[1] - p[1]], l = Math.hypot(...d); return [a - d[1] / l * 0.0040, b + d[0] / l * 0.0040]; });
    const y0 = YT - TR - 0.0002, pts = [...L, ...O.reverse()], g = flank(pts, -w, w); g.rotateY(Math.PI / 2); A(g, 'steel', [XB, y0 + 0.0010, ZB]);
    for (const s of [1, -1]) A(rbox(0.0026, 0.0460, 0.0120, 0.001), 'steel', [XB + s * (w - 0.0013), y0 + 0.0420, ZB - 0.0190]); }                              // refuerzos del costado
  const yf = PISO; A(cylY(0.0050, yf - 0.4320, 16), 'machined', [XB, (yf + 0.4320) / 2, ZB]); for (let k = 0; k < 26; k++) A(new THREE.TorusGeometry(0.0050, 0.0007, 5, 18).rotateX(Math.PI / 2), 'machined', [XB, 0.4370 + k * 0.0029, ZB]);
  A(cylY(0.0125, 0.0020, 24), 'steel', [XB, yf + 0.0010, ZB]); A(cylY(0.0098, 0.0076, 6), 'chrome', [XB, yf + 0.0058, ZB]);
  // cable de seguridad: si el gancho se suelta, la cuna queda colgando de él. Va del segundo tubo al travesaño de atrás, con un perno de 6 × 14 y su golilla
  A(tube([[XB, YT + 0.0052, -0.178], [XB + 0.0010, YT + 0.0130, -0.188], [XB + 0.0055, YT + 0.0260, -0.2010], [XB + 0.0060, 0.4440, -0.2060], [XB + 0.0030, 0.4600, -0.2010], [XB + 0.0010, 0.4690, -0.1945], [XB, 0.4765, -0.1920]], 0.0021, false, 60), 'bar');
  A(cylY(0.0064, 0.0024, 18), 'steel', [XB, YT + 0.0043, -0.178]); A(cylY(0.0064, 0.0050, 16), 'steel', [XB, 0.4800, -0.1920]); A(cylY(0.0084, 0.0020, 20), 'steel', [XB, 0.4850, -0.1920]); A(cylY(0.0056, 0.0042, 6), 'chrome', [XB, 0.4757, -0.1920]);
}
