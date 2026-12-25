// Puente trasero del SK410 en detalle: carcasa de una pieza, portador con el piñón y la corona, caja de satélites, planetarios y palieres.
// Del manual: el corte acotado del portador (hoja 15-6: 85 mm del centro del eje al asiento del piñón), el puente de costado y la punta del
// eje a escala (16-19 y 16-21), la foto de frente (15-3) y las del armado (15-4 a 15-9). Del catálogo (láminas 37 y 64): la forma de la carcasa,
// la brida de los palieres, los separadores, anillos y tapones. Rodamientos, en la medida de su repuesto.
// Todo el conjunto va girado sobre el eje: la nariz del piñón apunta 9° hacia arriba, como lo dibuja el manual de costado.
import * as THREE from 'three';
import { WB, RW, PCD, STUD0 } from './geom.js';
import { gearShape, discX, lathe, poly } from './engine3d.js';
import { loft, smooth, flank, outward } from './frame3d.js';
import { fillet } from './shift3d.js';
import { hull } from './pedals3d.js';
import { DK } from './drivesim.js';

// ángulo de la nariz, cuánto baja el piñón respecto del centro de la corona (engrane hipoide) y cuánto va corrido a la derecha: los palieres son
// iguales, así que el centro de la caja de satélites va al medio y es el piñón el que se corre. Distancias sobre su eje: cara de la brida y cruceta
export const AXLE = { tilt: 0.1623, yp: -0.0135, zp: 0.0129, flange: 0.2140, joint: 0.2505, h0: -0.0010 };
export const jointAt = () => { const c = Math.cos(AXLE.tilt), s = Math.sin(AXLE.tilt); return new THREE.Vector3(-WB + AXLE.joint * c - AXLE.yp * s, RW + AXLE.joint * s + AXLE.yp * c, AXLE.zp); };

const V = (...p) => new THREE.Vector3(...p), TAU = Math.PI * 2;
const latheZ = (pf, seg = 40, crease = 0.5) => lathe(pf, seg, crease).rotateY(-Math.PI / 2);       // perfil [radio, z]
const tab = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (x <= T[i][0]) { const a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return T[T.length - 1][1]; };
const resample = (P, m) => { const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = cum[cum.length - 1], out = []; let j = 1; for (let k = 0; k < m; k++) { const s = L * k / (m - 1); while (j < P.length - 1 && cum[j] < s) j++; const a = P[j - 1], b = P[j], t = Math.min(1, Math.max(0, (s - cum[j - 1]) / (cum[j] - cum[j - 1] || 1))); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } return out; };

// engranaje cónico: perfil [radio, eje] girado alrededor de y; los tramos de «face» llevan dientes (desplazados a lo largo del eje o del radio)
export function bevelGeo(prof, teeth, face, depth, mode = 'a', twist = 0) {
  const n = teeth * 2, m = prof.length, pos = [], idx = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i < m; i++) {
    const f = face.includes(i), d = f ? (j % 2 ? depth : -depth) : 0, [r, a] = prof[i];
    const ang = j / n * TAU + (f ? twist * (i - face[0]) : 0), rr = r + (mode === 'r' ? d : 0);
    pos.push(Math.cos(ang) * rr, a + (mode === 'a' ? d : 0), Math.sin(ang) * rr);
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < m - 1; i++) { const p = j * m + i, q = p + m; idx.push(p, q, p + 1, q, q + 1, p + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const bevelX = (...a) => bevelGeo(...a).rotateZ(-Math.PI / 2), bevelZ = (...a) => bevelGeo(...a).rotateX(Math.PI / 2);

// ——— carcasa: dos mitades estampadas y soldadas por el medio. Según la distancia al centro: medio alto, hacia adelante, hacia atrás y lo cuadrado de la sección ———
const HC = { h: [[0, 0.0980], [0.020, 0.0962], [0.040, 0.0905], [0.055, 0.0835], [0.068, 0.0744], [0.078, 0.0668], [0.086, 0.0604], [0.095, 0.0542], [0.104, 0.0492], [0.114, 0.0438], [0.124, 0.0396], [0.135, 0.0366], [0.150, 0.0346], [0.190, 0.0340]],
  f: [[0, 0.0445], [0.060, 0.0445], [0.080, 0.0430], [0.100, 0.0400], [0.120, 0.0368], [0.140, 0.0348], [0.155, 0.0340]], b: [[0, 0.0380], [0.085, 0.0380], [0.115, 0.0362], [0.145, 0.0342], [0.155, 0.0340]],
  n: [[0, 7], [0.060, 6], [0.090, 4], [0.120, 2.7], [0.150, 2]], hole: 0.0835, back: 0.0846 };
const chord = (r, z) => Math.sqrt(Math.max(0, r * r - z * z));
// contorno de media carcasa a la distancia z del centro, desde el agujero de adelante hasta el de atrás: puntos [a lo largo, alto]
function halfShell(z, m = 22, t = 0) {
  const q = Math.abs(z), H = tab(HC.h, q) - t, F = tab(HC.f, q) - t, B = tab(HC.b, q) - t, n = tab(HC.n, q), c = (F - B) / 2, w = (F + B) / 2;
  const a0 = Math.asin(Math.min(1, (chord(HC.hole, q) / H)) ** (n / 2)), a1 = Math.PI - Math.asin(Math.min(1, (chord(HC.back, q) / H)) ** (n / 2)), P = [];
  for (let k = 0; k <= 240; k++) { const u = a0 + (a1 - a0) * k / 240, e = 2 / n, cu = Math.cos(u); P.push([c + w * Math.sign(cu) * Math.abs(cu) ** e, H * Math.sin(u) ** e]); }
  return resample(P, m);
}
const ZS = [0, 0.018, 0.036, 0.052, 0.064, 0.073, 0.079, 0.0825, 0.0835, 0.0846, 0.088, 0.095, 0.104, 0.114, 0.124, 0.135, 0.150, 0.170, 0.190], ZALL = [...ZS.slice(1).reverse().map(z => -z), ...ZS];

// contorno de una horquilla de cruceta en el plano de la oreja: base de medio ancho w en x0, ojo de radio R en xc
const ear = (x0, xc, w, R) => hull([[xc, 0, R], [x0, w - 0.003, 0.003], [x0, 0.003 - w, 0.003]], 40);
const ring2 = (r, n = 26) => Array.from({ length: n }, (_, k) => [r * Math.cos(k / n * TAU), r * Math.sin(k / n * TAU)]);
const EYE = { R: 0.0168, hole: 0.0126, z0: 0.0212, z1: 0.0335 };
// horquilla completa: el cuello redondo se abre hasta las dos orejas. Va a lo largo de x: del cuello (xa, radio ra) a la cruceta (xc); las orejas, en ±z
export function forkGeo(xa, ra, xc, neck = true) {
  const d = Math.sign(xc - xa), x1 = neck ? xc - d * 0.0245 : xa + d * 0.0030, N = 40, sup = (hy, hz, n) => Array.from({ length: N }, (_, k) => { const a = k / N * TAU, c = Math.cos(a), s = Math.sin(a), r = 1 / (Math.abs(c / hy) ** n + Math.abs(s / hz) ** n) ** (1 / n); return [r * c, r * s]; });
  const rings = [0, 0.35, 0.7, 1].map(t => { const e = t * t * (3 - 2 * t), P = sup(ra + (EYE.R + 0.001 - ra) * e, ra + (EYE.z1 - ra) * e, 2 + 2.5 * e); return P.map(([y, z]) => [xa + (x1 - xa) * t, y, z]); });
  const eyes = [1, -1].map(q => flank(ear(x1 - d * 0.0030, xc, EYE.R, EYE.R), q * EYE.z0, q * EYE.z1, [ring2(EYE.hole).map(([x, y]) => [x + xc, y])]));
  return neck ? [smooth(loft(d > 0 ? rings : rings.slice().reverse(), d > 0 ? 'b' : 'a'), 0.6), ...eyes] : eyes;
}

export function buildAxle(ctx, { K, sub, ex }) {
  const { rbox, cylX, cylY, cylZ, tube, group } = ctx, root = ctx.world.root, S = [1, -1];
  const axG = group('diferencial', root, [-WB, RW, 0], ex), dG = sub(axG); dG.rotation.z = AXLE.tilt;               // axG: ejes del furgón · dG: girado con la nariz
  const cut = { cut: 'tdiff', double: true, solid: true }, D = (geo, kind, p, o = {}) => K('diferencial', geo, kind, { parent: dG, p, ...cut, ...o }), X = (part, geo, kind, p, o = {}) => K(part, geo, kind, { parent: axG, p, ...o });
  const at = (m, dir) => { m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); return m; };
  const shell = { casing: true }, skin = { casing: true, solid: false };                                                                          // skin: chapa sola, sin espesor

  // ════════ CARCASA ════════
  for (const s of S) D(smooth(loft(ZALL.map(z => halfShell(z).map(([x, y]) => [x, s * y, z])), false, true), 0.7), 'steel', undefined, skin);
  D(lathe([[HC.hole, 0.0405], [HC.hole, 0.0510], [0.1000, 0.0510], [0.1000, 0.0450], [0.0962, 0.0422], [0.0900, 0.0405]], 64), 'steel', undefined, shell);                                                   // aro donde se aperna el portador
  D(lathe([[0.0850, -0.0360], [0.0848, -0.0500], [0.0836, -0.0610], [0.0792, -0.0682], [0.0690, -0.0742], [0.0550, -0.0797], [0.0380, -0.0845], [0.0200, -0.0878], [0.0005, -0.0890]], 60, 0.9), 'steel', undefined, skin);   // tapa abombada, soldada por atrás
  D(new THREE.TorusGeometry(0.0852, 0.0019, 6, 60).rotateY(Math.PI / 2), 'steel', [-0.0382, 0, 0]);
  for (const s of S) {
    D(new THREE.TorusGeometry(0.0342, 0.0021, 6, 40), 'steel', [0, 0, s * 0.1900]);                                                                                                                           // cordón donde entra el tubo
    for (const q of S) D(tube([0.098, 0.106, 0.116, 0.126, 0.138, 0.152, 0.170, 0.188].map(z => [q > 0 ? tab(HC.f, z) : -tab(HC.b, z), 0, s * z]), 0.0013, false, 30), 'steel');                              // soldadura de las dos mitades
    // tubo de Ø63, cuello, alojamiento del rodamiento y brida cuadrada, a la que se aperna el plato del freno (hoja 16-21)
    X('diferencial', latheZ([[0.0275, 0.1860], [0.0315, 0.1860], [0.0315, 0.4985], [0.0268, 0.5080], [0.0268, 0.5290], [0.0305, 0.5320], [0.0395, 0.5345], [0.0395, 0.5650], [0.0361, 0.5650], [0.0361, 0.5375], [0.0245, 0.5345], [0.0232, 0.5290], [0.0232, 0.5080], [0.0275, 0.4985]].map(([r, z]) => [r, s * z]), 44), 'steel', undefined, { ...cut, ...shell });
    X('diferencial', flank(fillet([[-0.0440, -0.0440], [0.0440, -0.0440], [0.0440, 0.0440], [-0.0440, 0.0440]], 0.013, 6), s * 0.5648, s * 0.5718, [ring2(0.0361, 40)]), 'steel', undefined, { ...cut, ...shell });
    for (const x of S) for (const y of S) { const b = [x * 0.0355, y * 0.0355];                                                                                                                                // pernos en un cuadro de 71 mm
      X('diferencial', cylZ(0.0050, 0.0290, 12), 'machined', [...b, s * 0.5665], cut); X('diferencial', cylZ(0.0085, 0.0075, 6), 'chrome', [...b, s * 0.5610], cut); X('diferencial', cylZ(0.0085, 0.0055, 6), 'chrome', [...b, s * 0.5788], cut); }
  }
  // respiradero: válvula de bola con su tapa, arriba y a la izquierda; tapón de vaciado, abajo a la derecha; tapón de llenado y nivel, en la tapa de atrás (éste, lugar aproximado)
  { const n = V(0, 0.80, -0.60), b = V(0.0100, tab(HC.h, 0.0780), -0.0780), P = (geo, kind, d) => at(D(geo, kind, b.clone().addScaledVector(n, d).toArray()), n);
    P(cylY(0.0068, 0.0160, 18), 'steel', 0.0050); P(cylY(0.0088, 0.0150, 20), 'machined', 0.0195); P(cylY(0.0062, 0.0030, 18), 'machined', 0.0280); }
  { const n = V(0, -0.92, 0.39), b = V(0.0080, -tab(HC.h, 0.0420), 0.0420), P = (geo, kind, d) => at(D(geo, kind, b.clone().addScaledVector(n, d).toArray()), n);
    P(cylY(0.0125, 0.0060, 22), 'steel', 0.0010); P(cylY(0.0080, 0.0022, 20), 'copper', 0.0048); P(cylY(0.0102, 0.0075, 6), 'chrome', 0.0094); }
  { const n = V(-0.965, 0, 0.262), b = V(-0.0842, -0.0040, 0.0395), P = (geo, kind, d) => at(D(geo, kind, b.clone().addScaledVector(n, d).toArray()), n);
    P(cylY(0.0185, 0.0060, 26), 'steel', 0.0000); P(cylY(0.0150, 0.0012, 26), 'copper', 0.0035); P(cylY(0.0138, 0.0085, 6), 'chrome', 0.0082); }
  // aceite: 1,3 L, hasta el tapón de nivel; el espejo queda horizontal aunque el puente vaya girado
  { const c = Math.cos(AXLE.tilt), q = Math.sin(AXLE.tilt), LV = -0.0110, rings = [];
    const ZO = [0, 0.015, 0.030, 0.045, 0.058, 0.068, 0.0755, 0.0800, 0.0815, 0.0925, 0.105, 0.120, 0.135, 0.150, 0.165, 0.180];
    for (const z of [...ZO.slice(1).reverse().map(q => -q), ...ZO]) {
      const up = halfShell(z, 30, 0.0035), lo = up.slice().reverse().map(([x, y]) => [x, -y]), B = Math.abs(z) < 0.0805 ? Array.from({ length: 7 }, (_, k) => { const a = Math.PI / 2 + (k + 1) / 8 * Math.PI, r = chord(0.0810, z); return [-0.0400 - 0.0450 * Math.sin(a - Math.PI / 2) * (r / 0.081), r * Math.sin(a)]; }) : [];
      const P = [...up, ...B, ...lo].map(([x, y]) => [x * c - y * q, x * q + y * c]), out = [];
      P.forEach((a, i) => { const b = P[(i + 1) % P.length], ia = a[1] <= LV, ib = b[1] <= LV; if (ia) out.push(a); if (ia !== ib) { const t = (LV - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, LV]); } });
      if (out.length < 3) continue;
      let i0 = 0; out.forEach((p, i) => { const o = out[(i + out.length - 1) % out.length]; if (p[1] >= LV - 1e-9 && o[1] >= LV - 1e-9 && out.length > 2) i0 = i; });
      const loop = [...out.slice(i0), ...out.slice(0, i0)]; rings.push(resample([...loop, loop[0]], 31).slice(0, 30).map(([x, y]) => [x, y, z]));
    }
    X('diferencial', smooth(loft(rings), 0.6), 'oil', undefined, { ...cut, solid: false, op: 0.36, pick: false }); }

  // ════════ PORTADOR: se monta por delante con 8 pernos y trae todo el diferencial armado ════════
  D(lathe([[0.0745, 0.0590], [0.0995, 0.0590], [0.0995, 0.0512], [0.0832, 0.0512], [0.0832, 0.0462], [0.0790, 0.0462], [0.0745, 0.0510]], 64), 'cast', undefined, shell);
  const N = 48, NOSE = [[0.0586, 0, 0, 0.0785, 0.0738], [0.0640, -0.0010, 0, 0.0722, 0.0660], [0.0710, -0.0030, 0.0010, 0.0642, 0.0578], [0.0780, -0.0055, 0.0035, 0.0566, 0.0500], [0.0850, -0.0085, 0.0070, 0.0504, 0.0432], [0.0868, -0.0093, 0.0080, 0.0492, 0.0380],
    [0.0870, -0.0094, 0.0081, 0.0491, 0.0362], [0.0920, -0.0115, 0.0105, 0.0462, 0.0362], [0.0985, -0.0132, 0.0125, 0.0436, 0.0362], [0.1078, -0.0135, 0.0129, 0.0428, 0.0362], [0.1080, -0.0135, 0.0129, 0.0428, 0.0318], [0.1160, -0.0135, 0.0129, 0.0386, 0.0316], [0.1230, -0.0135, 0.0129, 0.0360, 0.0300],
    [0.1400, -0.0135, 0.0129, 0.0346, 0.0290], [0.1520, -0.0135, 0.0129, 0.0342, 0.0266], [0.1572, -0.0135, 0.0129, 0.0340, 0.0266], [0.1574, -0.0135, 0.0129, 0.0340, 0.0311], [0.1760, -0.0135, 0.0129, 0.0334, 0.0311], [0.1915, -0.0135, 0.0129, 0.0328, 0.0311]];
  { const R = (k, i) => Array.from({ length: N }, (_, j) => { const [x, y, z] = NOSE[i], a = j / N * TAU, inn = k ? AXC(i) : [y, z]; return [x, inn[0] + NOSE[i][3 + k] * Math.cos(a), inn[1] + NOSE[i][3 + k] * Math.sin(a)]; }), AXC = i => (NOSE[i][0] >= 0.0868 ? [AXLE.yp, AXLE.zp] : [NOSE[i][1], NOSE[i][2]]), ids = NOSE.map((_, i) => i);
    D(smooth(outward(loft([...ids.map(i => R(0, i)), ...ids.slice().reverse().map(i => R(1, i)), R(0, 0)], false)), 0.6), 'cast', undefined, shell); }
  for (let k = 0; k < 8; k++) {
    const a = (k + 0.5) / 8 * TAU, c = Math.cos(a), q = Math.sin(a), P = (x, r, u = 0) => { const y0 = AXLE.yp * u, z0 = AXLE.zp * u; return [x, y0 + r * c, z0 + r * q]; };
    D(cylX(0.0108, 0.0034, 22), 'cast', [0.0604, 0.0905 * c, 0.0905 * q]); D(cylX(0.0088, 0.0016, 20), 'chrome', [0.0628, 0.0905 * c, 0.0905 * q]); D(cylX(0.0070, 0.0058, 6), 'chrome', [0.0664, 0.0905 * c, 0.0905 * q]);      // pernos M8 de fábrica con golilla propia
    // nervio: de la brida, junto al perno, hasta el cuello del portador (foto de frente)
    const w = 0.0026, n = [0, -q, c], pts = [P(0.0586, 0.0850), P(0.0586, 0.0700), P(0.0980, 0.0405, 1), P(0.1260, 0.0340, 1), P(0.1260, 0.0362, 1), P(0.0850, 0.0660, 0.45)];
    D(outward(loft([-w, w].map(d => pts.map(p => [p[0], p[1] + n[1] * d, p[2] + n[2] * d])))), 'cast');
  }
  // apoyos de los rodamientos laterales, con sus tapas apernadas, las tuercas de ajuste con 12 agujeros y la placa que las traba (fotos 15-4, 15-7 y 15-9)
  const arc = (r, a0, a1, n = 20) => Array.from({ length: n + 1 }, (_, k) => { const a = a0 + (a1 - a0) * k / n; return [r * Math.cos(a), r * Math.sin(a)]; }), RB = 0.0368, A0 = Math.asin(0.0010 / RB);
  for (const s of S) {
    for (const [z0, z1, h] of [[0.0462, 0.0640, 0.0505], [0.0640, 0.0725, 0.0405]]) {
      const lo = [[0.0560, h - 0.0060], [0.0405, h - 0.0060], [0.0320, h], [0.0010, h], ...arc(RB, Math.PI / 2 - A0, A0 - Math.PI / 2), [0.0010, -h], [0.0320, -h], [0.0405, 0.0060 - h], [0.0560, 0.0060 - h]];
      D(flank(lo, s * z0, s * z1), 'cast');
      const t = Math.min(1.05, Math.acos(0.0225 / 0.0462)), hi = [[-0.0010, h], [-0.0225, h], [-0.0225, 0.0462 * Math.sin(t)], ...arc(0.0462, Math.PI - t, Math.PI + t), [-0.0225, -0.0462 * Math.sin(t)], [-0.0225, -h], [-0.0010, -h], ...arc(RB, -Math.PI / 2 - A0, -3 * Math.PI / 2 + A0)];
      D(flank(hi, s * z0, s * z1), 'cast');
    }
    for (const q of S) { const p = [0, q * 0.0440, s * 0.0545]; D(cylX(0.0050, 0.0480, 12), 'machined', [-0.0070, p[1], p[2]]); D(cylX(0.0088, 0.0020, 20), 'steel', [-0.0236, p[1], p[2]]); D(cylX(0.0085, 0.0070, 6), 'chrome', [-0.0280, p[1], p[2]]); }
    const holes = Array.from({ length: 12 }, (_, k) => ring2(0.0045, 14).map(([x, y]) => [x + 0.0275 * Math.cos((k + 0.5) / 12 * TAU), y + 0.0275 * Math.sin((k + 0.5) / 12 * TAU)]));
    D(flank(ring2(0.0364, 56), s * 0.0665, s * 0.0738, [ring2(0.0190, 32), ...holes]), 'machined');
    D(rbox(0.0026, 0.0130, 0.0215, 0.0008), 'steel', [-0.0474, 0, s * 0.0625]); D(rbox(0.0190, 0.0080, 0.0022, 0.0006), 'steel', [-0.0390, 0, s * 0.0745]); D(cylX(0.0062, 0.0055, 6), 'chrome', [-0.0514, 0, s * 0.0560]);
    // rodamiento lateral cónico, 41,3 × 73,4 × 19,6 mm: la pista de afuera queda en el apoyo
    D(latheZ([[RB - 0.0002, 0.0466], [RB - 0.0002, 0.0660], [0.0312, 0.0660], [0.0338, 0.0466]].map(([r, z]) => [r, s * z]), 44), 'machined');
  }

  // ════════ PIÑÓN DE ATAQUE con su brida: engrane hipoide ════════
  const pinG = sub(dG, [0, AXLE.yp, AXLE.zp]), P = (part, geo, kind, p, o = {}) => K(part, geo, kind, { parent: pinG, p, ...o }), F = { press: 'p_dif' };
  P('dif_pinon_corona', bevelX([[0.0100, 0.0840], [0.0243, 0.0822], [0.0168, 0.0528], [0.0100, 0.0512]], DK.final[0], [1, 2], 0.0022, 'r', 0.55), 'machined', undefined, { double: true, ...F });
  P('dif_pinon_corona', lathe([[0.0005, 0.0800], [0.0185, 0.0800], [0.0185, 0.0868], [0.0150, 0.0874], [0.0150, 0.1080], [0.0136, 0.1090], [0.0136, 0.1560], [0.0125, 0.1570], [0.0125, 0.1790], [0.0118, 0.1800], [0.0118, 0.2130], [0.0090, 0.2140], [0.0090, 0.2320], [0.0005, 0.2325]], 28), 'bar', undefined, F);
  P('dif_pinon_corona', discX(gearShape(0.0127, 24, 0.0010), 0.0330, 4), 'bar', [0.1960, 0, 0], F);                                                                                                         // estrías
  // rodamientos cónicos 30 × 72 y 25 × 62: la pista de afuera va en el portador y los rodillos giran con el piñón; entre los dos, el separador que se aplasta al dar la precarga
  for (const [x0, x1, ro, ri, a0, a1, n] of [[0.0872, 0.1076, 0.0361, 0.0150, 0.0318, 0.0276, 16], [0.1576, 0.1758, 0.0311, 0.0125, 0.0226, 0.0262, 15]]) {
    const up = a0 > a1 ? 1 : 0, L = x1 - x0, c0 = x0 + L * (up ? 0.12 : 0.02), c1 = x1 - L * (up ? 0.02 : 0.12);
    D(lathe([[ro, c0], [ro, x1 - (up ? 0 : L * 0.12)], [a1 + 0.0008, c1], [a0 + 0.0008, c0]], 40), 'machined', [0, AXLE.yp, AXLE.zp]);
    P('diferencial', bevelX([[a0 - 0.0060, x0 + 0.0014], [a0 - 0.0008, x0 + 0.0014], [a1 - 0.0008, x1 - 0.0014], [a1 - 0.0060, x1 - 0.0014]], n, [1, 2], 0.0011, 'r'), 'bar', undefined, { double: true });
    P('diferencial', lathe([[ri, x0], [ri + 0.0066, x0], [ri + 0.0066, x0 + 0.0020], [a0 - 0.0074, x0 + 0.0030], [a1 - 0.0074, x1 - 0.0030], [ri + 0.0060, x1 - 0.0020], [ri + 0.0060, x1], [ri, x1]], 34), 'machined');
  }
  P('diferencial', lathe([[0.0137, 0.1078], [0.0170, 0.1078], [0.0170, 0.1220], [0.0192, 0.1290], [0.0192, 0.1370], [0.0166, 0.1440], [0.0162, 0.1574], [0.0137, 0.1574]], 30), 'steel');
  D(lathe([[0.0180, 0.1800], [0.0311, 0.1800], [0.0311, 0.1880], [0.0270, 0.1880], [0.0262, 0.1830], [0.0200, 0.1830], [0.0180, 0.1870]], 34), 'rubber', [0, AXLE.yp, AXLE.zp]);                                // retén
  P('dif_pinon_corona', lathe([[0.0128, 0.1762], [0.0179, 0.1762], [0.0179, 0.1930], [0.0225, 0.1995], [0.0270, 0.2030], [0.0515, 0.2030], [0.0515, 0.2140], [0.0270, 0.2140], [0.0250, 0.2122], [0.0170, 0.2122], [0.0128, 0.2110]], 44), 'steel', undefined, F);      // brida del piñón
  P('dif_pinon_corona', lathe([[0.0368, 0.1862], [0.0376, 0.1862], [0.0376, 0.1950], [0.0330, 0.2000], [0.0262, 0.2028], [0.0262, 0.2020], [0.0325, 0.1992], [0.0368, 0.1945]], 40), 'steel');                // tapapolvo
  P('dif_pinon_corona', cylX(0.0160, 0.0032, 24), 'machined', [0.2138, 0, 0]); P('dif_pinon_corona', cylX(0.0163, 0.0120, 6), 'chrome', [0.2212, 0, 0]);
  // brida del cardán: cuadrada, de 70 mm, con cuatro pernos de 8 × 27 y sus tuercas (hojas 14-2 y 14-4)
  const YK = { press: 'p_prop' };
  { const sq = poly(fillet([[-0.0350, -0.0350], [0.0350, -0.0350], [0.0350, 0.0350], [-0.0350, 0.0350]], 0.0085, 5)), h = new THREE.Path(); h.absarc(0, 0, 0.0195, 0, TAU, true); sq.holes.push(h);
    P('cardan', discX(sq, 0.0080, 10), 'steel', [0.2182, 0, 0], YK); }
  for (const g of forkGeo(0.2216, 0.0230, AXLE.joint, false)) P('cardan', g, 'steel', undefined, YK);
  for (let k = 0; k < 4; k++) { const a = (k + 0.5) / 4 * TAU, y = 0.0420 * Math.cos(a), z = 0.0420 * Math.sin(a); P('cardan', cylX(0.0040, 0.0290, 12), 'machined', [0.2110, y, z]); P('cardan', cylX(0.0072, 0.0055, 6), 'chrome', [0.2250, y, z]); P('cardan', cylX(0.0072, 0.0065, 6), 'chrome', [0.1996, y, z]); }

  // ════════ CORONA (41 dientes), apernada con 8 pernos a la brida de la caja de satélites; va a la izquierda del piñón ════════
  const ring = sub(axG), R = (part, geo, kind, p, o = {}) => K(part, geo, kind, { parent: ring, p, ...o });
  R('dif_pinon_corona', bevelZ([[0.0530, -0.0297], [0.0815, -0.0297], [0.0815, -0.0128], [0.0545, -0.0050], [0.0530, -0.0100], [0.0530, -0.0297]], DK.final[1], [2, 3], 0.0015, 'a', 0.3), 'machined', undefined, { double: true, ...F });
  R('dif_satelites', latheZ([[0.0290, -0.0385], [0.0655, -0.0385], [0.0655, -0.0298], [0.0528, -0.0298], [0.0528, -0.0235], [0.0425, -0.0235], [0.0425, -0.0300], [0.0290, -0.0345]], 48), 'iron', undefined, cut);          // brida
  for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * TAU, y = 0.0580 * Math.cos(a), x = 0.0580 * Math.sin(a); R('dif_satelites', cylZ(0.0092, 0.0012, 20), 'chrome', [x, y, -0.0390]); R('dif_satelites', cylZ(0.0081, 0.0042, 6), 'chrome', [x, y, -0.0417]); }
  for (const s of S) {
    R('dif_satelites', latheZ([[0.0152, 0.0330], [0.0425, 0.0330], [0.0440, 0.0385], [0.0310, 0.0455], [0.0208, 0.0462], [0.0208, 0.0655], [0.0152, 0.0655]].map(([r, z]) => [r, s * z]), 40), 'iron', undefined, cut);  // tapas, con los muñones de los rodamientos
    R('dif_satelites', latheZ([[0.0206, 0.0464], [0.0268, 0.0464], [0.0268, 0.0488], [0.0242, 0.0500], [0.0228, 0.0640], [0.0254, 0.0648], [0.0254, 0.0660], [0.0206, 0.0660]].map(([r, z]) => [r, s * z]), 36), 'machined', undefined, cut);
    R('dif_satelites', bevelZ([[0.0246, s * 0.0502], [0.0326, s * 0.0502], [0.0304, s * 0.0640], [0.0232, s * 0.0640]], 19, [1, 2], 0.0010, 'r'), 'bar', undefined, { ...cut, solid: false });
  }
  for (const a of [0, Math.PI]) {                                                                                                                                                                               // cuerpo: dos costados, donde entra el eje de los satélites, con las ventanas entre ellos
    const pf = [[0.0420, -0.0310], [0.0484, -0.0300], [0.0490, 0.0250], [0.0440, 0.0372], [0.0400, 0.0372], [0.0420, 0.0250]], g = loft(Array.from({ length: 23 }, (_, k) => { const t = a - 0.92 + 1.84 * k / 22; return pf.map(([r, z]) => [r * Math.cos(t), r * Math.sin(t), z]); }));
    R('dif_satelites', smooth(outward(g), 0.5), 'iron', undefined, cut); R('dif_satelites', cylX(0.0118, 0.0100, 24), 'iron', [(a ? -1 : 1) * 0.0455, 0, 0], cut);
  }
  R('dif_satelites', cylX(0.0075, 0.0990, 18), 'machined');                                                                                                                                                     // eje de los satélites…
  R('dif_satelites', cylZ(0.0024, 0.0340, 10), 'steel', [0.0460, 0, -0.0130]);                                                                                                                                  // …y su pasador
  const spGeo = bevelX([[0.0078, 0.0345], [0.0212, 0.0305], [0.0130, 0.0185], [0.0078, 0.0185]], DK.side[0], [1, 2], 0.0013, 'r');
  const spiders = [0, Math.PI].map(ry => { const o = sub(ring); o.rotation.y = ry; const g = sub(o); K('dif_satelites', spGeo, 'brass', { parent: g, double: true }); K('dif_satelites', lathe([[0.0078, 0.0346], [0.0148, 0.0346], [0.0148, 0.0420], [0.0078, 0.0420]], 26), 'steel', { parent: o }); return g; });

  // ════════ PALIERES semiflotantes: el mismo a los dos lados, con su planetario estriado en la punta ════════
  const sideGeo = s => bevelGeo([[0.0142, 0.0325], [0.0290, 0.0262], [0.0300, 0.0214], [0.0180, 0.0128], [0.0142, 0.0128]], DK.side[1], [2, 3], 0.0013, 'a').rotateX(s * Math.PI / 2);
  // brida en estrella (lámina 64): un brazo por perno de rueda
  const star = []; for (let k = 0; k < 4; k++) { const a = STUD0 + k / 4 * TAU, c = [PCD * Math.cos(a), PCD * Math.sin(a)]; for (let j = 0; j <= 10; j++) { const t = a - 1.45 + 2.9 * j / 10; star.push([c[0] + 0.0115 * Math.cos(t), c[1] + 0.0115 * Math.sin(t)]); }
    for (const [d, r] of [[0.40, 0.0456], [0.56, 0.0408], [Math.PI / 4, 0.0388], [Math.PI / 2 - 0.56, 0.0408], [Math.PI / 2 - 0.40, 0.0456]]) star.push([r * Math.cos(a + d), r * Math.sin(a + d)]); }
  const axles = S.map(s => {                                                                                                                                                                                    // [derecho, izquierdo]
    const g = sub(axG), Q = (geo, kind, p, o = {}) => K('palieres', geo, kind, { parent: g, p, ...o }), m = pf => pf.map(([r, z]) => [r, s * z]);
    K('dif_satelites', sideGeo(s), 'machined', { parent: g, double: true }); K('dif_satelites', latheZ(m([[0.0142, 0.0300], [0.0205, 0.0300], [0.0205, 0.0332], [0.0142, 0.0332]]), 28), 'machined', { parent: g });
    Q(latheZ(m([[0.0005, 0.0140], [0.0130, 0.0140], [0.0130, 0.0640], [0.0128, 0.0660], [0.0135, 0.0720], [0.0135, 0.4950], [0.0150, 0.5150], [0.0174, 0.5230], [0.0174, 0.5765], [0.0190, 0.5770], [0.0190, 0.5975], [0.0205, 0.6040], [0.0250, 0.6100], [0.0330, 0.6142], [0.0385, 0.6168], [0.0295, 0.6250], [0.0295, 0.6365], [0.0240, 0.6365], [0.0225, 0.6235], [0.0005, 0.6205]]), 36, 0.35), 'bar');
    Q(discX(gearShape(0.0146, 22, 0.0012), 0.0500, 4).rotateY(Math.PI / 2), 'bar', [0, 0, s * 0.0395]);                                                                                                         // estrías
    Q(flank(star, s * 0.6163, s * 0.6256, [ring2(0.0230, 30)]), 'bar');
    for (let k = 0; k < 4; k++) { const a = STUD0 + k / 4 * TAU, x = PCD * Math.cos(a), y = PCD * Math.sin(a); Q(cylZ(0.0060, 0.0420, 14), 'machined', [x, y, s * 0.6350]).userData.brk = true; Q(cylZ(0.0085, 0.0052, 18), 'machined', [x, y, s * 0.6140]); }   // espárragos M12: cruzan el tambor y la llanta
    // rodamiento de bolas 35 × 72 × 17, el anillo de 20 mm que lo sujeta, metido a presión, y el separador contra el hombro del palier
    Q(latheZ(m([[0.0174, 0.5552], [0.0226, 0.5552], [0.0226, 0.5722], [0.0174, 0.5722]]), 34), 'machined'); for (let k = 0; k < 9; k++) Q(new THREE.SphereGeometry(0.0056, 12, 9), 'chrome', [0.0268 * Math.cos(k / 9 * TAU), 0.0268 * Math.sin(k / 9 * TAU), s * 0.5637]);
    Q(latheZ(m([[0.0174, 0.5350], [0.0240, 0.5350], [0.0240, 0.5550], [0.0174, 0.5550]]), 34), 'steel'); Q(latheZ(m([[0.0174, 0.5723], [0.0222, 0.5723], [0.0222, 0.5768], [0.0174, 0.5768]]), 34), 'steel');
    // no giran: pista de afuera, retén y su protector
    const st = (geo, kind) => X('palieres', geo, kind, undefined, cut);
    st(latheZ(m([[0.0310, 0.5552], [0.0360, 0.5552], [0.0360, 0.5722], [0.0310, 0.5722]]), 40), 'machined'); st(latheZ(m([[0.0241, 0.5400], [0.0268, 0.5400], [0.0275, 0.5450], [0.0320, 0.5450], [0.0320, 0.5400], [0.0360, 0.5400], [0.0360, 0.5490], [0.0241, 0.5490]]), 40), 'rubber'); st(latheZ(m([[0.0262, 0.5378], [0.0360, 0.5378], [0.0360, 0.5392], [0.0262, 0.5392]]), 40), 'steel');
    return g;
  });
  return { axG, dG, pinG, ring, spiders, axles };
}
