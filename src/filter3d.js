// Filtro de aire: caja de plástico negro acostada bajo el asiento del copiloto, con la tapa hacia la puerta. Forma y lugar: tres fotos de este furgón
// (± 3 mm); piezas: láminas 14 a 16 del catálogo. El aire entra por una boca ancha y baja, por delante y abajo; cruza el elemento de afuera hacia
// adentro y sale por el fuelle de goma al carburador.
import * as THREE from 'three';
import { flank, loft, smooth } from './frame3d.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// eje de la caja: un punto suyo y hacia dónde va; en sus ejes, x es hacia adelante, y hacia arriba y s a lo largo, hacia la puerta
const P0 = V(-0.3834, 0.5846, 0.2700), D = V(0.1110, 0.0420, 1).normalize(), Y = V(0, 1, 0).addScaledVector(D, -D.y).normalize(), X = Y.clone().cross(D);
export const filterAt = (x, y, s) => P0.clone().addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(D, s);      // punto de la caja → furgón
export const BREATHER = filterAt(0.0551, 0.0607, -0.0640);                      // boquilla de la ventilación del cárter

// mouth: boca del carburador, en el furgón; VAN: punto del furgón → marco del motor
export function buildFilter({ add, group, rbox, cylY, cylZ, tube }, { parent, VAN, ex, mouth }) {
  const g = group('filtro_aire', parent, VAN(P0.x, P0.y, P0.z).toArray(), ex), o0 = VAN(P0.x, P0.y, P0.z), e = v => VAN(P0.x + v.x, P0.y + v.y, P0.z + v.z).sub(o0);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(e(X), e(Y), e(D)));
  const SH = { casing: true, double: true }, F = (geo, kind, p = [0, 0, 0], o = {}) => add('filtro_aire', geo, kind, { parent: g, p, ex: null, ...o });
  const L = (P, c = 0.6) => smooth(new THREE.LatheGeometry(P.map(q => new THREE.Vector2(...q)), 72).rotateX(Math.PI / 2), c);                 // cuerpo de revolución: [radio, s]
  const turn = a => { const q = new THREE.Group(); q.rotation.z = a; g.add(q); return q; }, fin = (P, t, a, o = {}) => add('filtro_aire', flank(P, -t / 2, t / 2).rotateX(Math.PI / 2), 'plastic', { parent: turn(a), ex: null, ...SH, ...o });

  // caja: fondo con su brida, cuerpo, aro donde calza la tapa, y tapa con la cara hundida
  F(L([[0.0360, -0.0480], [0.0790, -0.0480], [0.0828, -0.0462], [0.0838, -0.0440], [0.0838, -0.0350], [0.0790, -0.0330], [0.0768, -0.0290], [0.0785, 0.0872]]), 'plastic', [0, 0, 0], SH);
  F(L([[0.0785, 0.0872], [0.0838, 0.0876], [0.0838, 0.1031], [0.0776, 0.1036], [0.0766, 0.1100], [0.0732, 0.1210], [0.0695, 0.1268], [0.0640, 0.1292], [0.0575, 0.1290], [0.0552, 0.1265], [0.0536, 0.1130], [0.0480, 0.1085], [0.0145, 0.1060], [0.0128, 0.1075], [0.0125, 0.1180], [0.0110, 0.1192], [0.0002, 0.1192]]), 'plastic', [0, 0, 0], SH);
  for (let k = 0; k < 10; k++) fin([[0.0115, 0.1062], [0.0540, 0.1118], [0.0562, 0.1278], [0.0400, 0.1236], [0.0115, 0.1188]], 0.0018, 0.31 + k * Math.PI / 5);                   // nervios de la cara
  for (let k = 0; k < 12; k++) fin([[0.0770, 0.1033], [0.0834, 0.1033], [0.0764, 0.1125]], 0.0018, (15 + k * 30) * Math.PI / 180);                                               // refuerzos junto al aro
  F(rbox(0.0084, 0.0240, 0.0155, 0.0015), 'plastic', [0.0862 * Math.cos(2.2), 0.0862 * Math.sin(2.2), 0.0953], { r: [0, 0, 2.2], ...SH });                                          // tope del aro
  // al centro, pletina con dos pernos chicos, golilla y tuerca, que aprietan la tapa contra el espárrago
  { const a = 1.0, on = (u, v, s) => [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a), s]; F(rbox(0.0600, 0.0240, 0.0018, 0.0006), 'steel', [0, 0, 0.1204], { r: [0, 0, a] });
    for (const v of [-0.0075, 0.0075]) F(cylZ(0.0036, 0.0030, 6), 'plated', on(0.0190, v, 0.1226)); F(cylZ(0.0098, 0.0014, 24), 'plated', [0, 0, 0.1300]); F(cylZ(0.0030, 0.0260, 14), 'machined', [0, 0, 0.1300]); F(cylZ(0.0074, 0.0086, 6), 'plated', [0, 0, 0.1350]); }
  // disco apenas marcado en el costado
  { const s0 = 0.0380, a0 = 0.40, r = 0.0368, Q = Array.from({ length: 49 }, (_, k) => { const t = k / 48 * 2 * Math.PI, s = s0 + r * Math.cos(t), a = a0 + r * Math.sin(t) / 0.0778, R = 0.0768 + (s + 0.0290) / 0.1162 * 0.0017; return [R * Math.cos(a), R * Math.sin(a), s]; }); F(tube(Q, 0.0006, false, 120, 6), 'plastic', [0, 0, 0], SH); }
  // boca de entrada: por delante y abajo; cerca de la tapa baja y se abre hacia la puerta
  { const a = [[0.0500, -0.0560], [0.0480, -0.0600], [0.0420, -0.0640], [0.0360, -0.0700], [-0.0100, -0.0775], [-0.0140, -0.0740]], b = [[0.0565, -0.0500], [0.0565, -0.0622], [0.0440, -0.0632], [0.0400, -0.0790], [-0.0180, -0.0815], [-0.0210, -0.0730]], c = [[0.0572, -0.0500], [0.0572, -0.0885], [0.0535, -0.0925], [0.0400, -0.0932], [-0.0190, -0.0932], [-0.0230, -0.0730]];
    F(smooth(loft([[a, 0.0120], [b, 0.0260], [b, 0.0530], [c, 0.0575], [c, 0.0680]].map(([Q, s]) => Q.map(([x, y]) => [x, y, s])), false), 0.6), 'plastic', [0, 0, 0], SH);
    F(flank([[0.0560, -0.0520], [0.0560, -0.0880], [0.0525, -0.0912], [-0.0175, -0.0912], [-0.0210, -0.0740]], 0.0610, 0.0614), 'seam', [0, 0, 0], SH); }
  // en la brida: boquilla de la ventilación del cárter, un aro y una horquilla para tomar mangueras (en este furgón van vacíos) y dos orejas con sus tuercas
  F(cylZ(0.0165, 0.0130, 28), 'plastic', [0.0525, 0.0575, -0.0415], SH); F(cylZ(0.0084, 0.0200, 22), 'plastic', [0.0551, 0.0607, -0.0560]);
  F(rbox(0.0110, 0.0130, 0.0046, 0.0014), 'plastic', [0.0045, 0.0855, -0.0410]); F(new THREE.TorusGeometry(0.0086, 0.0023, 10, 34, 5.2).rotateZ(-1.1).rotateX(-0.5), 'plastic', [0.0035, 0.0992, -0.0420]);
  F(rbox(0.0240, 0.0090, 0.0058, 0.0016), 'plastic', [0.0265, 0.0815, -0.0410]); F(new THREE.TorusGeometry(0.0080, 0.0032, 10, 22, Math.PI).rotateZ(Math.PI), 'plastic', [0.0265, 0.0925, -0.0410]); for (const q of [-1, 1]) { F(cylY(0.0032, 0.0110, 14), 'plastic', [0.0265 + q * 0.0080, 0.0980, -0.0410]); F(new THREE.SphereGeometry(0.0033, 14, 10), 'plastic', [0.0265 + q * 0.0080, 0.1035, -0.0410]); }
  for (const a of [-0.16, 2.95]) { const c = [0.0880 * Math.cos(a), 0.0880 * Math.sin(a), -0.0425]; F(rbox(0.0220, 0.0240, 0.0070, 0.0030), 'plastic', c, { r: [0, 0, a], ...SH }); F(cylZ(0.0085, 0.0014, 20), 'plated', [c[0], c[1], -0.0467]); F(cylZ(0.0064, 0.0060, 6), 'plated', [c[0], c[1], -0.0502]); }
  F(new THREE.CylinderGeometry(0.0600, 0.0600, 0.1280, 40, 1, true).rotateX(Math.PI / 2), 'amber', [0, 0, 0.0340], { double: true });                                       // elemento seco
  for (const s of [-0.0310, 0.0980]) F(new THREE.LatheGeometry([[0.0420, -0.0030], [0.0768, -0.0030], [0.0772, 0.0030], [0.0420, 0.0030], [0.0420, -0.0030]].map(q => new THREE.Vector2(...q)), 40).rotateX(Math.PI / 2), 'rubber', [0, 0, s], { double: true });          // sus dos aros de goma, que sellan contra la caja
  // fuelle de goma hasta la boca del carburador, con sus dos abrazaderas
  { const A = filterAt(0, 0, -0.0440), B = mouth, S = t => t * t * (3 - 2 * t), R = [0.0372, 0.0372, 0.0402, 0.0352, 0.0400, 0.0352, 0.0394, 0.0388, 0.0378, 0.0350, 0.0300, 0.0285], n = R.length - 1;
    const ring = (t, r) => { const c = A.clone().lerp(B, t); c.y = A.y + (B.y - A.y) * S(t); return Array.from({ length: 40 }, (_, k) => { const a = k / 20 * Math.PI; return VAN(c.x + r * Math.cos(a), c.y + r * Math.sin(a), c.z).toArray(); }); };
    add('filtro_aire', smooth(loft(R.map((r, i) => ring(i / n, r)), false), 0.9), 'rubber', { parent, ex, casing: true, double: true });
    for (const [t, r] of [[0.045, 0.0380], [0.955, 0.0293]]) { const q = ring(t, r); add('filtro_aire', tube([...q, q[0]], 0.0020, false, 80, 6), 'steel', { parent, ex }); } }
  return g;
}
