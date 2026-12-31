// Motor F10A detallado. Se construye en el marco del motor (ver geom.js) dentro del grupo `parent`.
// Medido en los dos cortes a escala del manual (3-4), en sus fotos del motor afuera (3-10 a 3-14) y en las hojas de la culata,
// el árbol de levas, la correa y los accesorios. Los cortes dibujan la culata 19 mm más alta de lo que es: la altura del árbol
// de levas la fija la correa dentada de 88 dientes con su tensor. Lo que las fotos no dejan medir va aproximado.
import * as THREE from 'three';
import { CYL_X, FIRE_OFF, DIR, R, L, CH, DECK, BORE_R, TILT, cyclePhi, phaseOf, PHASES, worldToEng, CAM_Y, PUMP, ALT, TENS, TBELT, beltPath, timingLoop } from './geom.js';
import { VAL, buildBlock, buildPanTrim } from './block3d.js';
import { loft, fold, smooth, flank } from './frame3d.js';
import { buildCover, COVER } from './cover3d.js';
import { buildHead, PUERTO, TOMA } from './head3d.js';
import { buildFilter } from './filter3d.js';
import { PARTS } from './data.js';
import { PULLEY, MOTOR } from './motor.js';

const X1 = mm => (mm - 51) / 1000;          // a lo largo: mm desde el eje del cilindro 1 (+ hacia la polea) → marco del motor
const HEAD_TOP = 0.273, COVER_TOP = COVER, B_FRONT = 0, B_REAR = -0.334;
const VX = zs => (zs > 0 ? -0.006 : 0.008);      // válvulas respecto del centro del cilindro: admisión atrás, escape adelante
const LX = zs => (zs > 0 ? -0.0129 : 0.0106);    // y sus levas: el balancín va corrido
const VTILT = 0.350, VLEN = 0.0965, SPR_H = 0.038;  // válvulas en V: 20° por lado (19,2 en el dibujo; así la cabeza libra la orilla del cilindro) · asiento → punta del vástago · resorte puesto
const RK_Y = 0.296, RK_Z = 0.0152, ARM = 0.036, VLIFT = 0.0088;   // ejes de balancines · brazo a la válvula · alzada
const CPAD = 0.30;                                  // la leva toca al balancín 17° hacia el otro lado del árbol
const UP = new THREE.Vector3(0, Math.cos(TILT), -Math.sin(TILT)); // "arriba" del furgón visto desde el marco del motor
const WZ = new THREE.Vector3(0, Math.sin(TILT), Math.cos(TILT));  // "derecha" del furgón vista desde el marco del motor
// Mundo (relativo al cigüeñal, [derecha, arriba]) → marco del motor [z, y]
const w2e = ([Z, Y]) => [-Y * Math.sin(TILT) + Z * Math.cos(TILT), Y * Math.cos(TILT) + Z * Math.sin(TILT)];
// Distribuidor (manual SK410, secc. 8 y foto 3-11): engranaje helicoidal en la punta trasera del árbol de levas, dentro de una
// caja con aceite; el eje del distribuidor cruza por debajo del árbol, sale hacia el lado de admisión y gira a su misma velocidad.
const DSA = 24.5 * Math.PI / 180;                                   // inclinación hacia el cigüeñal (≈ 24° en la foto): así libra el perno largo de la campana y la tapa cabe bajo el escalón
const DAX = new THREE.Vector3(0, -Math.sin(DSA), Math.cos(DSA));    // eje del distribuidor: sale hacia el lado admisión
const DNR = new THREE.Vector3(0, -Math.cos(DSA), -Math.sin(DSA));   // del árbol hacia el eje del distribuidor
const XG = X1(-314);                                                 // plano de los engranajes helicoidales
const DOR = new THREE.Vector3(XG, CAM_Y, 0).addScaledVector(DNR, 0.033); // centro del engranaje del distribuidor
const TOWER_A = [45, 315, 135, 225];                                 // borne de la tapa para los cilindros 1..4 (° locales x→z)
const ROTOR_A0 = 45 - 176;                                           // el rotor apunta al borne 1 cuando el cil. 1 está a 352° de su ciclo
const XB = X1(104.7), XP = X1(134.5);                               // planos de la correa dentada y de la correa en V
const MAINS = [[X1(37.5), 0.027], [X1(-38.5), 0.029], [X1(-115.5), 0.029], [X1(-192.5), 0.029], [X1(-269), 0.028]];
const PH = [0, Math.PI, Math.PI, 0]; // codos 1-4 arriba, 2-3 abajo

// cables de bujía de los cilindros 1 a 4, del borne de la tapa al capuchón, en ejes del furgón: 750, 710, 660 y 630 mm (lámina 42 del catálogo)
const BUJR = [
  [[-0.5846, 0.5800, 0.0415], [-0.5773, 0.5983, 0.0508], [-0.5629, 0.6165, 0.0382], [-0.5499, 0.6312, 0.0195], [-0.5385, 0.6432, -0.0036], [-0.5287, 0.6531, -0.0292], [-0.5203, 0.6603, -0.0567], [-0.5128, 0.6651, -0.0854], [-0.5055, 0.6676, -0.1143], [-0.4983, 0.6679, -0.1435], [-0.4912, 0.6661, -0.1732], [-0.4854, 0.6623, -0.2038], [-0.4788, 0.6538, -0.2336], [-0.4713, 0.6379, -0.2615], [-0.4617, 0.6152, -0.2859], [-0.4486, 0.5897, -0.3058], [-0.4317, 0.5637, -0.3214], [-0.4132, 0.5375, -0.3308], [-0.3929, 0.5148, -0.3346], [-0.3712, 0.4961, -0.3315], [-0.3475, 0.4845, -0.3182], [-0.3266, 0.4793, -0.2965], [-0.3108, 0.4797, -0.2700], [-0.3008, 0.4816, -0.2438]],
  [[-0.5858, 0.6114, 0.0266], [-0.5796, 0.6330, 0.0303], [-0.5660, 0.6480, 0.0123], [-0.5531, 0.6551, -0.0103], [-0.5413, 0.6611, -0.0367], [-0.5320, 0.6677, -0.0639], [-0.5246, 0.6719, -0.0924], [-0.5173, 0.6733, -0.1214], [-0.5096, 0.6717, -0.1509], [-0.5017, 0.6673, -0.1827], [-0.4938, 0.6586, -0.2194], [-0.4866, 0.6422, -0.2617], [-0.4786, 0.6184, -0.3031], [-0.4681, 0.5899, -0.3371], [-0.4549, 0.5599, -0.3570], [-0.4376, 0.5304, -0.3576], [-0.4188, 0.5044, -0.3397], [-0.4020, 0.4896, -0.3054], [-0.3884, 0.4836, -0.2683], [-0.3778, 0.4785, -0.2438]],
  [[-0.6194, 0.5786, 0.0415], [-0.6224, 0.5829, 0.0532], [-0.6134, 0.5870, 0.0661], [-0.6002, 0.5975, 0.0737], [-0.5869, 0.6124, 0.0688], [-0.5737, 0.6277, 0.0553], [-0.5627, 0.6428, 0.0354], [-0.5549, 0.6573, 0.0101], [-0.5481, 0.6673, -0.0196], [-0.5430, 0.6714, -0.0533], [-0.5387, 0.6719, -0.0865], [-0.5326, 0.6702, -0.1176], [-0.5242, 0.6666, -0.1469], [-0.5135, 0.6611, -0.1743], [-0.5025, 0.6542, -0.1999], [-0.4955, 0.6451, -0.2240], [-0.4912, 0.6267, -0.2473], [-0.4878, 0.6047, -0.2591], [-0.4806, 0.5738, -0.2700], [-0.4720, 0.5404, -0.2763], [-0.4641, 0.5098, -0.2765], [-0.4584, 0.4862, -0.2676], [-0.4547, 0.4754, -0.2438]],
  [[-0.6206, 0.6100, 0.0266], [-0.6055, 0.6170, 0.0360], [-0.5880, 0.6330, 0.0150], [-0.5735, 0.6460, -0.0104], [-0.5623, 0.6548, -0.0375], [-0.5543, 0.6612, -0.0655], [-0.5484, 0.6659, -0.0941], [-0.5426, 0.6692, -0.1231], [-0.5342, 0.6707, -0.1524], [-0.5239, 0.6686, -0.1824], [-0.5133, 0.6603, -0.2152], [-0.5054, 0.6441, -0.2492], [-0.5016, 0.6203, -0.2797], [-0.5023, 0.5911, -0.3033], [-0.5059, 0.5600, -0.3163], [-0.5133, 0.5286, -0.3127], [-0.5216, 0.5017, -0.2953], [-0.5281, 0.4831, -0.2681], [-0.5317, 0.4723, -0.2438]]];
// mangueras de la ventilación del cárter, en ejes del furgón: a, de la tapa a la unión (90 mm); b, de la unión al filtro (280 mm); u, a la válvula
const PCVR = { a: [[-0.3297, 0.6701, -0.1646]], b: [[-0.3427, 0.6704, -0.0777], [-0.3455, 0.6695, -0.0504], [-0.3505, 0.6660, -0.0232], [-0.3496, 0.6590, 0.0040], [-0.3471, 0.6500, 0.0300], [-0.3422, 0.6420, 0.0560], [-0.3395, 0.6390, 0.0830], [-0.3360, 0.6385, 0.1120], [-0.3345, 0.6395, 0.1530], [-0.3345, 0.6420, 0.1900], [-0.3351, 0.6433, 0.2060]], u: [[-0.3756, 0.6754, -0.1090], [-0.3920, 0.6827, -0.0850], [-0.3962, 0.6876, -0.0540], [-0.3910, 0.6828, -0.0320]] };

// Desplazamientos de despiece en el marco del motor
const EXE = {
  culata: [0, 0.17, 0], junta_culata: [0, 0.095, 0], tapa_valvulas: [0, 0.37, 0], arbol_levas: [0, 0.3, 0], balancines: [0, 0.265, 0], valvulas: [0, 0.2, 0],
  pistones: [0, 0.06, 0], bielas: [0, -0.04, 0], ciguenal: [0, -0.1, 0], carter: [0, -0.25, 0], chupador: [0, -0.18, 0], bomba_aceite: [0.09, -0.09, 0],
  distribucion: [0.15, 0, 0], tapa_dist: [0.27, 0, 0], tensor: [0.15, 0, 0.04], correa_acc: [0.3, 0, 0], bomba_agua: [0.2, 0, 0], ventilador: [0.42, 0, 0],
  alternador: [0.12, 0, 0.17], mult_adm: [0, 0.06, 0.15], carburador: [0, 0.17, 0.25], filtro_aire: [0, 0.33, 0.36], termostato: [0.05, 0.08, 0.17],
  mult_esc: [0, -0.04, -0.2], sonda: [0, -0.05, -0.27], bujias: [0, 0.03, -0.15], distribuidor: [-0.03, -0.065, 0.18], caja_dist: [-0.11, 0, 0], volante: [-0.13, 0, 0], partida: [-0.16, 0.04, -0.03],
  filtro_aceite: [0, 0, -0.12], pcv: [0, 0.24, 0.16], s_aceite: [0, 0, -0.1], s_temp: [0.05, 0.12, 0.2], s_termo: [0.05, 0.12, 0.22], s_senal: [-0.02, -0.035, 0.1], varilla: [0, 0.1, 0.12],
};

// ——— utilidades geométricas ———
function extrudeX(shape, x0, x1, bevel = 0.003, seg = 10, off = 0) {
  const depth = Math.max(0.001, (x0 - x1) - 2 * bevel);
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: off, bevelSegments: 2, curveSegments: seg });
  g.rotateY(-Math.PI / 2); g.translate(x0 - bevel, 0, 0);
  return g;
}
export function poly(pts) { const s = new THREE.Shape(); s.moveTo(...pts[0]); pts.slice(1).forEach(p => s.lineTo(...p)); s.closePath(); return s; }
const holes = (s, ...hs) => { for (const [z, y, r] of hs) { const h = new THREE.Path(); h.absarc(z, y, r, 0, Math.PI * 2, true); s.holes.push(h); } return s; };
// cuerpo a lo largo del motor: contorno [z, y] en cada estación x, de adelante hacia atrás; sentido horario
const sect = (xs, f, crease = 0.6, open = false, caps = true) => smooth(loft(xs.map(x => f(x).map(([z, y]) => [x, y, z])), caps, open), crease);
// cuerpo de revolución alrededor de x: perfil [radio, x]; el orden de los puntos da lo mismo
export function lathe(pf, seg = 40, crease = 0.5) {
  if (pf[0][0] > 0.002 && pf[pf.length - 1][0] > 0.002) pf = [...pf, pf[0]];                     // si no parte ni termina en el eje, se cierra
  let a = 0; pf.forEach(([r, x], i) => { const [r1, x1] = pf[(i + 1) % pf.length]; a += r * x1 - r1 * x; });
  return smooth(new THREE.LatheGeometry((a < 0 ? pf.slice().reverse() : pf).map(([r, x]) => new THREE.Vector2(r, x)), seg).rotateZ(-Math.PI / 2), crease);
}
const vPulley = (ro, ri, w, rh, seg = 40) => lathe([[rh, -w / 2], [ro - 0.0012, -w / 2], [ro, -w / 2 + 0.0012], [ri, -0.0022], [ri, 0.0022], [ro, w / 2 - 0.0012], [ro - 0.0012, w / 2], [rh, w / 2]], seg);
// contorno que envuelve a varios círculos [x, y, radio], como la goma que los abraza
export function hull(C, n = 28) {
  const P = C.flatMap(([x, y, r]) => Array.from({ length: n }, (_, k) => [x + r * Math.cos(k / n * 2 * Math.PI), y + r * Math.sin(k / n * 2 * Math.PI)])).sort((a, b) => a[0] - b[0] || a[1] - b[1]), X = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = Q => { const h = []; for (const p of Q) { while (h.length > 1 && X(h[h.length - 2], h[h.length - 1], p) <= 1e-12) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(P), ...half(P.slice().reverse())];
}
const mix = (a, b, k) => a.map((p, i) => [p[0] + (b[i][0] - p[0]) * k, p[1] + (b[i][1] - p[1]) * k]);
export function gearShape(r, teeth, depth = 0.003, hole = 0) {
  const s = new THREE.Shape(); const n = teeth * 4;
  for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2, k = i % 4;
    const rr = (k === 0 || k === 3) ? r - depth : r;
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  if (hole) { const hp = new THREE.Path(); hp.absarc(0, 0, hole, 0, Math.PI * 2, true); s.holes.push(hp); }
  return s;
}
// disco dentado / perfil extruido a lo largo de x (centrado)
export function discX(shape, w, seg = 8) { const g = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false, curveSegments: seg }); g.rotateY(-Math.PI / 2); g.translate(w / 2, 0, 0); return g; }
// contorno que abraza varios círculos [z, y, radio], como una correa estirada
export function strap(cs, n = 28) {
  const P = cs.flatMap(([z, y, r]) => Array.from({ length: n }, (_, k) => [z + r * Math.cos(k / n * Math.PI * 2), y + r * Math.sin(k / n * Math.PI * 2)])).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = L => { const H = []; for (const p of L) { while (H.length > 1 && (H[H.length - 1][0] - H[H.length - 2][0]) * (p[1] - H[H.length - 2][1]) - (H[H.length - 1][1] - H[H.length - 2][1]) * (p[0] - H[H.length - 2][0]) <= 1e-12) H.pop(); H.push(p); } H.pop(); return H; };
  return [...half(P), ...half(P.slice().reverse())];
}
// Unión de la campana con el block, en el marco del motor, [arriba, hacia la admisión] del cigüeñal: medida en la lámina 3 (±5 mm). Los dos pernos largos
// de arriba (10 × 115) toman a la vez el motor de partida, la campana y el block (el tercer número es el radio de su cañón: el de la derecha pasa justo
// bajo el distribuidor); abajo van dos espárragos con tuerca
export const BELL = { r: 0.1435, long: [[0.142, 0.068, 0.0095], [0.142, -0.068, 0.0125]], stud: [[-0.007, 0.140], [-0.007, -0.140]], boss: 0.0125, pan: -0.0540 };
function camShape(rb = 0.015, lift = 0.00615) {
  const s = new THREE.Shape();
  for (let i = 0; i <= 72; i++) {
    const g = (i / 72) * 360 - 180; const t = Math.abs(g) < 62 ? Math.cos(g / 62 * Math.PI / 2) ** 2 : 0;
    const r = rb + lift * t, a = (g + 90) * Math.PI / 180; // nariz hacia +Y
    const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  return s;
}
// brazo del cigüeñal con el codo hacia +Y: casi rectangular, de 88 mm de ancho, y contrapeso de 66 mm de radio (corte del manual)
function webShape() {
  const s = new THREE.Shape(), rc = 0.066, w = 0.044, a = Math.acos(w / rc);
  s.moveTo(0.036, 0.055); s.lineTo(-0.036, 0.055); s.quadraticCurveTo(-w, 0.055, -w, 0.047); s.lineTo(-w, -Math.sin(a) * rc);
  s.absarc(0, 0, rc, Math.PI + a, Math.PI * 2 - a, false); s.lineTo(w, 0.047); s.quadraticCurveTo(w, 0.055, 0.036, 0.055); s.closePath();
  return s;
}
function bandGeo(belt, x, w, th, w1 = w) {
  const N = belt.N, pos = [], idx = [];
  for (let i = 0; i < N; i++) {
    const f = belt.frame(i / N * belt.len), iy = f.p[0], iz = f.p[1], oy = iy + f.o[0] * th, oz = iz + f.o[1] * th;
    pos.push(x - w / 2, iy, iz, x + w / 2, iy, iz, x + w1 / 2, oy, oz, x - w1 / 2, oy, oz);
  }
  for (let i = 0; i < N; i++) {
    const a = i * 4, b = ((i + 1) % N) * 4;
    for (const [p, q] of [[0, 1], [1, 2], [2, 3], [3, 0]]) idx.push(a + p, b + p, b + q, a + p, b + q, a + q);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return smooth(g, 0.6);
}

export function buildEngine(ctx, parent) {
  const { V, rbox, cylX, cylY, cylZ, tube, helix, add, group } = ctx;
  const exk = ctx.exk ?? 1;
  const ex = id => (EXE[id] || [0, 0, 0]).map(v => v * exk);
  const A = { pistons: [], rods: [], valves: [], rockers: [], springs: [], gas: [], sparks: [], spin: [], teeth: null, belt: null };
  const P = (part, geo, kind, o = {}) => add(part, geo, kind, { parent: parent, ...o, ex: 'ex' in o ? o.ex : ex(part) });
  const carrier = (part, p = [0, 0, 0], exOverride) => group(part, parent, p, exOverride || ex(part));
  const orientY = (m, d) => { m.quaternion.setFromUnitVectors(V(0, 1, 0), V(...d).normalize()); return m; };
  const VAN = (x, y, z) => V(...worldToEng([x, y, z]));          // punto del furgón → marco del motor
  const SH = { casing: true, double: true };

  // ════════ BLOCK ════════
  // costados de pared delgada, abierto por abajo, con sus dos extremos y la cara de arriba con los cuatro cilindros
  { const RS = [[0.0700, DECK], [0.0700, 0.1795], [0.0675, 0.1755], [0.0675, 0.0725], [0.0720, 0.0692], [0.0970, 0.0660], [0.0985, 0.0625], [0.0950, 0.0400], [0.0937, 0.0240], [0.0930, -0.0400], [0.1105, -0.0475], [0.1105, -0.0550]];
    const LS = [[-0.1065, -0.0550], [-0.1065, -0.0480], [-0.0870, -0.0420], [-0.0805, 0], [-0.0730, 0.0360], [-0.0700, 0.0620], [-0.0750, 0.0685], [-0.0760, 0.0765], [-0.0745, 0.0850], [-0.0670, 0.0905], [-0.0665, 0.1750], [-0.0700, 0.1795], [-0.0700, DECK]];
    P('bloque', sect([B_FRONT, B_REAR], () => LS, 0.5, true, false), 'iron', SH);
    P('bloque', sect([B_FRONT, ...VAL.flatMap(v => [14, 10, 7, 4.5, 2.2, 0, -2.2, -4.5, -7, -10, -14].map(k => X1(v + k))), B_REAR], x => { const d = Math.min(...VAL.map(v => Math.abs(x - X1(v)))) / 0.014, h = d < 1 ? 0.0030 * (1 + Math.cos(Math.PI * d)) : 0; return RS.map(([z, y]) => [z - (y > -0.0401 && y < 0.0661 ? h : 0), y]); }, 0.5, true, false), 'iron', SH);
    const end = holes(poly([...RS, ...LS]), [0, 0, 0.034]);
    P('bloque', extrudeX(end, B_FRONT, -0.004, 0, 20), 'iron', SH); P('bloque', extrudeX(end, B_REAR + 0.004, B_REAR, 0, 20), 'iron', SH);
    const top = holes(poly([[0.0700, B_FRONT], [0.0700, B_REAR], [-0.0700, B_REAR], [-0.0700, B_FRONT]]), ...CYL_X.map(cx => [0, cx, BORE_R]), ...MAINS.flatMap(([x]) => [[0.043, x, 0.0048], [-0.043, x, 0.0048]]));      // contorno en planta [z, x]
    const g = new THREE.ExtrudeGeometry(top, { depth: 0.006, bevelEnabled: false, curveSegments: 20 }); g.applyMatrix4(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0))).translate(0, DECK - 0.006, 0);
    P('bloque', g, 'iron', SH); buildBlock({ P, X1, lathe, discX, poly, rbox, cylX, LS, RS }); }
  { // pestaña de atrás, donde se aprieta la campana: a cada lado se abre desde el costado hasta la oreja del espárrago; arriba, dos cañones para los pernos largos
    const T = 0.0120, arcTo = s => Array.from({ length: 7 }, (_, k) => { const a = Math.asin(BELL.pan / BELL.r) + k / 6 * (Math.asin(-0.0210 / BELL.r) - Math.asin(BELL.pan / BELL.r)); return [s * BELL.r * Math.cos(a), BELL.r * Math.sin(a)]; }), ear = s => Array.from({ length: 9 }, (_, k) => { const a = -0.75 + k / 8 * 2.05; return [s * (BELL.stud[0][1] + BELL.boss * Math.cos(a)), BELL.stud[0][0] + BELL.boss * Math.sin(a)]; });
    const R = [[0.1105, BELL.pan], ...arcTo(1), ...ear(1), [0.1290, 0.0180], [0.1130, 0.0390], [0.1040, 0.0570], [0.0960, 0.0668], [0.0720, 0.0692], [0.0700, 0.0400], [0.0800, -0.0400]];
    const L = [[-0.1065, BELL.pan], ...arcTo(-1), ...ear(-1), [-0.1270, 0.0170], [-0.1090, 0.0350], [-0.0930, 0.0540], [-0.0770, 0.0740], [-0.0650, 0.0660], [-0.0660, 0.0300], [-0.0750, -0.0400]];
    for (const q of [R, L]) P('bloque', extrudeX(poly(q), B_REAR + T, B_REAR, 0.0010, 10), 'iron', SH);
    for (const [y, z, r] of BELL.long) P('bloque', cylX(r, 0.0300, 22), 'iron', { p: [B_REAR + 0.0150, y, z], casing: true });
    P('bloque', extrudeX(poly(strap([[-0.0210, 0.0800, 0.0065], [0.0210, 0.0800, 0.0065], [0.0210, 0.1380, 0.0065], [-0.0210, 0.1380, 0.0065]], 20)), B_REAR, B_REAR - 0.0014, 0.0003, 8), 'steel', SH);        // tapa de atrás de la camisa de agua, tras la ventana de la partida (3.15)
    for (const y of [0.0800, 0.1380]) for (const z of [-0.0210, 0.0210]) P('bloque', cylX(0.0050, 0.0032, 6), 'chrome', { p: [B_REAR - 0.0030, y, z], casing: true });
    for (const [y, z] of BELL.stud) { P('bloque', cylX(0.0105, 0.0016, 20), 'steel', { p: [B_REAR + T + 0.0008, y, z], casing: true }); P('bloque', cylX(0.0084, 0.0080, 6), 'chrome', { p: [B_REAR + T + 0.0056, y, z], casing: true }); P('bloque', cylX(0.0049, 0.0060, 14), 'steel', { p: [B_REAR + T + 0.0120, y, z], casing: true }); } }
  CYL_X.forEach(cx => P('bloque', new THREE.CylinderGeometry(BORE_R + 0.0002, BORE_R + 0.0002, DECK - 0.067, 40, 1, true), 'steel', { p: [cx, (DECK + 0.067) / 2, 0], ...SH }));
  { // bancadas: tabique del block y tapa con sus dos pernos, y los metales
    const up = new THREE.Shape(); up.moveTo(-0.0275, 0); up.lineTo(-0.079, 0); up.lineTo(-0.069, 0.066); up.lineTo(0.070, 0.066); up.lineTo(0.090, 0.0625); up.lineTo(0.0905, 0); up.lineTo(0.0275, 0); up.absarc(0, 0, 0.0275, 0, Math.PI, false);
    const upV = new THREE.Shape([[-0.0275, 0], [-0.079, 0], [-0.069, 0.066], [0.070, 0.066], [0.0845, 0.0625], [0.0865, 0], [0.0275, 0], ...Array.from({ length: 13 }, (_, k) => [0.0275 * Math.cos((k + 1) / 14 * Math.PI), 0.0275 * Math.sin((k + 1) / 14 * Math.PI)])].map(q => new THREE.Vector2(...q)));      // frente a los valles, el tabique llega menos afuera
    const cap = new THREE.Shape(); cap.moveTo(-0.0275, -0.0004); cap.absarc(0, 0, 0.0275, Math.PI, Math.PI * 2, false); cap.lineTo(0.0505, -0.0004); cap.lineTo(0.0505, -0.041); cap.quadraticCurveTo(0.0495, -0.051, 0.040, -0.052); cap.lineTo(-0.040, -0.052); cap.quadraticCurveTo(-0.0495, -0.051, -0.0505, -0.041); cap.lineTo(-0.0505, -0.0004); cap.closePath();
    MAINS.forEach(([x, w], i) => { const h = 0.020, x0 = x + (i === 4 ? -0.0025 : i === 0 ? 0.0025 : 0);
      P('bloque', discX(i === 1 || i === 3 ? upV : up, h, 14).translate(x0, 0, 0), 'iron', SH); P('bloque', discX(cap, h, 14).translate(x0, 0, 0), 'cast', SH);
      P('bloque', new THREE.CylinderGeometry(0.0272, 0.0272, 0.023, 28, 1, true).rotateZ(-Math.PI / 2), 'copper', { p: [x0, 0, 0], ...SH });
      for (const s of [1, -1]) P('bloque', cylY(0.0085, 0.008, 6), 'chrome', { p: [x0, -0.0555, s * 0.0405], casing: true }); });
    const luna = new THREE.Shape(); luna.absarc(0, 0, 0.0345, 0.04, Math.PI - 0.04, false); luna.absarc(0, 0, 0.0268, Math.PI - 0.04, 0.04, true); luna.closePath();      // medias lunas que fijan el cigüeñal a lo largo (6.10)
    for (const s of [1, -1]) P('bloque', discX(luna, 0.0025, 24), 'copper', { p: [MAINS[2][0] + s * 0.0113, 0, 0], casing: true }); }
  P('bloque', extrudeX(holes(poly([[-0.060, -0.055], [0.060, -0.055], [0.060, 0.020], [0.040, 0.052], [-0.040, 0.052], [-0.060, 0.020]]), [0, 0, 0.0395]), X1(-283), X1(-296), 0.001, 16), 'alu', SH);   // caja del retén trasero
  // camisas de agua (visibles en corte o rayos X)
  CYL_X.forEach(cx => P('camisas', new THREE.CylinderGeometry(0.047, 0.047, 0.090, 28, 1, true), 'coolant', { p: [cx, 0.137, 0], op: 0.42, ...SH, press: 'c_cam' }));
  P('camisas', rbox(0.318, 0.011, 0.122, 0.004), 'coolant', { p: [X1(-116), 0.2085, 0], op: 0.38, casing: true, ex: ex('culata'), press: 'c_cam' });

  // ════════ CIGÜEÑAL ════════
  const crankC = carrier('ciguenal');
  const crank = new THREE.Group(); crankC.add(crank); A.crank = crank;
  const ck = (geo, kind, p, r) => add('ciguenal', geo, kind, { parent: crank, p, r, ex: null });
  MAINS.forEach(([x, w]) => ck(cylX(0.025, w, 28), 'steel', [x, 0, 0]));
  ck(cylX(0.017, 0.044, 24), 'machined', [X1(73), 0, 0]);                                        // muñón de la bomba de aceite y su retén
  ck(cylX(0.0135, 0.040, 20), 'steel', [X1(114), 0, 0]);                                         // punta: piñón de la correa y polea
  ck(cylX(0.031, 0.020, 32), 'machined', [X1(-293), 0, 0]);                                      // brida del volante motor
  const webG = extrudeX(webShape(), 0.0055, -0.0055, 0.0014, 14, -0.0014);                         // contrapeso, con el canto matado
  CYL_X.forEach((cx, i) => {
    ck(cylX(0.019, 0.027, 24), 'chrome', [cx, Math.cos(PH[i]) * R, Math.sin(PH[i]) * R]);
    for (const d of [-0.0185, 0.0185]) ck(webG, 'steel', [cx + d, 0, 0], [PH[i], 0, 0]);
  });

  // ════════ BIELAS ════════ (120 mm entre centros; caña en I de 25 mm abajo y 17 arriba; cabeza de 66)
  const rodC = carrier('bielas');
  const shank = discX(poly([[-0.0083, 0.108], [-0.0123, 0.024], [0.0123, 0.024], [0.0083, 0.108]]), 0.005);
  const flange = s => discX(poly([[s * 0.0083, 0.108], [s * 0.0123, 0.024], [s * 0.0088, 0.024], [s * 0.0056, 0.108]]), 0.013);
  const ear = s => discX(poly([[s * 0.0125, 0.030], [s * 0.0215, 0.020], [s * 0.0322, 0.013], [s * 0.0328, -0.013], [s * 0.030, -0.021], [s * 0.0165, -0.0235], [s * 0.0205, -0.0110], [s * 0.0224, 0], [s * 0.0205, 0.0110], [s * 0.0150, 0.0190]]), 0.0205);
  CYL_X.forEach((cx, i) => {
    const g = new THREE.Group(); rodC.add(g);
    const rk = (geo, kind, p) => add('bielas', geo, kind, { parent: g, p, ex: null });
    rk(lathe([[0.0206, -0.0110], [0.0245, -0.0110], [0.0245, 0.0110], [0.0206, 0.0110]], 40), 'steel'); rk(lathe([[0.0192, -0.0103], [0.0206, -0.0103], [0.0206, 0.0103], [0.0192, 0.0103]], 40), 'copper');      // cabeza, con su metal (6.7)
    rk(shank, 'steel');
    for (const s of [1, -1]) { rk(flange(s), 'steel'); rk(ear(s), 'steel'); rk(cylY(0.0056, 0.008, 6), 'dark', [0, -0.0255, s * 0.02725]); rk(cylY(0.0042, 0.040, 10), 'machined', [0, 0.004, s * 0.02725]); }
    rk(lathe([[0.0081, -0.0105], [0.0125, -0.0105], [0.0125, 0.0105], [0.0081, 0.0105]], 30), 'steel', [0, L, 0]);
    A.rods.push({ g, cx, ph: PH[i] });
  });

  // ════════ PISTONES ════════ (58 mm de alto; la falda va recortada a los lados del pasador para librar el contrapeso)
  const pistC = carrier('pistones');
  const pr = BORE_R - 0.0004, y0 = CH - 0.0465;
  const crown = lathe([[0.0005, CH], [pr - 0.0008, CH], [pr, CH - 0.0008], [pr, y0], [pr - 0.0035, y0], [pr - 0.0035, CH - 0.021], [pr - 0.0075, CH - 0.0175], [pr - 0.0085, CH - 0.008], [0.0005, CH - 0.0065]], 36).rotateZ(Math.PI / 2);
  const skirt = (s, q, h, d) => { const n = 12, out = [], inn = []; for (let k = 0; k <= n; k++) { const a = -q + 2 * q * k / n; out.push([Math.sin(a) * pr, s * Math.cos(a) * pr]); inn.push([Math.sin(a) * (pr - 0.003), s * Math.cos(a) * (pr - 0.003)]); }
    const sh = poly([...out, ...inn.reverse()]), g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }); return g.rotateX(Math.PI / 2).translate(0, y0 + 0.0003 - h, 0); };
  CYL_X.forEach((cx, i) => {
    const g = new THREE.Group(); pistC.add(g);
    const pk = (geo, kind, p, o = {}) => add('pistones', geo, kind, { parent: g, p, ex: null, ...o });
    pk(crown, 'alu'); for (const s of [1, -1]) { pk(skirt(s, 0.80, 0, 0.0030), 'alu'); pk(skirt(s, 0.38, 0.0030, 0.0088), 'alu'); }
    for (const s of [1, -1]) pk(cylX(0.0125, 0.0165, 20), 'alu', [s * 0.0202, 0, 0]);                  // bujes del pasador
    [[0.0057, 0.0015], [0.0097, 0.0015], [0.0158, 0.0028]].forEach(([d, h], k) => pk(new THREE.CylinderGeometry(BORE_R - 0.0001, BORE_R - 0.0001, h, 36, 1, true), k === 2 ? 'steel' : 'dark', [0, CH - d, 0], { double: true }));
    pk(cylX(0.008, 0.054, 18), 'chrome', [0, 0, 0]);
    A.pistons.push({ g, cx, ph: PH[i], i });
    const gm = new THREE.MeshBasicMaterial({ color: PHASES[0].color, transparent: true, opacity: 0.4, depthWrite: false });
    ctx.clipAll && ctx.clipAll(gm);
    const gas = new THREE.Mesh(new THREE.CylinderGeometry(BORE_R - 0.0008, BORE_R - 0.0008, 1, 28), gm);
    gas.position.x = cx; gas.visible = false; parent.add(gas); A.gas.push(gas);
    const dome = new THREE.Mesh(new THREE.LatheGeometry(Array.from({ length: 9 }, (_, k) => new THREE.Vector2(0.0316 * Math.cos(k / 8 * Math.PI / 2), 0.0111 * Math.sin(k / 8 * Math.PI / 2))), 28), gm); dome.position.y = 0.5; gas.add(dome); gas.userData.dome = dome;      // y la cámara, arriba
  });

  // ════════ CULATA ════════ (en head3d.js)
  buildHead({ P, sect, mix, holes, poly, hull, discX, lathe, cylX, cylY, cylZ, rbox, tube, MAINS, HEAD_TOP, CAM_Y, RK_Z, VX, VTILT, SH });
  { // empaquetadura: 332 × 142 mm en las orejas de los pernos y 111 en la cintura, con sus cuatro agujeros de Ø68
    const s = new THREE.Shape(), xa = X1(50), xb = X1(-282), W = x => 0.0555 + 0.0155 * Math.max(0, Math.cos((x - MAINS[0][0]) / 0.0773 * Math.PI * 2)) ** 1.5, n = 60;
    const up = [], dn = []; for (let k = 0; k <= n; k++) { const x = xa + (xb - xa) * k / n; up.push([W(x), x]); dn.push([-W(x), x]); }
    [...up, ...dn.reverse()].forEach(([z, x], i) => (i ? s.lineTo(z, x) : s.moveTo(z, x))); s.closePath();
    holes(s, ...CYL_X.map(cx => [0, cx, 0.034]), ...MAINS.flatMap(([x]) => [[0.043, x, 0.0055], [-0.043, x, 0.0055]]));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.0015, bevelEnabled: false, curveSegments: 14 });       // contorno en planta [z, x]
    g.applyMatrix4(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(1, 0, 0), V(0, 1, 0))).translate(0, DECK + 0.0001, 0);
    P('junta_culata', g, 'copper', SH); }

  // ════════ TAPA DE VÁLVULAS, GRAPA DE LOS CABLES Y GANCHO (en cover3d.js) ════════
  buildCover({ P, X1, sect, cylY, cylZ, rbox, SH });

  // ════════ ÁRBOL DE LEVAS ════════ (449 mm; cinco apoyos de Ø44 × 16 y levas de 18,5)
  const camC = carrier('arbol_levas');
  const cam = new THREE.Group(); cam.position.set(0, CAM_Y, 0); camC.add(cam); A.cam = cam;
  const cm = (geo, kind, p, r) => add('arbol_levas', geo, kind, { parent: cam, p, r, ex: null });
  cm(cylX(0.0118, 0.350, 20), 'steel', [X1(-115), 0, 0]);
  cm(cylX(0.0133, 0.055, 20), 'machined', [X1(87.5), 0, 0]);
  MAINS.forEach(([x]) => cm(cylX(0.0218, 0.0162, 32), 'chrome', [x, 0, 0]));
  const lobeG = discX(camShape(), 0.0185, 6), D2R = Math.PI / 180;
  CYL_X.forEach((cx, i) => {
    cm(lobeG, 'chrome', [cx + LX(1), 0, 0], [-DIR * (110 + FIRE_OFF[i]) / 2 * D2R - CPAD, 0, 0]);
    cm(lobeG, 'chrome', [cx + LX(-1), 0, 0], [-DIR * (610 + FIRE_OFF[i]) / 2 * D2R + CPAD, 0, 0]);
  });
  cm(cylX(0.0115, 0.048, 18), 'machined', [X1(-311), 0, 0]);
  { const s = poly([[-0.0250, 0.0290], [0.0250, 0.0290], [0.0250, 0.0020], [0.0190, -0.0050], [0.0124, -0.0050], ...Array.from({ length: 13 }, (_, k) => [0.0124 * Math.cos(k / 12 * Math.PI), 0.0124 * Math.sin(k / 12 * Math.PI)]), [-0.0124, -0.0050], [-0.0190, -0.0050], [-0.0250, 0.0020]]);      // placa que lo fija a lo largo, con sus dos tornillos (7.3)
    add('arbol_levas', discX(s, 0.0026), 'plated', { parent: camC, p: [X1(-278.9), CAM_Y, 0], ex: null }); for (const z of [-0.0170, 0.0170]) add('arbol_levas', cylX(0.0050, 0.0016, 18), 'chrome', { parent: camC, p: [X1(-280.4), CAM_Y + 0.0190, z], ex: null }); }

  // ════════ VÁLVULAS, RESORTES Y BALANCINES ════════
  { const valC = carrier('valvulas'), rockC = carrier('balancines');
    for (const s of [1, -1]) add('balancines', cylX(0.0075, 0.328, 16), 'steel', { parent: rockC, p: [X1(-117), RK_Y, s * RK_Z], ex: null });
    const sg = helix(0.012, SPR_H, 6.5, 0.00195).translate(0, SPR_H / 2, 0);
    CYL_X.forEach((cx, i) => {
      for (const zs of [1, -1]) {
        const xv = cx + VX(zs), xr = cx + (VX(zs) + LX(zs)) / 2;
        // válvula: cabeza de Ø33 con asiento a 45° y vástago de Ø7
        const fr = new THREE.Group(); fr.position.set(xv, DECK + 0.0079, zs * 0.0168); fr.rotation.x = zs * VTILT; valC.add(fr);
        const vm = new THREE.Group(); fr.add(vm);
        const vk = (geo, kind, p, g = vm) => add('valvulas', geo, kind, { parent: g, p, ex: null });
        const hr = zs > 0 ? 1 : 0.95;                                         // la de escape es un poco más chica (dibujos de la culata)
        vk(cylY(0.0165 * hr, 0.0012, 28), 'chrome', [0, 0.0006, 0]);
        vk(cylY(0.0165 * hr, 0.0030, 28, 0.0132 * hr), 'chrome', [0, 0.0027, 0]);
        vk(cylY(0.0132 * hr, 0.0100, 24, 0.0042), 'chrome', [0, 0.0092, 0]);
        vk(cylY(0.0035, VLEN - 0.013, 10), 'chrome', [0, 0.013 + (VLEN - 0.013) / 2, 0]);
        vk(cylY(0.014, 0.0028, 22), 'steel', [0, VLEN - 0.0066, 0]);
        vk(cylY(0.0055, 0.0048, 12, 0.0045), 'dark', [0, VLEN - 0.0035, 0]);
        vk(cylY(0.006, 0.040, 14), 'brass', [0, 0.0445, 0], fr);                                        // guía
        const spring = vk(sg, 'spring', [0, VLEN - 0.008 - SPR_H, 0], fr); spring.userData.dyn = true;
        vk(lathe([[0.0064, 0], [0.0150, 0], [0.0150, 0.0013], [0.0064, 0.0013]], 26).rotateZ(Math.PI / 2), 'steel', [0, VLEN - 0.0113 - SPR_H, 0], fr); vk(cylY(0.0064, 0.0075, 18, 0.0050), 'rubber', [0, 0.0677, 0], fr);      // asiento del resorte (7.16) y retén de la guía (7.17)
        A.valves.push({ vm, spring, i, zs });
        // balancín: brazo de 36 mm a la válvula, con su tornillo de regulación, y zapata sobre la leva
        const rg = new THREE.Group(); rg.position.set(xr, RK_Y, zs * RK_Z); rockC.add(rg);
        const rk = (geo, kind, p, r) => add('balancines', geo, kind, { parent: rg, p, r, ex: null });
        const ox = xv - xr, lx = cx + LX(zs) - xr;
        rk(cylX(0.0117, 0.019, 20), 'cast', [0, 0, 0]); rk(cylX(0.0104, 0.0112, 20), 'cast', [-zs * 0.0151, 0, 0]);
        add('balancines', helix(0.0094, 0.0290, 6, 0.00085).rotateZ(Math.PI / 2), 'plated', { parent: rockC, p: [xr + zs * 0.0246, RK_Y, zs * RK_Z], ex: null });      // resorte (7.8)
        const ar = (y1, z1, w, h, x) => { const len = Math.hypot(y1, z1); rk(rbox(w, h, len, 0.002), 'cast', [x, y1 / 2, zs * z1 / 2], [-zs * Math.atan2(y1, z1), 0, 0]); };
        ar(-0.0018, 0.0345, 0.0085, 0.0105, ox * 0.6);
        rk(cylY(0.0068, 0.013, 16), 'cast', [ox, -0.0025, zs * 0.0373], [zs * VTILT, 0, 0]);             // ojo del tornillo
        rk(cylY(0.003, 0.024, 8), 'chrome', [ox, 0.0013, zs * 0.0386], [zs * VTILT, 0, 0]);
        rk(cylY(0.0062, 0.0045, 6), 'dark', [ox, 0.0065, zs * 0.0404], [zs * VTILT, 0, 0]);
        ar(-0.0195, -0.0165, 0.010, 0.0085, lx * 0.5);
        rk(rbox(0.0165, 0.0045, 0.0125, 0.0018), 'chrome', [lx, -0.0216, -zs * 0.0203], [-zs * CPAD, 0, 0]);     // zapata
        A.rockers.push({ rg, i, zs });
      }
    }); }

  // ════════ DISTRIBUCIÓN (correa dentada de 88 dientes: piñones de 20 y 40) ════════
  const distC = carrier('distribucion');
  const crankSp = new THREE.Group(); crankSp.position.set(XB, 0, 0); distC.add(crankSp); A.spin.push({ g: crankSp, k: 1 });
  const camSp = new THREE.Group(); camSp.position.set(XB, CAM_Y, 0); distC.add(camSp); A.spin.push({ g: camSp, k: 0.5 });
  const RSP = TBELT.crank, RCS = TBELT.cam;
  add('distribucion', discX(gearShape(RSP, 20, 0.0027, 0.0135), 0.022), 'steel', { parent: crankSp, ex: null });
  for (const s of [1, -1]) add('distribucion', cylX(0.0335, 0.0014, 36), 'steel', { parent: crankSp, ex: null, p: [s * 0.0117, 0, 0] });      // guías de la correa
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; add('distribucion', cylX(0.0028, 0.0006, 10), 'dark', { parent: crankSp, ex: null, p: [0.0126, Math.cos(a) * 0.0235, Math.sin(a) * 0.0235] }); }
  { const w = gearShape(RCS, 40, 0.0027, 0.0075);                                                                                                   // piñón del árbol, con sus cuatro ventanas (foto 3-13)
    for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2, h = new THREE.Path(); h.absarc(0, 0, 0.0445, a - 0.36, a + 0.36, false); h.absarc(0, 0, 0.0245, a + 0.36, a - 0.36, true); h.closePath(); w.holes.push(h); }
    add('distribucion', discX(w, 0.0215, 10), 'alu', { parent: camSp, ex: null }); }
  add('distribucion', cylX(0.0175, 0.026, 28), 'alu', { parent: camSp, ex: null });
  add('distribucion', cylX(0.0095, 0.012, 6), 'chrome', { parent: camSp, ex: null, p: [0.018, 0, 0] });
  // marca del piñón: arriba cuando el cilindro 1 está en PMS de compresión
  add('distribucion', rbox(0.0235, 0.008, 0.005, 0.002), 'red', { parent: camSp, ex: null, p: [0.0004, Math.cos(-DIR * Math.PI) * 0.0525, Math.sin(-DIR * Math.PI) * 0.0525] });
  add('distribucion', rbox(0.006, 0.008, 0.006, 0.002), 'white', { parent: distC, ex: null, p: [X1(90) - 0.0028, CAM_Y + 0.069, 0] });
  const TB = TBELT.th, RT = TBELT.tens, belt = timingLoop();
  add('distribucion', bandGeo(belt, XB, 0.019, TB), 'rubber', { parent: distC, ex: null, double: true });
  { const N = 88, tg = new THREE.BoxGeometry(0.019, 0.0024, 0.0046), mat = ctx.makeMat('distribucion', 'rubber');
    const inst = new THREE.InstancedMesh(tg, mat, N); inst.position.set(0, 0, 0);
    ctx.regMesh(inst, 'distribucion', distC); A.teeth = { inst, N, belt, r: RSP }; }
  // tensor: empuja el lomo de la correa desde el lado de admisión; gira en su plancha, que se fija con un perno en su ranura
  const tens = group('tensor', parent, [0, 0, 0], ex('tensor')), tk = (geo, kind, p, r) => add('tensor', geo, kind, { parent: tens, p, r, ex: null });
  tk(lathe([[0.009, -0.010], [RT, -0.010], [RT, 0.010], [0.019, 0.0105], [0.0175, 0.006], [0.0125, 0.006], [0.0115, 0.0105], [0.009, 0.0105]], 36), 'brushed', [XB, ...TENS]);
  tk(cylX(0.0085, 0.024, 6), 'chrome', [XB + 0.003, ...TENS]);
  tk(discX(poly([[0.008, 0.183], [0.034, 0.176], [0.079, 0.150], [0.084, 0.139], [0.074, 0.129], [0.048, 0.134], [0.012, 0.149], [0.004, 0.165]]), 0.004), 'steel', [X1(88), 0, 0]);
  tk(cylX(0.0075, 0.012, 6), 'chrome', [X1(94), 0.140, 0.073]);
  tk(helix(0.0042, 0.040, 8, 0.0008), 'steel', [X1(93), 0.112, 0.066]);
  // tapa de afuera, negra (en la vista Motor, translúcida, para ver la correa), y chapa de adentro
  const CV = [[0, 0.331], [0.045, 0.318], [0.067, 0.287], [0.0735, 0.250], [0.073, 0.207], [0.080, 0.188], [0.098, 0.165], [0.104, 0.140], [0.103, 0.118], [0.084, 0.040], [0.077, 0.002], [0.055, -0.028], [0.022, -0.045], [0, -0.048], [-0.022, -0.045], [-0.055, -0.028],
    [-0.073, 0.005], [-0.082, 0.050], [-0.079, 0.100], [-0.088, 0.150], [-0.089, 0.205], [-0.077, 0.262], [-0.052, 0.312]];
  const rnd = new THREE.SplineCurve([...CV, CV[0]].map(p => new THREE.Vector2(...p))).getPoints(110).slice(0, -1).map(p => [p.x, p.y]);
  P('distribucion', extrudeX(poly(rnd), X1(123), X1(85), 0.003, 6), 'tapaN', { opIn: { eng: 0.3 }, ...SH, ex: ex('tapa_dist') });
  P('distribucion', lathe([[0.052, X1(122)], [0.050, X1(133)], [0.044, X1(139)], [0.0005, X1(139)]], 40), 'tapaN', { p: [0, CAM_Y, 0], opIn: { eng: 0.3 }, ...SH, ex: ex('tapa_dist') });   // bulto sobre el perno del árbol
  P('distribucion', extrudeX(holes(poly(rnd), [0, 0, 0.030], [0, CAM_Y, 0.030], [PUMP[1], PUMP[0], 0.0225]), X1(83.5), X1(81.5), 0.0004, 14), 'dark', SH);

  // ════════ CORREA EN V, BOMBA DE AGUA, VENTILADOR, ALTERNADOR ════════
  const accC = carrier('correa_acc');
  const pul = new THREE.Group(); pul.position.set(XP, 0, 0); accC.add(pul); A.spin.push({ g: pul, k: 1 });
  add('correa_acc', vPulley(0.0555, 0.0465, 0.0165, 0.036), 'dark', { parent: pul, ex: null });
  add('correa_acc', lathe([[0.012, -0.006], [0.028, -0.006], [0.038, 0.001], [0.038, 0.004], [0.027, -0.0025], [0.012, -0.0025]], 36), 'dark', { parent: pul, ex: null, double: true });
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; add('correa_acc', cylX(0.0045, 0.006, 6), 'chrome', { parent: pul, ex: null, p: [0.000, Math.cos(a) * 0.0225, Math.sin(a) * 0.0225] }); }
  add('correa_acc', cylX(0.0110, 0.0135, 6), 'chrome', { parent: pul, ex: null, p: [0.0035, 0, 0] });
  add('correa_acc', rbox(0.017, 0.004, 0.004, 0.001), 'white', { parent: pul, ex: null, p: [0, 0.0545, 0] });
  const vb = { y0: 0.005 };   // la correa trabaja en el radio efectivo (motor.js); su base va 5 mm más adentro
  const vbelt = beltPath([{ y: 0, z: 0, r: PULLEY.crank - vb.y0, s: 1 }, { y: PUMP[0], z: PUMP[1], r: PULLEY.pump - vb.y0, s: 1 }, { y: ALT[0], z: ALT[1], r: PULLEY.alt - vb.y0, s: 1 }]);
  add('correa_acc', bandGeo(vbelt, XP, 0.0062, 0.0075, 0.0098), 'rubber', { parent: accC, ex: null, double: true });

  // Bomba de agua (manual secc. 6): centrífuga, con rodamiento sellado; no se desarma. Va apernada al frente del block
  // detrás de la correa de distribución (para cambiarla hay que sacar esa correa) y su cuello de Ø42 cruza la tapa hasta la polea.
  // Cuerpo hueco: en la vista Refrigeración con corte queda transparente y deja ver el rotor.
  { const [py, pz] = PUMP, W = (geo, kind, p, o = {}) => P('bomba_agua', geo, kind, { p: [p[0], py + p[1], pz + p[2]], ...o });
    W(new THREE.CylinderGeometry(0.0375, 0.0375, 0.019, 34, 1, true).rotateZ(-Math.PI / 2), 'alu', [0.0095, 0, 0], { double: true, cut: 'xray' });
    W(lathe([[0.0375, 0.019], [0.0375, 0.022], [0.0215, 0.029], [0.0205, 0.029], [0.0205, 0.019]], 34), 'alu', [0, 0, 0], { cut: 'xray' });
    W(discX(holes(poly([[-0.030, 0.052], [0.006, 0.064], [0.036, 0.040], [0.048, 0.010], [0.046, -0.026], [0.018, -0.050], [-0.022, -0.048], [-0.046, -0.022], [-0.048, 0.020]]), [0, 0, 0.0365]), 0.006, 14), 'alu', [0.0032, 0, 0], { cut: 'xray' });   // pestaña contra el block
    W(cylX(0.0210, X1(146) - 0.029, 28), 'machined', [(X1(146) + 0.029) / 2, 0, 0]);                                                     // cuello del rodamiento
    W(cylX(0.0022, 0.004, 8), 'dark', [0.0345, -0.0205, 0]);                                                                            // agujero de alivio (gotea si el sello falla)
    for (const [dy, dz] of [[0.052, -0.019], [0.050, 0.012], [0.006, 0.041], [-0.038, 0.024], [-0.036, -0.025], [0.002, -0.041]]) W(cylX(0.0052, 0.007, 6), 'steel', [0.0095, dy, dz]); }
  const wp = group('bomba_agua', parent, [XP, ...PUMP], ex('bomba_agua')); const wpS = new THREE.Group(); wp.add(wpS); A.spin.push({ g: wpS, k: PULLEY.crank / PULLEY.pump }); A.pump = wpS;
  const wk = (geo, kind, p = [0, 0, 0], o = {}) => add('bomba_agua', geo, kind, { parent: wpS, ex: null, p, ...o });
  wk(vPulley(0.0615, 0.0525, 0.0165, 0.049), 'dark');
  wk(lathe([[0.0065, 0.0125], [0.034, 0.0125], [0.050, 0.0045], [0.050, 0.0075], [0.035, 0.0155], [0.0065, 0.0155]], 36), 'dark', [0, 0, 0], { double: true });
  wk(cylX(0.0265, 0.004, 28), 'machined', [0.0175, 0, 0]);                                             // cubo de Ø53
  wk(cylX(0.006, 0.100, 14), 'steel', [-0.030, 0, 0]);
  wk(cylX(0.0125, 0.011, 18), 'machined', [-0.0655, 0, 0]);                                           // sello
  { // rotor de Ø60: 6 álabes curvos sobre un disco, girando dentro del cuerpo
    wk(cylX(0.030, 0.003, 30), 'cast', [-0.0715, 0, 0]);
    const vs = new THREE.Shape(); vs.moveTo(0.008, -0.002); vs.quadraticCurveTo(0.018, 0.006, 0.029, 0.0); vs.lineTo(0.029, 0.004); vs.quadraticCurveTo(0.018, 0.011, 0.008, 0.003); vs.closePath();
    const vg = new THREE.ExtrudeGeometry(vs, { depth: 0.012, bevelEnabled: false, curveSegments: 8 }); vg.rotateY(-Math.PI / 2); vg.translate(-0.0725, 0, 0);
    for (let k = 0; k < 6; k++) { const m = wk(vg.clone(), 'cast'); m.rotation.x = k / 6 * Math.PI * 2; }
  }
  // Ventilador de Ø280 (lámina 24 y foto 3-11 del manual): seis aspas parejas de 41 mm de fondo en un buje de Ø95, hueco por delante y con
  // nervios; va apernado con cuatro pernos largos a la polea de la bomba, con un separador de cuatro lóbulos entremedio
  const XF = X1(176);                                                                             // tres fotos de este furgón (± 3 mm)
  const fanG = group('ventilador', parent, [XF, ...PUMP], ex('ventilador')); const fanS = new THREE.Group(); fanG.add(fanS); A.spin.push({ g: fanS, k: PULLEY.crank / PULLEY.pump }); A.fan = fanS;
  const fk = (geo, kind, p = [0, 0, 0], o = {}) => add('ventilador', geo, kind, { parent: fanS, ex: null, p, ...o });
  fk(lathe([[0.0440, -0.0140], [0.0470, -0.0140], [0.0478, -0.0128], [0.0478, 0.0218], [0.0470, 0.0230], [0.0452, 0.0230], [0.0446, 0.0222], [0.0438, 0.0036], [0.0280, 0.0036], [0.0272, 0.0052], [0.0092, 0.0052], [0.0092, -0.0015], [0.0432, -0.0015]], 48), 'ivory', [0, 0, 0], { double: true });
  for (let k = 0; k < 12; k++) { const a = (k + 0.5) / 12 * Math.PI * 2, g = new THREE.ExtrudeGeometry(poly([[0.0270, 0.0030], [0.0270, 0.0068], [0.0400, 0.0190], [0.0448, 0.0200], [0.0448, 0.0030]]), { depth: 0.0018, bevelEnabled: false }).translate(0, 0, -0.0009);   // nervio: [radio, x]
    g.applyMatrix4(new THREE.Matrix4().makeBasis(V(0, 1, 0), V(1, 0, 0), V(0, 0, -1))); fk(g, 'ivory', [0, 0, 0], { r: [a, 0, 0] }); }
  { const lob = [], R0 = 0.0178, R1 = 0.0210, r = 0.0088; for (let k = 0; k < 96; k++) { const t = k / 96 * Math.PI * 2; let q = R0; for (let j = 0; j < 4; j++) { const d = t - (j / 4 * Math.PI * 2 + 0.6), u = R1 * Math.cos(d), v = R1 * Math.sin(d); if (u > 0 && Math.abs(v) < r) q = Math.max(q, u + Math.sqrt(r * r - v * v)); } lob.push([q * Math.sin(t), q * Math.cos(t)]); }
    const x1 = X1(151.5) - XF; fk(discX(holes(poly(lob), [0, 0, 0.0100]), -0.0015 - x1, 14), 'alu', [(x1 - 0.0015) / 2, 0, 0]); }                                                                     // separador (24.9)
  for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.6, y = Math.cos(a) * 0.021, z = Math.sin(a) * 0.021; fk(cylX(0.0086, 0.0012, 20), 'steel', [0.0058, y, z]); fk(cylX(0.0062, 0.0058, 6), 'chrome', [0.0092, y, z]); }
  { // aspa: su canto de adelante va del lado del radiador y barre el aire hacia el motor. Cuerdas y anchos de la foto 3-11
    const rs = [0.0468, 0.056, 0.070, 0.088, 0.106, 0.122, 0.1335, 0.1385, 0.140], cw = [0.0550, 0.0535, 0.0545, 0.0575, 0.0615, 0.0650, 0.0665, 0.0630, 0.0540], be = [0.76, 0.74, 0.70, 0.66, 0.62, 0.58, 0.55, 0.55, 0.55], tk2 = 0.00125;
    const bl = smooth(loft(rs.map((r, i) => { const s = Math.sin(be[i]), c = Math.cos(be[i]), h = cw[i] / 2, pt = (u, w) => [u * s + w * c, r, -u * c + w * s]; return [pt(h, 0), pt(h * 0.5, tk2 + 0.0012), pt(0, tk2 + 0.0016), pt(-h * 0.5, tk2 + 0.0012), pt(-h, 0), pt(-h * 0.5, -tk2 + 0.0012), pt(0, -tk2 + 0.0016), pt(h * 0.5, -tk2 + 0.0012)]; })), 0.7);
    for (let d = 0; d < 6; d++) { const g = new THREE.Group(); g.rotation.x = d * Math.PI / 3; fanS.add(g); add('ventilador', bl, 'ivory', { parent: g, ex: null, double: true, p: [0.002, 0, 0] }); } }

  // Alternador (lámina 40 del catálogo; lugar, tamaño y soportes, tres fotos de este furgón, ± 4 mm): lleva los dos ventiladores adentro, pegados al
  // rotor, y respira por ventanas en las caras y los costados. Pivota abajo en un soporte del block y se tensa por arriba en una platina con ranura
  const altC = carrier('alternador'), XR = XP - 0.1225, KA = 0.93, ak = (geo, kind, p = [0, 0, 0], o = {}) => add('alternador', geo, kind, { parent: altC, ex: null, p: [p[0], ALT[0] + p[1], ALT[1] + p[2]], ...o });
  const inA = (dz, dy) => { const [z, y] = w2e([dz, dy]); return [y, z]; };       // desvíos medidos con el motor montado
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), DB = { double: true };
  { const hk = (geo, kind, p = [0, 0, 0], o = {}) => ak(geo.scale(1, KA, KA), kind === 'alu' ? 'cast' : kind === 'chrome' ? 'plated' : kind, [p[0], p[1] * KA, p[2] * KA], o);               // KA: el dibujo del manual es de uno de Ø115; este mide unos 107
    const RO = 0.0575, RI = 0.0540, ring = (x0, x1, r0 = RI, r1 = RO) => lathe([[r0, XR + x0], [r1 - 0.0010, XR + x0], [r1, XR + x0 + 0.0010], [r1, XR + x1 - 0.0010], [r1 - 0.0010, XR + x1], [r0, XR + x1]], 48);
    // tapa de adelante: nariz con el rodamiento, ocho rayos, corona con ventanas al costado
    hk(ring(0.0775, 0.0825), 'alu'); hk(lathe([[0.0455, XR + 0.0990], [RO, XR + 0.0960], [RO, XR + 0.0990], [0.0550, XR + 0.1035], [0.0480, XR + 0.1055], [0.0455, XR + 0.1050]], 48), 'alu');
    hk(lathe([[0.0090, XR + 0.0920], [0.0240, XR + 0.0920], [0.0240, XR + 0.1060], [0.0205, XR + 0.1105], [0.0190, XR + 0.1115], [0.0090, XR + 0.1115]], 40), 'alu');
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; hk(box(0.0170, 0.0036, 0.0052), 'alu', [XR + 0.0895, Math.cos(a) * 0.0556, Math.sin(a) * 0.0556], { r: [a, 0, 0] }); }
    for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2; hk(box(0.0050, 0.0250, 0.0085), 'alu', [XR + 0.1010, Math.cos(a) * 0.0345, Math.sin(a) * 0.0345], { r: [a, 0, 0] }); for (const d of [-0.115, 0.115]) hk(box(0.0032, 0.0230, 0.0022), 'alu', [XR + 0.1012, Math.cos(a + d) * 0.0345, Math.sin(a + d) * 0.0345], { r: [a + d, 0, 0] }); }
    // núcleo del estator, a la vista entre las dos tapas, y las cabezas de su bobinado
    hk(lathe([[0.0490, XR + 0.0540], [0.0582, XR + 0.0540], [0.0586, XR + 0.0545], [0.0586, XR + 0.0775], [0.0582, XR + 0.0780], [0.0490, XR + 0.0780]], 48), 'lamin'); for (const x of [0.0582, 0.0624, 0.0666, 0.0708, 0.0750]) hk(lathe([[0.0580, XR + x], [0.0590, XR + x], [0.0590, XR + x + 0.0008], [0.0580, XR + x + 0.0008]], 48), 'lamin');
    for (const x of [0.0490, 0.0830]) hk(new THREE.TorusGeometry(0.0490, 0.0042, 10, 44).rotateY(Math.PI / 2), 'copper', [XR + x, 0, 0]);
    // tapa de atrás, con el regulador y el rectificador adentro
    hk(ring(0.0495, 0.0545), 'alu'); hk(ring(0.0200, 0.0330), 'alu'); hk(lathe([[0.0530, XR + 0.0200], [RO, XR + 0.0200], [0.0560, XR + 0.0070], [0.0500, XR + 0.0020], [0.0460, XR], [0.0440, XR], [0.0440, XR + 0.0035], [0.0480, XR + 0.0050], [0.0530, XR + 0.0095]], 48), 'alu');
    hk(lathe([[0.0005, XR], [0.0170, XR], [0.0190, XR + 0.0020], [0.0190, XR + 0.0150], [0.0005, XR + 0.0150]], 32), 'alu');
    for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; hk(box(0.0175, 0.0036, 0.0052), 'alu', [XR + 0.0413, Math.cos(a) * 0.0556, Math.sin(a) * 0.0556], { r: [a, 0, 0] }); }
    for (let k = 0; k < 10; k++) { const a = (k + 0.5) / 10 * Math.PI * 2; hk(box(0.0038, 0.0270, 0.0075), 'alu', [XR + 0.0019, Math.cos(a) * 0.0315, Math.sin(a) * 0.0315], { r: [a, 0, 0] }); }
    hk(lathe([[0.0195, XR + 0.0060], [0.0500, XR + 0.0060], [0.0500, XR + 0.0160], [0.0195, XR + 0.0160]], 36), 'plastic');
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.5; hk(cylX(0.0030, 0.0520, 10), 'chrome', [XR + 0.0660, Math.cos(a) * 0.0612, Math.sin(a) * 0.0612]); for (const x of [0.0450, 0.0895]) hk(cylX(0.0060, 0.0100, 14), 'alu', [XR + x, Math.cos(a) * 0.0602, Math.sin(a) * 0.0602]); hk(cylX(0.0050, 0.0040, 6), 'chrome', [XR + 0.0380, Math.cos(a) * 0.0612, Math.sin(a) * 0.0612]); } }
  { const up = inA(-0.0230, 0.0740), dn = inA(0.0025, -0.0797), pv = [ALT[0] + dn[0], ALT[1] + dn[1]], B = (geo, kind, p, o = {}) => P('alternador', geo, kind, { p: [XP + p[0], p[1], p[2]], ...o });
    const ear = (to, x, w) => { const len = Math.hypot(...to), m = ak(rbox(w, len - 0.040, 0.021, 0.004), 'cast', [x, to[0] * 0.70, to[1] * 0.70]); m.rotation.x = Math.atan2(to[1], to[0]); ak(cylX(0.0112, w, 24), 'cast', [x, ...to]); };
    ear(up, XP - 0.0290, 0.0150); ear(dn, XP - 0.1206, 0.0135); ear(dn, XP - 0.0375, 0.0132); ak(cylX(0.0052, 0.0006, 18), 'dark', [XP - 0.0213, ...up]);
    // dos pernos de pivote, uno en cada oreja; el de atrás con su buje
    for (const [x, l, h] of [[-0.1130, 0.0340, -0.1310], [-0.0440, 0.0320, -0.0272]]) { ak(cylX(0.0040, l, 12), 'plated', [XP + x, ...dn]); ak(cylX(0.0098, 0.0014, 22), 'plated', [XP + h + (h < -0.1 ? 0.0030 : -0.0030), ...dn]); ak(cylX(0.0068, 0.0058, 6), 'plated', [XP + h, ...dn]); }
    ak(cylX(0.0068, 0.0055, 6), 'plated', [XP - 0.0985, ...dn]);
    // soporte de abajo: una caja apernada al costado del block, con la cara de afuera plana, un perno grande con golilla y un apoyo para cada oreja
    B(rbox(0.0755, 0.0505, 0.0042, 0.0015), 'cast', [-0.0816, -0.0248, 0.1269]); B(rbox(0.0755, 0.0740, 0.0060, 0.0015), 'cast', [-0.0816, -0.0100, 0.0960]); for (const x of [-0.1172, -0.0459]) B(rbox(0.0042, 0.0505, 0.0340, 0.0012), 'cast', [x, -0.0248, 0.1110]); B(rbox(0.0755, 0.0042, 0.0330, 0.0012), 'cast', [-0.0816, -0.0478, 0.1105]);
    for (const [x, w] of [[-0.1080, 0.0116], [-0.0503, 0.0116]]) { B(rbox(w, 0.0200, 0.0230, 0.0020), 'cast', [x, pv[0], (pv[1] + 0.1250) / 2 - 0.0010]); B(cylX(0.0100, w, 24), 'cast', [x, ...pv]); }
    B(cylZ(0.0138, 0.0022, 28), 'plated', [-0.0972, -0.0402 + 0.0040, 0.1300]); B(cylZ(0.0094, 0.0075, 6), 'plated', [-0.0972, -0.0402 + 0.0040, 0.1345]); B(rbox(0.0060, 0.0100, 0.0016, 0.0005), 'cast', [-0.0700, -0.0200, 0.1294]);
    // platina de tensar: del costado de la culata, por detrás de la correa y de la oreja de arriba; su perno entra desde atrás
    const arc = [[0.0070, 0.0600], [-0.0080, 0.0680], [-0.0230, 0.0725], [-0.0452, 0.0700], [-0.0670, 0.0600], [-0.0902, 0.0430], [-0.1102, 0.0240], [-0.1272, 0.0059]].map(([a, b]) => { const [y, z] = inA(a, b); return [z + ALT[1], y + ALT[0]]; });
    const cv = new THREE.SplineCurve(arc.map(p => new THREE.Vector2(...p))).getPoints(34).map(p => [p.x, p.y]), nc = cv.length - 1;
    const nr = cv.map((p, i) => { const a = cv[Math.max(0, i - 1)], b = cv[Math.min(nc, i + 1)], d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d); return [-d[1] / L, d[0] / L]; }), offs = d => cv.map((p, i) => [p[0] + nr[i][0] * d, p[1] + nr[i][1] * d]), cap = (i, r, n = 10) => { const u = [nr[i][0], nr[i][1]], t = [nr[i][1], -nr[i][0]]; return Array.from({ length: n - 1 }, (_, k) => { const a = (k + 1) / n * Math.PI; return [cv[i][0] + r * (Math.cos(a) * u[0] - Math.sin(a) * t[0]), cv[i][1] + r * (Math.cos(a) * u[1] - Math.sin(a) * t[1])]; }); };
    const sh = poly([...offs(0.0105), ...offs(-0.0105).reverse(), ...cap(0, -0.0105).map(q => q)]), i0 = 2, i1 = 19, W = 0.0043; sh.holes.push(new THREE.Path([...offs(W).slice(i0, i1), ...offs(-W).slice(i0, i1).reverse()].map(q => new THREE.Vector2(...q)))); P('alternador', discX(sh, 0.0050), 'cast', { p: [XP - 0.0392, 0, 0] });
    ak(cylX(0.0095, 0.0016, 22), 'plated', [XP - 0.0425, ...up]); ak(cylX(0.0068, 0.0058, 6), 'plated', [XP - 0.0462, ...up]); ak(cylX(0.0040, 0.0260, 12), 'plated', [XP - 0.0340, ...up]); }
  ak(cylX(0.004, 0.012, 8), 'copper', [XR - 0.005, 0.0279, 0.0186]);                                       // borne B
  ak(rbox(0.012, 0.012, 0.022, 0.003), 'plastic', [XR - 0.004, 0.0316, -0.0093]);                          // conector del regulador
  const altP = new THREE.Group(); altP.position.set(XP, ...ALT); altC.add(altP); A.spin.push({ g: altP, k: PULLEY.crank / PULLEY.alt });
  const apk = (geo, kind, p = [0, 0, 0], o = {}) => add('alternador', geo, kind, { parent: altP, ex: null, p, ...o });
  for (const q of [1, -1]) apk(lathe([[0.0085, 0], [0.0178, 0], [0.0200, q * 0.0006], [0.0262, q * 0.0021], [0.0334, q * 0.0072], [0.0342, q * 0.0082], [0.0334, q * 0.0090], [0.0322, q * 0.0086], [0.0250, q * 0.0036], [0.0200, q * 0.0024], [0.0178, q * 0.0018], [0.0085, q * 0.0018]], 44), 'plated');       // polea de dos mitades de lata (40.2), de 65 mm efectivos
  apk(cylX(0.0128, 0.0125, 24), 'machined', [-0.0085, 0, 0]); apk(cylX(0.0145, 0.0018, 28), 'plated', [0.0028, 0, 0]); apk(cylX(0.0125, 0.0100, 6), 'plated', [0.0086, 0, 0]); apk(cylX(0.0060, 0.0200, 14), 'machined', [0.0060, 0, 0]);
  { const X = XR - XP, rk = (geo, kind, p = [0, 0, 0], o = {}) => apk(geo.scale(1, KA, KA), kind, [p[0], p[1] * KA, p[2] * KA], o); rk(cylX(0.0075, 0.1000, 16), 'machined', [X + 0.0620, 0, 0]);                                                         // rotor: garras de los polos, bobina y anillos
    for (const q of [1, -1]) { const c = X + 0.0660 + q * 0.0140; rk(cylX(0.0300, 0.0100, 30), 'steel', [c, 0, 0]);
      for (let k = 0; k < 6; k++) { const a = (k + (q > 0 ? 0 : 0.5)) / 6 * Math.PI * 2, g = new THREE.ExtrudeGeometry(poly([[-0.0110, 0], [0.0110, 0], [0.0045, 0.0350], [-0.0045, 0.0350]]), { depth: 0.0075, bevelEnabled: false }); g.applyMatrix4(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(-q, 0, 0), V(0, 1, 0))); g.translate(c + q * 0.0050, 0.0395, 0); rk(g, 'steel', [0, 0, 0], { r: [a, 0, 0], ...DB }); rk(box(0.0100, 0.0180, 0.0210), 'steel', [c, Math.cos(a) * 0.0370, Math.sin(a) * 0.0370], { r: [a, 0, 0] }); } }
    rk(cylX(0.0300, 0.0180, 30), 'copper', [X + 0.0660, 0, 0]); for (const x of [0.0230, 0.0300]) rk(cylX(0.0120, 0.0050, 24), 'copper', [X + x, 0, 0]);
    for (const [x, q] of [[0.0868, 1], [0.0452, -1]]) { rk(lathe([[0.0200, X + x], [0.0440, X + x], [0.0440, X + x + 0.0012], [0.0200, X + x + 0.0012]], 34), 'machined'); for (let k = 0; k < 11; k++) { const a = k / 11 * Math.PI * 2; rk(box(0.0090, 0.0150, 0.0012), 'machined', [X + x + q * 0.0045 + 0.0006, Math.cos(a) * 0.0365, Math.sin(a) * 0.0365], { r: [a + 0.5, 0, 0] }); } } }   // los dos ventiladores

  // ════════ VOLANTE Y MOTOR DE PARTIDA ════════
  const flyC = carrier('volante');
  const fly = new THREE.Group(); fly.position.set(X1(-322), 0, 0); flyC.add(fly); A.spin.push({ g: fly, k: 1 });   // origen en la cara donde apoya el disco
  const lk = (geo, kind, p = [0, 0, 0], o = {}) => add('volante', geo, kind, { parent: fly, ex: null, p, ...o });
  lk(lathe([[0.0085, 0.0195], [0.041, 0.0195], [0.060, 0.0125], [0.117, 0.0125], [0.121, 0.0195], [0.1265, 0.0195], [0.1265, -0.0015], [0.1225, -0.0015], [0.1225, -0.0095], [0.1075, -0.0095], [0.1075, 0], [0.066, 0], [0.062, 0.0075], [0.0085, 0.0075]], 56), 'steel');
  lk(discX(gearShape(0.1315, 110, 0.0035, 0.1255), 0.010), 'iron', [0.0145, 0, 0]);
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; lk(cylX(0.0068, 0.007, 6), 'chrome', [0.0045, Math.cos(a) * 0.0238, Math.sin(a) * 0.0238]); }
  for (let k = 0; k < 6; k++) { const a = (30 + 60 * k) * Math.PI / 180, y = Math.sin(a) * 0.110, z = Math.cos(a) * 0.110; lk(cylX(0.0084, 0.0006, 26), 'machined', [-0.0095, y, z]); lk(cylX(0.0040, 0.0008, 20), 'dark', [-0.0095, y, z]); }                                 // donde se aprieta la prensa
  for (let k = 0; k < 3; k++) { const a = (k - 1) * 0.06; lk(rbox(0.003, 0.011, 0.0022, 0.0005), 'white', [-0.0092, Math.cos(a) * 0.115, Math.sin(a) * 0.115], { r: [a, 0, 0] }); }
  // Motor de partida (corte 9-3): del lado del conductor, sobre el cigüeñal; la nariz entra a la campana y el cuerpo va hacia atrás
  const ST = [0.142, 0], XS = X1(-358), SOL = [0.0610, 0];                                                                   // eje, y plano de su pestaña en la campana
  const stC = carrier('partida'), sk = (geo, kind, p = [0, 0, 0], o = {}) => add('partida', geo, kind, { parent: stC, ex: null, p: [XS + p[0], ST[0] + p[1], ST[1] + p[2]], ...o });
  { const S = (r0, x0, r1, x1) => [r0, x0, r1, x1];
    sk(lathe([[0.0005, 0.0240], [0.0190, 0.0240], [0.0205, 0.0225], [0.0205, 0.0110], [0.0345, 0.0055], [0.0345, 0], [0.036, -0.002], [0.036, -0.033], [0.0005, -0.033]], 32), 'alu');   // carcasa: se angosta para dejar pasar la prensa del embrague
    // nariz: abierta hacia la corona; el piñón de 8 dientes espera detrás de ella y avanza al dar la partida
    { const arco = (r, x) => [...Array.from({ length: 19 }, (_, k) => [r, k]), ...Array.from({ length: 19 }, (_, k) => [r - 0.0032, 18 - k])].map(([q, k]) => { const a = (-5 + k * 190 / 18) * Math.PI / 180; return [x, q * Math.sin(a), q * Math.cos(a)]; });
      sk(smooth(loft([[0.0205, 0.0215], [0.0200, 0.0280], [0.0190, 0.0400], [0.0150, 0.0520], [0.0110, 0.0590], [0.0098, 0.0620]].map(([r, x]) => arco(r, x))), 0.6), 'alu', [0, 0, 0], { double: true }); }
    sk(lathe([[0.0005, 0.0740], [0.0086, 0.0740], [0.0095, 0.0730], [0.0095, 0.0600], [0.0005, 0.0600]], 26), 'alu'); sk(cylX(0.0052, 0.0380, 16), 'machined', [0.0430, 0, 0]);
    sk(discX(gearShape(0.0128, 8, 0.0050, 0.0052), 0.0165), 'steel', [0.0327, 0, 0]);
    sk(cylX(0.036, 0.062, 34), 'dark', [-0.064, 0, 0]);
    sk(lathe([[0.0005, -0.095], [0.0355, -0.095], [0.0355, -0.127], [0.033, -0.1295], [0.0115, -0.1295], [0.0115, -0.142], [0.0005, -0.144]], 32), 'alu');
    const [sy, sz] = SOL, K = (geo, kind, x, dy = 0, dz = 0) => sk(geo, kind, [x, sy + dy, sz + dz]);                    // solenoide: hacia afuera, atravesado a la línea de las orejas (foto de la hoja 9-6)
    K(cylX(0.0237, 0.043, 26), 'dark', -0.0545); K(cylX(0.0222, 0.034, 26, 0.0200), 'alu', -0.016); K(cylX(0.0205, 0.023, 24), 'plastic', -0.0875);
    K(cylX(0.0042, 0.014, 8), 'copper', -0.105, 0.011, 0.004); K(cylX(0.0068, 0.005, 6), 'brass', -0.103, 0.011, 0.004); K(cylX(0.0042, 0.012, 8), 'copper', -0.104, -0.010, -0.004);
    const m = sk(rbox(0.045, 0.034, 0.022, 0.006), 'alu', [-0.012, sy * 0.5, sz * 0.5]); m.rotation.x = Math.atan2(sz, sy);
    // pestaña en rombo, con una oreja en cada punta y, por delante, los calados con su nervio
    const OUT = strap([[0, 0, 0.0405], ...BELL.long.map(([y, z]) => [z, y - ST[0], BELL.boss])]), front = poly(OUT);
    for (const s of [1, -1]) for (const q of [[[0.0400, 0.0160], [0.0575, 0.0105], [0.0575, 0.0068], [0.0402, 0.0068]], [[0.0402, 0.0030], [0.0575, 0.0030], [0.0575, -0.0008], [0.0395, -0.0110]]]) front.holes.push(new THREE.Path(q.map(([z, y]) => new THREE.Vector2(s * z, y))));
    sk(discX(front, 0.0060, 10), 'alu', [-0.0030, 0, 0]); sk(discX(poly(OUT), 0.0050, 10), 'alu', [-0.0085, 0, 0]);
    for (const [y, z] of BELL.long) { const q = [y - ST[0], z]; sk(cylX(0.0102, 0.0018, 20), 'zinc', [-0.0119, ...q]); sk(cylX(0.0080, 0.0070, 6), 'zinc', [-0.0163, ...q]); sk(cylX(0.0049, 0.1040, 14), 'zinc', [0.0410, ...q]); }
    // brida del solenoide, con sus dos tornillos
    sk(discX(poly(strap([[sz, sy, 0.0248], [sz + 0.0290, sy - 0.0090, 0.0066], [sz - 0.0290, sy - 0.0090, 0.0066]])), 0.0060, 10), 'alu', [-0.0300, 0, 0]);
    for (const s of [1, -1]) sk(cylX(0.0052, 0.0050, 6), 'zinc', [-0.0245, sy - 0.0090, sz + s * 0.0290]); }

  // ════════ LUBRICACIÓN ════════
  const opC = carrier('bomba_aceite'), ok = (geo, kind, p = [0, 0, 0], o = {}) => add('bomba_aceite', geo, kind, { parent: opC, p, ex: null, ...o });
  ok(extrudeX(holes(poly([[-0.094, -0.0535], [0.094, -0.0535], [0.096, -0.030], [0.090, -0.006], [0.076, 0.010], [0.066, 0.030], [0.048, 0.044], [0.020, 0.052], [-0.012, 0.053], [-0.040, 0.044], [-0.058, 0.028], [-0.072, 0.008], [-0.088, -0.010], [-0.095, -0.032]]), [0, 0, 0.022]), 0.029, 0.0003, 0.002, 12), 'alu', [0, 0, 0], SH);
  ok(lathe([[0.0265, 0.028], [0.0265, 0.0335], [0.0178, 0.0335], [0.0178, 0.028]], 30), 'rubber');                                          // retén de adelante
  { const rIn = new THREE.Group(); rIn.position.set(X1(61.5), 0, 0); opC.add(rIn); A.spin.push({ g: rIn, k: 1 });
    add('bomba_aceite', discX(gearShape(0.0275, 9, 0.0055, 0.0172), 0.009, 6), 'chrome', { parent: rIn, ex: null });
    const rOut = new THREE.Group(); rOut.position.set(X1(61.5), -0.004, 0); opC.add(rOut); A.spin.push({ g: rOut, k: 0.9 });
    add('bomba_aceite', discX(holes(poly(Array.from({ length: 40 }, (_, k) => [Math.cos(k / 20 * Math.PI) * 0.0395, Math.sin(k / 20 * Math.PI) * 0.0395])), [0, 0, 0.0318]), 0.009, 20), 'steel', { parent: rOut, ex: null }); }
  for (const [y, z] of [[-0.036, 0.082], [-0.036, -0.082], [0.004, 0.070], [0.006, -0.060], [0.040, 0.036], [0.040, -0.026]]) ok(cylX(0.0055, 0.006, 6), 'chrome', [0.032, y, z], { casing: true });
  ok(cylX(0.0095, 0.012, 6), 'steel', [0.033, -0.030, 0.050]);                                                                                // tapón de la válvula de alivio

  // Cárter propio del Carry (corte transversal del manual): asimétrico, con el fondo horizontal cuando el motor va inclinado; se
  // extiende hacia la derecha y por debajo de la bomba de aceite, y atrás sube en rampa para librar el volante motor.
  // Puntos en [derecha, arriba] del furgón, relativos al cigüeñal → marco del motor.
  const PAN_W = [[0.1030, 0.0310], [0.1390, 0.0012], [0.1720, -0.0260], [0.1800, -0.0350], [0.1848, -0.0480], [0.1857, -0.0600], [0.1825, -0.0750], [0.1750, -0.0880], [0.1595, -0.1075], [0.1430, -0.1280], [0.1335, -0.1365], [0.1200, -0.1415], [0.1080, -0.1425], [0.0450, -0.1420], [0.0325, -0.1390], [0.0200, -0.1300], [0.0050, -0.1175], [-0.0100, -0.1050]];
  const TOPY = -0.0549, panPts = [[0.0890, TOPY], ...PAN_W.map(w2e), [-0.0865, TOPY]];   // [z, y] en el marco del motor
  const low = x => { const T = [[X1(76), -0.150], [X1(74), -0.162], [X1(70), -0.174], [X1(63), -0.184], [X1(54), -0.192], [X1(42), -0.1975], [X1(24), -0.200], [X1(-183), -0.200], [X1(-205), -0.194], [X1(-222), -0.184], [X1(-242), -0.162], [X1(-268), -0.100], [X1(-284), -0.062]];
    if (x >= T[0][0]) return T[0][1]; for (let i = 0; i < T.length - 1; i++) if (x >= T[i + 1][0]) return T[i][1] + (T[i + 1][1] - T[i][1]) * (T[i][0] - x) / (T[i][0] - T[i + 1][0]); return T[T.length - 1][1]; };
  // cuerpo de sección constante (contorno convexo [z, y]) recortado por un fondo que sube adelante y atrás (y ≥ bottom(x)): cada
  // punto del contorno da una recta a lo largo, que llega hasta donde el fondo la corta, y las rampas son superficies aparte
  const XM0 = X1(24), XM1 = X1(-183), trough = (pl, bottom, xa, xb, closed) => {
    const D = [], n = pl.length, inv = (y, a, b) => { if (bottom(a) <= y) return a; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (bottom(m) > y) a = m; else b = m; } return b; };      // a: punta, b: hacia el medio
    pl.forEach((p, i) => { if (!closed && i === n - 1) { D.push(p); return; } const b = pl[(i + 1) % n], k = Math.max(1, Math.ceil(Math.hypot(b[0] - p[0], b[1] - p[1]) / 0.009)); for (let q = 0; q < k; q++) D.push([p[0] + (b[0] - p[0]) * q / k, p[1] + (b[1] - p[1]) * q / k]); });
    const X0 = D.map(p => inv(p[1], xa, XM0)), Xr = D.map(p => inv(p[1], xb, XM1)), W = [], Rm = [], Cp = [], quad = (o, a, b, c, d) => o.push(...a, ...c, ...b, ...b, ...c, ...d);
    for (let j = 0; j < (closed ? D.length : D.length - 1); j++) { const k = (j + 1) % D.length, at = (x, p) => [x, p[1], p[0]]; quad(W, at(X0[j], D[j]), at(X0[k], D[k]), at(Xr[j], D[j]), at(Xr[k], D[k])); }
    const span = y => { let lo = 1, hi = -1; pl.forEach((p, i) => { const b = pl[(i + 1) % n]; if ((p[1] - y) * (b[1] - y) > 0 || p[1] === b[1]) return; const z = p[0] + (b[0] - p[0]) * (y - p[1]) / (b[1] - p[1]); lo = Math.min(lo, z); hi = Math.max(hi, z); }); return lo > hi ? null : [lo, hi]; };
    for (const XS of [X0, Xr]) { const S = [...new Set(XS.map(x => +x.toFixed(6)))].sort((a, b) => b - a).filter(x => span(bottom(x))); for (let i = 0; i < S.length - 1; i++) { const a = span(bottom(S[i])), b = span(bottom(S[i + 1])); if (a && b) quad(Rm, [S[i], bottom(S[i]), a[1]], [S[i], bottom(S[i]), a[0]], [S[i + 1], bottom(S[i + 1]), b[1]], [S[i + 1], bottom(S[i + 1]), b[0]]); } }
    for (const [x, front] of [[xa, true], [xb, false]]) { const c = clipBelow(D, q => -q[1], -bottom(x)); if (c.length > 2) for (const f of THREE.ShapeUtils.triangulateShape(c.map(q => new THREE.Vector2(q[0], q[1])), [])) { const t = f.map(i => [x, c[i][1], c[i][0]]); front ? Cp.push(...t[0], ...t[1], ...t[2]) : Cp.push(...t[0], ...t[2], ...t[1]); } }
    const pos = [], nor = []; for (const q of [W, Rm, Cp]) { if (!q.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); const s = smooth(g, 0.75); pos.push(...s.attributes.position.array); nor.push(...s.attributes.normal.array); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return g; };
  const clipBelow = (pl, f, lvl) => { const o = []; for (let i = 0; i < pl.length; i++) { const a = pl[i], b = pl[(i + 1) % pl.length], fa = f(a) - lvl, fb = f(b) - lvl; if (fa <= 1e-9) o.push(a); if ((fa < -1e-9 && fb > 1e-9) || (fa > 1e-9 && fb < -1e-9)) { const t = fa / (fa - fb); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o; };
  P('carter', trough(panPts, low, X1(76), X1(-284), false), 'steel', SH);     // abierto por arriba
  buildPanTrim({ P, X1, tube, panPts });
  {    for (const x of [33, -26, -85, -145, -206, -262]) for (const z of [-0.0965, 0.1000]) P('carter', cylY(0.0048, 0.005, 6), 'chrome', { p: [X1(x), -0.0606, z], casing: true });
    for (const z of [-0.055, 0, 0.055]) for (const x of [97, -292]) P('carter', cylY(0.0048, 0.005, 6), 'chrome', { p: [X1(x), -0.0606, z], casing: true }); }
  { const [dz, dy] = w2e([0.092, -0.1455]); orientY(P('carter', cylY(0.0095, 0.009, 6), 'chrome', { p: [X1(-92), dy, dz] }), UP.toArray()); const [ez, ey] = w2e([0.092, -0.1428]); orientY(P('carter', cylY(0.0150, 0.0070, 30, 0.0230), 'steel', { p: [X1(-92), ey, ez] }), UP.toArray()); } // tapón de vaciado, en su asiento
  // aceite: su superficie queda horizontal (cambia según el motor esté inclinado o derecho). Nivel para los ≈ 3 L del cárter
  const panC = panPts.slice(1, -1).reduce((a, q) => [a[0] + q[0] / (panPts.length - 2), a[1] + q[1] / (panPts.length - 2)], [0, 0]);
  const panIn = panPts.map(([z, y]) => [z + (panC[0] - z) * 0.045, y + (panC[1] - y) * 0.045]);
  const areaOf = pl => { let a = 0; for (let i = 0; i < pl.length; i++) { const p0 = pl[i], p1 = pl[(i + 1) % pl.length]; a += p0[0] * p1[1] - p1[0] * p0[1]; } return Math.abs(a) / 2; };
  const hTilt = ([z, y]) => y * Math.cos(TILT) - z * Math.sin(TILT), hUp = ([, y]) => y;
  const oilTilt = clipBelow(panIn, hTilt, -0.076), oilA = areaOf(oilTilt);
  let lo = -0.20, hi = -0.03; for (let k = 0; k < 32; k++) { const m = (lo + hi) / 2; if (areaOf(clipBelow(panIn, hUp, m)) < oilA) lo = m; else hi = m; }
  const oilUp = clipBelow(panIn, hUp, (lo + hi) / 2);
  const oilGeo = tilted => { const pl = tilted ? oilTilt : oilUp, fl = x => low(x) + 0.0030, y0 = Math.max(...pl.map(q => q[1])) - 0.0015;      // y0: donde el fondo deja al aceite sin espesor
    const end = (a, b) => { if (fl(a) <= y0) return a; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (fl(m) > y0) a = m; else b = m; } return b; };
    return trough(pl, fl, end(X1(74), XM0), end(X1(-280), XM1), true); };
  const oilMesh = P('carter', oilGeo(true), 'oil', { op: 0.62, double: true }); // el motor va montado: aceite a nivel del furgón
  oilMesh.userData.dyn = true;
  // chupador: sale de la bomba, adelante, y vuelve hacia atrás hasta el punto más bajo del cárter inclinado; colador horizontal
  { const at = (x, Z, Y) => { const [z, y] = w2e([Z, Y]); return [x, y, z]; };
    P('chupador', rbox(0.022, 0.006, 0.030, 0.002), 'steel', { p: [0.008, -0.0585, 0.030] });
    P('chupador', tube([[0.008, -0.056, 0.029], [0.008, -0.078, 0.030], at(0.008, 0.087, -0.050), at(-0.030, 0.076, -0.072), at(-0.060, 0.064, -0.092), at(X1(-21), 0.062, -0.112)], 0.0078, false, 60), 'steel', {});
    const D = (geo, kind, Y) => { const m = P('chupador', geo, kind, { p: at(X1(-21), 0.064, Y) }); m.rotation.x = -TILT; return m; };
    D(cylY(1, 0.011, 34).scale(0.0375, 1, 0.031), 'steel', -0.1165); D(cylY(1, 0.0055, 34, 0.93).scale(0.0350, 1, 0.029).rotateX(Math.PI), 'dark', -0.1245); }
  // filtro de aceite (Ø70 × 63): apernado al costado del escape, atravesado al motor; ya montado apunta hacia abajo y a la izquierda. Su base
  // termina a 97 mm del centro del cigüeñal, medidos en las fotos 3-12 a 3-14 del manual
  { const x = X1(-43), y = 0.003;
    P('filtro_aceite', lathe([[0.0345, 0.0962], [0.0345, 0.1040], [0.0285, 0.1040], [0.0285, 0.0962]], 44).rotateY(Math.PI / 2), 'rubber', { p: [x, y, 0] });      // empaque
    P('filtro_aceite', lathe([[0.0005, 0.1038], [0.0355, 0.1038], [0.0355, 0.1078], [0.035, 0.1088], [0.035, 0.1590], [0.0325, 0.1640], [0.022, 0.1665], [0.0005, 0.1665]], 40).rotateY(Math.PI / 2), 'blue', { p: [x, y, 0] });
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; P('filtro_aceite', rbox(0.0045, 0.0045, 0.016, 0.0015), 'blue', { p: [x + Math.cos(a) * 0.0335, y + Math.sin(a) * 0.0335, -0.1540] }); } }
  // varilla del aceite: argolla de metal que asoma entre la tapa de válvulas y el múltiple de admisión, algo adelante de la tapa
  // de llenado (foto bajo el asiento del conductor, confirmada por el dueño). El tubo baja por el costado de admisión, entre los
  // conductos 2 y 3, hasta el block; por dentro la varilla sigue hasta el aceite del cárter (tubo y recorrido interior: aprox.).
  { const DX = -0.1670, b = V(DX, 0.050, 0.0865), tp = V(DX, 0.314, 0.1155), dir = V(0, 0.985, 0.17).normalize();
    P('varilla', tube([b, [DX, 0.075, 0.0845], [DX, 0.110, 0.0790], [DX, 0.150, 0.0765], [DX, 0.196, 0.0800], [DX, 0.235, 0.0935], tp], 0.0045, false, 50), 'steel', {});
    P('varilla', cylY(0.0075, 0.014, 12), 'steel', { p: [DX, 0.0705, 0.0848] });                               // boquilla en el hombro del block
    orientY(P('varilla', cylY(0.0062, 0.012, 12), 'dark', { p: tp.clone().addScaledVector(dir, 0.004).toArray() }), dir.toArray());   // tapón de la varilla
    const hd = P('varilla', new THREE.TorusGeometry(0.0125, 0.0022, 8, 24), 'chrome', { p: tp.clone().addScaledVector(dir, 0.021).toArray() });   // argolla
    hd.quaternion.setFromUnitVectors(V(0, 0, 1), V(0, -0.35, 0.94).normalize());
    const [z1, y1] = w2e([0.121, -0.055]), [z2, y2] = w2e([0.120, -0.128]);
    P('varilla', tube([b, [DX, -0.010, 0.0800], [DX, y1, z1], [DX, y2, z2]], 0.0018, false, 30), 'machined', {}); }                     // la varilla por dentro, hasta el aceite

  // ════════ ADMISIÓN Y CARBURADOR ════════ (los conductos bajan desde la culata hacia el carburador: ya montado, van casi a nivel)
  const CARB = VAN(-0.3980, 0.6120, 0.0750), PLEN = VAN(-0.3987, 0.6024, -0.0120);          // brida del carburador (tres fotos de este furgón, ± 5 mm) y centro del múltiple
  const tiltBox = (geo, kind, c, o = {}) => { const m = P('mult_adm', geo, kind, { p: c.toArray(), ...o }); m.rotation.x = -TILT; return m; };
  CYL_X.forEach((cx, i) => {
    const xv = cx + VX(1), q = VAN(-0.3987 + [0.030, 0.012, -0.012, -0.030][i], 0.6004, -0.0210);
    P('mult_adm', tube([[xv, 0.2135, 0.0785], [xv, 0.2130, 0.0970], [xv + (q.x - xv) * 0.42, 0.2060, 0.1100], [xv + (q.x - xv) * 0.82, 0.1945, 0.1240], q.toArray()], 0.0160, false, 34), 'cast', {});
    const [ar, ab] = TOMA.adm[i], br = (S, z0, z1, k) => P('mult_adm', new THREE.ExtrudeGeometry(S, { depth: z1 - z0, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, z0), k, {});      // brida contra la culata, con sus dos orejas y su empaquetadura
    br(holes(poly(hull([[xv, 0.2135, 0.0215], [...ar, 0.0100], [...ab, 0.0090]])), [xv, 0.2135, 0.0140]), 0.0820, 0.0890, 'cast'); br(holes(poly(hull([[xv, 0.2135, 0.0205], [...ar, 0.0092], [...ab, 0.0082]])), [xv, 0.2135, 0.0146]), 0.0811, 0.0820, 'dark'); P('mult_adm', cylZ(0.0141, 0.0006, 26), 'dark', { p: [xv, 0.2135, 0.0868] });
    for (const [x, y, tuerca] of [[...ar, i === 0], [...ab, true]]) { const h = !i && y > 0.22 ? 0.0028 : 0; P('mult_adm', cylZ(0.0082, 0.0014, 18), 'steel', { p: [x, y, 0.0897 + h] }); P('mult_adm', cylZ(0.0066, tuerca ? 0.0065 : 0.0055, 6), 'chrome', { p: [x, y, 0.0936 + h] }); P('mult_adm', cylZ(0.0040, tuerca ? 0.0260 : 0.0140, 12), 'machined', { p: [x, y, tuerca ? 0.0880 + h : 0.0830] }); }      // cinco espárragos con tuerca y tres pernos (10.4 a 10.7)
  });
  for (const [a, b] of [[14, -100], [-142, -254]]) { P('mult_adm', rbox((a - b) / 1000, 0.012, 0.007, 0.003), 'cast', { p: [X1((a + b) / 2), 0.1965, 0.0855] }); P('mult_adm', rbox((a - b) / 1000 - 0.004, 0.010, 0.0009, 0.0003), 'dark', { p: [X1((a + b) / 2), 0.1965, 0.08155] }); }       // entre las dos pasa el tubo de la varilla
  tiltBox(rbox(0.104, 0.044, 0.042, 0.014), 'cast', PLEN);
  P('mult_adm', tube([[-0.3987, 0.6040, -0.0040], [-0.3986, 0.6054, 0.0170], [-0.3984, 0.6088, 0.0390], [-0.3981, 0.6112, 0.0560], [-0.3980, 0.6120, 0.0700]].map(q => VAN(...q).toArray()), 0.0235, false, 30, 26), 'cast', {});       // cuello hasta el carburador
  tiltBox(rbox(0.074, 0.066, 0.007, 0.004), 'cast', VAN(-0.3980, 0.6120, 0.0715));                                           // brida del carburador
  tiltBox(cylY(0.0045, 0.016, 10), 'brass', VAN(-0.4418, 0.6267, -0.0110));                                                 // toma de vacío del servofreno
  // el agua del motor calienta el múltiple por debajo: conducto que corre junto a las bridas y termina en la caja del termostato
  P('mult_adm', tube([[X1(-256), 0.1985, 0.1090], [X1(-180), 0.1955, 0.1110], [X1(-90), 0.1925, 0.1140], [X1(-40), 0.1900, 0.1210], VAN(-0.3107, 0.6039, -0.0170).toArray()], 0.0105, false, 40), 'cast', {});
  tiltBox(rbox(0.050, 0.030, 0.048, 0.007), 'cast', VAN(-0.3351, 0.5999, -0.0100));                                          // salida de agua, donde van los bulbos
  // el termostato, su tapa, el tubo de entrada y las mangueras se arman en cool3d.js (vista Refrigeración)
  // sensores del motor
  const at = id => V(...PARTS[id].sensor.at.eng);
  { // bulbo de presión de aceite: en la galería principal, sobre el soporte del filtro (costado que queda hacia abajo)
    const a = at('s_aceite'), Z = (geo, kind, dz) => P('s_aceite', geo, kind, { p: [a.x, a.y, a.z + dz] });
    Z(cylZ(0.0062, 0.014, 14), 'brass', 0.0310); Z(cylZ(0.0130, 0.0065, 6), 'brass', 0.0215); Z(cylZ(0.0125, 0.013, 24), 'steel', 0.0118); Z(cylZ(0.0075, 0.006, 16), 'plastic', 0.0025); Z(rbox(0.0008, 0.006, 0.010, 0.0003), 'brass', -0.0050);
  }
  { // bulbo de temperatura (múltiple de admisión, junto al termostato)
    const a = at('s_temp'), K = (geo, kind, d) => orientY(P('s_temp', geo, kind, { p: a.clone().addScaledVector(UP, d).toArray() }), UP.toArray());
    K(cylY(0.0085, 0.006, 6), 'brass', -0.012); K(cylY(0.0062, 0.010, 14), 'brass', -0.004); K(rbox(0.0025, 0.007, 0.006, 0.001), 'steel', 0.0035);
  }
  { // interruptor térmico (sistema catalítico original)
    const a = at('s_termo'), K = (geo, kind, d) => orientY(P('s_termo', geo, kind, { p: a.clone().addScaledVector(UP, d).toArray() }), UP.toArray());
    K(cylY(0.0085, 0.006, 6), 'brass', -0.018); K(cylY(0.006, 0.012, 14), 'dark', -0.008); K(cylY(0.0025, 0.007, 8), 'brass', 0.001);
  }

  // Carburador Mikuni de un cuerpo y tiro horizontal (manual, secc. 4 y 21): el aire entra de costado desde el filtro
  const carbG = group('carburador', parent, CARB.toArray(), ex('carburador'));
  carbG.rotation.x = -TILT; // ejes del grupo = ejes del furgón; el venturi apunta a la derecha (+z)
  const cb = (geo, kind, p, o = {}) => add('carburador', geo, kind, { parent: carbG, p, ex: null, ...o });
  // el cuerpo, la cuba, las mariposas y los surtidores se arman en fuel3d.js (vista Alimentación)
  cb(tube([[0, 0.002, 0.07], [0, 0.002, 0.094]], 0.024), 'plastic', [0, 0, 0], { cut: 'carb', double: true });                    // boca del carburador
  // filtro de aire de este furgón: en filter3d.js
  buildFilter(ctx, { parent, VAN, ex: ex('filtro_aire'), mouth: V(-0.3980, 0.6140, 0.1690) });

  // ventilación del cárter (lámina 13 del catálogo; corte 5-3 y foto 5-7 del manual): del codo de la tapa de válvulas sale una manguera
  // corta, de 90 mm, a una unión de tres vías; de ahí una de 280 sigue al filtro de aire y otra, doblada en U, vuelve a la válvula PCV,
  // atornillada al múltiple (recorrido aprox.)
  { const W = q => VAN(...q).toArray(), T3 = V(-0.3409, 0.6698, -0.1150), td = V(-0.055, 0.020, 0.998).normalize(), PV = [-0.3837, 0.6255, -0.0210], TE = k => T3.clone().addScaledVector(td, k).toArray();
    const up = (geo, kind, y) => { const m = P('pcv', geo, kind, { p: W([PV[0], y, PV[2]]) }); m.rotation.x = -TILT; return m; };
    up(cylY(0.0085, 0.008, 6), 'brass', PV[1] + 0.004); up(cylY(0.0070, 0.022, 18), 'brass', PV[1] + 0.018); up(cylY(0.0045, 0.012, 14), 'brass', PV[1] + 0.033);
    const Q = (pts, r, seg) => P('pcv', tube(pts, r, false, seg, 14), 'rubber', {});
    const HA = [[X1(-34), COVER_TOP + 0.0040, 0.0210], [X1(-34), COVER_TOP + 0.0110, 0.0310], [X1(-34), COVER_TOP + 0.0140, 0.0450], [X1(-35), COVER_TOP + 0.0110, 0.0630], [X1(-38), COVER_TOP - 0.0030, 0.0830], W(TE(-0.030)), W(TE(-0.010))];
    const HB = [W(TE(0.010)), W(TE(0.024)), ...PCVR.b.map(W)], HU = [W([-0.3514, 0.6695, -0.1150]), W([-0.3654, 0.6696, -0.1148]), ...PCVR.u.map(W), W([PV[0], PV[1] + 0.044, PV[2]]), W([PV[0], PV[1] + 0.028, PV[2]])];
    P('tapa_valvulas', tube([[X1(-34), COVER_TOP - 0.0040, 0.0160], [X1(-34), COVER_TOP + 0.0050, 0.0220], [X1(-34), COVER_TOP + 0.0115, 0.0330]], 0.0060, false, 14), 'tapaN'); Q(HA, 0.0079, 44); Q(HA.slice(0, 3), 0.0100, 12); Q([W(TE(-0.030)), W(TE(-0.021)), W(TE(-0.010))], 0.0100, 10); Q(HB, 0.0098, 64); Q(HU, 0.0068, 40);
    P('pcv', tube([W(TE(-0.022)), W(TE(0)), W(TE(0.022))], 0.0084, false, 12, 14), 'plastic', {}); P('pcv', tube([W(T3.toArray()), W([-0.3654, 0.6696, -0.1148])], 0.0052, false, 6, 12), 'plastic', {});        // unión de tres vías
    const ring = (q, d, r) => orientY(P('pcv', cylY(r + 0.0012, 0.003, 22), 'steel', { p: q }), d), dW = (u, v) => V(...v).sub(V(...u)).normalize().toArray();
    ring(HA[1], dW(HA[0], HA[2]), 0.0100); ring(W(TE(-0.017)), dW(W(TE(-0.02)), W(TE(0))), 0.0098); ring(W(TE(0.017)), dW(W(TE(-0.02)), W(TE(0))), 0.0098); ring(HB[HB.length - 1].map((v, i) => v * 0.8 + HB[HB.length - 2][i] * 0.2), dW(HB[HB.length - 2], HB[HB.length - 1]), 0.0098);
    ring(W([PV[0], PV[1] + 0.032, PV[2]]), UP.toArray(), 0.0068); ring(W([-0.3590, 0.6696, -0.1149]), dW(W([-0.3514, 0.6695, -0.1150]), W([-0.3654, 0.6696, -0.1148])), 0.0068); }

  // ════════ ESCAPE: doble puerto (manual): un conducto para los cilindros 1 y 4, otro para el 2 y 3 ════════
  // Los dos conductos corren hacia atrás a lo largo de la culata, uno sobre otro, y terminan en una brida que mira hacia atrás, detrás
  // del cilindro 4. Alturas, largos y orejas de los pernos: medidos en las fotos 3-10 a 3-14 del manual (± 8 mm)
  const XE = X1(-318), DU = [0.2130, -0.2065], DL = [0.1765, -0.1815];                                    // centros de los dos conductos en la brida [y, z]
  const RD = 0.0175, duct = up => (up ? [[X1(27), 0.2045, -0.1200], [X1(-100), 0.2020, -0.1225], [X1(-190), 0.2005, -0.1300], [X1(-255), 0.2025, -0.1540], [X1(-300), 0.2085, -0.1915], [XE, ...DU]] : [[X1(-66), 0.1770, -0.1110], [X1(-120), 0.1755, -0.1140], [X1(-190), 0.1730, -0.1200], [X1(-255), 0.1720, -0.1370], [X1(-300), 0.1735, -0.1670], [XE, ...DL]]);
  P('mult_esc', tube(duct(true), RD, false, 80, 18), 'iron', { side: 'ex' });
  P('mult_esc', tube(duct(false), RD, false, 64, 18), 'iron', { side: 'ex' });
  P('mult_esc', new THREE.SphereGeometry(RD, 20, 14), 'iron', { p: duct(true)[0], side: 'ex' }); P('mult_esc', new THREE.SphereGeometry(RD, 18, 12), 'iron', { p: duct(false)[0], side: 'ex' });
  const flat = (S, z0, z1) => new THREE.ExtrudeGeometry(S, { depth: z1 - z0, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, z0);      // plancha de costado: contorno [x, y], de z0 a z1
  CYL_X.forEach((cx, i) => {
    const xe = PUERTO.esc[i], outer = i === 0 || i === 3, ore = TOMA.esc[i];
    P('mult_esc', tube(outer ? [[xe, 0.2115, -0.0790], [xe - 0.001, 0.2110, -0.0960], [xe - 0.005, 0.2075, i ? -0.1130 : -0.1090], [xe - 0.012, i ? 0.2020 : 0.2040, i ? -0.1370 : -0.1200]] : [[xe, 0.2115, -0.0790], [xe - 0.001, 0.2085, -0.0930], [xe - 0.006, 0.1950, -0.1050], [xe - 0.014, 0.1770, -0.1120]], 0.0160, false, 20, 14), 'iron', { side: 'ex' });
    const pu = (S, a, b) => { S.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([u, v]) => new THREE.Vector2(xe + u * a, 0.2115 + v * b)))); }, br = poly(hull([[xe - 0.0090, 0.2115, 0.0125], [xe + 0.0090, 0.2115, 0.0125], [...ore[0], 0.0108], [...ore[1], 0.0098]])); pu(br.holes, 0.0128, 0.0118);
    P('mult_esc', flat(br, -0.0888, -0.0814), 'iron', { side: 'ex' }); P('mult_esc', rbox(0.0258, 0.0238, 0.0006, 0.0002), 'dark', { p: [xe, 0.2115, -0.0866], side: 'ex' });       // brida de cada puerto, con sus dos orejas
    for (const [x, y] of ore) { P('mult_esc', cylZ(0.0086, 0.0014, 18), 'steel', { p: [x, y, -0.0895], side: 'ex' }); P('mult_esc', cylZ(0.0066, 0.0066, 6), 'chrome', { p: [x, y, -0.0935], side: 'ex' }); P('mult_esc', cylZ(0.0040, 0.0180, 12), 'machined', { p: [x, y, -0.0930], side: 'ex' }); }
  });
  { // empaquetadura: plancha que sube entre los huecos de las bujías y ataja el calor (foto 3-14 y lámina 20)
    const g = new THREE.Shape(), pt = [[X1(57), 0.1905], [X1(57), 0.2465]];
    for (const cx of CYL_X) pt.push([cx + 0.0002, 0.2465], ...Array.from({ length: 13 }, (_, k) => [cx - 0.0170 + 0.0172 * Math.cos(k / 12 * Math.PI), 0.2400 - 0.0100 * Math.sin(k / 12 * Math.PI)]), [cx - 0.0342, 0.2465]);
    pt.push([X1(-288), 0.2465], [X1(-288), 0.1905]); pt.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
    for (const x of PUERTO.esc) g.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([u, v]) => new THREE.Vector2(x + u * 0.0142, 0.2115 + v * 0.0132))));
    P('mult_esc', flat(g, -0.0814, -0.0806), 'steel', { side: 'ex', ...SH }); }
  { const c = [(DU[0] + DL[0]) / 2, (DU[1] + DL[1]) / 2], ang = Math.atan2(DU[1] - DL[1], DU[0] - DL[0]), at2 = (u, v) => [c[1] + u * Math.sin(ang) + v * Math.cos(ang), c[0] + u * Math.cos(ang) - v * Math.sin(ang)];   // brida de la salida, con sus tres espárragos
    const E3 = [[0.0470, 0.0130], [-0.0100, -0.0310], [-0.0460, 0.0120]], fl = hull([[...at2(0.0220, 0), 0.0245], [...at2(-0.0220, 0), 0.0245], ...E3.map(e => [...at2(...e), 0.0110])]);
    A.collFlange = { pts: fl, st: E3.map(e => at2(...e)), x: XE - 0.0030 };
    P('mult_esc', discX(poly(fl), 0.010), 'iron', { p: [XE + 0.002, 0, 0], side: 'ex' });
    for (const [z, y] of A.collFlange.st) P('mult_esc', cylX(0.0048, 0.0400, 12), 'machined', { p: [XE - 0.0160, y, z], side: 'ex' }); }
  { // cubiertas de lata: la de arriba, con el codo del aire caliente, y la de abajo; se juntan a media altura con dos pernos (láminas y fotos 3-11 y 3-14)
    const x0 = X1(43), x1 = X1(-250), sl = x => (x - x0) * 0.04, bow = x => Math.max(0, (X1(-175) - x) / 0.085) ** 1.6 * 0.028, beads = [5, -58, -118, -176].map(X1);
    const bead = x => beads.reduce((s, b) => Math.max(s, Math.max(0, 1 - ((x - b) / 0.0075) ** 2)), 0) * 0.0022;
    const U = [[-0.0950, 0.2350], [-0.1120, 0.2305], [-0.1300, 0.2262], [-0.1420, 0.2232], [-0.1490, 0.2192], [-0.1525, 0.2130], [-0.1532, 0.2045], [-0.1532, 0.2000], [-0.1590, 0.1994]], L = [[-0.1590, 0.1986], [-0.1520, 0.1978], [-0.1500, 0.1925], [-0.1455, 0.1820], [-0.1390, 0.1690], [-0.1340, 0.1605], [-0.1270, 0.1570], [-0.1130, 0.1566], [-0.0960, 0.1605]];
    const at3 = (x, [z, y]) => [z - bow(x) * Math.min(1, Math.max(0, (-0.098 - z) / 0.034)), y + sl(x)], xs = []; for (let k = 0; k <= 68; k++) xs.push(x0 + (x1 - x0) * k / 68);
    const skin = (Q, lift) => sect(xs, x => { const b = bead(x), l = Q.map((q, i) => { const p = at3(x, q), a = Q[Math.max(0, i - 1)], c = Q[Math.min(Q.length - 1, i + 1)], n = [c[1] - a[1], -(c[0] - a[0])], m = Math.hypot(...n) || 1, k = b * lift[i]; return [p[0] + n[0] / m * k, p[1] + n[1] / m * k]; }); return fold(l, 0.0012); }, 0.5);
    P('mult_esc', skin(U, [0, 1, 1, 1, 1, 1, 0.7, 0, 0]), 'lata', { side: 'ex', ...SH });
    P('mult_esc', skin(L, [0, 0, 0.7, 1, 1, 1, 1, 1, 0]), 'lata', { side: 'ex', ...SH });
    P('mult_esc', tube(xs.filter((_, k) => k % 6 === 0 || k === 68).map(x => { const [z, y] = at3(x, U[0]); return [x, y + 0.0008, z]; }), 0.0018, false, 40), 'lata', { side: 'ex', ...SH });                  // orilla enrollada junto a la culata
    const bolt = (x, z, y, r = 0.0060) => { P('mult_esc', cylY(0.0086, 0.0012, 18), 'steel', { p: [x, y + 0.0006, z], side: 'ex' }); P('mult_esc', cylY(r, 0.0050, 6), 'chrome', { p: [x, y + 0.0036, z], side: 'ex' }); };
    for (const x of [X1(-14), X1(-222)]) { const [z] = at3(x, [-0.1590, 0.1990]), y = 0.1990 + sl(x); for (const d of [0.0011, -0.0011]) P('mult_esc', rbox(0.0190, 0.0016, 0.0170, 0.0006), 'steel', { p: [x, y + d, z - 0.0050], side: 'ex' });   // orejas de la unión
      bolt(x, z - 0.0062, y + 0.0019); P('mult_esc', cylY(0.0056, 0.0046, 6), 'chrome', { p: [x, y - 0.0043, z - 0.0062], side: 'ex' }); P('mult_esc', cylY(0.0030, 0.0180, 10), 'machined', { p: [x, y - 0.0020, z - 0.0062], side: 'ex' }); }
    for (const x of [X1(-39), X1(-162), X1(-230)]) { const z = -0.1120, y = at3(x, [z, 0.2305])[1]; bolt(x, z, y + 0.0002); P('mult_esc', cylY(0.0066, y - 0.2060, 16), 'iron', { p: [x, (y + 0.2060) / 2 - 0.0008, z], side: 'ex' }); }          // tres pernos de 6 × 10 a los apoyos del múltiple
    for (const [x, yd] of [[X1(18), 0.1950], [X1(-88), 0.1700], [X1(-206), 0.1640]]) { const z = -0.1120, y = 0.1566 + sl(x); P('mult_esc', cylY(0.0068, yd - y - 0.0006, 16), 'iron', { p: [x, (yd + y) / 2, z], side: 'ex' });       // y tres espárragos hacia abajo
      P('mult_esc', cylY(0.0086, 0.0012, 18), 'steel', { p: [x, y - 0.0018, z], side: 'ex' }); P('mult_esc', cylY(0.0056, 0.0046, 6), 'chrome', { p: [x, y - 0.0047, z], side: 'ex' }); P('mult_esc', cylY(0.0030, 0.0120, 10), 'machined', { p: [x, y - 0.0050, z], side: 'ex' }); }
    for (const x of [X1(22), X1(-26)]) { const a = at3(x, [-0.1500, 0.1925]), b = at3(x, [-0.1455, 0.1820]), m = P('mult_esc', rbox(0.0300, 0.0095, 0.0016, 0.0006), 'dark', { p: [x, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2 - 0.0004], side: 'ex' }); m.rotation.x = Math.atan2(a[0] - b[0], a[1] - b[1]); }   // dos ventanillas por donde entra el aire
    const hot = [[X1(-207), 0.2080, -0.1385], [X1(-207), 0.2330, -0.1380], [X1(-212), 0.2470, -0.1410], [X1(-226), 0.2540, -0.1450], [X1(-250), 0.2570, -0.1480], [X1(-280), 0.2680, -0.1400], [X1(-308), 0.2710, -0.1360]];
    P('mult_esc', tube(hot, 0.0205, false, 40, 20), 'lata', { side: 'ex', double: true, casing: true });   // codo del aire caliente: sube, se recuesta hacia la culata y mira hacia atrás
    P('mult_esc', cylX(0.0222, 0.003, 28), 'steel', { p: [X1(-305), 0.2708, -0.1363], side: 'ex' }); }
  { // sensor de oxígeno (versión catalítica), en la salida del múltiple
    const a = at('sonda'), d = V(0, 0.906, 0.423), K = (geo, kind, q) => orientY(P('sonda', geo, kind, { p: a.clone().addScaledVector(d, q).toArray(), side: 'ex' }), d.toArray());
    K(cylY(0.011, 0.007, 6), 'chrome', -0.012); K(cylY(0.0085, 0.022, 16), 'steel', 0.002); K(cylY(0.0048, 0.012, 10), 'ceramic', 0.018);
  }

  // ════════ ENCENDIDO: CAJA DE ENGRANAJES, DISTRIBUIDOR, BUJÍAS Y CABLES ════════
  const dQ = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), DAX);
  const onAxis = (g) => { g.position.copy(DOR); g.quaternion.copy(dQ); return g; };
  const dPt = (lx, ly, lz) => DOR.clone().add(V(lx, ly, lz).applyQuaternion(dQ)); // local del distribuidor → motor
  // caja de engranajes en el extremo trasero de la culata (con aceite de motor adentro): plancha, bulto sobre el engranaje del
  // árbol y cañón inclinado por donde entra el distribuidor
  const gcC = carrier('caja_dist'), gk = (geo, kind, p = [0, 0, 0], o = {}) => add('caja_dist', geo, kind, { parent: gcC, p, ex: null, ...o });
  gk(extrudeX(poly([[-0.066, 0.206], [0.046, 0.206], [0.072, 0.236], [0.076, 0.250], [0.076, 0.262], [0.068, 0.273], [0.052, 0.275], [0.040, 0.284], [0.030, 0.298], [0.016, 0.306], [-0.016, 0.306], [-0.030, 0.298], [-0.040, 0.284], [-0.052, 0.275], [-0.066, 0.272], [-0.072, 0.262], [-0.072, 0.214]]), X1(-290.5), X1(-298), 0.001), 'alu', [0, 0, 0], SH);
  { const dome = []; for (let k = 0; k <= 14; k++) { const a = -0.25 + (Math.PI + 0.5) * k / 14; dome.push([Math.cos(a) * 0.0272, CAM_Y + Math.sin(a) * 0.0272]); }
    gk(extrudeX(poly([...dome, [-0.024, 0.218], [0.020, 0.206]]), X1(-297), X1(-343), 0.0035), 'alu', [0, 0, 0], SH); }
  { const g = onAxis(new THREE.Group()); gcC.add(g); const c = (geo, p) => add('caja_dist', geo, 'alu', { parent: g, p, ex: null, ...SH });
    c(new THREE.CylinderGeometry(0.0205, 0.0205, 0.110, 28, 1, true), [0, 0.0145, 0]); c(cylY(0.0205, 0.003, 28), [0, -0.0405, 0]); c(cylY(0.0135, 0.010, 20), [0, -0.045, 0]);
    c(cylY(0.0245, 0.007, 28), [0, 0.0660, 0]); c(rbox(0.024, 0.012, 0.034, 0.003), [0, 0.0640, -0.0340]); }
  for (const [y, z] of [[0.2835, -0.052], [0.2835, 0.056]]) gk(cylX(0.0062, 0.007, 6), 'chrome', [X1(-301), y - 0.020, z]);
  for (const z of [-0.045, 0.038]) gk(cylX(0.0058, 0.044, 10), 'chrome', [X1(-311), 0.2115, z]);                    // pernos largos de abajo
  // engranaje helicoidal en la punta del árbol de levas (gira con el árbol)
  add('caja_dist', discX(gearShape(0.0218, 13, 0.0032), 0.0190, 4), 'steel', { parent: cam, p: [XG, 0, 0], ex: null });

  const dsC = carrier('distribuidor');
  const dg = onAxis(new THREE.Group()); dsC.add(dg);
  const dk = (geo, kind, p, o = {}) => add('distribuidor', geo, kind, { parent: dg, p, ex: null, ...o });
  const FLD = 0.0755, TR = 0.030, VCAP = [-0.0520, FLD + 0.0470, 0.0215];                                                             // plano de la brida, medido desde el engranaje (corte 8-3); radio de los bornes
  dk(cylY(0.0138, 0.052, 20), 'alu', [0, FLD - 0.026, 0], { casing: true, double: true });      // cañón
  dk(cylY(0.0185, 0.008, 26, 0.0245), 'alu', [0, FLD + 0.004, 0]);
  dk(cylY(0.0300, 0.030, 36, 0.0345), 'alu', [0, FLD + 0.0230, 0], { casing: true, double: true });     // cuerpo
  dk(rbox(0.022, 0.007, 0.030, 0.003), 'alu', [0, FLD + 0.0045, -0.0360]);                       // oreja del perno de fijación
  dk(cylY(0.0055, 0.008, 6), 'chrome', [0, FLD + 0.0115, -0.0430]);
  dk(cylY(0.0372, 0.024, 36, 0.0345), 'plastic', [0, FLD + 0.0555, 0], { casing: true, double: true });   // tapa
  dk(cylY(0.0345, 0.046, 36, 0.0325), 'plastic', [0, FLD + 0.0905, 0], { casing: true, double: true });
  dk(cylY(0.0085, 0.022, 16, 0.0072), 'plastic', [0, FLD + 0.1200, 0]);                         // borne central (a la bobina)
  TOWER_A.forEach(a => dk(cylY(0.0080, 0.018, 14, 0.0070), 'plastic', [Math.cos(a * Math.PI / 180) * TR * 0.82, FLD + 0.1190, Math.sin(a * Math.PI / 180) * TR * 0.82]));
  for (const s of [1, -1]) dk(rbox(0.004, 0.034, 0.010, 0.001), 'steel', [s * 0.0372, FLD + 0.038, 0]);          // grapas de la tapa
  { // cápsula de avance por vacío (Ø65), al costado del cuerpo, hacia atrás y abajo (foto 3-11)
    const g = new THREE.Group(); g.position.set(...VCAP); g.rotation.y = -Math.PI / 2; dg.add(g); const c = (geo, kind, p) => add('distribuidor', geo, kind, { parent: g, p, ex: null });
    c(lathe([[0.0005, -0.0075], [0.018, -0.0075], [0.0325, -0.0015], [0.0325, 0.0015], [0.016, 0.0075], [0.0005, 0.0075]], 36), 'steel', [0, 0, 0]); c(cylX(0.0028, 0.016, 10), 'chrome', [-0.0145, 0, 0]);
    c(rbox(0.0100, 0.0140, 0.0300, 0.003), 'alu', [0, 0, -0.0200]); }
  const dShaft = new THREE.Group(); dg.add(dShaft); A.dShaft = dShaft;                       // eje: engranaje, rotor
  const ds = (geo, kind, p) => add('distribuidor', geo, kind, { parent: dShaft, p, ex: null });
  ds((() => { const g = new THREE.ExtrudeGeometry(gearShape(0.0135, 13, 0.0026), { depth: 0.0135, bevelEnabled: false, curveSegments: 4 }); g.rotateX(-Math.PI / 2); g.translate(0, -0.00675, 0); return g; })(), 'steel', [0, 0, 0]);
  ds(cylY(0.0062, 0.196, 14), 'steel', [0, 0.070, 0]);
  ds(cylY(0.0150, 0.014, 20), 'dark', [0, FLD + 0.0780, 0]);
  ds(rbox(0.026, 0.006, 0.010, 0.002), 'dark', [0.013, FLD + 0.0850, 0]);
  ds(rbox(0.006, 0.008, 0.010, 0.001), 'copper', [0.0265, FLD + 0.0870, 0]);
  // generador de señal (sensor): rotor de 4 puntas en el eje + bobina captadora
  const relC = group('s_senal', parent, [0, 0, 0], ex('s_senal'));
  const relD = onAxis(new THREE.Group()); relC.add(relD);
  const rel = new THREE.Group(); rel.position.set(0, FLD + 0.0330, 0); relD.add(rel); A.reluctor = rel;
  add('s_senal', (() => { const g = new THREE.ExtrudeGeometry(gearShape(0.0150, 4, 0.0055), { depth: 0.006, bevelEnabled: false, curveSegments: 4 }); g.rotateX(-Math.PI / 2); g.translate(0, -0.003, 0); return g; })(), 'steel', { parent: rel, ex: null });
  add('s_senal', rbox(0.010, 0.011, 0.012, 0.002), 'copper', { parent: relD, p: [0.0225, FLD + 0.0330, 0], ex: null });
  { // manguera de vacío: cápsula del distribuidor → toma del carburador
    carbG.updateMatrix(); const port = V(-0.012, 0.038, 0.022).applyMatrix4(carbG.matrix), g = new THREE.Matrix4().compose(V(...VCAP), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.PI / 2), V(1, 1, 1)), n0 = V(-0.0215, 0, 0).applyMatrix4(g), n1 = V(-0.0300, 0.0030, 0).applyMatrix4(g);
    P('distribuidor', tube([dPt(n0.x, n0.y, n0.z), dPt(n1.x, n1.y, n1.z), dPt(n1.x + 0.0050, n1.y + 0.0260, n1.z), VAN(-0.6067, 0.5470, 0.0800), VAN(-0.5320, 0.5900, 0.0930), VAN(-0.4680, 0.6400, 0.0880), VAN(-0.4300, 0.6660, 0.0930), port.clone().addScaledVector(UP, 0.014), port], 0.003, false, 70), 'rubber', {});
  }
  // bujías: a 48° del eje del cilindro, hacia el escape, 17 mm detrás del centro; quedan dentro de su hueco en la culata
  const UPL = [0, 0.669, -0.743];
  CYL_X.forEach((cx, i) => {
    const x = cx - 0.017, P0 = V(x, DECK + 0.0082, -0.0162), u = V(...UPL);                 // asentada en el fondo de su hueco, con los electrodos dentro de la cámara
    const pg = group('bujias', parent, P0.toArray(), ex('bujias'));
    pg.quaternion.setFromUnitVectors(V(0, 1, 0), u);
    const bk = (geo, kind, p, o = {}) => add('bujias', geo, kind, { parent: pg, p, ex: null, ...o });
    bk(cylY(0.0068, 0.019, 16), 'steel', [0, 0.0105, 0]);
    bk(cylY(0.0022, 0.004, 8), 'ceramic', [0, 0.0005, 0]); bk(rbox(0.0024, 0.0012, 0.008, 0.0004), 'steel', [0, -0.0035, 0.002]); bk(rbox(0.0024, 0.005, 0.0013, 0.0004), 'steel', [0, -0.0010, 0.0058]);
    bk(cylY(0.0102, 0.0024, 20), 'copper', [0, 0.0212, 0], { side: 'ex' });
    bk(cylY(0.0118, 0.010, 6), 'chrome', [0, 0.0275, 0], { side: 'ex' });
    bk(cylY(0.0088, 0.006, 18), 'chrome', [0, 0.0350, 0], { side: 'ex' });
    bk(cylY(0.0062, 0.022, 16, 0.0050), 'ceramic', [0, 0.0480, 0], { side: 'ex' });
    bk(cylY(0.0088, 0.0480, 18, 0.0092), 'rubber', [0, 0.0650, 0], { side: 'ex' }); bk(cylY(0.0092, 0.0340, 18, 0.0078), 'rubber', [0, 0.1060, 0], { side: 'ex' }); bk(cylY(0.0150, 0.0026, 28), 'zinc', [0, 0.0925, 0], { side: 'ex' });   // capuchón, que sale unos 3 cm del hueco, y su sello
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffd36a', transparent: true, opacity: 0, depthWrite: false }));
    ctx.clipAll && ctx.clipAll(sp.material);
    sp.position.set(0, -0.001, 0); sp.visible = false; pg.add(sp); A.sparks.push(sp);
    // cable de alta tensión: de su borne de la tapa (orden 1-3-4-2) cruza sobre la mitad de atrás de la tapa de válvulas, pasa por la grapa y baja
    // en una vuelta hasta el capuchón (fotos 3-10 y 3-11, y las de un furgón gemelo)
    P('bujias', tube([...BUJR[i].map(q => VAN(...q)), P0.clone().addScaledVector(u, 0.0663)], 0.0036, false, 130), 'rubber', { side: 'ex' });   // la punta entra al capuchón, hasta el borne de la bujía
  });
  { // dos peines de plástico llevan los cuatro cables separados (42.22 a 42.25)
    const cv = BUJR.map(Q => new THREE.CatmullRomCurve3(Q.map(q => V(...q)), false, 'catmullrom', 0.35)), E = p => VAN(p.x, p.y, p.z);
    for (const z0 of [0.0320, -0.1100]) { const R = cv.map(c => { let b, d = 1; for (let t = 0.06; t < 0.94; t += 0.002) { const p = c.getPoint(t), e = Math.abs(p.z - z0); if (e < d) { d = e; b = [E(p), E(p.clone().add(c.getTangent(t)))]; } } return b; }).sort((a, b) => a[0].x - b[0].x);
      for (const [p, q] of R) { const m = P('bujias', new THREE.TorusGeometry(0.0049, 0.0014, 8, 18), 'plastic', { p: p.toArray(), side: 'ex' }); m.quaternion.setFromUnitVectors(V(0, 0, 1), q.clone().sub(p).normalize()); }
      for (let k = 0; k < 3; k++) { const a = R[k][0], b = R[k + 1][0], d = b.clone().sub(a), l = d.length(); if (l > 0.011) P('bujias', tube([a.clone().addScaledVector(d, 0.0055 / l), b.clone().addScaledVector(d, -0.0055 / l)], 0.0017, false, 2), 'plastic', { side: 'ex' }); } } }

  // ════════ ANIMACIÓN ════════
  const tmp = new THREE.Matrix4(), xA = V(1, 0, 0), yA = V(0, 0, 0), zA = V(0, 0, 0);
  const bump = (phi, a, b) => { const t = (((phi - a) % 720) + 720) % 720, w = b - a; return t < w ? Math.sin(Math.PI * t / w) ** 1.5 : 0; };
  const col = new THREE.Color();
  // adv: avance del encendido (° antes del PMS; 8° es el punto base del manual). Con un cable de bujía cortado
  // (MOTOR.miss, vista Eléctrico) ese cilindro no tiene chispa ni combustión
  function update(theta, adv = 8) {
    const deg = theta * 180 / Math.PI, fire = 360 - adv, miss = MOTOR.miss;
    A.crank.rotation.x = DIR * theta;
    A.cam.rotation.x = DIR * theta / 2;
    A.spin.forEach(s => { s.g.rotation.x = DIR * theta * s.k; });
    const beta = -(ROTOR_A0 + deg / 2 + (adv - 8) / 2) * Math.PI / 180;   // el eje de arriba (rotor y generador de señal) se adelanta con el avance
    if (A.dShaft) A.dShaft.rotation.y = beta;
    if (A.reluctor) A.reluctor.rotation.y = beta;
    for (const P of A.pistons) {
      const psi = P.ph + DIR * theta;
      const py = R * Math.cos(psi), pz = R * Math.sin(psi);
      const ys = py + Math.sqrt(L * L - pz * pz);
      P.g.position.set(P.cx, ys, 0);
      const rod = A.rods[P.i]; rod.g.position.set(P.cx, py, pz); rod.g.rotation.x = Math.atan2(-pz, ys - py);
      const gas = A.gas[P.i];
      if (gas) {
        const phi = cyclePhi(deg, P.i), crown = ys + CH, h = Math.max(0.002, DECK + 0.002 - crown);
        gas.scale.y = h; gas.position.y = crown + h / 2; gas.userData.dome.scale.y = 1 / h;
        const ph = phaseOf(phi), ign = P.i === miss ? 0 : phi >= fire - 2 && phi < fire + 78 ? 1 - (phi - fire + 2) / 80 : 0;
        col.set(PHASES[ph].color); if (ign > 0) col.lerp(new THREE.Color('#fff1a0'), ign * 0.8);
        gas.material.color.copy(col); gas.material.opacity = 0.32 + ign * 0.4;
      }
    }
    for (const v of A.valves) {
      const phi = cyclePhi(deg, v.i);
      const k = v.zs > 0 ? bump(phi, -10, 230) : bump(phi, 490, 730);
      const s = VLIFT * k;
      v.vm.position.y = -s; v.spring.scale.y = (SPR_H - s) / SPR_H;
      const rk = A.rockers.find(r => r.i === v.i && r.zs === v.zs); if (rk) rk.rg.rotation.x = v.zs * s / ARM;
    }
    A.sparks.forEach((s, i) => {
      const d = cyclePhi(deg, i) - fire; const on = i !== miss && d > 0 && d < 40 ? 1 - d / 40 : 0;
      s.material.opacity = on * 0.95; s.scale.setScalar(0.6 + on * 1.1);
    });
    { const { inst, N, belt, r } = A.teeth, pitch = belt.len / N;
      for (let i = 0; i < N; i++) {
        const f = belt.frame(i * pitch + DIR * r * theta);
        yA.set(0, f.o[0], f.o[1]); zA.set(0, -f.o[1], f.o[0]);
        tmp.makeBasis(xA, yA, zA); tmp.setPosition(XB, f.p[0] - f.o[0] * 0.0011, f.p[1] - f.o[1] * 0.0011);
        inst.setMatrixAt(i, tmp);
      }
      inst.instanceMatrix.needsUpdate = true; }
  }

  // puntos de conexión para el furgón (marco del motor)
  carbG.updateMatrix();
  const pts = {
    vac: VAN(-0.4421, 0.6357, -0.0110),                                                                          // toma del servofreno en el múltiple
    collA: V(XE - 0.003, ...DU), collB: V(XE - 0.003, ...DL), distCenter: dPt(0, FLD + 0.131, 0), distAxis: DAX.clone(),
    breather: V(X1(-34), COVER_TOP + 0.014, 0.045), startB: V(XS - 0.110, ST[0] + SOL[0] + 0.011, ST[1] + SOL[1] + 0.004), altB: V(XR - 0.010, ALT[0] + 0.0279, ALT[1] + 0.0186),
    fan: V(XF, ...PUMP), pump: V(0.010, ...PUMP),
  };
  function setTilt(on) { oilMesh.geometry.dispose(); oilMesh.geometry = oilGeo(on); }
  return { update, A, pts, setTilt, carbG };
}
