// Tren motriz del SK410 en detalle (manual secc. 11 a 15): embrague de diafragma con su collarín y horquilla, caja de 5 marchas
// con los dientes reales de cada par, sincronizadores, horquillas y selector, palanca con sus dos cables, cardán con crucetas
// y puente trasero con piñón y corona hipoides, satélites, planetarios y palieres.
// Del manual: el orden de los engranajes en los ejes, sus dientes y relaciones, los tres sincronizadores (baja, alta y 5.ª-R),
// el mando por dos cables, el cardán de una pieza con yugo deslizante y brida, y el diferencial hipoide en portador desmontable.
// Medido en sus cortes a escala (11-3, 13-3 y 13-1-35): distancias a lo largo desde la cara de la campana, entre ejes, diámetros,
// carcasa, extensión, horquilla de desembrague (sale por la derecha) y mando de cambios. Las dos mitades de la carcasa, su pestaña
// y sus pernos, la extensión y el piñón loco: láminas 32 a 34 del catálogo. Aproximado: el selector por dentro.
import * as THREE from 'three';
import { WB, RW, TILT, ENG } from './geom.js';
import { BELL, gearShape, discX, lathe, poly } from './engine3d.js';
import { loft, plate, smooth } from './frame3d.js';
import { buildCover, buildDisc } from './clutch3d.js';
import { buildShift, CLAMP } from './shift3d.js';
import { AXLE, bevelGeo, buildAxle, forkGeo, jointAt } from './axle3d.js';
import { DK, FINALR, PRIM, gearRatio, clutchLift, clutchCap, driveStep } from './drivesim.js';
import { KTURN } from './sussim.js';                                             // en curva, el volante a tope como en Suspensión

const CD = 0.0736, D = 0.0095, S = 0.045;     // entre ejes de la caja · carrera de los manguitos · el giro se muestra al 4,5 % de la velocidad real
const CY = -0.0708, CZ = -0.0201;             // el contraeje va abajo y algo a la izquierda del principal
const SEL = { N: 0, 1: -1, 2: -1, 3: 0, 4: 0, 5: 1, R: 1 }, SHF = { N: 0, 1: 1, 3: 1, 5: 1, 2: -1, 4: -1, R: -1 };   // rejilla en H: 1-3-5 arriba, 2-4-R abajo
const GATE = { '-1,1': 1, '-1,-1': 2, '0,1': 3, '0,-1': 4, '1,1': 5, '1,-1': 'R' };
const RAD = Math.PI / 30;
const XC = d => -0.334 - d / 1000;             // mm detrás de la cara de la campana → marco del motor
const X = { in: XC(162), hi: XC(193), g3: XC(226), g2: XC(248), lo: XC(277), g1: XC(308), wallF: XC(141), wallC: XC(331), gR: XC(352), r5: XC(380), g5: XC(411), wallR: XC(431), spd: XC(463), yoke: XC(610), sel: XC(410) };
export const RELEASE = { x: XC(105), y: 0.052, z: 0.150, len: 0.141, tip: 0.217 };   // eje de la horquilla de desembrague y su palanca, al lado del copiloto (marco de la caja)

const spur = (rp, n, w, hole = 0.0105) => discX(gearShape(rp + 0.0011, n, 0.0026, hole), w, 10);
export function buildDrive(ctx, { eng, E, relS }) {
  const { V, rbox, cylX, cylY, cylZ, tube, add, group, reg } = ctx;
  const root = ctx.world.root;
  const dyn = m => { m.userData.dyn = true; return m; };
  const planes = { tcase: new THREE.Plane(V(0, 1, 0), 1e4), tdiff: new THREE.Plane(V(0, 1, 0), 1e4) };
  const EXV = { embrague: [-0.16, 0, 0], caja: [-0.3, 0, 0], cardan: [0, -0.16, 0], diferencial: [-0.28, 0, 0], palanca: [0.25, 0.3, 0] };
  const CASE = { cut: 'tcase', double: true, casing: true };
  const K = (part, geo, kind, o = {}) => add(part, geo, kind, { ex: null, ...o });
  const sub = (parent, p = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...p); parent.add(g); return g; };
  ctx.setLevel('tra');

  // ════════ EMBRAGUE (marco del motor; la prensa gira con el volante) ════════
  const XF = -0.3730;                                                       // cara del volante donde apoya el disco (Ø190 × 130)
  const clG = group('embrague', eng, [0, 0, 0], EXV.embrague);
  const clSpin = sub(clG); E.A.spin.push({ g: clSpin, k: 1 });
  const pp = sub(clSpin), dia = sub(clSpin, [XF - 0.0285, 0, 0]);           // plato de presión y diafragma
  buildCover(ctx, { K, dyn, X: XF, spin: clSpin, plate: pp, dia, CASE });
  // collarín (tope de desembrague) sobre la guía de la caja, y horquilla con su eje atravesado en la campana
  const RB0 = XF - 0.0358 - DK.gap - 0.0100;
  const rb = sub(clG, [RB0, 0, 0]);
  dyn(K('emb_collarin', lathe([[0.0245, 0.0100], [0.0310, 0.0100], [0.0335, 0.0075], [0.0355, 0.0040], [0.0355, -0.0070], [0.0320, -0.0085], [0.0245, -0.0085]], 34), 'machined', { parent: rb }));
  dyn(K('emb_collarin', lathe([[0.0179, 0.0070], [0.0243, 0.0070], [0.0243, -0.0090], [0.0385, -0.0100], [0.0385, -0.0125], [0.0179, -0.0125]], 30), 'steel', { parent: rb }));
  // ════════ CAJA DE CAMBIOS (ejes del furgón: la caja va derecha aunque el motor esté inclinado; contraeje abajo) ════════
  const gb = group('caja', eng, [0, 0, 0], EXV.caja); gb.rotation.x = -TILT;
  const G = (part, geo, kind, o = {}) => K(part, geo, kind, { parent: gb, ...o });
  // carcasa: contorno de su pestaña de atrás visto desde atrás, [derecha, arriba] del eje principal
  const SEC = [[0.040, 0.0905], [0.058, 0.0880], [0.070, 0.0760], [0.0790, 0.0430], [0.0830, -0.0080], [0.0960, -0.0180], [0.0985, -0.0300], [0.0980, -0.0880], [0.0880, -0.1120], [0.0660, -0.1300], [-0.0560, -0.1300], [-0.0720, -0.1150], [-0.0790, -0.0880], [-0.0790, -0.0150], [-0.0690, 0.0430], [-0.0600, 0.0760], [-0.0480, 0.0880], [-0.0300, 0.0905]];
  const TH = Array.from({ length: 76 }, (_, i) => Math.PI / 2 - i / 76 * Math.PI * 2), ray = th => { const c = Math.cos(th), q = Math.sin(th); let best = 0;
    SEC.forEach((a, i) => { const b = SEC[(i + 1) % SEC.length], ex = b[0] - a[0], ey = b[1] - a[1], den = c * ey - q * ex; if (Math.abs(den) < 1e-9) return; const t = (a[0] * ey - a[1] * ex) / den, u = (a[0] * q - a[1] * c) / den; if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) best = Math.max(best, t); }); return best; };
  const RS = TH.map(ray), SW = Math.atan2(0.0916, -0.1085), SR = Math.hypot(0.0916, 0.1085);                // rumbo y distancia del motor de partida
  const nose = (th, r) => { let a = th - SW; a = Math.atan2(Math.sin(a), Math.cos(a)); const h = SR * Math.sin(a); return Math.cos(a) > 0 && Math.abs(h) < r ? [SR * Math.cos(a) - Math.sqrt(r * r - h * h), SR * Math.cos(a) + Math.sqrt(r * r - h * h)] : null; };
  const hull = (d, r0, k, grow = 0) => TH.map((th, i) => { const n = nose(th, d <= 75 ? 0.0410 : 0.0380); let r = r0 + (RS[i] - r0) * k + grow; if (n) r = d <= 75 ? Math.max(r, n[1]) : Math.min(r, n[0]); return [XC(d), Math.sin(th) * r, Math.cos(th) * r]; });
  const cased = (rings, o = {}, caps = true) => G('caja', smooth(loft(rings, caps), 0.6), 'alu', { ...CASE, ...o });
  const shell = (outer, t) => cased([...outer, ...outer.slice().reverse().map(q => q.map(([x, y, z]) => { const r = Math.hypot(y, z), f = (r - (x > XC(90) && r < 0.106 ? 0.0036 : t)) / r; return [x, y * f, z * f]; })), outer[0]], {}, false);   // pared con espesor, más delgada en el hueco de la partida
  const rib = pts => new THREE.ExtrudeGeometry(poly(pts), { depth: 0.005, bevelEnabled: false }).translate(0, 0, -0.0025);
  shell([[1, 0.1425, 0, 0.0015], [13, 0.1425, 0, 0.0015], [15, 0.1398, 0, 0], [22, 0.1395, 0, 0], [58, 0.1385, 0, 0], [74.9, 0.1370, 0, 0], [75.1, 0.1370, 0, 0], [84, 0.1355, 0.12, 0], [96, 0.1350, 0.38, 0], [108, 0.1350, 0.62, 0], [122, 0.1350, 0.84, 0], [138, 0.1350, 0.97, 0], [150, 0.1350, 1, 0]].map(([d, r, k, g]) => hull(d, r, k, g)), 0.0048);   // campana, con el hueco del motor de partida arriba a la izquierda
  { // unión con el block (lámina 3): cañones de los dos pernos largos, que siguen hasta la pestaña de la partida, y las dos orejas de los espárragos
    const inG = g => g.rotateX(TILT), at = (len, [y, z, r = BELL.boss]) => inG(cylX(r, len, 22).translate(XC(1 + len * 500), y, z)), S = (p, w = 0.0006) => inG(discX(p, w, 24).translate(XC(0.5), 0, 0));
    for (const q of BELL.long) G('caja', at(0.0740, q), 'alu', CASE); for (const [y, z] of BELL.stud) G('caja', inG(discX(poly(Array.from({ length: 28 }, (_, k) => { const a = k / 28 * Math.PI * 2, p = z + BELL.boss * Math.cos(a), q = y + BELL.boss * Math.sin(a), f = Math.max(1, 0.1365 / Math.hypot(p, q)); return [p * f, q * f]; })), 0.0170).translate(XC(9.5), 0, 0)), 'alu', CASE);
    // placa de arriba (3.18), con la ventana por donde asoma la partida: tapa el hueco entre el block y la campana
    const arc = (a0, a1, n, r = BELL.r) => Array.from({ length: n + 1 }, (_, k) => { const a = a0 + (a1 - a0) * k / n; return [r * Math.cos(a), r * Math.sin(a)]; }), A0 = Math.asin(BELL.pan / BELL.r), A1 = Math.atan2(0.126, 0.0690), oreja = ([y, z, r = 0.0118], a0, a1) => Array.from({ length: 9 }, (_, k) => { const a = a0 + (a1 - a0) * k / 8; return [z + r * Math.cos(a), y + r * Math.sin(a)]; });
    const der = [...arc(A0, -0.14, 4), ...oreja(BELL.stud[0], -0.9, 1.5), ...arc(0.05, A1, 10), ...oreja(BELL.long[0], -0.6, 1.9), [0.0300, 0.1800]], esp = L => L.slice().reverse().map(([z, y]) => [-z, y]);
    const arriba = poly([...der, ...esp(der), [-0.0980, BELL.pan], [-0.1010, 0.0060], [-0.0570, 0.0590], [0.0570, 0.0590], [0.1010, 0.0060], [0.0980, BELL.pan]]);
    arriba.holes.push(new THREE.Path([[-0.0590, 0.0730], [-0.0590, 0.1360], [-0.0220, 0.1700], [0.0220, 0.1700], [0.0590, 0.1360], [0.0590, 0.0730]].map(q => new THREE.Vector2(...q)))); G('caja', S(arriba), 'steel', CASE);
    // placa de abajo (3.19): media luna con un nervio, tomada con dos tornillos; cierra la campana detrás del cárter
    const yb = BELL.pan - 0.0006, B0 = Math.asin(yb / BELL.r); G('caja', S(poly([...arc(Math.PI - B0, Math.PI * 2 + B0, 34), [0.1130, yb], [0.1125, -0.0662], [-0.1090, -0.0662], [-0.1095, yb]])), 'steel', CASE);
    { const n0 = Math.asin(-0.0730 / 0.1200), ro = arc(Math.PI - n0, Math.PI * 2 + n0, 26, 0.1235), ri = arc(Math.PI - n0, Math.PI * 2 + n0, 26, 0.1165).reverse(); G('caja', inG(discX(poly([...ro, ...ri]), 0.0024, 6).translate(XC(0) + 0.0014, 0, 0)), 'steel', CASE); }
    for (const [y, z] of [[-0.114, 0.0790], [-0.0720, -0.1150]]) { G('caja', inG(cylX(0.0068, 0.0012, 16).translate(XC(0) + 0.0012, y, z)), 'zinc', { cut: 'tcase' }); G('caja', inG(cylX(0.0052, 0.0045, 6).translate(XC(0) + 0.0040, y, z)), 'chrome', { cut: 'tcase' }); } }
  shell([[150, 0, 1, 0], [329, 0, 1, 0]].map(([d, r, k, g]) => hull(d, r, k, g)), 0.0055);
  // pared con espesor hasta la unión con la extensión, y la extensión: una sola pieza que tapa la caja por atrás y sigue en la cola (33.14)
  shell([[329, 0, 1, 0.006], [343, 0, 1, 0.006]].map(([d, r, k, g]) => hull(d, r, k, g)), 0.0095); shell([[343, 0, 1, 0.0045], [351, 0, 1, 0.0045], [354, 0, 1, 0], [453, 0, 1, 0], [461, 0, 1, -0.0015], [467, 0, 1, -0.0075]].map(([d, r, k, g]) => hull(d, r, k, g)), 0.0055);
  { // la caja va en dos mitades, arriba y abajo, y el corte sigue por la campana (33.1): pestaña a cada costado, a la altura de los ejes, con sus pernos parados
    const at = th => { let k = 0, e = 9; TH.forEach((t, i) => { const d = Math.abs(Math.atan2(Math.sin(t - th), Math.cos(t - th))); if (d < e) { e = d; k = i; } }); return k; }, ds = [1, 13, 15, 58, 84, 96, 108, 122, 138, 150, 200, 260, 329], RR = [[1, 0.1425, 0, 0.0015], [13, 0.1425, 0, 0.0015], [15, 0.1398, 0, 0], [58, 0.1385, 0, 0], [84, 0.1355, 0.12, 0], [96, 0.1350, 0.38, 0], [108, 0.1350, 0.62, 0], [122, 0.1350, 0.84, 0], [138, 0.1350, 0.97, 0], [150, 0.1350, 1, 0], [200, 0, 1, 0], [260, 0, 1, 0], [329, 0, 1, 0]];
    for (const [s, B] of [[1, [32, 195, 259]], [-1, [20, 189, 255]]]) {
      const w = RR.map(q => { const p = hull(...q)[at(s > 0 ? 0 : Math.PI)]; return Math.abs(p[2]); }), wAt = d => { for (let i = 1; i < ds.length; i++) if (d <= ds[i]) return w[i - 1] + (w[i] - w[i - 1]) * (d - ds[i - 1]) / (ds[i] - ds[i - 1]); return w[w.length - 1]; };
      const lip = (g, y) => G('caja', plate([...ds.map((d, i) => [XC(d), s * (w[i] + g)]), ...ds.slice().reverse().map((d, i) => [XC(d), s * (w[ds.length - 1 - i] - 0.0035)])], -y, y), g > 0.0092 ? 'dark' : 'alu', { cut: 'tcase', double: true });
      lip(0.0090, 0.0075); lip(0.0093, 0.0004);                                                                                                  // la pestaña y la línea donde se juntan
      for (const d of B) { const z = s * (wAt(d) + 0.0075); G('caja', cylY(0.0100, 0.0340, 20), 'alu', { p: [XC(d), 0.0010, z], cut: 'tcase' }); G('caja', cylY(0.0103, 0.0009, 20), 'dark', { p: [XC(d), 0, z], cut: 'tcase' });
        G('caja', cylY(0.0098, 0.0016, 20), 'steel', { p: [XC(d), 0.0188, z], cut: 'tcase' }); G('caja', cylY(0.0076, 0.0064, 6), 'chrome', { p: [XC(d), 0.0228, z], cut: 'tcase' }); } }
    for (const [d, z] of [[163, 0.0500], [163, -0.0440], [318, 0.0500], [318, -0.0440]]) { G('caja', cylY(0.0115, 0.0200, 20), 'alu', { p: [XC(d), 0.0880, z], ...CASE }); G('caja', cylY(0.0098, 0.0016, 20), 'steel', { p: [XC(d), 0.0988, z], cut: 'tcase' }); G('caja', cylY(0.0076, 0.0064, 6), 'chrome', { p: [XC(d), 0.1028, z], cut: 'tcase' }); }   // los cuatro de arriba, que bajan junto a los ejes
    G('caja', rbox(0.0290, 0.0080, 0.0160, 0.0038), 'rubber', { p: [XC(44), 0.1398, 0.0120], cut: 'tcase' });                                               // tapón de goma: por ahí se ve la marca del punto en el volante (33.9)
  }
  { const th2 = i => TH[(i * 4 + 2) % 76]; for (let i = 0; i < 19; i += 2) { const th = th2(i), r = ray(th) + 0.0015; G('caja', cylX(0.0055, 0.006, 6), 'chrome', { p: [XC(327), Math.sin(th) * r, Math.cos(th) * r], cut: 'tcase' }); }
    for (const th of [2.45, 1.95, 1.15, 0.62, -0.42, -1.02, -2.10, -2.66]) { const r = ray(th) - 0.0010; G('caja', cylX(0.0088, 0.1080, 18), 'alu', { p: [XC(407), Math.sin(th) * r, Math.cos(th) * r], ...CASE }); G('caja', cylX(0.0090, 0.0014, 18), 'steel', { p: [XC(461.8), Math.sin(th) * r, Math.cos(th) * r], cut: 'tcase' }); G('caja', cylX(0.0068, 0.0060, 6), 'chrome', { p: [XC(465), Math.sin(th) * r, Math.cos(th) * r], cut: 'tcase' }); } }   // cañones por donde pasan los pernos largos (33.16)
  // paredes de adentro, con los asientos de los rodamientos
  const plateAt = (d, w) => cased([d, d + w].map(q => hull(q, 0, 1, -0.0055)), { casing: false });
  plateAt(137, 7); plateAt(326, 7); plateAt(460, 6);
  // costillas de arriba: ahí van las horquillas y el enclavamiento (corte 13-3)
  for (const [d, w] of [[206, 20], [247, 17], [286, 20]]) G('caja', rbox(w / 1000, 0.022, 0.056, 0.006), 'alu', { p: [XC(d), 0.0930, 0.002], ...CASE });
  // torre del selector: el eje atravesado del cambio, con su enclavamiento, y detrás el eje parado de la selección
  G('caja', rbox(0.090, 0.012, 0.104, 0.004), 'alu', { p: [XC(420), 0.0955, 0.004], ...CASE });
  G('caja', new THREE.CylinderGeometry(0.0255, 0.0255, 0.092, 28, 1, false, Math.PI / 2 - 0.25, Math.PI + 0.5).rotateX(Math.PI / 2), 'alu', { p: [X.sel, 0.1060, 0.004], ...CASE });
  G('caja', cylY(0.0115, 0.024, 20), 'alu', { p: [X.sel, 0.1385, 0.004], cut: 'tcase' }); G('caja', cylY(0.0098, 0.006, 6), 'chrome', { p: [X.sel, 0.1530, 0.004], cut: 'tcase' });
  G('caja', cylY(0.0175, 0.040, 24), 'alu', { p: [XC(443), 0.1200, 0.018], cut: 'tcase' }); G('caja', cylY(0.0180, 0.014, 24, 0.0130), 'plastic', { p: [XC(443), 0.1470, 0.018], cut: 'tcase' });
  for (const [d, z] of [[384, 0.050], [384, -0.042], [456, 0.050], [456, -0.042]]) G('caja', cylY(0.0060, 0.006, 6), 'chrome', { p: [XC(d), 0.1045, z], cut: 'tcase' });
  // respiradero sobre la tapa del cambio (34.34)
  G('caja', cylY(0.0056, 0.0140, 14), 'steel', { p: [XC(388), 0.1080, -0.0300], cut: 'tcase' }); G('caja', cylY(0.0092, 0.0066, 20), 'steel', { p: [XC(388), 0.1180, -0.0300], cut: 'tcase' });
  // cola de la extensión, con su retén
  G('caja', lathe([[0.0590, XC(467)], [0.0560, XC(478)], [0.0440, XC(497)], [0.0365, XC(515)], [0.0365, XC(556)], [0.0330, XC(559)], [0.0290, XC(559)], [0.0290, XC(520)], [0.0350, XC(505)], [0.0500, XC(477)], [0.0540, XC(467)]], 40), 'alu', CASE);
  for (const a of [0, 1.57, 3.14, 4.71]) { const m = G('caja', rib(a ? [[XC(467), 0.052], [XC(467), 0.086], [XC(478), 0.079], [XC(490), 0.050], [XC(514), 0.040], [XC(514), 0.034]] : [[XC(467), 0.052], [XC(467), 0.062], [XC(480), 0.0585], [XC(500), 0.045], [XC(514), 0.039], [XC(514), 0.034]]), 'alu', { cut: 'tcase' }); m.rotation.x = a; }
  G('caja', lathe([[0.0175, XC(73)], [0.0175, XC(112)], [0.0230, XC(122)], [0.0380, XC(130)], [0.0380, XC(137)], [0.0145, XC(137)], [0.0145, XC(73)]], 28), 'alu', { cut: 'tcase', double: true });   // guía del collarín
  G('caja', lathe([[0.0290, XC(549)], [0.0290, XC(558)], [0.0192, XC(558)], [0.0192, XC(549)]], 28), 'rubber', { cut: 'tcase' });                                          // retén de salida
  G('caja', cylX(0.0125, 0.008, 6), 'chrome', { p: [XC(471), -0.0420, 0.0510], cut: 'tcase' });                                             // tapón de llenado y nivel: atrás, a la derecha
  G('caja', cylX(0.0125, 0.008, 6), 'chrome', { p: [XC(471), -0.1180, 0.0010], cut: 'tcase' });                                             // tapón de vaciado
  // aceite: 1,3 L, a la altura del tapón de nivel
  { const oil = SEC.map(([z, y]) => [z * 0.93, Math.min(-0.0440, y * 0.945)]); G('caja', smooth(loft([XC(152), XC(458)].map(x => oil.map(([z, y]) => [x, y, z]))), 0.6), 'oil', { op: 0.34, cut: 'tcase', double: true, pick: false }); }
  for (const [x, y, z, r] of [[X.wallF, 0, 0, 0.0360], [X.wallC, 0, 0, 0.0330], [X.wallR, 0, 0, 0.0310], [X.wallF, CY, CZ, 0.0295], [X.wallC, CY, CZ, 0.0280], [XC(432), CY, CZ, 0.0250]]) G('caja', lathe([[r * 0.42, -0.0085], [r, -0.0085], [r, 0.0085], [r * 0.42, 0.0085]], 30), 'machined', { p: [x, y, z] });

  const fork = sub(gb, [relS[0], relS[1], 0]);
  dyn(K('emb_collarin', cylZ(0.0085, 0.212, 16), 'machined', { parent: fork, p: [0, 0, 0.044] }));                               // eje: cruza la campana y sale por la derecha
  for (const z of [-0.0405, 0.0405]) { dyn(K('emb_collarin', rbox(0.0125, 0.034, 0.0075, 0.003), 'cast', { parent: fork, p: [0, -0.012, z] })); dyn(K('emb_collarin', rbox(0.0085, 0.036, 0.0070, 0.003), 'cast', { parent: fork, p: [0.002, -0.040, z] })); dyn(K('emb_collarin', cylZ(0.0045, 0.012, 12), 'machined', { parent: fork, p: [0.002, -0.052, z * 0.94] })); }
  dyn(K('emb_collarin', cylZ(0.0135, 0.088, 20), 'cast', { parent: fork }));
  const gIn = sub(gb), gC = sub(gb, [0, CY, CZ]), gOut = sub(gb);
  const pr = (nc, nm) => [CD * nc / (nc + nm), CD * nm / (nc + nm)];
  // sincronizadores: baja (1.ª-2.ª), alta (3.ª-4.ª) y 5.ª-R; radio de afuera de cada manguito
  const HUBS = [X.lo, X.hi, X.r5], HR = [0.0520, 0.0440, 0.0406], sleeves = [], HOLE = 0.0158, W = 0.0162;
  const dog = k => discX(gearShape(HR[k] - 0.0078, 30, 0.0018, HOLE), 0.0046, 8);
  // eje de entrada: gira con el disco de embrague y lleva el engranaje de mando (23 dientes)
  const [rIn, rCd] = pr(DK.prim[0], DK.prim[1]), bar = (r, a, b, seg = 18) => [cylX(r, (b - a) / 1000, seg), [XC((a + b) / 2), 0, 0]];
  for (const [r, a, b] of [[0.0058, 11, 43], [0.0107, 73, 100], [0.0130, 100, 154]]) { const [g, q] = bar(r, a, b); K('caja_primario', g, 'bar', { parent: gIn, p: q, press: 'p_in' }); }
  K('caja_primario', discX(gearShape(0.0112, 18, 0.0013), 0.030, 6), 'bar', { parent: gIn, p: [XC(58), 0, 0], press: 'p_in' });   // estrías del disco
  K('caja_primario', spur(rIn, DK.prim[0], W, 0.0125), 'bar', { parent: gIn, p: [X.in, 0, 0], press: 'p_in' });
  K('caja_primario', dog(1), 'bar', { parent: gIn, p: [X.hi + 0.0192, 0, 0], press: 'p_in' });
  // disco de embrague
  const disc = sub(gIn);
  buildDisc(ctx, { K, dyn, X: XF, disc });
  // contraeje (tren fijo): siempre engranado con el eje de entrada
  const RM = 0.0457, RC = RM * DK.pair.R[0] / DK.pair.R[1], RI = RM * DK.idler / DK.pair.R[1];                     // marcha atrás: radios según los dientes
  const CX = [[X.in, rCd, DK.prim[1]], [X.g3, pr(...DK.pair[3])[0], 31], [X.g2, pr(...DK.pair[2])[0], 25], [X.g1, pr(...DK.pair[1])[0], 15], [X.gR, RC, 18], [X.g5, pr(...DK.pair[5])[0], 44]];
  for (const [r, a, b] of [[0.0125, 128, 154], [0.0175, 154, 320], [0.0125, 320, 442]]) { const [g, q] = bar(r, a, b); K('caja_intermediario', g, 'steel', { parent: gC, p: q, press: 'p_c' }); }
  for (const [x, r, n] of CX) K('caja_intermediario', spur(r, n, W, 0.0122), 'steel', { parent: gC, p: [x, 0, 0], press: 'p_c' });
  // eje principal (salida) con los engranajes locos de 3.ª, 2.ª, 1.ª, marcha atrás y 5.ª
  for (const [r, a, b] of [[0.0085, 160, 178], [0.0150, 178, 442], [0.0125, 442, 505]]) { const [g, q] = bar(r, a, b); K('caja_secundario', g, 'bar', { parent: gOut, p: q, press: 'p_out' }); }
  K('caja_secundario', discX(gearShape(0.0238, 12, 0.0032, 0.0122), 0.0135, 8), 'brass', { parent: gOut, p: [X.spd, 0, 0] });      // sinfín del velocímetro
  K('caja_secundario', discX(gearShape(0.0126, 20, 0.0012), 0.085, 6), 'bar', { parent: gOut, p: [XC(547), 0, 0], press: 'p_out' });
  const FREE = {};
  for (const [key, x, side, hub] of [[3, X.g3, 1, 1], [2, X.g2, -1, 0], [1, X.g1, 1, 0], ['R', X.gR, -1, 2], [5, X.g5, 1, 2]]) {
    const g = sub(gb, [x, 0, 0]), [nc, nm] = DK.pair[key], rp = key === 'R' ? RM : pr(nc, nm)[1], dx = HUBS[hub] - side * 0.0192 - x;    // dientes de enganche, a 19 mm del cubo
    K('caja_secundario', spur(rp, nm, W, HOLE), 'machined', { parent: g, press: 'p_' + key });
    K('caja_secundario', dog(hub), 'machined', { parent: g, p: [dx, 0, 0], press: 'p_' + key });
    K('caja_secundario', cylX(HR[hub] - 0.0135, Math.max(0.002, Math.abs(dx) - W / 2), 28), 'machined', { parent: g, p: [Math.sign(dx) * (W / 2 + Math.abs(dx)) / 2, 0, 0], press: 'p_' + key });
    FREE[key] = { g, k: nc / nm / PRIM * (key === 'R' ? -1 : 1) };
  }
  // piñón loco de marcha atrás: entre el contraeje y el eje principal, invierte el giro
  const d1 = RC + RI, d2 = RM + RI, ia = (d2 * d2 + CD * CD - d1 * d1) / (2 * CD), ib = Math.sqrt(d2 * d2 - ia * ia), IY = (CY * ia + CZ * ib) / CD, IZ = (CZ * ia - CY * ib) / CD;
  const idler = sub(gb, [X.gR, IY, IZ]);
  K('caja_retro', spur(RI, DK.idler, 0.0150, 0.0085), 'machined', { parent: idler, press: 'p_R' });
  G('caja_retro', cylX(0.0083, 0.044, 14), 'bar', { p: [X.gR + 0.006, IY, IZ] });
  // cubo estriado al eje, anillos de bronce y manguito que se corre hasta los dientes del engranaje
  HUBS.forEach((x, k) => {
    const r = HR[k], ri = r - 0.0075;
    K('caja_sincros', discX(gearShape(ri - 0.0004, 30, 0.0014, 0.0150), 0.0105, 8), 'steel', { parent: gOut, p: [x, 0, 0], press: 'p_s' + k });
    K('caja_sincros', lathe([[ri - 0.0050, -0.0098], [ri - 0.0014, -0.0098], [ri - 0.0014, 0.0098], [ri - 0.0050, 0.0098]], 32), 'steel', { parent: gOut, p: [x, 0, 0], press: 'p_s' + k });
    for (const s of [-1, 1]) K('caja_sincros', discX(gearShape(ri - 0.0002, 30, 0.0016, ri - 0.0085), 0.0040, 8), 'brass', { parent: gOut, p: [x + s * 0.0138, 0, 0] });
    const sl = sub(gOut, [x, 0, 0]);
    dyn(K('caja_sincros', lathe([[ri, -0.0110], [r, -0.0110], [r, -0.0045], [r - 0.0048, -0.0045], [r - 0.0048, 0.0045], [r, 0.0045], [r, 0.0110], [ri, 0.0110]], 40), 'chrome', { parent: sl, press: 'p_s' + k }));
    sleeves.push(sl);
  });
  // ejes selectores con sus horquillas (1.ª-2.ª, 3.ª-4.ª y 5.ª-R): barras de Ø15, 70 mm sobre el eje principal
  const YR = 0.0703, ZP = 0.0180, ZR = [-ZP, 0, ZP], rods = [], FL = 0.036;                      // FL: del eje del cambio a las barras
  HUBS.forEach((x, k) => {
    const rg = sub(gb); rods.push(rg); const rf = HR[k] - 0.0021, x0 = XC([262, 183, 366][k]), x1 = XC(424);
    const R = (geo, kind, p) => dyn(K('caja_horquillas', geo, kind, { parent: rg, p }));
    R(cylX(0.0068, x0 - x1, 14), 'bar', [(x0 + x1) / 2, YR, ZR[k]]);
    for (const s of [-1, 1]) R(rbox(0.0085, 0.020, 0.0125, 0.002), 'iron', [X.sel + s * 0.0108, YR + 0.007, ZR[k]]);       // muesca donde entra el dedo selector
    R(new THREE.TorusGeometry(rf, 0.0038, 8, 28, Math.PI).rotateY(Math.PI / 2), 'iron', [x, 0, 0]);
    R(tube([[x, rf, 0], [x, (rf + YR) / 2, ZR[k] * 0.6], [x, YR, ZR[k]]], 0.0048, false, 12), 'iron', [0, 0, 0]);
    R(cylX(0.0112, 0.026, 18), 'iron', [x, YR, ZR[k]]);
  });
  // selector: un eje atravesado que se corre (selección) y gira (cambio), 106 mm sobre el principal; afuera, por la derecha, la
  // palanca del cambio, hacia abajo, y la de la selección, sobre su eje parado: a cada una llega un cable
  const YS = 0.1060, SHL = 0.046, selG = sub(gb, [X.sel, YS, 0]);
  dyn(K('caja_horquillas', cylZ(0.0085, 0.150, 16), 'machined', { parent: selG, p: [0, 0, 0.032] }));
  dyn(K('caja_horquillas', cylZ(0.0150, 0.024, 20), 'iron', { parent: selG })); dyn(K('caja_horquillas', rbox(0.0092, 0.030, 0.0092, 0.003), 'iron', { parent: selG, p: [0, -0.0240, 0] }));              // dedo selector
  dyn(K('palanca', rbox(0.0140, SHL + 0.016, 0.0055, 0.002), 'steel', { parent: selG, p: [0, -SHL / 2, 0.1000] }));                    // palanca del eje de cambio
  dyn(K('palanca', cylZ(0.0042, 0.020, 10), 'machined', { parent: selG, p: [0, -SHL, 0.1105] }));
  G('caja', cylZ(0.0135, 0.022, 18), 'rubber', { p: [X.sel, YS, 0.0745] });                                                    // fuelle del eje
  const CRP = [XC(443), 0.1560, 0.018], CRL = 0.049, selCr = sub(gb, CRP);                                                    // palanca de selección
  dyn(K('palanca', rbox(0.0120, 0.0045, CRL + 0.012, 0.002), 'steel', { parent: selCr, p: [0, 0, CRL / 2] }));
  dyn(K('palanca', cylY(0.0042, 0.020, 10), 'machined', { parent: selCr, p: [0, 0.0090, CRL] })); dyn(K('palanca', cylY(0.0075, 0.010, 14), 'machined', { parent: selCr }));
  const BS = V(X.sel + 0.112, YS - SHL, 0.1165), BQ = V(CRP[0] + 0.118, CRP[1] + 0.0140, CRP[2] + CRL);                        // finales de funda de los dos cables
  G('palanca', rbox(0.005, 0.046, 0.044, 0.002), 'steel', { p: [BS.x, BS.y - 0.004, BS.z - 0.016] });
  G('palanca', rbox(0.005, 0.088, 0.024, 0.002), 'steel', { p: [BQ.x, BQ.y - 0.034, BQ.z] });
  for (const b of [BS, BQ]) G('palanca', cylX(0.0075, 0.024, 12), 'brass', { p: [b.x + 0.006, b.y, b.z] });
  const wSh = dyn(G('palanca', cylY(0.0016, 1, 6), 'machined')), wSe = dyn(G('palanca', cylY(0.0016, 1, 6), 'machined'));
  // yugo deslizante: estriado sobre la salida de la caja, se corre cuando la suspensión trabaja
  K('cardan', lathe([[0.0130, XC(503)], [0.0188, XC(503)], [0.0188, XC(558)], [0.0300, XC(562)], [0.0300, XC(572)], [0.0355, XC(586)], [0.0355, XC(590)], [0.0130, XC(590)]], 32), 'steel', { parent: gOut, press: 'p_prop' });
  for (const g of forkGeo(XC(584), 0.0355, X.yoke)) K('cardan', g, 'steel', { parent: gOut, press: 'p_prop' });
  eng.updateMatrixWorld(true);

  // ════════ PALANCA Y SUS DOS CABLES (cabina: shift3d.js) ════════
  const SHIFT = buildShift(ctx, EXV.palanca);
  // las fundas corren hacia atrás, cruzan la tapa central por la abrazadera del lomo y bajan por la derecha del motor hasta el costado de la caja (del lomo a la caja, recorrido supuesto)
  const FUNDA = [[[-0.2220, 0.7279, 0.0097], [-0.2578, 0.7156, 0.0168], [-0.2940, 0.7044, 0.0276], [-0.3375, 0.7024, 0.0280], [-0.3779, 0.6961, 0.0319], [-0.4073, 0.6740, 0.0540], [-0.4454, 0.6571, 0.0709], [-0.4960, 0.6534, 0.0720], [-0.5366, 0.6293, 0.0731], [-0.5659, 0.6011, 0.0869], [-0.5952, 0.5718, 0.0961], [-0.6215, 0.5455, 0.1185], [-0.6466, 0.5201, 0.1447], [-0.6700, 0.5048, 0.1469], [-0.6936, 0.4899, 0.1486], [-0.7176, 0.4755, 0.1499], [-0.7421, 0.4620, 0.1507], [-0.7672, 0.4494, 0.1513], [-0.7928, 0.4382, 0.1515], [-0.8191, 0.4285, 0.1515]],
    [[-0.2227, 0.7278, -0.0154], [-0.2588, 0.7155, -0.0069], [-0.2949, 0.7043, 0.0037], [-0.3380, 0.7022, 0.0041], [-0.3741, 0.6888, 0.0120], [-0.4002, 0.6639, 0.0361], [-0.4367, 0.6453, 0.0545], [-0.4815, 0.6305, 0.0560], [-0.5190, 0.6001, 0.0560], [-0.5534, 0.5696, 0.0593], [-0.5808, 0.5447, 0.0793], [-0.6180, 0.5351, 0.0888], [-0.6546, 0.5225, 0.0943], [-0.6822, 0.5196, 0.0978], [-0.7101, 0.5187, 0.1003], [-0.7380, 0.5193, 0.1019], [-0.7659, 0.5212, 0.1027], [-0.7938, 0.5238, 0.1030], [-0.8217, 0.5268, 0.1028], [-0.8495, 0.5297, 0.1024]]];
  [BS, BQ].forEach((b, k) => { const w = gb.localToWorld(b.clone().add(V(0.017, 0, 0)));
    add('palanca', tube([SHIFT.ends[k], SHIFT.ends[k].clone().add(V(-0.030, 0, 0)), CLAMP[k], ...FUNDA[k], w], 0.0048, false, 150), 'dark', { ex: EXV.palanca }); });

  // ════════ CARDÁN: tubo con dos crucetas ════════
  const J1 = gb.localToWorld(V(X.yoke, 0, 0)), J2 = jointAt(), PL = J1.distanceTo(J2);
  const propG = new THREE.Group(); propG.position.copy(J1); propG.lookAt(J2); root.add(propG); reg(propG, 'cardan', EXV.cardan);
  const prop = sub(propG);
  K('cardan', cylZ(0.0245, PL - 0.076, 32), 'steel', { parent: prop, p: [0, 0, PL / 2], press: 'p_prop' });                                 // tubo de Ø49: empieza a 36 mm de cada cruceta
  for (const [zc, za] of [[0, 0.0420], [PL, PL - 0.0420]]) {                                                                              // en cada punta, una horquilla soldada: sus orejas van en vertical y las de la caja y el puente, en horizontal
    for (const g of forkGeo(za, 0.0245, zc)) K('cardan', g.applyMatrix4(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0))), 'steel', { parent: prop, press: 'p_prop' });
    K('cardan', new THREE.TorusGeometry(0.0246, 0.0022, 6, 34), 'steel', { parent: prop, p: [0, 0, za + Math.sign(zc - za) * 0.0030] });
  }
  K('cardan', rbox(0.0180, 0.0022, 0.0340, 0.0008), 'steel', { parent: prop, p: [0, -0.0250, PL * 0.76] });                                 // contrapeso soldado al tubo (hoja 14-1)
  for (const z of [0, PL]) {                                                                                                             // cruceta de 25 × 64: cuerpo, cuatro muñones y sus dados de agujas
    K('cardan_crucetas', new THREE.SphereGeometry(0.0140, 20, 14), 'machined', { parent: prop, p: [0, 0, z], s: [1, 1, 0.82] });
    K('cardan_crucetas', cylY(0.0088, 0.0420, 16), 'machined', { parent: prop, p: [0, 0, z] }); K('cardan_crucetas', cylX(0.0088, 0.0420, 16), 'machined', { parent: prop, p: [0, 0, z] });
    for (const q of [-1, 1]) for (const [geo, p] of [[cylY, [0, q, 0]], [cylX, [q, 0, 0]]]) { const P = d => [p[0] * d, p[1] * d, z];
      K('cardan_crucetas', geo(0.0125, 0.0125, 24), 'bar', { parent: prop, p: P(0.0258) }); K('cardan_crucetas', geo(0.0104, 0.0012, 22), 'machined', { parent: prop, p: P(0.0325) }); K('cardan_crucetas', geo(0.0112, 0.0030, 20), 'rubber', { parent: prop, p: P(0.0182) }); }
  }

  // ════════ PUENTE TRASERO: en axle3d.js ════════
  const { axG, pinG, ring, spiders, axles } = buildAxle(ctx, { K, sub, ex: EXV.diferencial });
  ctx.setLevel('van');

  // ════════ estado, cinemática y animación ════════
  const sim = { on: false, rpm: 0, v: 0, vs: 0, wIn: 0, gear: 'N', clutch: 0, throttle: 0, fail: 'ok', noGrip: false, brake: false, stalled: false };
  const st = { active: false, stallMsg: '', held: false, auto: true, clutchT: 0, clRate: 3, throttle: 0, turn: 0, showPath: true, hold: false, grind: 0, grindMsg: '', cut: false, last: null, demo: null };
  const lev = { sel: 0, sh: 0 }, sq = { phase: 'idle', target: 'N', t: 0 };
  const ang = { in: 0, out: 0, ring: 0, L: 0, R: 0, F: 0 };
  let extClutch = null;                                                     // pedal, piola y palanca exterior (van3d.js)
  const tA = new THREE.Vector3(), tB = new THREE.Vector3();
  const wire = (m, a, b) => { const d = tB.copy(b).sub(a), l = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.scale.y = Math.max(1e-4, l); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); };

  function poseSpin() {
    gIn.rotation.x = -ang.in; gC.rotation.x = ang.in / PRIM;
    for (const key in FREE) FREE[key].g.rotation.x = -ang.in * FREE[key].k;
    idler.rotation.x = -ang.in / PRIM * DK.pair.R[0] / DK.idler;
    gOut.rotation.x = -ang.out; prop.rotation.z = ang.out; pinG.rotation.x = -ang.out;
    ring.rotation.z = -ang.ring; axles[0].rotation.z = -ang.R; axles[1].rotation.z = -ang.L;
    const rel = (ang.R - ang.ring) * DK.side[1] / DK.side[0];
    spiders[0].rotation.x = rel; spiders[1].rotation.x = rel;
    const wob = sim.fail === 'cruceta' && st.active ? 0.0035 : 0;           // cruceta con juego: el tubo queda descentrado y vibra
    prop.position.set(Math.cos(ang.out) * wob, Math.sin(ang.out) * wob, 0);
  }
  function poseGear() {
    const { sel, sh } = lev, a = -Math.asin(Math.max(-1, Math.min(1, sh * D / FL))), phi = -Math.asin(sel * ZP / 0.034);
    SHIFT.pose(-a, 0.21 * sel);                                             // la punta de abajo empuja o tira del cable lo mismo que se mueve el brazo de la caja
    selG.position.z = sel * ZP; selG.rotation.z = a; selCr.rotation.y = phi;
    const gate = Math.round(sel) + 1;
    for (let k = 0; k < 3; k++) { const off = k === gate && Math.abs(sel - (gate - 1)) < 0.3 ? -sh * D : 0; rods[k].position.x = off; sleeves[k].position.x = HUBS[k] + off; }
    wire(wSh, BS, tA.set(X.sel + SHL * Math.sin(a), YS - SHL * Math.cos(a), 0.1165 + sel * ZP));
    wire(wSe, BQ, tA.set(CRP[0] + CRL * Math.sin(phi), BQ.y, CRP[2] + CRL * Math.cos(phi)));
  }
  // embrague: lo que avanza el collarín y cuánto se levanta la prensa (exagerado ×3 para que se vea); devuelve el giro de la horquilla
  function clutchPose(k) {
    const c = clutchLift(k, st.active ? sim.fail : 'ok'), rest = c.gap < DK.gap ? DK.gap - c.gap : 0, a = Math.asin((c.travel + rest) / relS[1]);
    fork.rotation.z = a; rb.position.x = RB0 + c.travel + rest;
    const push = Math.max(0, c.travel - c.gap);
    dia.scale.x = Math.max(0.05, 1 - push / 0.0075);
    pp.position.x = -0.0030 * c.lift; disc.position.x = -0.0014 * c.lift;
    return a;
  }
  // fuera de la vista Transmisión: con el motor detenido la palanca queda en neutro; en marcha arrastra todo en 2.ª, como en un elevador
  let kinT = 0;
  function kin(theta, setWheels) {
    const d = theta - kinT, o = sim.gear === 'N' ? 0 : d / gearRatio(sim.gear), w = o / FINALR; kinT = theta;
    ang.in += d; ang.out += o; ang.ring += w; ang.L += w; ang.R += w; ang.F += w;
    poseSpin(); setWheels(-ang.F, -ang.R, -ang.L);
  }
  function rest(run) {
    if (st.active) return;
    sim.gear = run ? 2 : 'N'; lev.sel = SEL[sim.gear]; lev.sh = SHF[sim.gear]; poseGear();
  }
  const approach = (v, t, d) => (Math.abs(t - v) <= d ? t : v + Math.sign(t - v) * d);
  const biteK = want => { let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (clutchCap(m, sim.fail) > want) lo = m; else hi = m; } return hi; };
  function canEnter(g) {
    const lift = clutchLift(sim.clutch, sim.fail).lift, moving = sim.on || Math.abs(sim.v) > 0.3 || Math.abs(sim.wIn) > 12;
    const miss = Math.abs(sim.wIn - (sim.noGrip ? sim.vs : sim.v) / DK.rw * gearRatio(g) * FINALR) / RAD;
    if (!moving || miss < 150) return 'ok';
    if (lift < 0.6) return 'no';
    if (lift < 0.9) return 'rasca';
    if (sim.fail === 'sincro' && g === 2 && miss > 300) return 'rasca';
    return 'ok';
  }
  function stepShift(dt) {
    if (sq.phase === 'idle') return false;
    sq.t += dt;
    const g = sq.target;
    if (sq.phase === 'press') { st.clutchT = 1; st.clRate = 5; st.hold = true; if (sim.clutch > 0.96) sq.phase = 'out'; }
    else if (sq.phase === 'out') { lev.sh = approach(lev.sh, 0, dt * 7); if (lev.sh === 0) sq.phase = 'sel'; }
    else if (sq.phase === 'sel') {
      lev.sel = approach(lev.sel, SEL[g], dt * 8);
      if (lev.sel === SEL[g]) {
        if (g === 'N') sq.phase = 'release';
        else { const c = canEnter(g);
          if (c === 'no') { st.grind = 1.6; st.grindMsg = 'no'; sq.target = 'N'; }
          else { if (c === 'rasca') { st.grind = 1.3; st.grindMsg = sim.fail === 'sincro' && g === 2 ? 'sincro' : 'rasca'; sq.wait = 0.45; } else sq.wait = 0; sq.phase = 'in'; } }
      }
    } else if (sq.phase === 'in') {
      if (sq.wait > 0) { sq.wait -= dt; lev.sh = SHF[g] * (0.3 + 0.08 * Math.sin(sq.t * 60)); }
      else { lev.sh = approach(lev.sh, SHF[g], dt * 7); if (lev.sh === SHF[g]) sq.phase = 'release'; }
    } else if (sq.phase === 'release') {
      if (!st.auto) { st.hold = false; sq.phase = 'idle'; }
      else {
        st.hold = false;
        const launch = g !== 'N' && sim.on && Math.abs(st.last ? st.last.slip : 0) > 90 && sq.t < 9;
        if (launch) { st.clutchT = biteK(20 + 50 * st.throttle); st.clRate = 2.2; }       // sostiene el punto de contacto hasta que las velocidades se igualan
        else { st.clutchT = 0; st.clRate = 1.5; if (sim.clutch < 0.02) sq.phase = 'idle'; }
      }
    }
    const k = lev.sel + ',' + Math.sign(lev.sh);
    sim.gear = Math.abs(lev.sh) > 0.75 && GATE[k] !== undefined ? GATE[k] : 'N';
    poseGear();
    return true;
  }
  function requestGear(g) {
    st.held = false;
    if (!(g in SEL) || (sq.phase === 'idle' && g === sim.gear)) return;
    sq.target = g; sq.t = 0; sq.phase = st.auto ? 'press' : 'out';
  }
  // recorrido automático: parte en 1.ª y pasa los cambios hasta 5.ª
  const DEMO = [
    d => { if (!sim.on) start(); st.auto = true; st.throttle = 0; sim.brake = false; return d.t > 0.9; },
    d => { if (d.t === 0) requestGear(1); return sq.phase === 'idle' && d.t > 0.3; },
    ...[2, 3, 4, 5].map(g => d => { st.throttle = 0.8; if (sq.phase === 'idle' && (sim.rpm > [0, 0, 3600, 3700, 3500, 3100][g] || d.t > 14)) { requestGear(g); return true; } return false; }),
    d => sq.phase === 'idle' && d.t > 0.5, d => { st.throttle = 0.5; return d.t > 5; },
    d => { st.throttle = 0; if (d.t === 0) requestGear('N'); sim.brake = sq.phase === 'idle'; return Math.abs(sim.v) < 0.05 && sq.phase === 'idle'; },
    d => { sim.brake = false; return true; },
  ];
  function stepDemo(dt) {
    const d = st.demo; if (!d) return;
    if (!sim.on && d.i > 0) { st.demo = null; sim.brake = false; return; }   // se caló: se acaba
    const done = DEMO[d.i](d); d.t += dt;
    if (done) { d.i++; d.t = 0; if (d.i >= DEMO.length) st.demo = null; }
  }
  function start() {
    st.stallMsg = '';
    if (sim.gear !== 'N' && Math.abs(sim.v) < 0.5 && clutchCap(sim.clutch, sim.fail) > 10) {
      if (!st.auto) { sim.stalled = true; st.stallMsg = 'marcha'; return; }          // con una marcha puesta y el embrague suelto, el motor de partida no puede con el furgón
      sim.clutch = st.clutchT = 1; sq.target = sim.gear; sq.phase = 'release'; sq.t = 0;   // el modelo pisa el embrague, da partida y sale
    }
    sim.on = true; sim.stalled = false; sim.rpm = Math.max(sim.rpm, 560);
  }
  function tick(dt, setWheels) {
    if (!st.active) return false;
    stepDemo(dt);
    let anim = stepShift(dt);
    // con el embrague automático, el modelo lo pisa antes de que el motor se cale (al frenar con una marcha puesta) y vuelve a salir al acelerar
    if (st.auto && sim.on && sim.gear !== 'N' && sq.phase === 'idle') {
      if (!st.held && sim.rpm < 780 && st.throttle < 0.05 && Math.abs(sim.v) < 4) { st.held = true; st.clutchT = 1; st.clRate = 6; }
      else if (st.held && st.throttle > 0.05) { st.held = false; sq.target = sim.gear; sq.phase = 'release'; sq.t = 0; }
    }
    if (sim.clutch !== st.clutchT) { sim.clutch = approach(sim.clutch, st.clutchT, dt * st.clRate); anim = true; }
    if (extClutch) extClutch(sim.clutch);
    sim.throttle = approach(sim.throttle, st.hold ? 0 : st.throttle, dt * 5);
    if (st.grind > 0) { st.grind = Math.max(0, st.grind - dt); anim = true; }
    const r = driveStep(sim, dt); st.last = r;
    const moving = Math.abs(r.rpmIn) > 1 || Math.abs(r.rpmWheel) > 0.05 || Math.abs(sim.v) > 0.005;
    const wr = r.rpmWheel * RAD * S * dt, wv = sim.v / DK.rw * S * dt;
    ang.in += r.rpmIn * RAD * S * dt; ang.out += r.rpmOut * RAD * S * dt; ang.ring += wr; ang.F += wv;
    if (sim.noGrip) { ang.L += wv; ang.R += 2 * wr - wv; }                  // diferencial abierto: la rueda sin agarre se lleva todo el giro
    else { ang.L += wr * (1 + KTURN * st.turn); ang.R += wr * (1 - KTURN * st.turn); }   // en curva, la de afuera gira más (st.turn: −1 izquierda, 1 derecha)
    poseSpin(); setWheels(-ang.F, -ang.R, -ang.L);
    return anim || sim.on || moving || r.rpm > 1;
  }
  function setCuts(on) {
    st.cut = on;
    if (on) { const c = Math.cos(AXLE.tilt), q = Math.sin(AXLE.tilt); planes.tcase.set(V(0, 0, 1), -ENG[2]); planes.tdiff.set(V(q, -c, 0), AXLE.h0 + WB * q + RW * c); }   // la caja y el embrague se abren por el lado del conductor; el puente, por arriba, a lo largo del piñón
    else { planes.tcase.set(V(0, 1, 0), 1e4); planes.tdiff.set(V(0, 1, 0), 1e4); }
  }
  function setActive(on) {
    st.active = on; st.demo = null; st.grind = 0; sq.phase = 'idle'; st.hold = false; st.held = false; st.stallMsg = '';
    Object.assign(sim, { on: false, rpm: 0, v: 0, vs: 0, wIn: 0, clutch: 0, throttle: 0, brake: false, stalled: false, gear: 'N' });
    st.clutchT = 0; st.throttle = 0;
    lev.sel = SEL[sim.gear]; lev.sh = SHF[sim.gear]; poseGear();
    if (extClutch) extClutch(0); else clutchPose(0);
    st.last = on ? driveStep(sim, 0) : null;
  }
  const hot = new THREE.Color().setRGB(236 / 255, 150 / 255, 40 / 255, THREE.SRGBColorSpace), pressMats = [];
  function bind(meshes) { pressMats.length = 0; meshes.forEach(m => pressMats.push(m)); }
  // camino de la fuerza: se tiñen de naranjo las piezas que la llevan en la marcha puesta
  function paint(mode, colorMode) {
    const r = st.last; if (!r || mode !== 'tra' || colorMode !== 'real') return;
    const g = sim.gear, flow = st.showPath && g !== 'N' && r.cap > 0.5 && (sim.on || Math.abs(r.tc) > 0.5), k = g === 1 || g === 2 ? 0 : g === 3 || g === 4 ? 1 : 2;
    for (const m of pressMats) {
      const ud = m.material.userData, p = ud.press;
      const on = flow && (p === 'p_cl' || p === 'p_in' || p === 'p_out' || p === 'p_prop' || p === 'p_dif' || (p === 'p_c' && g !== 4) || p === 'p_' + g || p === 'p_s' + k);
      m.material.color.copy(ud.real); if (on) m.material.color.lerp(hot, 0.62);
    }
  }
  setActive(false);
  poseSpin();
  return {
    planes, bind, paint, setCuts, setActive, tick, kin, rest, clutchPose, gb,
    bindClutch(fn) { extClutch = fn; },
    spinAxles(r, l) { axles[0].rotation.z = r; axles[1].rotation.z = l; },                     // los palieres giran con su rueda en todas las vistas
    get active() { return st.active; },
    visOmega: () => sim.rpm * RAD * S,
    set(o) {
      if ('on' in o) { if (o.on) start(); else { sim.on = false; sim.stalled = false; st.demo = null; } }
      if ('gear' in o) { st.demo = null; requestGear(o.gear); }
      if ('clutch' in o) { st.held = false; st.clutchT = o.clutch; st.clRate = o.fast ? 30 : 3; if (sq.phase === 'release' || sq.phase === 'press') sq.phase = 'idle'; }
      if ('throttle' in o) st.throttle = o.throttle;
      for (const k of ['auto', 'turn', 'showPath']) if (k in o) st[k] = o[k];
      for (const k of ['fail', 'noGrip', 'brake']) if (k in o) sim[k] = o[k];
      if (o.demo) { st.demo = { i: 0, t: 0 }; }
      if (o.demo === false) st.demo = null;
      if (extClutch) extClutch(sim.clutch);
      return this.result;
    },
    get state() { return { ...st, sim, lev, phase: sq.phase, target: sq.target }; },
    get result() { return st.last ? { ...st.last, stalled: st.last.stalled || !!sim.stalled, stallMsg: st.stallMsg || '', phase: sq.phase, target: sq.target, grind: st.grind, grindMsg: st.grindMsg, auto: st.auto, turn: st.turn, demo: !!st.demo, brake: sim.brake } : null; },
    groups: { embrague: [clG], caja: [gIn, gC, gOut], selector: [selG, selCr, rods[0], rods[2]], palanca: [SHIFT.base], cardan: [propG], dif: [ring, pinG] },
    axle: axG, prop: { g: propG, J2: J2.clone(), J1: J1.clone() },                                                  // la vista Suspensión mueve el puente y apunta el cardán
  };
}
