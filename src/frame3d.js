// Bastidor del furgón de piso estándar. La planta sale del plano con cotas del manual (hoja 19-13); la altura, adelante de su dibujo
// de la suspensión (16-2) y atrás de tres fotos de un furgón gemelo (±1 cm): dos largueros en U que adelante se cierran hacia el
// centro y atrás suben hasta quedar a nivel, bajo el piso de carga; nueve travesaños, las torres de los puntales y el marco de la
// suspensión. Los travesaños de atrás van a ras con la cara de arriba de los largueros: así se ven los dos que asoman en la foto.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PISO, SEAT, STRUT } from './geom.js';

// ——— chapa ———
// tabla [x, v…] ordenada de adelante hacia atrás, y la misma con los quiebres redondeados
function table(T, x) {
  const n = T.length - 1;
  if (x >= T[0][0]) return T[0].slice(1);
  if (x <= T[n][0]) return T[n].slice(1);
  const i = T.findIndex((r, k) => k < n && x <= r[0] && x >= T[k + 1][0]), a = T[i], b = T[i + 1], k = (a[0] - x) / (a[0] - b[0]);
  return a.slice(1).map((v, j) => v + (b[j + 1] - v) * k);
}
const soft = (T, x, w) => { const a = table(T, x - w), b = table(T, x), c = table(T, x + w); return b.map((v, j) => (a[j] + 2 * v + c[j]) / 4); };
// cuerpo de chapa: une anillos cerrados de puntos [x, y, z], todos con la misma cantidad; caras planas y puntas tapadas (o no)
// normales suaves salvo en las aristas vivas. La función de three junta los vértices en celdas de 1/100 de unidad: con el modelo
// en metros serían de un centímetro y dejaría parches, así que se calcula en milímetros
export const smooth = (g, angle = 0.6) => toCreasedNormals(g.scale(1e3, 1e3, 1e3), angle).scale(1e-3, 1e-3, 1e-3);
export function loft(rings, caps = true, open = false) {     // caps: tapa las dos puntas, sólo la primera ('a') o sólo la última ('b'). open: no une el último punto de cada contorno con el primero (queda abierto por ese lado)
  const pos = [], tri = (a, b, c) => pos.push(...a, ...b, ...c), M = rings[0].length;
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < (open ? M - 1 : M); j++) {
    const k = (j + 1) % M, a = rings[i][j], b = rings[i][k], c = rings[i + 1][j], d = rings[i + 1][k];
    tri(a, c, b); tri(b, c, d);
  }
  if (caps) for (const [r, flip] of [[rings[0], true], [rings[rings.length - 1], false]]) {
    if (caps !== true && (caps === 'a') !== flip) continue;
    const ext = [0, 1, 2].map(q => Math.max(...r.map(p => p[q])) - Math.min(...r.map(p => p[q]))), out = ext.indexOf(Math.min(...ext)), ax = [0, 1, 2].filter(q => q !== out);
    // la triangulación sale siempre en el mismo sentido: se compara con el del contorno, para que la tapa mire hacia donde miran los costados
    const c = r.map(p => new THREE.Vector2(p[ax[0]], p[ax[1]])), F = THREE.ShapeUtils.triangulateShape(c, []), W = F.reduce((s, f) => s + (c[f[1]].x - c[f[0]].x) * (c[f[2]].y - c[f[0]].y) - (c[f[1]].y - c[f[0]].y) * (c[f[2]].x - c[f[0]].x), 0), same = W * THREE.ShapeUtils.area(c) > 0;
    for (const f of F) flip === same ? tri(r[f[0]], r[f[1]], r[f[2]]) : tri(r[f[0]], r[f[2]], r[f[1]]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.computeVertexNormals(); return g;
}
// deja la superficie mirando hacia afuera (según el signo de su volumen)
export function outward(g) {
  const p = g.attributes.position, a = p.array; let v = 0;
  for (let i = 0; i < p.count; i += 3) { const [ax, ay, az, bx, by, bz, cx, cy, cz] = a.slice(i * 3, i * 3 + 9); v += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx); }
  if (v < 0) { for (let i = 0; i < p.count; i += 3) for (let k = 0; k < 3; k++) { const t = a[i * 3 + 3 + k]; a[i * 3 + 3 + k] = a[i * 3 + 6 + k]; a[i * 3 + 6 + k] = t; } g.computeVertexNormals(); }
  return g;
}
const shape = (pts, holes = []) => {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
  return s;
};
const slab = (pts, d, holes) => new THREE.ExtrudeGeometry(shape(pts, holes), { depth: d, bevelEnabled: false, curveSegments: 6 });
// plancha horizontal: contorno en planta [x, z], de la altura y0 a la y1
export function plate(pts, y0, y1, holes = []) {
  const zx = l => l.map(([x, z]) => [z, x]), g = slab(zx(pts), y1 - y0, holes.map(zx));
  g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)));
  return g.translate(0, y0, 0);
}
// plancha atravesada: contorno de frente [z, y], de x0 (adelante) a x1 (atrás)
export const across = (pts, x0, x1) => slab(pts, x0 - x1).rotateY(-Math.PI / 2).translate(x0, 0, 0);
// plancha de costado: contorno [x, y], de z0 a z1
export const flank = (pts, z0, z1, holes) => slab(pts, Math.abs(z1 - z0), holes).translate(0, 0, Math.min(z0, z1));
// contorno cerrado de una lámina de espesor t que sigue una línea quebrada (el espesor queda a la izquierda de la línea)
export function fold(line, t) {
  const n = line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d) || 1; return [p[0] - d[1] / L * t, p[1] + d[0] / L * t]; });
  return [...line, ...n.reverse()];
}
const both = half => [...half, ...half.slice().reverse().filter(([, z]) => z > 1e-6).map(([x, z]) => [x, -z])];   // contorno simétrico en planta
const mir = zs => [...zs.map(z => -z), ...zs.filter(z => z > 1e-9).reverse()];                                      // de afuera hacia el centro y de vuelta

// ——— largueros: una U abierta hacia arriba, con pestañas donde se apoya el piso ———
// paredes de adentro y de afuera (|z|) y borde de abajo, en m desde el eje delantero
const PLAN = [[0.44, 0.120, 0.226], [0.40, 0.142, 0.238], [0.36, 0.166, 0.255], [0.25, 0.222, 0.302], [0.15, 0.272, 0.341], [0, 0.2935, 0.358], [-0.10, 0.304, 0.362], [-0.20, 0.316, 0.371], [-0.27, 0.341, 0.402], [-0.30, 0.354, 0.419], [-0.40, 0.394, 0.462], [-0.52, 0.404, 0.473], [-0.66, 0.4125, 0.4815], [-2.45, 0.4125, 0.4815]];
const LOW = [[0.46, 0.400], [0.365, 0.400], [0.29, 0.341], [-0.86, 0.341], [-1.00, 0.377], [-1.10, 0.397], [-1.37, 0.459], [-2.45, 0.459]];
const LIP = [[0.15, 0.015], [0.13, 0], [-0.11, 0], [-0.13, 0.013], [-1.585, 0.015], [-1.60, 0], [-2.11, 0], [-2.125, 0.015], [-2.45, 0.015]];   // pestaña de afuera: falta junto a la torre y sobre la rueda de atrás
const TOP = 0.438, FLOOR = PISO - 0.0033;                               // adelante van a nivel, bajo el piso de la cabina; atrás tocan el piso de carga
export function railAt(x) {
  const [zi, zo] = soft(PLAN, x, 0.02), yb = soft(LOW, x, x > 0 ? 0.012 : 0.03)[0];
  const yt = x > -0.75 ? TOP : Math.min(FLOOR, yb + 0.097 - 0.009 * Math.min(1, Math.max(0, (-2.10 - x) / 0.24)));
  return { zi, zo, zc: (zi + zo) / 2, yb, yt, lip: table(LIP, x)[0] };
}
// travesaño delantero, en alas: su borde de adelante y de atrás según |z|
const FR = [[0, 0.527], [0.095, 0.527], [0.215, 0.605], [0.322, 0.607], [0.430, 0.545], [0.460, 0.530], [0.622, 0.530]], BK = [[0, 0.386], [0.045, 0.392], [0.130, 0.393], [0.250, 0.468], [0.290, 0.470], [0.430, 0.398], [0.622, 0.398]];
const edge = (T, z) => { const a = Math.abs(z); for (let i = 0; i < T.length - 1; i++) if (a <= T[i + 1][0]) return T[i][1] + (T[i + 1][1] - T[i][1]) * (a - T[i][0]) / (T[i + 1][0] - T[i][0]); return T[T.length - 1][1]; };
function railGeo(s) {
  const T = 0.0035, F = 0.0145, xs = [];
  for (let x = 0.437; x > -2.35; x -= x > 0.24 ? 0.0205 : x < -1.56 && x > -1.62 ? 0.015 : 0.047) xs.push(x); xs.push(-2.351);
  return loft(xs.map(x => {
    const { zi, zo, yb, yt, lip } = railAt(x), o = zo + Math.max(0.0002, lip);
    const P = [[zi - F, yt], [zi + T, yt], [zi + T, yb + T], [zo - T, yb + T], [zo - T, yt], [o, yt], [o, yt - T], [zo, yt - T], [zo, yb], [zi, yb], [zi, yt - T], [zi - F, yt - T]];
    return (s > 0 ? P : P.slice().reverse()).map(([z, y]) => [x > 0.38 ? Math.min(x, edge(BK, z) + 0.012 - (0.437 - x) * 0.6) : x, y, s * z]);   // la punta va cortada al sesgo, contra el travesaño delantero
  }));
}
// sección en U con pestañas arriba, como la de los largueros: borde de atrás y de adelante, fondo y cara de arriba
const channel = (xr, xf, yb, yt, f = 0.015, t = 0.003, k = 0.006) => [[xr, yt], [xr + f + t, yt], [xr + f + k + t, yb + t], [xf - f - k - t, yb + t], [xf - f - t, yt], [xf, yt], [xf, yt - t], [xf - f, yt - t], [xf - f - k, yb], [xr + f + k, yb], [xr + f, yt - t], [xr, yt - t]];

// ——— marco de la suspensión: una U dada vuelta, apernada bajo los largueros, que baja hacia el centro ———
const MF = { front: [[0, 0.204], [0.11, 0.204], [0.14, 0.196], [0.30, 0.187], [0.3245, 0.170]], rear: [[0, 0.068], [0.13, 0.066], [0.20, 0.050], [0.28, 0.032], [0.30, 0.030], [0.3245, 0.045]],
  top: [[0, 0.324], [0.18, 0.325], [0.2535, 0.330], [0.28, 0.3395], [0.33, 0.3395]], low: [[0, 0.287], [0.2535, 0.289], [0.30, 0.313], [0.33, 0.313]] };
function marcoGeo() {
  const f = 0.012, g = 0.006, t = 0.004;
  return loft(mir([0.3245, 0.315, 0.30, 0.28, 0.2535, 0.22, 0.18, 0.14, 0.11, 0.05, 0]).map(z => {
    const xr = edge(MF.rear, z), xf = edge(MF.front, z), yT = edge(MF.top, z), yB = edge(MF.low, z);
    return [[xr, yB], [xr, yB + t], [xr + f, yB + t], [xr + f + g, yT], [xf - f - g, yT], [xf - f, yB + t], [xf, yB + t], [xf, yB], [xf - f - t, yB], [xf - f - g - t, yT - t], [xr + f + g + t, yT - t], [xr + f + t, yB]].map(([x, y]) => [x, y, z]);
  }));
}

// para el esquema: el travesaño delantero y el marco de la suspensión en planta, como contornos [x, z]
const outline = (F, B, w) => { const zs = [...new Set([...F, ...B].map(p => p[0]))].filter(z => z <= w).sort((a, b) => a - b), all = [...zs.map(z => -z).reverse(), ...zs.filter(z => z > 0)]; return [...all.map(z => [edge(F, z), z]), ...all.reverse().map(z => [edge(B, z), z])]; };
export const PLANTA = { delantero: outline(FR, BK, 0.622), marco: outline(MF.front, MF.rear, 0.3245) };

// torre del puntal: chapa que sube desde el larguero y se dobla hacia afuera, donde se aperna el apoyo
const TWR = STRUT.T[1] + 0.0025, UP = TWR - 0.6565;                                       // UP: cuánto más alta que en el dibujo del manual, que muestra el furgón cargado
const roofY = (x, z) => TWR + (z - 0.456) * 0.105 + (x + 0.049) * 0.092;          // el techo va perpendicular al puntal: sube hacia afuera y hacia adelante
const leaned = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...lean([p.getX(i), p.getY(i), p.getZ(i)])); g.computeVertexNormals(); return g; };
const lean = ([x, y, z]) => [x > 0.020 ? 0.020 + (x - 0.020) * (1 - 0.90 * Math.max(0, Math.min(1, (y - 0.590) / 0.095))) : x, y, z];   // arriba el frente se mete hacia atrás, como el de la caja de los asientos
const TOWER = { end: x => (x <= 0.087 ? 0.600 : edge([[0.087, 0.600], [0.090, 0.480], [0.098, 0.436], [0.106, 0.412]], x)) };
const towerSkin = x => { const w = railAt(x).zo + 0.0012, e = TOWER.end(x), d = (x + 0.049) * 0.092; return [[w, 0.346], [w, 0.560 + UP + d], [w + 0.002, 0.592 + UP + d], [w + 0.009, 0.618 + UP + d], [w + 0.022, 0.6385 + UP + d], [w + 0.036, roofY(x, w + 0.036) - 0.001], [Math.max(e, w + 0.040), roofY(x, Math.max(e, w + 0.040))]]; };

export function buildFrame(A, { rbox, cylX, cylY, cylZ, tube }) {
  const B = (geo, o = {}) => A('bastidor', geo, o.kind || 'steel', { double: true, ...o });
  const run = (zs, sec) => B(loft(mir(zs).map(z => sec(Math.abs(z)).map(([x, y]) => [x, y, z]))));    // travesaño: su sección según |z|
  const S = [1, -1];
  for (const s of S) {
    B(railGeo(s));
    for (const [x, y, r] of [[-1.4475, 0.5034, 0.019], [-2.309, 0.5087, 0.0225]]) for (const q of [1, -1]) B(cylZ(r, 0.0015, 22), { kind: 'dark', p: [x, y, s * (q > 0 ? railAt(x).zo + 0.0003 : railAt(x).zi - 0.0003)] });   // agujeros de los costados
  }

  // ——— travesaño delantero: en alas, sobre la punta de los largueros; lleva los tirantes y la caja de dirección ———
  run([0.622, 0.600, 0.550, 0.500, 0.460, 0.430, 0.395, 0.360, 0.322, 0.290, 0.250, 0.215, 0.175, 0.130, 0.095, 0.045, 0], z => channel(edge(BK, z), edge(FR, z), 0.400, 0.4455, 0.017));
  for (const s of S) {
    B(rbox(0.055, 0.036, 0.070, 0.004), { p: [0.556, 0.424, s * 0.496] });                                              // soporte del parachoques
    // soporte del tirante: plancha atravesada con su agujero, dos costados y dos alas apernadas bajo el travesaño
    const g = { p: [0.500, 0, s * 0.195], r: [0, s * 0.511, 0] };
    B(rbox(0.005, 0.110, 0.074, 0.001).translate(0, 0.344, 0), g);
    for (const q of [1, -1]) {
      B(flank([[-0.034, 0.399], [0.058, 0.399], [0.058, 0.356], [-0.008, 0.289], [-0.034, 0.289]], q * 0.0345, q * 0.0385), g);
      B(rbox(0.105, 0.004, 0.036, 0.001).translate(0.014, 0.397, q * 0.054), g);
      for (const dx of [-0.021, 0.050]) B(cylY(0.0075, 0.008, 6).translate(dx, 0.391, q * 0.056), { ...g, kind: 'chrome' });
    }
  }

  // ——— travesaño bajo los asientos: caja baja bajo la plataforma, que pasa sobre el motor, baja a los largueros y sale hasta los costados ———
  run([0.472, 0.440, 0.380, 0.270, 0.220, 0.170, 0.120, 0], z => {
    const xr = -edge([[0, 0.530], [0.170, 0.530], [0.220, 0.518], [0.270, 0.505], [0.5, 0.505]], z), xf = -edge([[0, 0.402], [0.120, 0.402], [0.150, 0.415], [0.5, 0.415]], z), c = 0.006;
    const yt = SEAT - 0.0045, yb = edge([[0, SEAT - 0.0300], [0.270, SEAT - 0.0300], [0.380, SEAT - 0.0560], [0.5, SEAT - 0.0560]], z);
    return [[xr, yb + c], [xr, yt - c], [xr + c, yt], [xf - c, yt], [xf, yt - c], [xf, yb + c], [xf - c, yb], [xr + c, yb]];
  });
  B(plate([[-0.404, -0.107], [-0.404, 0.112], [-0.441, 0.112], [-0.441, -0.107]], SEAT - 0.0045, SEAT - 0.0020, [-0.038, 0.043].map(z => Array.from({ length: 14 }, (_, k) => [-0.419 + Math.cos(k / 7 * Math.PI) * 0.0085, z + Math.sin(k / 7 * Math.PI) * 0.0085]))));   // placa del centro, con sus agujeros
  for (const s of S) {
    B(rbox(0.088, SEAT - 0.0100 - 0.438, 0.078, 0.006), { p: [-0.460, (SEAT - 0.0100 + 0.438) / 2, s * 0.432] });                                             // bajada al larguero
    const out = [[-0.325, 0.445], [-0.325, 0.600], [-0.520, 0.600], [-0.520, 0.475]].map(([x, z]) => [x, s * z]);
    B(plate(out, 0.438, 0.442, [[[-0.375, 0.508], [-0.375, 0.588], [-0.465, 0.588], [-0.465, 0.508]].map(([x, z]) => [x, s * z])]));
    for (const x of [-0.325, -0.517]) B(rbox(0.003, 0.030, 0.140, 0.001), { p: [x - 0.0015, 0.425, s * 0.529] });       // orillas dobladas
    B(rbox(0.195, 0.030, 0.003, 0.001), { p: [-0.4225, 0.425, s * 0.5985] });
  }

  // ——— travesaños del 3 al 8, entre las paredes de los largueros ———
  const W = 0.4115;
  // el 3 se arquea y se aplana para pasar entre el piso y el motor de partida, y el 4 sobre la cola de la caja (el plano no trae las alturas)
  run([W, 0.395, 0.350, 0.310, 0.250, 0.200, 0.135, 0.125, 0], z => { const a = edge([[0, 1], [0.20, 1], [0.31, 0.60], [0.395, 0.06], [W, 0]], z), yt = 0.437 + (FLOOR - 0.0006 - 0.437) * a; return channel(-edge([[0, 0.765], [0.125, 0.765], [0.135, 0.757], [0.31, 0.757], [0.395, 0.737], [W, 0.737]], z), -0.711, yt - 0.044 + 0.0285 * a, yt, 0.008); });
  const up4 = z => 0.057 * edge([[0, 1], [0.15, 1], [0.25, 0.35], [0.33, 0], [W, 0]], z);
  run([W, 0.33, 0.29, 0.25, 0.20, 0.15, 0.08, 0], z => channel(-edge([[0, 1.072], [0.25, 1.072], [0.32, 1.050], [W, 1.050]], z), -0.992, 0.431 + up4(z), 0.479 + up4(z), 0.014));
  run([W, 0], () => channel(-1.428, -1.340, 0.503, PISO - 0.0054, 0.019));
  run([W, 0.33, 0.29, 0], z => channel(-edge([[0, 1.625], [0.29, 1.625], [0.33, 1.617], [W, 1.617]], z), -1.584, 0.512, 0.556, 0.008));
  run([W, 0], () => channel(-1.912, -1.811, 0.515, FLOOR, 0.021));
  run([W, 0.23, 0.17, 0.08, 0], z => channel(-edge([[0, 2.187], [0.13, 2.187], [0.17, 2.176], [W, 2.176]], z), -2.140, 0.5155, FLOOR, 0.010));
  for (const z of [-0.095, 0.155]) B(rbox(0.097, 0.006, 0.024, 0.002), { p: [-0.9895, 0.4315 + up4(z), z] });          // orejas del 4: ahí cuelga el soporte de la caja
  B(rbox(0.042, 0.038, 0.146, 0.003), { p: [-1.4442, 0.5332, 0.005] });                                                   // soporte de atrás del 5
  for (const z of [-0.162, 0.079]) B(tube([[-1.600, 0.516, z], [-1.566, 0.512, z], [-1.545, 0.503, z * 0.995], [-1.538, 0.493, z]], 0.006, false, 12));   // ganchos del cable del freno de mano, en el 6
  // travesaño de atrás, bajo el umbral del portalón
  B(plate(both([[-2.346, 0], [-2.346, 0.577], [-2.3912, 0.577], [-2.3912, 0]]), PISO - 0.0072, PISO - 0.0032));
  B(plate(both([[-2.3900, 0], [-2.3900, 0.577], [-2.396, 0.577], [-2.396, 0.400], [-2.412, 0.355], [-2.430, 0.335], [-2.4370, 0.318], [-2.4370, 0]]), 0.4975, 0.5015));   // el plano lo dibuja hasta −2,475; aquí termina contra el portalón, que las fotos ponen 3 cm antes
  const y9 = 0.4865;                                                                                                       // su fondo: el más bajo que libra la rueda de repuesto
  for (const x of [-2.3525, -2.391]) B(across([[-0.577, y9], [0.577, y9], [0.577, PISO - 0.0052], [-0.577, PISO - 0.0052]], x, x - 0.004));
  B(rbox(0.042, 0.004, 1.154, 0.001), { p: [-2.3737, y9 + 0.002, 0] });
  // brazos de apoyo de la carrocería, por fuera de los largueros
  for (const s of S) for (const [x, w0, w1, z1] of [[-1.256, 0.040, 0.026, 0.590], [-1.4355, 0.015, 0.015, 0.612]]) { const r = railAt(x), z0 = r.zo; B(plate([[x - w0 / 2, z0], [x + w0 / 2, z0], [x + w1 / 2, z1], [x - w1 / 2, z1]].map(([a, z]) => [a, s * z]), r.yt - 0.030, r.yt - 0.004)); }
  { const x = -0.878, r = railAt(x); B(plate([[x - 0.018, -r.zo], [x + 0.018, -r.zo], [x + 0.012, -0.590], [x - 0.012, -0.590]], r.yt - 0.030, r.yt - 0.004)); }
  { const y = railAt(-0.82).yt - 0.018; B(tube([[-0.848, y, 0.478], [-0.846, y + 0.007, 0.512], [-0.834, y + 0.0155, 0.546], [-0.808, y + 0.0165, 0.568], [-0.788, y + 0.0165, 0.572]], 0.0085, false, 26)); }   // gancho del lado derecho: en él descansa el cuello de llenado
  for (const x of [-1.0975, -1.4725]) B(rbox(0.055, 0.040, 0.020, 0.002), { p: [x, railAt(x).yb + 0.030, 0.4025] });      // asientos en el larguero derecho
  B(rbox(0.032, 0.040, 0.020, 0.002), { p: [-1.322, railAt(-1.322).yb + 0.034, -0.4025] });

  // ——— torres de los puntales ———
  for (const s of S) {
    const xs = [0.106, 0.098, 0.090, 0.087, 0.04, -0.01, -0.06, -0.133];
    B(loft(xs.map(x => { const P = fold(towerSkin(x), -0.003); return (s > 0 ? P : P.slice().reverse()).map(([z, y]) => lean([x, y, s * z])); })), { kind: 'floorp' });
    for (const [x, zw] of [[0.087, 0.350], [-0.130, 0.367]]) B(leaned(across([[zw, 0.430], [zw + 0.030, 0.430], [0.450, 0.595], [0.600, 0.640], [0.600, roofY(x, 0.600) - 0.002], [0.408, roofY(x, 0.408) - 0.002], [zw + 0.010, 0.612 + UP + (x + 0.049) * 0.092], [zw, 0.560 + UP]].map(([z, y]) => [s * z, y]), x, x - 0.003)), { kind: 'floorp' });   // costados
    B(leaned(loft([0.035, -0.100].map(x => [[0.598, 0], [0.6245, 0.0015], [0.6245, -0.0015], [0.598, -0.003]].map(([z, y]) => [x, roofY(x, 0.600) + y, s * z])))), { kind: 'floorp' });   // orilla que va al costado de la carrocería
  }

  // ——— marco de la suspensión, con el asiento de la palanca central y las horquillas de las bandejas ———
  B(marcoGeo());
  B(cylY(0.028, 0.021, 26), { p: [0.117, 0.334, 0] });
  for (const s of S) {
    for (const x of [0.150, 0.057]) { B(cylY(0.0095, 0.009, 6), { kind: 'chrome', p: [x, 0.331, s * 0.3035] }); B(cylY(0.014, 0.002, 18), { p: [x, 0.3362, s * 0.3035] }); }
    B(plate([[0.079, 0.066], [0.079, 0.181], [-0.003, 0.176], [-0.003, 0.120], [0.022, 0.092]].map(([x, z]) => [x, s * z]), 0.283, 0.287));
    for (const x of [0.0765, -0.0045]) B(flank([[-0.027, 0.285], [0.027, 0.285], [0.018, 0.231], [0.010, 0.2245], [-0.010, 0.2245], [-0.018, 0.231]], -0.002, 0.002).rotateY(Math.PI / 2).translate(x, 0, s * 0.148));   // horquilla del pivote de la bandeja
  }
}
