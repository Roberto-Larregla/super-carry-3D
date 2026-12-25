// Palanca de cambios y lo que la rodea, entre los asientos: base de chapa sobre la tapa central del motor, mecanismo que separa el cambio
// (adelante y atrás) de la selección (a los lados), vástago, fuelle de goma en pirámide, pomo y consola.
// Medidas: alzado y planta a escala de la hoja 12-2 del manual. Piezas sueltas, tapa central y consola: láminas 40, 97 y 121 del catálogo
// de repuestos (furgón con volante a la izquierda). Ubicación: fotos de la hoja 12-3 y lo que cuenta el dueño (corta, al lado del freno de mano, hacia el copiloto).
import * as THREE from 'three';
import { loft, smooth, plate, flank, across, fold } from './frame3d.js';

export const DECK = 0.790, CAP = 0.793;                     // plataforma de los asientos y, encima, la tapa central (caras de arriba)
export const LEV = [0.068, CAP + 0.0686, 0.018];            // pivote de la palanca, a 69 mm de su base
const BEND = -0.020;                                        // el vástago se quiebra hacia el conductor: el fuelle queda al centro de la consola
export const HUMP = { x0: -0.172, x1: -0.222, x2: -0.336, x3: -0.354, z0: -0.056, z1: 0.046, h: 0.034 };   // lomo de la tapa central: por su cara inclinada entran los cables
const ARM = 0.046, SELR = 0.0518, SELB = 0.0319;            // pivote → cable de cambio; pivote → bola; bola → eje del brazo de selección

// contorno con las esquinas redondeadas (r: un radio para todas o uno por esquina)
export function fillet(P, r, n = 4) {
  const out = [];
  P.forEach((p, i) => {
    const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], R = Array.isArray(r) ? r[i] : r;
    if (!R) { out.push(p); return; }
    const u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), k = Math.min(R, lu / 2.02, lv / 2.02);
    const s = [p[0] + u[0] / lu * k, p[1] + u[1] / lu * k], e = [p[0] + v[0] / lv * k, p[1] + v[1] / lv * k];
    for (let j = 0; j <= n; j++) { const t = j / n, q = (1 - t) ** 2, w = 2 * t * (1 - t); out.push([q * s[0] + w * p[0] + t * t * e[0], q * s[1] + w * p[1] + t * t * e[1]]); }
  });
  return out;
}
// pestaña parada de espesor t que recorre un contorno cerrado [x, z], con el alto que toque en cada punto
function fence(P, t, y0, top) {
  const n = P.length, sg = Math.sign(P.reduce((s, p, i) => { const q = P[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0));
  const rings = P.map((p, i) => {
    const a = P[(i + n - 1) % n], b = P[(i + 1) % n], d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d) || 1, q = [p[0] - d[1] / L * sg * t, p[1] + d[0] / L * sg * t], h = top(p);
    return [[p[0], y0, p[1]], [p[0], h, p[1]], [q[0], h, q[1]], [q[0], y0, q[1]]];
  });
  return loft([...rings, rings[0]], false);
}
const rect = (x0, x1, z0, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
const lvl = (P, y) => P.map(([x, z]) => [x, y, z]);

// ════════ PALANCA: base, mecanismo, vástago, fuelle y pomo ════════
export function buildShift(ctx, ex) {
  const { V, rbox, cylX, cylY, cylZ, tube, helix, add, group } = ctx;
  const base = group('palanca', ctx.world.root, [LEV[0], LEV[1] + 0.0004, LEV[2]], ex);
  const A = (geo, kind, o = {}) => add('palanca', geo, kind, { ex: null, parent: base, ...o });
  const at = (geo, kind, p, o = {}) => A(geo, kind, { p, ...o });
  const dyn = m => { m.userData.dyn = true; return m; };
  const F = -0.0686, T = 0.002, YC = -0.046, ZA = -0.0047, ZB = -0.0485;            // fondo de la base; altura y plano de cada cable

  // base: bandeja de 199 mm, de 90 de ancho adelante y 107 atrás, con pestaña alrededor; atrás sube y lleva las dos muescas de las fundas
  const OUT = fillet([[0.0463, -0.0596], [0.0463, 0.0296], [-0.1524, 0.0296], [-0.1524, -0.0772], [-0.1035, -0.0772], [-0.0740, -0.0596]], [0.008, 0.008, 0.011, 0.011, 0.012, 0.012]);
  const BOLT = [[0.0192, 0.0158], [0.0277, -0.0459], [-0.1149, 0.0143], [-0.1139, -0.0633]];
  at(plate(OUT, F, F + T, [fillet([[-0.060, 0.0089], [-0.0962, 0.0089], [-0.1110, -0.0015], [-0.1302, -0.0015], [-0.1302, -0.0400], [-0.1183, -0.0473], [-0.060, -0.0320]], 0.006)]), 'bar', [0, 0, 0]);
  A(fence(OUT, T, F, ([x]) => F + (x > -0.100 ? 0.0110 : x > -0.146 ? 0.0110 + (-0.100 - x) / 0.046 * 0.0045 : 0.0155)), 'bar', { double: true });
  { const top = F + 0.0348, notch = zc => Array.from({ length: 9 }, (_, k) => { const a = Math.PI * (1 + k / 8); return [zc + 0.0072 * Math.cos(a), YC + 0.0072 * Math.sin(a)]; });
    const nk = zc => [[zc - 0.0072, top], ...notch(zc), [zc + 0.0072, top]];
    A(across([[-0.0700, F + 0.008], [-0.0725, top - 0.006], [-0.0665, top], ...nk(ZB), ...nk(ZA), [0.0190, top], [0.0250, top - 0.006], [0.0225, F + 0.008]], -0.1504, -0.1524), 'bar'); }
  for (const [x, z] of BOLT) {                                                      // cuatro pernos M6 con goma
    at(cylY(0.0100, 0.0085, 18), 'rubber', [x, F + 0.0062, z]); at(cylY(0.0076, 0.0014, 16), 'bar', [x, F + 0.0112, z]); at(cylY(0.0056, 0.0045, 6), 'chrome', [x, F + 0.0141, z]);
  }
  // caja del mecanismo: paredes de adelante, de atrás y del lado del conductor (con el paso de la bola) y techo con la abertura del vástago
  const YT = 0.0165;
  A(across([[-0.0333, F + T], [0.0160, F + T], [0.0160, YT - 0.002], [-0.0333, YT - 0.002]], 0.0429, 0.0397), 'bar');
  A(across([[-0.0333, F + T], [0.0160, F + T], [0.0160, YT - 0.002], [-0.0333, YT - 0.002]], -0.0478, -0.0510), 'bar');
  { const arc = Array.from({ length: 15 }, (_, k) => { const a = 0.60 - k / 14 * (Math.PI + 1.20); return [0.0258 * Math.cos(a), 0.0258 * Math.sin(a)]; });
    A(flank([[0.0429, F + T], [0.0429, YT - 0.002], ...arc, [-0.0510, YT - 0.002], [-0.0510, F + T]], -0.0333, -0.0301), 'bar'); }
  A(plate(rect(0.0429, -0.0510, -0.0333, 0.0160), YT - 0.002, YT, [fillet(rect(0.0265, -0.0300, -0.0225, 0.0135), 0.007)]), 'bar');
  // eje a lo largo: en él ladea todo el conjunto al elegir la fila
  at(cylX(0.0058, 0.1180, 16), 'machined', [-0.0050, 0, 0]);
  for (const [x, s] of [[0.0429, 1], [-0.0510, -1]]) { at(cylX(0.0105, 0.0016, 20), 'bar', [x + s * 0.0010, 0, 0]); at(cylX(0.0082, 0.0062, 6), 'chrome', [x + s * 0.0050, 0, 0]); }
  A(helix(0.0142, 0.0085, 3.6, 0.0015).rotateZ(Math.PI / 2), 'spring', { p: [-0.0580, 0, 0] });                                  // resorte que la devuelve a la fila de 3.ª y 4.ª
  A(tube([[-0.0535, 0.0142, 0], [-0.0535, 0.0135, 0.0160], [-0.0535, 0.0098, 0.0350]], 0.0015, false, 12), 'spring'); A(tube([[-0.0625, 0.0110, 0.0090], [-0.0625, 0.0070, 0.0200], [-0.0625, -0.0040, 0.0350]], 0.0015, false, 12), 'spring');

  const gSel = new THREE.Group(); base.add(gSel);                                    // ladea: elige la fila
  const S = (geo, kind, p, o = {}) => A(geo, kind, { parent: gSel, p, ...o });
  S(rbox(0.0820, 0.0290, 0.0042, 0.0015), 'steel', [-0.0045, 0.0005, -0.0203]);
  for (const x of [0.0342, -0.0428]) { S(rbox(0.0042, 0.0290, 0.0300, 0.0015), 'steel', [x, 0.0005, -0.0075]); S(cylX(0.0128, 0.0070, 22), 'machined', [x, 0, 0]); }
  S(rbox(0.0042, 0.0120, 0.0250, 0.0015), 'steel', [-0.0428, 0.0045, 0.0200]); S(rbox(0.0220, 0.0120, 0.0042, 0.0015), 'steel', [-0.0560, 0.0045, 0.0315]);   // brazo donde empuja el resorte
  S(cylZ(0.0063, 0.0640, 16), 'machined', [0, 0, -0.0030]); S(cylZ(0.0105, 0.0016, 20), 'bar', [0, 0, 0.0199]); S(cylZ(0.0080, 0.0062, 6), 'chrome', [0, 0, 0.0240]);
  { const g = new THREE.CylinderGeometry(0.0063, 0.0034, 0.0110, 16); g.rotateX(Math.PI / 2); S(g, 'machined', [0, 0, -0.0405]); }
  S(new THREE.SphereGeometry(0.0064, 18, 14), 'machined', [0, 0, -SELR]);

  const gLev = new THREE.Group(); gSel.add(gLev);                                    // adelante y atrás: pone la marcha
  const L = (geo, kind, p, o = {}) => A(geo, kind, { parent: gLev, p, ...o });
  L(cylZ(0.0124, 0.0330, 24), 'steel', [0, 0, -0.0004]); L(cylY(0.0098, 0.0230, 20), 'steel', [0, 0.0195, 0]);
  L(tube([[0, 0.0100, 0], [0, 0.0400, 0], [0, 0.0560, BEND * 0.16], [0, 0.0800, BEND * 0.80], [0, 0.0980, BEND], [0, 0.1500, BEND], [0, 0.2060, BEND]], 0.0074, false, 60), 'steel', [0, 0, 0]);
  L(rbox(0.0185, 0.0400, 0.0052, 0.002), 'steel', [0, -0.0260, 0.0032]); L(cylZ(0.0092, 0.0052, 20), 'steel', [0, YC, 0.0032]);
  L(cylZ(0.0042, 0.0230, 12), 'machined', [0, YC, -0.0032]); L(cylZ(0.0078, 0.0010, 16), 'bar', [0, YC, -0.0108]);
  // pomo con forma de pera, volcado hacia adelante: [alto, borde de adelante, borde de atrás, medio ancho]
  const KN = [[0.1400, 0.0104, -0.0088, 0.0092], [0.1412, 0.0118, -0.0108, 0.0108], [0.1500, 0.0124, -0.0118, 0.0114], [0.1580, 0.0138, -0.0129, 0.0118], [0.1660, 0.0152, -0.0138, 0.0122], [0.1745, 0.0168, -0.0146, 0.0127], [0.1830, 0.0184, -0.0151, 0.0134],
    [0.1918, 0.0207, -0.0157, 0.0145], [0.2003, 0.0236, -0.0162, 0.0161], [0.2089, 0.0286, -0.0167, 0.0180], [0.2158, 0.0342, -0.0171, 0.0192], [0.2210, 0.0360, -0.0171, 0.0192], [0.2278, 0.0342, -0.0148, 0.0180], [0.2330, 0.0308, -0.0092, 0.0156], [0.2378, 0.0268, 0.0006, 0.0118], [0.2405, 0.0232, 0.0098, 0.0072], [0.2414, 0.0196, 0.0140, 0.0030]];
  L(smooth(loft(KN.map(([y, f, b, w]) => Array.from({ length: 28 }, (_, k) => { const a = k / 28 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = q => Math.sign(q) * Math.abs(q) ** 0.86; return [(f + b) / 2 + (f - b) / 2 * e(c), y, BEND + w * e(s)]; }))), 0.9), 'plastic', [0, 0, 0], { double: true });

  // brazo de selección: la bola lo sube o baja por su ventana y su punta de abajo mueve el otro cable
  const gArm = new THREE.Group(); gArm.position.set(-SELB, 0, 0); base.add(gArm);
  const B = (geo, kind, p = [0, 0, 0], o = {}) => A(geo, kind, { parent: gArm, p, ...o });
  { const tip = Array.from({ length: 9 }, (_, k) => { const a = -Math.PI * k / 8; return [-0.0082 * Math.cos(a), YC + 0.0082 * Math.sin(a)]; });   // punta redonda
    B(flank([...fillet([[0.0557, -0.0192], [0.0557, 0.0194], [-0.0132, 0.0194], [-0.0132, -0.0110]], [0.004, 0.005, 0.007, 0.010]), ...tip, [0.0084, -0.0330], [0.0110, -0.0245], [0.0190, -0.0192]], -0.0484, -0.0430, [fillet([[0.0222, -0.0100], [0.0222, 0.0120], [0.0416, 0.0120], [0.0416, -0.0100]], 0.002)]), 'bar'); }
  B(cylZ(0.0129, 0.0110, 24), 'machined', [0, 0, -0.0440]); B(cylZ(0.0040, 0.0160, 12), 'machined', [0, YC, -0.0465]); B(cylZ(0.0076, 0.0010, 16), 'bar', [0, YC, -0.0538]);
  at(cylZ(0.0050, 0.0280, 14), 'machined', [-SELB, 0, -0.0440]); at(cylZ(0.0106, 0.0016, 20), 'bar', [-SELB, 0, -0.0504]); at(cylZ(0.0080, 0.0060, 6), 'chrome', [-SELB, 0, -0.0542]);
  const shoe = A(rbox(0.0186, 0.0140, 0.0120, 0.002), 'ceramic', { p: [0, 0, -SELR + 0.0040] }); dyn(shoe);                         // dado de nylon entre la bola y el brazo

  // puntas de los dos cables: ojo, varilla, guía, goma, tuercas que lo toman a la muesca y casquillo de la funda
  const eyes = [ZA, ZB].map(z => dyn(A(cylZ(0.0074, 0.0076, 20), 'dark', { p: [0, YC, z] })));
  const rods = [0, 1].map(() => dyn(A(cylY(0.0030, 1, 10), 'machined')));
  for (const z of [ZA, ZB]) {
    at(cylX(0.0052, 0.0560, 14), 'bar', [-0.1170, YC, z]); at(cylX(0.0066, 0.0060, 14), 'rubber', [-0.0900, YC, z]);
    for (let k = 0; k < 4; k++) A(new THREE.TorusGeometry(0.0064, 0.0024, 8, 20).rotateY(Math.PI / 2), 'rubber', { p: [-0.1262 - k * 0.0046, YC, z] });
    for (const x of [-0.1478, -0.1552]) at(cylX(0.0094, 0.0046, 6), 'bar', [x, YC, z]);
    at(cylX(0.0064, 0.0240, 14), 'bar', [-0.1690, YC, z]);
  }
  const ends = [ZA, ZB].map(z => V(LEV[0] - 0.1800, LEV[1] + YC, LEV[2] + z));       // donde empieza cada funda

  // fuelle: pirámide de goma de cuatro pliegues con esquinas redondeadas; abajo abraza el marco de la consola y arriba sigue al vástago
  const BOOT = [[0.0470, 0.0408], [0.0500, 0.0412], [0.0532, 0.0440], [0.0536, 0.0468], [0.0500, 0.0512], [0.0419, 0.0554], [0.0478, 0.0584], [0.0555, 0.0605], [0.0551, 0.0640], [0.0527, 0.0679], [0.0450, 0.0692], [0.0377, 0.0703], [0.0425, 0.0723], [0.0482, 0.0743], [0.0474, 0.0780], [0.0450, 0.0816], [0.0372, 0.0826], [0.0298, 0.0837],
    [0.0352, 0.0860], [0.0410, 0.0880], [0.0402, 0.0920], [0.0377, 0.0957], [0.0300, 0.0968], [0.0223, 0.0978], [0.0282, 0.0998], [0.0342, 0.1017], [0.0336, 0.1060], [0.0304, 0.1103], [0.0222, 0.1117], [0.0152, 0.1130], [0.0163, 0.1154], [0.0142, 0.1290], [0.0124, 0.1382], [0.0104, 0.1396], [0.0078, 0.1396]];
  const boot = dyn(A(smooth(loft(BOOT.map(([h, y]) => lvl(fillet([[h, -h], [h, h], [-h, h], [-h, -h]], Math.max(0.004, h * 0.42), 6).map(([x, z]) => [x, z + BEND]), y)), false), 0.7), 'rubber', { double: true }));
  boot.matrixAutoUpdate = false;
  const Y0 = 0.0440, Y1 = 0.1390, v = new THREE.Vector3(), E = new THREE.Euler(), q = V(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3();
  const wire = (m, p, e) => { const d = b.copy(e).sub(p), l = d.length(); m.position.copy(p).addScaledVector(d, 0.5); m.scale.y = l; m.quaternion.setFromUnitVectors(q, d.normalize()); };
  // th: adelante (+) o atrás (−); ph: hacia el copiloto (+) o el conductor (−), en radianes
  function pose(th, ph) {
    gSel.rotation.x = ph; gLev.rotation.z = -th; E.set(ph, 0, -th, 'XYZ');
    v.set(0, Y1, BEND).applyEuler(E); const k = 1 / (Y1 - Y0), sx = v.x * k, sz = (v.z - BEND) * k;
    boot.matrix.set(1, sx, 0, -sx * Y0, 0, 1, 0, 0, 0, sz, 1, -sz * Y0, 0, 0, 0, 1); boot.matrixWorldNeedsUpdate = true;
    const yb = SELR * Math.sin(ph), ps = Math.asin(Math.max(-1, Math.min(1, yb / SELB))); gArm.rotation.z = ps; shoe.position.y = yb; shoe.rotation.z = ps;
    a.set(0, YC, ZA).applyEuler(E); eyes[0].position.copy(a); wire(rods[0], a, v.set(-0.0890, YC, ZA));
    a.set(-SELB + ARM * Math.sin(ps), -ARM * Math.cos(ps), ZB); eyes[1].position.copy(a); wire(rods[1], a, v.set(-0.0890, YC, ZB));
  }
  pose(0, 0);
  return { base, gSel, gLev, pose, ends };
}

// ════════ TAPA CENTRAL DEL MOTOR: plancha apernada entre los dos asientos, con el lomo por donde bajan los cables ════════
const CLAMPZ = -0.006, CZ0 = -0.112, CZ1 = 0.100;           // centro de la abrazadera y orillas de la tapa (agujeros de atrás: planta del bastidor, hoja 19-13)
export function deckCap({ cylX, cylY, rbox }) {
  const { x0, x1, x2, x3, z0, z1, h } = HUMP, foot = fillet(rect(x0, x3, z0, z1), 0.018, 5), top = fillet(rect(x1, x2, z0 + 0.007, z1 - 0.007), 0.012, 5), zc = CLAMPZ, a = Math.atan2(h, x0 - x1), P = [];
  P.push([plate(fillet(rect(0.1180, -0.4450, CZ0, CZ1), [0, 0, 0.012, 0.012]), DECK, CAP, [fillet(rect(x0 - 0.006, x3 + 0.004, z0 + 0.004, z1 - 0.004), 0.015, 5)]), 'floorp', [0, 0, 0]]);
  P.push([smooth(loft([lvl(foot, CAP), lvl(top, CAP + h)], false), 0.5), 'floorp', [0, 0, 0], { double: true }], [plate(top, CAP + h - 0.002, CAP + h, []), 'floorp', [0, 0, 0]]);
  P.push([flank(fold([[0.1380, DECK - 0.0125], [0.1373, DECK - 0.0095], [0.1325, DECK - 0.0030], [0.1250, DECK + 0.0018], [0.1170, CAP]], 0.0030), CZ0, CZ1), 'floorp', [0, 0, 0]]);   // adelante dobla sobre el borde de la caja
  for (const z of [CZ0, CZ1]) P.push([rbox(0.440, 0.014, 0.0025, 0.001), 'floorp', [-0.188, CAP - 0.007, z - Math.sign(z) * 0.0013]]);   // pestañas de los costados
  for (const [x, z] of [[0.110, -0.052], [0.110, 0.044], [-0.419, -0.038], [-0.419, 0.043]]) P.push([cylY(0.0072, 0.0014, 16), 'bar', [x, CAP + 0.0007, z]], [cylY(0.0056, 0.0045, 6), 'chrome', [x, CAP + 0.0036, z]]);
  P.push([cylY(0.0150, 0.0036, 24), 'rubber', [-0.300, CAP + h + 0.0018, 0.020]]);                                                // tapón redondo
  // abrazadera de los dos cables sobre la cara inclinada: dos chapas con sus tornillos
  const cx = (x0 + x1) / 2, cy = CAP + h / 2, on = (u, w, n = 0) => [cx - Math.cos(a) * u + Math.sin(a) * n, cy + Math.sin(a) * u + Math.cos(a) * n, zc + w], R = [0, 0, -a];
  P.push([rbox(0.040, 0.0022, 0.090, 0.001), 'bar', on(0, 0, 0.0016), { r: R }], [rbox(0.030, 0.0050, 0.050, 0.002), 'rubber', on(0, 0, 0.0050), { r: R }]);
  for (const w of [-0.038, 0.038]) P.push([cylY(0.0050, 0.0030, 14), 'chrome', on(0, w, 0.0040), { r: R }]);
  return P;
}
export const CLAMP = [0.011, -0.011].map(z => [(HUMP.x0 + HUMP.x1) / 2, CAP + HUMP.h / 2 + 0.002, CLAMPZ + z]);                         // paso de cada cable por la abrazadera

// ════════ CONSOLA: torre con el marco del fuelle, bandeja con estrías, faldón de adelante y lengüeta de atrás ════════
export function consoleParts({ cylX, cylY, rbox }) {
  const P = [], put = (geo, kind = 'dash', p = [0, 0, 0], o = {}) => P.push([geo, kind, p, o]), ZT = LEV[2] + BEND, XT = LEV[0], HT = 0.1085, HI = 0.0345;
  const mix = (T, x) => { if (x >= T[0][0]) return T[0][1]; for (let i = 0; i < T.length - 1; i++) if (x >= T[i + 1][0]) return T[i][1] + (T[i + 1][1] - T[i][1]) * (T[i][0] - x) / (T[i][0] - T[i + 1][0]); return T[T.length - 1][1]; };
  const L = x => mix([[0.147, -0.056], [0.10, -0.0650], [-0.09, -0.0655], [-0.424, -0.0520]], x), R = x => mix([[0.147, 0.054], [0.10, 0.0640], [-0.09, 0.0640], [-0.424, 0.0500]], x);
  const tl = x => mix([[0.02, ZT - 0.0515], [-0.05, -0.0510], [-0.424, -0.0460]], x), tr = x => mix([[0.02, ZT + 0.0515], [-0.05, 0.0490], [-0.424, 0.0440]], x), H = x => mix([[0.02, HT], [-0.41, 0.080]], x);
  // corte atravesado: pared de afuera (con su quiebre), borde y bandeja (f: altura de su fondo; igual al borde donde no hay bandeja)
  const sec = (x, h, f, w = 0, r = 0.008) => {
    const a = L(x) + w, b = R(x) - w, c = tl(x) + w * 0.5, d = tr(x) - w * 0.5, il = c + 0.0095, ir = d - 0.0095, flat = f > h - 0.004, y = q => (flat ? h : q), q = Math.min(r, h * 0.4), t = Math.min(1, h / 0.09), e = a + (c - a) * t, g = b + (d - b) * t;
    const k = h > 0.075 ? 0.62 : 0.5, m = h > 0.075 ? 0.24 : 0.5;
    return [[a, 0], [a + (e - a) * m, (h - q) * k], [e, h - q], [e + 0.3 * q, h - 0.3 * q], [e + q, h], [il - 0.0020, h], [il, y(h - 0.002)], [il + 0.0040, y(f + 0.004)], [il + 0.0085, y(f)], [ir - 0.0085, y(f)], [ir - 0.0040, y(f + 0.004)], [ir, y(h - 0.002)], [ir + 0.0020, h], [g - q, h], [g - 0.3 * q, h - 0.3 * q], [g, h - q], [b + (g - b) * m, (h - q) * k], [b, 0]].map(([z, yy]) => [x, CAP + yy, z]);
  };
  const D = { double: true }, X = [];
  put(smooth(loft([[0.1480, 0.002], [0.1440, 0.022], [0.1375, 0.055], [0.1310, 0.088], [0.1275, 0.1010], [0.1240, 0.1065], [0.1190, HT], [XT + HI, HT]].map(([x, h]) => sec(x, h, h)), false, true), 0.6), 'dash', [0, 0, 0], D);   // frente de la torre
  for (const s of [-1, 1]) {                                                           // costados de la torre, a los lados de la abertura
    const pr = x => { const S = sec(x, HT, HT), h = s < 0 ? S.slice(0, 5) : S.slice(13).reverse(); return [...h, [x, CAP + HT, ZT + s * HI], [x, CAP + HT - 0.012, ZT + s * HI]]; };
    put(smooth(loft([pr(XT + HI), pr(XT), pr(XT - HI)], false, true), 0.6), 'dash', [0, 0, 0], D);
    put(rbox(0.0024, 0.012, 2 * HI, 0.001), 'dash', [XT + s * HI, CAP + HT - 0.006, ZT]);
  }
  for (let x = XT - HI; x > 0.013; x -= 0.0065) X.push(sec(x, H(x), H(x)));
  for (const [x, f] of [[0.0125, 1], [0.0115, 0.104], [-0.0060, 0.0920], [-0.0220, 0.0815], [-0.0300, 0.0780], [-0.09, 0.0770], [-0.16, 0.0762], [-0.24, 0.0752], [-0.32, 0.0742], [-0.398, 0.0732], [-0.4030, 0.0770], [-0.4060, 1]]) X.push(sec(x, H(x), Math.min(f, H(x))));
  for (const [x, h] of [[-0.4180, 0.0792], [-0.4225, 0.0770], [-0.4250, 0.0720], [-0.4270, 0.0500], [-0.4290, 0.002]]) X.push(sec(x, h, h, 0, 0.006));
  put(smooth(loft(X, false, true), 0.6), 'dash', [0, 0, 0], D);
  { const o = 0.0452, i = HI, y0 = CAP + HT - 0.001, y1 = CAP + 0.1165, sq = h => fillet([[XT + h, ZT - h], [XT + h, ZT + h], [XT - h, ZT + h], [XT - h, ZT - h]], h * 0.4, 5);                               // marco donde calza el fuelle
    put(smooth(loft([lvl(sq(o), y0), lvl(sq(o), y1 - 0.002), lvl(sq(o - 0.002), y1), lvl(sq(i + 0.002), y1), lvl(sq(i), y1 - 0.002), lvl(sq(i), y0), lvl(sq(o), y0)], false), 0.6), 'dash', [0, 0, 0], D); }
  for (let k = 0; k < 6; k++) put(rbox(0.212, 0.0028, 0.0034, 0.001), 'dash', [-0.284, CAP + 0.0758, -0.0285 + k * 0.0110], { r: [0, 0, 0.0128] });   // estrías de la bandeja
  put(rbox(0.032, 0.0026, 0.054, 0.0012), 'trim', [-0.126, CAP + 0.0780, -0.0010]);                                                 // tapita del hueco de adelante
  put(flank(fold([[0.1480, CAP + 0.004], [0.1530, CAP - 0.012], [0.1610, CAP - 0.084]], 0.0028), -0.046, 0.052));                   // faldón: baja delante de la caja de los asientos
  for (const z of [-0.046, 0.052]) put(flank([[0.1400, CAP - 0.004], [0.1530, CAP - 0.012], [0.1610, CAP - 0.084], [0.1530, CAP - 0.084], [0.1430, CAP - 0.030]], z - 0.0013, z + 0.0013));
  put(plate(fillet(rect(0.117, 0.078, -0.109, -0.058), 0.010), CAP, CAP + 0.0028)); put(plate(fillet(rect(-0.4220, -0.482, -0.026, 0.024), [0, 0, 0.010, 0.010]), DECK, DECK + 0.0058));   // aletas con su tornillo
  for (const [x, y, z] of [[0.098, CAP + 0.0028, -0.095], [-0.460, DECK + 0.0058, -0.001]]) { put(cylY(0.0062, 0.0016, 18), 'chrome', [x, y + 0.0008, z]); put(rbox(0.0075, 0.0008, 0.0012, 0.0003), 'dark', [x, y + 0.0018, z]); put(rbox(0.0012, 0.0008, 0.0075, 0.0003), 'dark', [x, y + 0.0018, z]); }
  return P;
}
