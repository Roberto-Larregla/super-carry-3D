// Pedales de freno y embrague con el soporte que comparten: una armazón de chapa apernada a la lata de adelante, con un solo perno
// M10 × 96 donde giran los dos, uno a cada lado de su montante. Ahí mismo se apernan el servofreno, con la bomba detrás, y la columna
// de dirección, por eso el pedal de freno se curva hacia la derecha para pasar por delante de ella.
// Forma y proporciones: lámina 75 del catálogo del furgón con volante a la izquierda, a escala del perno, y la palanca de 5 a 1 del manual.
// Lugar e inclinación de las pisaderas: medidos en dos fotos de un furgón gemelo (±1 cm). De ahí, el largo de la palanca y el espacio detrás de la
// cara del tablero sale dónde va el perno (±2 cm). Revestimiento: fotos de este furgón.
import * as THREE from 'three';
import { loft, smooth, flank, across, plate, fold } from './frame3d.js';
import { fillet } from './shift3d.js';
import { COLUMN } from './geom.js';

// marco de los pedales: x adelante, y arriba, desde el eje común
export const PED = {
  p: [0.570, 0.755],                      // eje común (x, y)
  zb: -0.405, zc: -0.4515, zs: -0.4363,   // plano del brazo del freno (también el del servofreno), del embrague y del montante
  padB: [-0.135, -0.180, 0.177], padC: [-0.148, -0.173, -0.021],   // centro de cada pisadera, y cuánto se corre de su brazo: la del freno queda al otro lado de la columna
  tilt: -1.02, R: 0.2255,                 // inclinación de las pisaderas (rad): van bien acostadas, porque se maneja sentado encima; y su distancia al eje
  gB: -0.3386, gC: -0.4014,               // giro de cada brazo respecto de su dibujo, que los trae más parados
  eye: [0.0400, 0.0255],                  // ojo donde se engancha la horquilla del servofreno
  hook: [0.0382, -0.0102],                // gancho de la piola del embrague
  ax: [-0.766, 0.643], rod: 0.107,        // el servofreno mira hacia atrás y arriba (40°); del ojo a su cara, 107 mm (manual)
  stop: [-0.0508, -0.0191],               // donde el interruptor de la luz de freno toca el brazo
};
const turn = (g, [x, y, ...z]) => [x * Math.cos(g) - y * Math.sin(g), x * Math.sin(g) + y * Math.cos(g), ...z];
export const REG = [0.6080, 0.6700, PED.zc - 0.0165];         // regulación de la piola del embrague, en su soporte
export const SERVO = [PED.p[0] + PED.eye[0] + PED.rod * PED.ax[0], PED.p[1] + PED.eye[1] + PED.rod * PED.ax[1], PED.zb];   // centro de la cara del servofreno

const ring = (x, y, r, n = 20) => Array.from({ length: n }, (_, k) => [x + r * Math.cos(k / n * 2 * Math.PI), y + r * Math.sin(k / n * 2 * Math.PI)]);
// envolvente de círculos [x, y, r]: contorno de una plancha recortada alrededor de sus agujeros
export function hull(C, n = 28) {
  const P = C.flatMap(([x, y, r]) => ring(x, y, r, n)).sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), H = [];
  for (const pass of [P, P.slice().reverse()]) { const k = H.length; for (const p of pass) { while (H.length >= k + 2 && cr(H[H.length - 2], H[H.length - 1], p) <= 1e-12) H.pop(); H.push(p); } H.pop(); }
  return H;
}
// platina que sigue una línea: el ancho queda en el plano de costado y el espesor, de lado
function strap(P, width, t, n = 56) {
  const cv = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(...p)), false, 'centripetal'), z = new THREE.Vector3(0, 0, 1), k = 0.0012, R = [];
  for (let i = 0; i <= n; i++) {
    const c = cv.getPointAt(i / n), T = cv.getTangentAt(i / n), a = z.clone().cross(T).normalize(), b = T.clone().cross(a).normalize(), w = width(i / n) / 2, h = t / 2;
    R.push([[w - k, h], [w, h - k], [w, -h + k], [w - k, -h], [-w + k, -h], [-w, -h + k], [-w, h - k], [-w + k, h]].map(([u, v]) => [c.x + a.x * u + b.x * v, c.y + a.y * u + b.y * v, c.z + a.z * u + b.z * v]));
  }
  return smooth(loft(R), 0.7);
}
// plancha de espesor t apoyada en un plano cualquiera: contorno [u, w] sobre los ejes U y W desde el punto O
export function slabOn(pts, holes, t, O, U, W) {
  const u = new THREE.Vector3(...U).normalize(), w = new THREE.Vector3(...W).normalize(), n = u.clone().cross(w);
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(...p))));
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 6 }).applyMatrix4(new THREE.Matrix4().makeBasis(u, w, n).setPosition(...O));
}

// pisadera (fotos): placa soldada al brazo, goma y cubrepedal de aluminio de cinco botones, inclinada hacia el pie
function footPad(ctx, part, parent, [cx, cy, zc]) {
  const { rbox, cylX, add } = ctx, A = (geo, kind, o = {}) => add(part, geo, kind, { parent, ex: null, ...o });
  const plate = (th, h, w, r) => new THREE.ExtrudeGeometry(new THREE.Shape(fillet([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r, 5).map(p => new THREE.Vector2(...p))), { depth: th, bevelEnabled: false }).translate(0, 0, -th / 2).rotateY(Math.PI / 2);
  const t = PED.tilt, up = [Math.sin(-t), Math.cos(-t)], fr = [Math.cos(-t), -Math.sin(-t)];
  const at = (u, k = 0, z = zc) => [cx + up[0] * u + fr[0] * k, cy + up[1] * u + fr[1] * k, z], r = [0, 0, t];
  A(rbox(0.005, 0.050, 0.044, 0.002), 'steel', { p: at(0.004, 0.0105), r });
  A(plate(0.012, 0.074, 0.056, 0.009), 'rubber', { p: at(0, 0.002), r });
  A(plate(0.004, 0.086, 0.068, 0.012), 'brushed', { p: at(0, -0.0055), r });
  for (const [u, w] of [[0.020, -0.017], [0.020, 0.017], [-0.002, 0], [-0.024, -0.017], [-0.024, 0.017]]) { A(cylX(0.0058, 0.0016, 16), 'steel', { p: at(u, -0.0082, zc + w), r }); A(cylX(0.0036, 0.0012, 12), 'brushed', { p: at(u, -0.0094, zc + w), r }); }
  A(rbox(0.0008, 0.005, 0.030, 0.0004), 'steel', { p: at(0.036, -0.0078), r });                            // relieve de la marca (sin logo)
}

// brazos: cada uno sale de su buje, que gira en el perno común; el origen es el eje
export function brakeArm(ctx, parent) {
  const { rbox, cylZ, add } = ctx, A = (geo, kind, o = {}) => add('pedal_freno', geo, kind, { parent, ex: null, ...o }), [ex, ey] = PED.eye;
  A(flank(hull([[ex, ey, 0.0140], [0, 0, 0.0215], [...turn(PED.gB, [-0.0060, -0.0260]), 0.0165]]), -0.0030, 0.0030, [ring(ex, ey, 0.0052)]), 'steel');      // cabeza, con el ojo de la horquilla
  A(cylZ(0.0115, 0.0465, 22), 'steel', { p: [0, 0, -0.0067] });
  const g = PED.gB, q = p => turn(g, p);
  A(strap([[-0.002, -0.008, 0], [-0.0065, -0.034, 0.0010], [-0.0110, -0.060, 0.0130], [-0.0150, -0.090, 0.0480], [-0.0190, -0.120, 0.0950], [-0.0240, -0.148, 0.1370], [-0.0310, -0.173, 0.1640], [-0.0410, -0.193, 0.1755], [-0.0560, -0.208, 0.1770]].map(q), u => 0.036 - 0.010 * Math.min(1, u * 1.6), 0.0065), 'steel');
  A(rbox(0.0030, 0.0220, 0.0220, 0.001), 'steel', { p: [PED.stop[0] + 0.0010, PED.stop[1] - 0.0008, 0.004], r: [0, 0, -0.698] });       // aleta donde apoya el interruptor
  A(flank([[-0.0400, -0.0420], [-0.0330, -0.0300], [-0.0060, -0.0220], [-0.0060, -0.0460]].map(q), -0.0020, 0.0010), 'steel');
  footPad(ctx, 'pedal_freno', parent, PED.padB);
}
export function clutchArm(ctx, parent) {
  const { cylZ, add } = ctx, A = (geo, kind, o = {}) => add('pedal_embrague', geo, kind, { parent, ex: null, ...o }), [hx, hy] = PED.hook;
  const q = p => turn(PED.gC, p), H = hull([[hx - 0.002, hy, 0.0105], [0, 0, 0.0205], [...q([-0.0060, -0.0260]), 0.0160]]);
  A(flank(H, -0.0030, 0.0030, [ring(hx, hy, 0.0046)]), 'steel'); A(cylZ(0.0115, 0.0455, 22), 'steel', { p: [0, 0, -0.0092] });
  A(strap([[-0.002, -0.008, 0], [-0.0070, -0.036, 0], [-0.0130, -0.072, -0.0010], [-0.0180, -0.112, -0.0050], [-0.0260, -0.150, -0.0120], [-0.0390, -0.187, -0.0190], [-0.0560, -0.209, -0.0210]].map(q), u => 0.036 - 0.010 * Math.min(1, u * 1.6), 0.0065), 'steel');
  A(cylZ(0.0042, 0.0230, 14), 'machined', { p: [hx, hy, -0.0085] });                                           // pasador de la piola
  footPad(ctx, 'pedal_embrague', parent, PED.padC);
}

// ════════ SOPORTE ════════
export function buildPedalBracket(ctx, EX) {
  ctx.setLevel('tra+brk+sus');                                      // se ve con los frenos, con el embrague y con la dirección
  const { rbox, cylX, cylZ, helix, tube, add } = ctx, [px, py] = PED.p, X = P => P.map(([f, u]) => [px + f, py + u]);
  const A = (geo, kind = 'steel', o = {}) => add('soporte_pedales', geo, kind, { ex: EX, double: true, ...o });
  const n = [...PED.ax, 0], v = [PED.ax[1], -PED.ax[0], 0], S = SERVO;                                       // eje del servofreno y, atravesado a él, hacia adelante y arriba
  const at = (d, h, z) => [S[0] + n[0] * d + v[0] * h, S[1] + n[1] * d + v[1] * h, z];
  const bolt = (p, dir, r = 0.0060, h = 0.0050) => { const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(...dir).normalize()), c = new THREE.Vector3(...p);
    for (const [g, k, d] of [[cylX(r * 1.45, 0.0014, 20), 'bar', 0.0007], [cylX(r, h, 6), 'chrome', 0.0014 + h / 2]]) A(g, k, { p: c.clone().addScaledVector(new THREE.Vector3(...dir).normalize(), d).toArray() }).quaternion.copy(q); };

  // montante: plancha de canto entre los dos pedales, con su orilla de atrás doblada; baja hasta un apoyo de la lata de adelante
  const T = 0.0025, z0 = PED.zs - T / 2, z1 = PED.zs + T / 2;
  const strut = fillet([[0.004, 0.142], [0.0080, 0.1240], [0.0080, 0.0640], [0.0270, 0.0440], [0.0275, 0.030], [0.0330, -0.045], [0.0400, -0.098], [0.0430, -0.150], [0.0432, -0.190], [0.0110, -0.190], [0.0060, -0.150], [-0.0080, -0.082], [-0.0300, -0.036], [-0.046, 0.028], [-0.0560, 0.0735], [-0.0100, 0.1360]], [0.006, 0.006, 0.014, 0.008, 0, 0.012, 0.012, 0, 0.004, 0.006, 0.012, 0.014, 0.014, 0, 0, 0.006]);
  A(flank(X(strut), z0, z1, [ring(px, py, 0.0054)]));
  A(flank(fold(X([[0.0120, -0.186], [0.0065, -0.150], [-0.0075, -0.082], [-0.0295, -0.036], [-0.0450, 0.026]]), 0.0024), z1, z1 + 0.0130));
  A(flank(fold(X([[0.0425, -0.140], [0.0432, -0.189]]), 0.0024), z1, z1 + 0.0240));                            // pie
  A(flank([[0.6135, 0.5680], [0.6135, 0.6300], [0.6160, 0.6300], [0.6160, 0.5950], [0.6436, 0.5950], [0.6436, 0.5920], [0.6160, 0.5920], [0.6160, 0.5680]], z1 - 0.002, z1 + 0.030));   // apoyo soldado a la lata
  bolt([px + 0.0424, py - 0.166, z1 + 0.0130], [-1, -0.03, 0]);

  // plancha del servofreno, soldada al montante y ladeada como él: agujero del fuelle y cuatro del servofreno
  const face = fillet([[-0.0870, -0.0140], [-0.0870, 0.0440], [-0.0600, 0.0640], [0.0360, 0.0640], [0.0500, 0.0520], [0.0500, -0.0420], [0.0340, -0.0600], [-0.0480, -0.0620], [-0.0640, -0.0460]], [0.004, 0.012, 0.010, 0.010, 0.008, 0.010, 0.010, 0.010, 0.012]);
  A(slabOn(face, [ring(0, 0, 0.0345, 32), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => ring(a * 0.03525, b * 0.03525, 0.0045))], 0.0030, at(-0.0002, 0, PED.zb), [0, 0, -1], v), 'steel');
  for (const a of [1, -1]) for (const b of [1, -1]) { const q = at(-0.0034, b * 0.03525, PED.zb - a * 0.03525); bolt(q, n.map(c => -c), 0.0062, 0.0062); }
  // oreja que toma la punta derecha del perno de los pedales
  A(flank(X(hull([[0, 0, 0.0145], [-0.0660, 0.0610, 0.0030], [-0.0800, 0.0460, 0.0030]])), -0.3880, -0.3856, [ring(px, py, 0.0054)]));

  // costado derecho: sube en oreja y pasa por fuera del servofreno hasta la plancha de la columna
  const Q = h => at(0, h, 0).slice(0, 2), COL = columnPlate();
  const zr = PED.zb + 0.0865;
  A(flank(fillet([Q(-0.0140), Q(0.0440), [0.5330, 0.9270], [0.4960, 0.9330], [0.4400, 0.9100], COL.xy(0.300), COL.xy(0.400)], [0.004, 0.008, 0.010, 0.010, 0.014, 0.003, 0.003]), zr, zr + 0.0022, [ring(0.5100, 0.9180, 0.0050)]));
  // plancha de la columna: paralela a ella, con el relieve al centro, la orilla derecha doblada y los cuatro pernos de sus soportes
  A(slabOn(fillet([[-0.0535, 0.2820], [0.0545, 0.2820], [0.0545, 0.3740], [0.0340, 0.4120], [-0.0340, 0.4120], [-0.0535, 0.3850]], [0.003, 0.004, 0.020, 0.018, 0.018, 0.020]), [[-0.0405, 0.297], [0.0405, 0.297], [-0.0285, 0.386], [0.0285, 0.386]].map(([a, b]) => ring(a, b, 0.0045)), 0.0022, COL.o, [0, 0, 1], COL.d));
  { const g = new THREE.CapsuleGeometry(0.0110, 0.0480, 6, 16); g.scale(1, 1, 0.30); const m = A(g, 'steel', { p: COL.at(0, 0.3430, 0.0034) }), u = new THREE.Vector3(0, 0, 1), d = new THREE.Vector3(...COL.d); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, d, u.clone().cross(d))); }
  A(slabOn([[0.0012, 0.2860], [0.0150, 0.2880], [0.0150, 0.3680], [0.0012, 0.3730]], [], 0.0022, COL.at(0.0523, 0, 0), COL.n, COL.d));
  // perno común: un separador por pedal, golilla y tuerca, y los resortes que los devuelven
  { const B = (geo, kind, z) => A(geo, kind, { p: [px, py, z] });
    B(cylZ(0.0050, 0.1080, 16), 'machined', -0.4370); B(cylZ(0.0098, 0.0016, 20), 'bar', -0.4862); B(cylZ(0.0090, 0.0066, 6), 'chrome', -0.4903); B(cylZ(0.0090, 0.0072, 6), 'chrome', -0.3818);
    for (const [z, part, lv] of [[-0.4268, 'pedal_freno', 'brk'], [-0.4735, 'pedal_embrague', 'tra']]) { ctx.setLevel(lv); add(part, helix(0.0150, 0.0130, 4.2, 0.0012).rotateX(Math.PI / 2), 'spring', { ex: EX, p: [px, py, z] }); }
    ctx.setLevel('brk'); add('pedal_freno', tube([[-0.0150, 0.002, -0.4210], [-0.0170, -0.018, -0.4190], [-0.0205, -0.038, -0.4130]].map(q => turn(PED.gB, q)).map(([x, y, z]) => [px + x, py + y, z]), 0.0012, false, 14), 'spring', { ex: EX });
    ctx.setLevel('tra'); add('pedal_embrague', tube([[-0.0150, 0.002, -0.4680], [-0.0185, -0.020, -0.4650], [-0.0225, -0.044, -0.4555]].map(q => turn(PED.gC, q)).map(([x, y, z]) => [px + x, py + y, z]), 0.0012, false, 14), 'spring', { ex: EX }); ctx.setLevel('tra+brk+sus'); }

  // tirantes a la lata de adelante: el derecho con su agujero redondo, el izquierdo más abajo y uno angosto por arriba
  A(flank(fillet([[0.6240, 0.8580], [0.6240, 0.9300], [0.5900, 0.9240], [0.5200, 0.9330], [0.4980, 0.9240], [0.5060, 0.9050], [0.5760, 0.8760]], [0.002, 0.004, 0.030, 0.010, 0.008, 0.010, 0.030]), zr - 0.0024, zr - 0.0002, [ring(0.5850, 0.9010, 0.0130, 24), ring(0.5100, 0.9180, 0.0050)]));
  A(across([[zr - 0.0230, 0.8560], [zr - 0.0002, 0.8560], [zr - 0.0002, 0.9320], [zr - 0.0230, 0.9320]], 0.6255, 0.6232)); bolt([0.5100, 0.9180, zr + 0.0022], [0, 0, 1]);
  for (const y of [0.8700, 0.9180]) bolt([0.6232, y, zr - 0.0125], [-1, 0, 0]);
  A(flank(fillet([[0.6370, 0.6900], [0.6370, 0.7630], [0.6180, 0.7640], [0.5960, 0.7950], [0.5820, 0.7900], [0.5880, 0.7400]], [0.002, 0.004, 0.020, 0.006, 0.006, 0.030]), z1, z1 + 0.0022)); bolt([0.5930, 0.7800, z1 + 0.0022], [0, 0, 1], 0.0055, 0.0045);
  A(across([[z1, 0.6890], [z1 + 0.0220, 0.6890], [z1 + 0.0220, 0.7640], [z1, 0.7640]], 0.6390, 0.6367)); for (const y of [0.7030, 0.7500]) bolt([0.6367, y, z1 + 0.0125], [-1, 0, 0]);

  // escuadra con la regulación de la piola del embrague (foto: tuerca de bronce): sale del montante hacia la puerta y rodea por delante el brazo del pedal
  A(plate([[0.6290, z0 + 0.0010], [REG[0] - 0.0115, z0 + 0.0010], [REG[0] - 0.0115, REG[2] - 0.0120], [0.6290, REG[2] - 0.0120]], REG[1] - 0.0016, REG[1] + 0.0016), 'steel');
  A(across([[REG[2] - 0.0120, REG[1]], [z0 + 0.0010, REG[1]], [z0 + 0.0010, REG[1] + 0.0230], [REG[2] - 0.0120, REG[1] + 0.0120]], 0.6295, 0.6270), 'steel'); A(flank([[0.5900, REG[1] - 0.0100], [0.6295, REG[1]], [0.6295, REG[1] + 0.0230], [0.5900, REG[1] + 0.0160]], z0 - 0.0020, z0), 'steel');
  // escuadra del interruptor de la luz de freno
  { const c = [px + PED.stop[0], py + PED.stop[1]], q = (d, h = 0) => [c[0] + n[0] * d + v[0] * h, c[1] + n[1] * d + v[1] * h], w = z1 - (PED.zb + 0.004);
    A(slabOn([[-0.0130, 0.0010], [0.0130, 0.0010], [0.0130, w - 0.0080], [0.0080, w - 0.0130], [-0.0080, w - 0.0130], [-0.0130, w - 0.0080]], [ring(0, w, 0.0053)], 0.0026, [...q(0.0225), z1], v, [0, 0, -1]), 'steel');
    A(flank([q(0.0251, 0.0130), q(0.0251, -0.0130), q(0.0100, -0.0130), q(-0.0120, -0.0040), [px - 0.0120, py - 0.0160], [px - 0.0200, py + 0.0100]], z1 - 0.0004, z1 + 0.0018), 'steel'); }
  return { zr };
}

// plancha donde se aperna la columna, 22 mm delante de su eje. at(z, L, h): punto a la distancia L del centro del volante y a z de su plano
export function columnPlate() {
  const { c, n } = COLUMN, d = n.map(x => -x), f = [n[1], -n[0], 0], g = 0.0215, at = (z, L, h = 0) => [c[0] + d[0] * L + f[0] * (g + h), c[1] + d[1] * L + f[1] * (g + h), c[2] + z];
  return { d, n: f, o: at(0, 0), at, xy: L => at(0, L).slice(0, 2) };
}
