// Rueda de repuesto bajo la cola del piso, acostada en su cuna de tubo: dos bisagras en el travesaño que va sobre el eje y, atrás, un gancho que se sube y se
// baja con un perno largo desde el piso de carga (lámina 101 del catálogo del furgón). Lugar e inclinación: vista de atrás a escala; el espacio lo dan el
// travesaño de adelante, el faldón de atrás, el silenciador y el resorte derecho. Medida: 155 R12 en llanta de 4.00B × 12, la de fábrica.
import * as THREE from 'three';
import { PCD } from './geom.js';
import { tireGeo } from './tire3d.js';
import { lathe } from './engine3d.js';
import { flank, smooth, plate, loft, outward } from './frame3d.js';
import { fillet } from './shift3d.js';

const TAU = Math.PI * 2;
export const SPARE = { c: [-2.150, 0.437, 0.138], tilt: 0.2793, R: 0.2750, W: 0.155 };           // centro, inclinación (16°, con la parte de atrás más baja), radio y ancho
const S = Math.sin(SPARE.tilt), C = Math.cos(SPARE.tilt), TR = 0.0095;                           // TR: radio del tubo de la cuna
const low = x => SPARE.c[1] + (x - SPARE.c[0]) * S / C - (SPARE.W / 2 + TR) / C;                  // eje de los tubos: apoyan la rueda por debajo

export function buildSpare(ctx, ex) {
  const { V, rbox, cylX, cylY, cylZ, tube, add, group } = ctx, root = ctx.world.root;
  const A = (geo, kind, p, o = {}) => add('rueda_repuesto', geo, kind, { p, ex, ...o }), ring2 = (r, n = 24, c = [0, 0]) => Array.from({ length: n }, (_, k) => [c[0] + r * Math.cos(k / n * TAU), c[1] + r * Math.sin(k / n * TAU)]);

  // ════════ RUEDA: neumático y llanta de acero, con la cara de afuera hacia el suelo ════════
  const G = group('rueda_repuesto', root, SPARE.c, ex); G.quaternion.setFromUnitVectors(V(0, 0, 1), V(S, -C, 0));                                       // z del grupo: hacia afuera de la llanta
  const W = (geo, kind, p, o = {}) => A(geo, kind, p, { parent: G, ex: null, ...o }), lz = pf => lathe(pf, 56, 0.6).rotateY(-Math.PI / 2);                   // perfil [radio, z]
  W(tireGeo({ R: SPARE.R, hw: SPARE.W / 2, tw: 0.0560, rb: 0.1560, zb: 0.0490, P: 42 }), 'tire');
  W(lz([[0.1668, -0.0578], [0.1690, -0.0555], [0.1678, -0.0520], [0.1570, -0.0498], [0.1535, -0.0440], [0.1500, -0.0330], [0.1330, -0.0230], [0.1325, 0.0050], [0.1500, 0.0190], [0.1535, 0.0440], [0.1570, 0.0498], [0.1678, 0.0520], [0.1690, 0.0555], [0.1668, 0.0578]]), 'brushed', undefined, { double: true });
  W(lz([[0.1330, -0.0060], [0.1325, 0.0060], [0.1270, 0.0150], [0.1160, 0.0205], [0.1000, 0.0190], [0.0900, 0.0165], [0.0830, 0.0210], [0.0765, 0.0245], [0.0730, 0.0250]]), 'brushed', undefined, { double: true });
  W(flank(ring2(0.0735, 48), 0.0220, 0.0250, [ring2(0.0300, 32), ...[0, 1, 2, 3].map(k => ring2(0.0078, 16, [PCD * Math.cos(k / 4 * TAU + 0.4), PCD * Math.sin(k / 4 * TAU + 0.4)]))]), 'brushed');
  W(lz([[0.0300, 0.0250], [0.0315, 0.0290], [0.0345, 0.0262]]), 'brushed', undefined, { double: true });                                                      // reborde del agujero del centro
  for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * TAU, m = W(cylZ(0.0105, 0.0010, 20), 'dark', [0.1085 * Math.cos(a), 0.1085 * Math.sin(a), 0.0202]); m.rotation.y = 0.09 * Math.cos(a); m.rotation.x = -0.09 * Math.sin(a); }   // ventilación
  { const a = 1.05, P = (r, z) => V(r * Math.cos(a), r * Math.sin(a), z); W(tube([P(0.1430, 0.0135), P(0.1380, 0.0230), P(0.1345, 0.0320)], 0.0042, false, 10), 'rubber'); W(cylZ(0.0046, 0.0075, 12), 'dark', P(0.1335, 0.0350).toArray()); }      // válvula

  // ════════ CUNA: un tubo doblado en U, con bisagras adelante, y otro soldado atrás de donde toma el gancho ════════
  const XH = -1.913, YH = 0.484, XR = -2.345, H = [-0.035, 0.377], q = (x, z) => [x, low(x), z];
  A(tube([[XH, YH - 0.004, H[0]], [XH - 0.0015, YH - 0.020, H[0]], [XH - 0.0070, YH - 0.047, H[0]], [XH - 0.0190, low(XH - 0.019) + 0.0105, H[0]], [XH - 0.0400, low(XH - 0.040) + 0.0012, H[0]], q(XH - 0.080, H[0]), q(-2.120, H[0]), q(XR + 0.046, H[0]), q(XR + 0.018, H[0] + 0.004), q(XR + 0.004, H[0] + 0.018), q(XR, H[0] + 0.046),
    q(XR, 0.100), q(XR, 0.206), q(XR + 0.0040, 0.234), q(XR + 0.0170, 0.250), q(XR + 0.0440, 0.260), q(-2.120, 0.3125), q(XH - 0.085, 0.3690), [XH - 0.0400, low(XH - 0.040) + 0.0012, H[1] - 0.0010], [XH - 0.0190, low(XH - 0.019) + 0.0105, H[1]], [XH - 0.0070, YH - 0.047, H[1]], [XH - 0.0015, YH - 0.020, H[1]], [XH, YH - 0.004, H[1]]], TR, false, 200), 'steel');
  for (const z of H) {
    const s = z < 0 ? 1 : -1;                                                                                                                                 // s: hacia dónde dobla la pestaña
    A(flank(fillet([[-1.900, 0.5745], [-1.822, 0.5745], [-1.822, 0.5560], [-1.879, 0.4800], [-1.929, 0.4660], [-1.931, 0.4960]], [0.004, 0.006, 0.014, 0.020, 0.012, 0.014]), z + s * 0.0120, z + s * 0.0145), 'steel');
    A(rbox(0.0760, 0.0025, 0.0240, 0.001), 'steel', [-1.861, 0.57325, z + s * 0.0260]); A(cylY(0.0100, 0.0014, 20), 'steel', [-1.860, 0.5713, z + s * 0.0280]); A(cylY(0.0056, 0.0044, 6), 'chrome', [-1.860, 0.5684, z + s * 0.0280]);     // perno de 6 × 12 en el travesaño
    A(rbox(0.0200, 0.0400, 0.0060, 0.0026), 'steel', [XH, YH - 0.006, z + s * 0.0075]); A(cylZ(0.0042, 0.0260, 12), 'machined', [XH, YH, z + s * 0.0090]); A(cylZ(0.0078, 0.0030, 18), 'steel', [XH, YH, z + s * 0.0165]);                       // punta aplastada del tubo y su pasador
  }
  const XB = -2.3737, YT = 0.345, ZB = -0.150, bk = [XR - 0.0183, low(XR) - 0.0055];                                                                                    // XB, ZB: eje del perno largo
  A(tube([[...bk, 0.105], [...bk, 0.030], [bk[0], bk[1] + 0.002, 0.000], [bk[0] - 0.002, bk[1] + 0.017, -0.032], [XB + 0.002, bk[1] + 0.040, -0.058], [XB, YT - 0.004, -0.086], [XB, YT, -0.116], [XB, YT, -0.170]], TR, false, 70), 'steel');
  A(rbox(0.0220, 0.0060, 0.0300, 0.0026), 'steel', [XB, YT, -0.183]); for (const z of [-0.178, -0.190]) A(cylY(0.0032, 0.0064, 12), 'dark', [XB, YT, z]);          // punta aplastada, con dos agujeros
  for (const [y, k] of [[1, 1], [-1, 1]]) A(tube([[(XR + bk[0]) / 2 + y * 0.0010, (low(XR) + bk[1]) / 2 + y * 0.0062, 0.012], [(XR + bk[0]) / 2 + y * 0.0010, (low(XR) + bk[1]) / 2 + y * 0.0062, 0.098]], 0.0026 * k, false, 6), 'steel');   // cordones de soldadura
  // gancho: chapa doblada con un cubo con hilo arriba; sube y baja al girar el perno, que tiene la cabeza en el piso de carga, junto al portalón
  A(lathe([[0.0052, -0.0090], [0.0125, -0.0090], [0.0125, 0.0090], [0.0052, 0.0090]], 28).rotateZ(Math.PI / 2), 'steel', [XB, 0.4720, ZB]);
  { const w = 0.0125, L = [[0.0112, 0.1400], [0.0112, 0.1240], [0.0128, 0.1160], [0.0135, 0.0200], [0.0105, 0.0060], [0.0020, -0.0010], [-0.0080, -0.0010], [-0.0150, 0.0050], [-0.0175, 0.0140]], O = L.map(([a, b], i) => { const p = L[Math.max(0, i - 1)], n = L[Math.min(L.length - 1, i + 1)], d = [n[0] - p[0], n[1] - p[1]], l = Math.hypot(...d); return [a - d[1] / l * 0.0040, b + d[0] / l * 0.0040]; });
    const y0 = YT - TR - 0.0002, pts = [...L, ...O.reverse()], g = flank(pts, -w, w); g.rotateY(Math.PI / 2); A(g, 'steel', [XB, y0 + 0.0010, ZB]);
    for (const s of [1, -1]) A(rbox(0.0026, 0.1000, 0.0120, 0.001), 'steel', [XB + s * (w - 0.0013), y0 + 0.0760, ZB - 0.0190]); }                              // refuerzos del costado
  const yf = 0.6205; A(cylY(0.0050, yf - 0.4400, 16), 'machined', [XB, (yf + 0.4400) / 2, ZB]); for (let k = 0; k < 26; k++) A(new THREE.TorusGeometry(0.0050, 0.0007, 5, 18).rotateX(Math.PI / 2), 'machined', [XB, 0.4560 + k * 0.0029, ZB]);
  A(cylY(0.0125, 0.0020, 24), 'steel', [XB, yf + 0.0010, ZB]); A(cylY(0.0098, 0.0076, 6), 'chrome', [XB, yf + 0.0058, ZB]);
  // cable de seguridad: si el gancho se suelta, la cuna queda colgando de él. Va del segundo tubo al travesaño de atrás, con un perno de 6 × 14 y su golilla
  A(tube([[XB, YT + 0.0052, -0.178], [XB + 0.0010, YT + 0.0130, -0.188], [XB + 0.0050, YT + 0.0300, -0.2020], [XB + 0.0060, 0.4200, -0.2120], [XB + 0.0040, 0.4760, -0.2080], [XB + 0.0010, 0.5080, -0.1960], [XB, 0.5210, -0.1920]], 0.0021, false, 60), 'bar');
  A(cylY(0.0064, 0.0024, 18), 'steel', [XB, YT + 0.0043, -0.178]); A(cylY(0.0064, 0.0050, 16), 'steel', [XB, 0.5245, -0.1920]); A(cylY(0.0084, 0.0020, 20), 'steel', [XB, 0.5295, -0.1920]); A(cylY(0.0056, 0.0042, 6), 'chrome', [XB, 0.5202, -0.1920]);
}
