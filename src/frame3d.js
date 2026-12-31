// Bastidor del furgón de piso estándar. La planta sale del plano con cotas del manual (hoja 19-13); la altura, adelante de su dibujo
// de la suspensión (16-2) y atrás de tres fotos de un furgón gemelo (±1 cm): dos largueros en U que adelante se cierran hacia el
// centro y atrás suben hasta quedar a nivel, bajo el piso de carga; nueve travesaños, las torres de los puntales y el marco de la
// suspensión. Los travesaños de atrás van a ras con la cara de arriba de los largueros: así se ven los dos que asoman en la foto.
import * as THREE from 'three';
import { PISO, SEAT, STRUT, LIFT } from './geom.js';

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
// sombreado suave en las curvas y con filo en las esquinas: en cada punta de cada cara promedia las normales de las caras que llegan a ese
// punto y se doblan menos de `angle`. Pesan el área y el ángulo en la punta: así las caras planas siguen planas y la curva queda en la
// esquina. Los puntos iguales se juntan en casilleros de 5 µm. Las tapas de una pieza extruida no se mezclan con su canto
export function smooth(g, angle = 0.6) {
  const lids = g.type === 'ExtrudeGeometry' ? g.groups.filter(q => q.materialIndex === 0) : [];
  if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position.array, L = p.length, n = L / 3, lim = Math.cos(angle), F = new Float32Array(L), N = new Float32Array(L), W = new Float32Array(n), K = new Int32Array(L), next = new Int32Array(n), H = new Int32Array(n), flat = new Uint8Array(n);
  let m = 256; while (m < n) m *= 2;
  const head = new Int32Array(m).fill(-1); for (const q of lids) flat.fill(1, q.start, q.start + q.count);
  for (let i = 0; i < L; i++) K[i] = Math.round(p[i] * 2e5);
  for (let a = 0, t = 0; t < n; a += 9, t += 3) {
    const ux = p[a + 3] - p[a], uy = p[a + 4] - p[a + 1], uz = p[a + 5] - p[a + 2], vx = p[a + 6] - p[a], vy = p[a + 7] - p[a + 1], vz = p[a + 8] - p[a + 2], wx = vx - ux, wy = vy - uy, wz = vz - uz;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, d = Math.sqrt(x * x + y * y + z * z), k = d > 1e-14 ? 1 / d : 0;
    for (let i = a; i < a + 9; i += 3) { F[i] = x * k; F[i + 1] = y * k; F[i + 2] = z * k; }
    W[t] = d * Math.atan2(d, ux * vx + uy * vy + uz * vz); W[t + 1] = d * Math.atan2(d, -ux * wx - uy * wy - uz * wz); W[t + 2] = d * Math.atan2(d, vx * wx + vy * wy + vz * wz);
  }
  for (let i = 0, a = 0; i < n; i++, a += 3) {
    if (flat[i]) continue;
    let h = Math.imul(K[a], 73856093) ^ Math.imul(K[a + 1], 19349663) ^ Math.imul(K[a + 2], 83492791); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = (h ^ (h >>> 13)) & (m - 1);
    H[i] = h; next[i] = head[h]; head[h] = i;
  }
  for (let i = 0, a = 0; i < n; i++, a += 3) {
    const fx = F[a], fy = F[a + 1], fz = F[a + 2]; let x = 0, y = 0, z = 0;
    if (!flat[i]) for (let j = head[H[i]]; j >= 0; j = next[j]) {
      const b = 3 * j; if (K[b] !== K[a] || K[b + 1] !== K[a + 1] || K[b + 2] !== K[a + 2] || fx * F[b] + fy * F[b + 1] + fz * F[b + 2] <= lim) continue;
      x += F[b] * W[j]; y += F[b + 1] * W[j]; z += F[b + 2] * W[j];
    }
    const d = Math.sqrt(x * x + y * y + z * z); if (d > 0) { N[a] = x / d; N[a + 1] = y / d; N[a + 2] = z / d; } else { N[a] = fx; N[a + 1] = fy || (fx || fz ? 0 : 1); N[a + 2] = fz; }
  }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.userData.smooth = true; return g;
}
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
const LOW = [[0.46, 0.400 + LIFT], [0.365, 0.400 + LIFT], [0.29, 0.341 + LIFT], [-0.86, 0.341 + LIFT], [-1.00, 0.383], [-1.10, 0.401], [-1.37, 0.459], [-2.45, 0.459]];
const FIN = [[0.160, 0.0145], [0.110, 0.0006], [-0.420, 0.0006], [-0.470, 0.0145]];                                              // pestaña de adentro: bajo la caja de los asientos no asoma de la lata (fotos de este furgón)
const LIP = [[0.15, 0.015], [0.13, 0], [-0.11, 0], [-0.13, 0.013], [-1.585, 0.015], [-1.60, 0], [-2.11, 0], [-2.125, 0.015], [-2.45, 0.015]];   // pestaña de afuera: falta junto a la torre y sobre la rueda de atrás
export const TOP = 0.438 + LIFT; const FLOOR = PISO - 0.0033;                               // adelante van a nivel, bajo el piso de la cabina; atrás tocan el piso de carga
export function railAt(x) {
  const [zi, zo] = soft(PLAN, x, 0.02), yb = soft(LOW, x, x > 0 ? 0.012 : 0.03)[0];
  const yt = x > -0.75 ? TOP : Math.min(FLOOR, yb + 0.097 - 0.009 * Math.min(1, Math.max(0, (-2.10 - x) / 0.24)));
  return { zi, zo, zc: (zi + zo) / 2, yb, yt, lip: table(LIP, x)[0] };
}
// travesaño delantero, en alas: su borde de adelante y de atrás según |z|
const FR = [[0, 0.527], [0.095, 0.527], [0.215, 0.605], [0.322, 0.607], [0.430, 0.545], [0.460, 0.530], [0.622, 0.530]], BK = [[0, 0.386], [0.045, 0.392], [0.130, 0.393], [0.250, 0.468], [0.290, 0.470], [0.430, 0.398], [0.622, 0.398]];
const edge = (T, z) => { const a = Math.abs(z); for (let i = 0; i < T.length - 1; i++) if (a <= T[i + 1][0]) return T[i][1] + (T[i + 1][1] - T[i][1]) * (a - T[i][0]) / (T[i + 1][0] - T[i][0]); return T[T.length - 1][1]; };
function railGeo(s) {
  const T = 0.0035, xs = [];
  for (let x = 0.437; x > -2.35; x -= x > 0.24 ? 0.0205 : x < -1.56 && x > -1.62 ? 0.015 : 0.047) xs.push(x); xs.push(-2.351);
  return loft(xs.map(x => {
    const { zi, zo, yb, yt, lip } = railAt(x), F = table(FIN, x)[0], o = zo + Math.max(0.0002, lip);
    const P = [[zi - F, yt], [zi + T, yt], [zi + T, yb + T], [zo - T, yb + T], [zo - T, yt], [o, yt], [o, yt - T], [zo, yt - T], [zo, yb], [zi, yb], [zi, yt - T], [zi - F, yt - T]];
    return (s > 0 ? P : P.slice().reverse()).map(([z, y]) => [x > 0.38 ? Math.min(x, edge(BK, z) + 0.012 - (0.437 - x) * 0.6) : x, y, s * z]);   // la punta va cortada al sesgo, contra el travesaño delantero
  }));
}
// sección en U con pestañas arriba, como la de los largueros: borde de atrás y de adelante, fondo y cara de arriba
const channel = (xr, xf, yb, yt, f = 0.015, t = 0.003, k = 0.006) => [[xr, yt], [xr + f + t, yt], [xr + f + k + t, yb + t], [xf - f - k - t, yb + t], [xf - f - t, yt], [xf, yt], [xf, yt - t], [xf - f, yt - t], [xf - f - k, yb], [xr + f + k, yb], [xr + f, yt - t], [xr, yt - t]];

// ——— marco de la suspensión: una U dada vuelta, apernada bajo los largueros, que baja hacia el centro ———
const up = ([z, y]) => [z, y + LIFT];
const MF = { front: [[0, 0.204], [0.11, 0.204], [0.14, 0.196], [0.30, 0.187], [0.3245, 0.170]], rear: [[0, 0.068], [0.13, 0.066], [0.20, 0.050], [0.28, 0.032], [0.30, 0.030], [0.3245, 0.045]],
  top: [[0, 0.324], [0.18, 0.325], [0.2535, 0.330], [0.28, 0.3395], [0.33, 0.3395]].map(up), low: [[0, 0.287], [0.2535, 0.289], [0.30, 0.313], [0.33, 0.313]].map(up) };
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
// la piel: por debajo de la repisa, la pared de la torre baja por fuera del larguero; de ahí hacia atrás empieza en la repisa
const towerSkin = x => { const w = railAt(x).zo + 0.0012, e = TOWER.end(x), D = domo(Math.min(x, 0.087)), P = D.map(([z, y]) => (z <= e ? [z, y] : [e, alto(D, e)])), z0 = D[0][0]; return [...(x > -0.134 ? [[w, 0.346 + LIFT], [w, 0.4560]] : [[z0 + 0.0006, 0.4700], [z0 + 0.0003, 0.4740]]), ...P]; };

// ════════ lata de la cabina sobre los largueros ════════
// La torre del puntal y el paso de rueda son una sola chapa; a su pie, una repisa tapa el larguero por arriba y atrás sube como un reborde. Medida en tres fotos de
// este furgón, bajo el asiento del copiloto, enlazadas entre sí (± 5 mm; hacia afuera, donde casi no se ve, ± 2 cm). El otro lado va en espejo: calza a ± 1,5 cm
// con dos fotos de un furgón gemelo. Cada corte: x y sus doce puntos [|z|, y], desde el pie hacia afuera
const DOMO = [
  [0.0870, [[0.3520, 0.478], [0.3520, 0.560], [0.3530, 0.625], [0.3570, 0.650], [0.3660, 0.665], [0.3800, 0.6750], [0.4000, 0.6810], [0.4300, 0.6880], [0.4700, 0.6950], [0.5200, 0.7010], [0.5600, 0.7045], [0.600, 0.7060]]],
  [0.0000, [[0.3580, 0.478], [0.3580, 0.560], [0.3585, 0.630], [0.3620, 0.655], [0.3700, 0.668], [0.3830, 0.6770], [0.4020, 0.6840], [0.4300, 0.6910], [0.4700, 0.6960], [0.5200, 0.7015], [0.5600, 0.7045], [0.600, 0.7060]]],
  [-0.0600, [[0.3680, 0.480], [0.3680, 0.560], [0.3680, 0.625], [0.3705, 0.650], [0.3780, 0.661], [0.3895, 0.6710], [0.4050, 0.6820], [0.4260, 0.6905], [0.4620, 0.6965], [0.5120, 0.7010], [0.5600, 0.7045], [0.600, 0.7060]]],
  [-0.1000, [[0.3805, 0.481], [0.3805, 0.560], [0.3805, 0.638], [0.3835, 0.661], [0.3905, 0.674], [0.4000, 0.6835], [0.4130, 0.6895], [0.4330, 0.6940], [0.4660, 0.6985], [0.5120, 0.7025], [0.5600, 0.7050], [0.600, 0.7060]]],
  [-0.1400, [[0.3880, 0.482], [0.3880, 0.560], [0.3885, 0.635], [0.3920, 0.659], [0.4000, 0.673], [0.4140, 0.6865], [0.4320, 0.6950], [0.4550, 0.7005], [0.4850, 0.7028], [0.5200, 0.7035], [0.5600, 0.7035], [0.600, 0.7030]]],
  [-0.1600, [[0.3920, 0.483], [0.3920, 0.545], [0.3940, 0.600], [0.3995, 0.636], [0.4085, 0.656], [0.4210, 0.6720], [0.4400, 0.6880], [0.4620, 0.6965], [0.4920, 0.6995], [0.5250, 0.7005], [0.5600, 0.7005], [0.600, 0.7000]]],
  [-0.1800, [[0.3970, 0.485], [0.3970, 0.540], [0.3990, 0.590], [0.4050, 0.622], [0.4150, 0.644], [0.4280, 0.6600], [0.4460, 0.6760], [0.4660, 0.6860], [0.4950, 0.6920], [0.5300, 0.6950], [0.5650, 0.6960], [0.600, 0.6960]]],
  [-0.2000, [[0.4030, 0.488], [0.4030, 0.535], [0.4060, 0.580], [0.4130, 0.610], [0.4230, 0.635], [0.4370, 0.6540], [0.4540, 0.6670], [0.4740, 0.6745], [0.5000, 0.6790], [0.5300, 0.6815], [0.5650, 0.6825], [0.600, 0.6825]]],
  [-0.2200, [[0.4090, 0.490], [0.4090, 0.525], [0.4130, 0.560], [0.4200, 0.592], [0.4300, 0.619], [0.4440, 0.6390], [0.4620, 0.6505], [0.4820, 0.6575], [0.5080, 0.6615], [0.5350, 0.6635], [0.5650, 0.6645], [0.600, 0.6645]]],
  [-0.2400, [[0.4160, 0.4915], [0.4160, 0.520], [0.4200, 0.550], [0.4280, 0.578], [0.4400, 0.600], [0.4550, 0.6160], [0.4730, 0.6270], [0.4930, 0.6335], [0.5150, 0.6370], [0.5400, 0.6390], [0.5680, 0.6400], [0.600, 0.6400]]],
  [-0.2600, [[0.4230, 0.493], [0.4230, 0.515], [0.4280, 0.540], [0.4370, 0.563], [0.4490, 0.582], [0.4650, 0.5960], [0.4830, 0.6045], [0.5020, 0.6095], [0.5220, 0.6125], [0.5450, 0.6140], [0.5700, 0.6145], [0.600, 0.6145]]],
  [-0.2800, [[0.4300, 0.4945], [0.4310, 0.510], [0.4370, 0.530], [0.4470, 0.549], [0.4600, 0.564], [0.4760, 0.5755], [0.4940, 0.5825], [0.5120, 0.5865], [0.5320, 0.5885], [0.5530, 0.5895], [0.5750, 0.5900], [0.600, 0.5900]]],
  [-0.3000, [[0.4380, 0.496], [0.4400, 0.507], [0.4470, 0.522], [0.4580, 0.536], [0.4720, 0.547], [0.4880, 0.5555], [0.5050, 0.5605], [0.5220, 0.5635], [0.5400, 0.5650], [0.5600, 0.5660], [0.5800, 0.5660], [0.600, 0.5660]]],
  [-0.3200, [[0.4480, 0.497], [0.4510, 0.504], [0.4590, 0.514], [0.4700, 0.523], [0.4840, 0.5310], [0.5000, 0.5365], [0.5160, 0.5395], [0.5320, 0.5415], [0.5490, 0.5425], [0.5660, 0.5430], [0.5830, 0.5430], [0.600, 0.5430]]],
  [-0.3400, [[0.4590, 0.4968], [0.4630, 0.5000], [0.4720, 0.5047], [0.4840, 0.5090], [0.4970, 0.5120], [0.5110, 0.5142], [0.5260, 0.5155], [0.5410, 0.5162], [0.5560, 0.5165], [0.5710, 0.5165], [0.5860, 0.5165], [0.600, 0.5165]]],
  [-0.3580, [[0.4700, 0.4958], [0.4750, 0.4968], [0.4850, 0.4982], [0.4960, 0.4994], [0.5080, 0.5002], [0.5210, 0.5007], [0.5340, 0.5010], [0.5470, 0.5012], [0.5600, 0.5012], [0.5730, 0.5012], [0.5860, 0.5012], [0.600, 0.5012]]],
  [-0.3700, [[0.4780, 0.4955], [0.4820, 0.4956], [0.4920, 0.4957], [0.5030, 0.4958], [0.5150, 0.4959], [0.5270, 0.4959], [0.5390, 0.4959], [0.5510, 0.4959], [0.5630, 0.4959], [0.5750, 0.4959], [0.5870, 0.4959], [0.600, 0.4959]]]];
const domo = x => { const n = DOMO.length - 1; if (x >= DOMO[0][0]) return DOMO[0][1]; if (x <= DOMO[n][0]) return DOMO[n][1]; const i = DOMO.findIndex((d, k) => k < n && x <= d[0] && x >= DOMO[k + 1][0]), [xa, A] = DOMO[i], [xb, B] = DOMO[i + 1], t = (xa - x) / (xa - xb); return A.map((p, k) => [p[0] + (B[k][0] - p[0]) * t, p[1] + (B[k][1] - p[1]) * t]); };
const alto = (P, z) => { for (let i = 0; i < P.length - 1; i++) { const [a, y0] = P[i], [b, y1] = P[i + 1]; if (z >= a && z <= b && b > a) return y0 + (y1 - y0) * (z - a) / (b - a); } return P[P.length - 1][1]; };
// repisa: orilla de adentro, sobre la pared del larguero, y su altura; junto al paso de rueda va una lonja 4 a 8 mm más alta, de punta redonda
const ORILLA = [[0.100, 0.2955], [-0.041, 0.2955], [-0.068, 0.2980], [-0.100, 0.3025], [-0.143, 0.3100], [-0.187, 0.3170], [-0.212, 0.3220], [-0.246, 0.3300], [-0.283, 0.3475], [-0.304, 0.3575], [-0.334, 0.3710], [-0.366, 0.3855], [-0.390, 0.3950], [-0.430, 0.3990], [-0.470, 0.3960], [-0.490, 0.3930]];
const BASE = [[0.100, 0.4690, 0], [-0.050, 0.4690, 0.0030], [-0.090, 0.4695, 0.0035], [-0.130, 0.4685, 0.0035], [-0.170, 0.4682, 0.0048], [-0.210, 0.4722, 0.0044], [-0.250, 0.4750, 0.0078], [-0.280, 0.4808, 0.0045], [-0.310, 0.4868, 0.0010], [-0.330, 0.4896, 0], [-0.362, 0.4945, 0], [-0.400, 0.4988, 0], [-0.430, 0.5030, 0]], LONJA = [[0.100, 0.3560], [-0.075, 0.3550], [-0.122, 0.3505], [-0.164, 0.3500], [-0.222, 0.3600], [-0.300, 0.3800]];
const suave = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const piso = (x, z) => { const [b, h] = table(BASE, x), k = suave((x + 0.362) / 0.060); return b + 0.10 * (Math.min(z, 0.345) - 0.310) * k + h * suave((z - soft(LONJA, x, 0.02)[0] + 0.0075) / 0.0150) * suave((-0.0485 - x) / 0.0140); };
// reborde de atrás: desde la repisa sube curvo hasta una arista, 3 a 4 cm sobre el piso de carga, y de ahí sigue casi plano hasta la cara del escalón
const REBORDE = [[-0.4300, 0.5030], [-0.4450, 0.5105], [-0.4580, 0.5205], [-0.4650, 0.5275], [-0.4710, 0.5350], [-0.4765, 0.5440], [-0.4815, 0.5560], [-0.4848, 0.5700], [-0.4866, 0.5830], [-0.4874, 0.5940], [-0.4888, 0.5985], [-0.4950, 0.5998], [-0.5230, 0.5972], [-0.5560, 0.5940], [-0.5830, 0.5915]];
const cae = (y, z) => 0.26 * Math.max(0, 0.474 - z) * suave((y - 0.572) / 0.018);                          // cuánto baja la arista hacia el centro del furgón
export const HOYO = [-0.3780, -0.4650, 0.5120, 0.5880];                    // agujero grande de la repisa, junto a la puerta [x, x, |z|, |z|]
export const lataY = (x, z) => (z < soft(ORILLA, x, 0.01)[0] ? -1 : x > DOMO[DOMO.length - 1][0] && z >= domo(x)[0][0] ? alto(domo(x), z) : x < -0.430 ? table(REBORDE, x)[0] : piso(x, z));

// alto de esa lata en un punto [x, |z|], para lo que va apoyado encima
export const vaultY = (s, x, z) => lataY(x, z);

export function buildFrame(A, { rbox, cylX, cylY, cylZ, tube }) {
  const B = (geo, o = {}) => A('bastidor', geo, o.kind || 'steel', { double: true, ...o });
  const run = (zs, sec) => B(loft(mir(zs).map(z => sec(Math.abs(z)).map(([x, y]) => [x, y, z]))));    // travesaño: su sección según |z|
  const S = [1, -1];
  for (const s of S) {
    B(railGeo(s));
    for (const [x, y, r] of [[-1.4475, 0.5034, 0.019], [-2.309, 0.5087, 0.0225]]) for (const q of [1, -1]) B(cylZ(r, 0.0015, 22), { kind: 'dark', p: [x, y, s * (q > 0 ? railAt(x).zo + 0.0003 : railAt(x).zi - 0.0003)] });   // agujeros de los costados
  }

  // ——— travesaño delantero: en alas, sobre la punta de los largueros; lleva los tirantes y la caja de dirección ———
  run([0.622, 0.600, 0.550, 0.500, 0.460, 0.430, 0.395, 0.360, 0.322, 0.290, 0.250, 0.215, 0.175, 0.130, 0.095, 0.045, 0], z => channel(edge(BK, z), edge(FR, z), 0.400 + LIFT, TOP, 0.017));
  for (const s of S) {
    B(rbox(0.055, 0.036, 0.070, 0.004), { p: [0.556, TOP - 0.0185, s * 0.496] });                                              // soporte del parachoques
    // soporte del tirante: plancha atravesada con su agujero, dos costados y dos alas apernadas bajo el travesaño
    const g = { p: [0.500, LIFT, s * 0.195], r: [0, s * 0.511, 0] };
    B(rbox(0.005, 0.110, 0.074, 0.001).translate(0, 0.344, 0), g);
    for (const q of [1, -1]) {
      B(flank([[-0.034, 0.399], [0.058, 0.399], [0.058, 0.356], [-0.008, 0.289], [-0.034, 0.289]], q * 0.0345, q * 0.0385), g);
      B(rbox(0.105, 0.004, 0.036, 0.001).translate(0.014, 0.397, q * 0.054), g);
      for (const dx of [-0.021, 0.050]) B(cylY(0.0075, 0.008, 6).translate(dx, 0.391, q * 0.056), { ...g, kind: 'chrome' });
    }
  }

  // ——— travesaño bajo los asientos: el plano lo muestra bajo la franja de atrás de la plataforma. En las fotos de este furgón no asoma: va como un refuerzo plano, escondido detrás de su orilla ———
  run([0.598, 0.472, 0.440, 0.380, 0.270, 0.220, 0.170, 0.120, 0], () => { const xr = -0.520, xf = -0.4400, c = 0.004, yt = SEAT - 0.0008, yb = SEAT - 0.0135; return [[xr, yb + c], [xr, yt - c], [xr + c, yt], [xf - c, yt], [xf, yt - c], [xf, yb + c], [xf - c, yb], [xr + c, yb]]; });
  B(plate([[-0.404, -0.107], [-0.404, 0.112], [-0.441, 0.112], [-0.441, -0.107]], SEAT - 0.0045, SEAT - 0.0020, [-0.038, 0.043].map(z => Array.from({ length: 14 }, (_, k) => [-0.419 + Math.cos(k / 7 * Math.PI) * 0.0085, z + Math.sin(k / 7 * Math.PI) * 0.0085]))));   // placa del centro, con sus agujeros
  // ——— travesaños del 3 al 8, entre las paredes de los largueros ———
  const W = 0.4115;
  // el 3 se arquea y se aplana para pasar entre el piso y el motor de partida, y el 4 sobre la cola de la caja (el plano no trae las alturas)
  run([W, 0.395, 0.350, 0.310, 0.250, 0.200, 0.135, 0.125, 0], z => { const a = edge([[0, 1], [0.20, 1], [0.31, 0.60], [0.395, 0.06], [W, 0]], z), yt = TOP - 0.001 + (FLOOR - 0.0006 - TOP + 0.001) * a; return channel(-edge([[0, 0.765], [0.125, 0.765], [0.135, 0.757], [0.31, 0.757], [0.395, 0.737], [W, 0.737]], z), -0.711, yt - 0.044 + 0.0285 * a, yt, 0.008); });
  // el 4: adelante, una pestaña ancha y plana que pasa sobre la cola de la caja; detrás, el canal
  const A4 = z => edge([[0, 1], [0.15, 1], [0.25, 0.35], [0.33, 0], [W, 0]], z), Y4 = z => 0.483 + 0.056 * A4(z);
  run([W, 0.33, 0.29, 0.25, 0.20, 0.15, 0.08, 0], z => { const a = A4(z), xr = -edge([[0, 1.071], [0.25, 1.071], [0.32, 1.050], [W, 1.050]], z), xf = -0.992, yt = Y4(z), yb = 0.436 + 0.063 * a, r = 0.008, f = 0.014 + 0.024 * a, k = 0.006, t = 0.003;
    return [[xr, yt], [xr + r + t, yt], [xr + r + k + t, yb + t], [xf - f - k - t, yb + t], [xf - f - t, yt], [xf, yt], [xf, yt - t], [xf - f, yt - t], [xf - f - k, yb], [xr + r + k, yb], [xr + r, yt - t], [xr, yt - t]]; });
  run([W, 0], () => channel(-1.428, -1.340, 0.503, PISO - 0.0054, 0.019));
  run([W, 0.33, 0.29, 0], z => channel(-edge([[0, 1.625], [0.29, 1.625], [0.33, 1.617], [W, 1.617]], z), -1.584, 0.512, 0.556, 0.008));
  run([W, 0], () => channel(-1.912, -1.811, 0.515, FLOOR, 0.021));
  run([W, 0.23, 0.17, 0.08, 0], z => channel(-edge([[0, 2.187], [0.13, 2.187], [0.17, 2.176], [W, 2.176]], z), -2.140, 0.5155, FLOOR, 0.010));
  for (const z of [-0.103, 0.155]) { const e = Array.from({ length: 9 }, (_, k) => [-0.9545 + 0.0135 * Math.sin(k / 8 * Math.PI), z + 0.0135 * Math.cos(k / 8 * Math.PI)]); B(plate([[-1.004, z + 0.0135], ...e, [-1.004, z - 0.0135]], Y4(z), Y4(z) + 0.0030)); }   // dos lengüetas de punta redonda, hacia adelante
  { const y = Y4(0) - 0.0032, bk = (x, lo) => [[x, lo], [x, y], [-1.0290, y], [-1.0358, 0.4990], [-1.0500, 0.4990], [-1.0500, lo]];                                    // bajo el 4, las dos escuadras de donde cuelga la caja
    for (const z of [-0.0630, -0.0318]) B(flank(bk(-0.9980, 0.4667), z, z + 0.0028)); B(rbox(0.052, 0.0028, 0.034, 0.0008), { p: [-1.0240, 0.4681, -0.0460] });
    B(flank(bk(-1.0085, 0.4470), 0.1112, 0.1142)); B(rbox(0.020, 0.0028, 0.034, 0.0008), { p: [-1.0190, y - 0.0014, 0.0960] }); }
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
    const xs = [0.106, 0.098, 0.090, 0.087, 0.060, 0.030, 0, -0.020, -0.040, -0.060, -0.080, -0.100, -0.120, -0.133, -0.135, -0.150, -0.160, -0.170, -0.180, -0.190, -0.200, -0.210, -0.220, -0.230, -0.240, -0.250, -0.260, -0.270, -0.280, -0.290, -0.300, -0.310, -0.320, -0.330, -0.340, -0.349, -0.358, -0.3700], dar = (P, r) => (s > 0 ? P : P.slice().reverse()).map(r);
    B(smooth(loft(xs.map(x => dar(fold(towerSkin(x), -0.0025), ([z, y]) => lean([x, y, s * z])))), 0.75), { kind: 'floorp' });                       // torre y paso de rueda
    { // repisa, con su filete contra el pie, y detrás el reborde: rejilla fina, con el agujero grande abierto
      const R = 0.0080, col = (x, zo, foot) => { const zi = soft(ORILLA, x, 0.01)[0], zl = soft(LONJA, x, 0.02)[0], y = z => piso(x, z), Z = foot ? [zi + 0.0012, zi + (zl - 0.012 - zi) * 0.35, zi + (zl - 0.012 - zi) * 0.7, zl - 0.0110, zl - 0.0075, zl - 0.0040, zl, zl + 0.0040, zl + 0.0075, zl + (zo - R - zl) * 0.55, zo - R, zo - R * 0.55, zo - R * 0.2, zo] : null;
        return [[zi, y(zi) - 0.0110], [zi, y(zi) - 0.0012], ...Z.map(z => [z, y(z) + (z > zo - R ? R - Math.sqrt(Math.max(0, R * R - (z - zo + R) ** 2)) : 0)])]; };
      const xr = [0.100, 0.060, 0.020, -0.020, -0.040, -0.0485, -0.0520, -0.0555, -0.0590, -0.0625, -0.0700, -0.0850, -0.100, -0.115, -0.130, -0.145, -0.160, -0.175, -0.190, -0.205, -0.220, -0.235, -0.250, -0.265, -0.280, -0.295, -0.310, -0.325, -0.340, -0.352, -0.362], T = 0.0020;
      B(smooth(loft(xr.map(x => dar(fold(col(x, domo(x)[0][0] + 0.0006, true), -T), ([z, y]) => [x, y, s * z]))), 0.6), { kind: 'floorp' });
      const zs = [0, 0.0012, 0.010, 0.022, 0.034, 0.046, 0.058, 0.070, 0.085, 0.100], U = [...[-0.3620, -0.3700, -0.3780, -0.3900, -0.4050, -0.4180].map(x => [x, piso(x, 0.5)]), ...REBORDE], pos = [], n = U.map((p, i) => { const a = U[Math.max(0, i - 1)], b = U[Math.min(U.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d); return [d[1] / L, -d[0] / L]; });   // n: hacia arriba y adelante
      // resalte estampado junto a la orilla de adentro, con un bajo redondo donde se aprieta la abrazadera del respiradero (lado del copiloto); al otro lado, un resalte chico cuadrado
      const res = (x, z) => (s > 0 ? 0.0045 * suave((-0.4300 - x + (z - 0.452) * 0.6) / 0.007) * suave((0.4640 - (x + 0.458) * 0.62 - z) / 0.007) * suave((Math.hypot((x + 0.473) * 1.25, z - 0.440) - 0.0115) / 0.006) : 0.0040 * suave((0.0245 - Math.abs(x + 0.4420) * 1.15) / 0.005) * suave((0.0240 - Math.abs(z - 0.4400)) / 0.005));
      const fila = ([x, y], i) => { const zi = soft(ORILLA, x, 0.01)[0], Z = [...zs.map(d => zi + d), HOYO[2], 0.531, 0.550, 0.569, HOYO[3], 0.600]; return [[x, y - cae(y, zi) - 0.0110 * Math.abs(n[i][1]), s * zi], ...Z.map(z => { const e = res(x, z), c = cae(y, z); return [x + n[i][0] * e - (i === U.length - 1 ? 0.9 * c : 0), y + n[i][1] * e - c, s * z]; })]; };
      const G = U.map(fila), q = (a, b, c, d) => pos.push(...a, ...b, ...c, ...b, ...d, ...c), m = G[0].length;
      for (let i = 0; i < G.length - 1; i++) for (let j = 0; j < m - 1; j++) { const zc = Math.abs(G[i][j][2] + G[i][j + 1][2]) / 2, xc = (U[i][0] + U[i + 1][0]) / 2; if (xc < HOYO[0] && xc > HOYO[1] && zc > HOYO[2] && zc < HOYO[3]) continue; const A = [G[i][j], G[i + 1][j], G[i][j + 1], G[i + 1][j + 1]]; s > 0 ? q(A[0], A[2], A[1], A[3]) : q(A[0], A[1], A[2], A[3]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals(); B(smooth(g, 0.7), { kind: 'floorp' });
      for (const [x, r] of [[0.0200, 0.0110], [-0.3480, 0.0130]]) { const rr = railAt(x), z = (Math.max(rr.zi + 0.016, soft(ORILLA, x, 0.01)[0] + 0.014) + rr.zo) / 2, y1 = piso(x, z) - T; B(cylY(r, y1 - TOP, 22), { kind: 'rubber', p: [x, (y1 + TOP) / 2, s * z] }); }      // gomas entre la repisa y el larguero
      for (const [x, z, r, kind] of [[-0.0830, 0.3280, 0.0036, 'dark'], [-0.2080, 0.3570, 0.0018, 'dark'], [-0.1760, 0.3330, 0.0018, 'dark'], [-0.3130, 0.4060, 0.0052, 'rubber'], ...(s < 0 ? [[-0.4420, 0.4400, 0.0034, 'dark']] : [])]) B(cylY(r, 0.0010, 18), { kind, p: [x, lataY(x, z) + (s < 0 && x < -0.44 ? 0.0042 : 0.0001), s * z] });
      if (s > 0) B(smooth(flank(fold([[-0.1870, 0], [-0.1820, -0.0025], [-0.1808, -0.0130], [-0.1785, -0.0162], [-0.1690, -0.0162], [-0.1668, -0.0135], [-0.1656, -0.0040], [-0.1500, -0.0028]], 0.0012), 0, 0.0440).rotateX(Math.PI / 2).translate(0, 0.6020, 0.3960), 0.5), { kind: 'floorp' });      // grapa de lata soldada al pie, por donde pasaba un arnés
    }
    for (const [x, zw] of [[0.087, 0.350]]) B(leaned(across([[zw, 0.430 + LIFT], [zw + 0.030, 0.430 + LIFT], [0.450, 0.595], [0.600, 0.640], [0.600, roofY(x, 0.600) - 0.002], [0.408, roofY(x, 0.408) - 0.002], [zw + 0.010, 0.612 + UP + (x + 0.049) * 0.092], [zw, 0.560 + UP]].map(([z, y]) => [s * z, y]), x, x - 0.003)), { kind: 'floorp' });   // costados
    B(leaned(loft([0.035, -0.100].map(x => [[0.598, 0], [0.6245, 0.0015], [0.6245, -0.0015], [0.598, -0.003]].map(([z, y]) => [x, roofY(x, 0.600) + y, s * z])))), { kind: 'floorp' });   // orilla que va al costado de la carrocería
  }

  // ——— marco de la suspensión, con el asiento de la palanca central y las horquillas de las bandejas ———
  B(marcoGeo());
  B(cylY(0.028, 0.021, 26), { p: [0.117, 0.334 + LIFT, 0] });
  for (const s of S) {
    for (const x of [0.150, 0.057]) { B(cylY(0.0095, 0.009, 6), { kind: 'chrome', p: [x, 0.331 + LIFT, s * 0.3035] }); B(cylY(0.014, 0.002, 18), { p: [x, 0.3362 + LIFT, s * 0.3035] }); }
    B(plate([[0.079, 0.066], [0.079, 0.181], [-0.003, 0.176], [-0.003, 0.120], [0.022, 0.092]].map(([x, z]) => [x, s * z]), 0.283 + LIFT, 0.287 + LIFT));
    for (const x of [0.0765, -0.0045]) B(flank([[-0.027, 0.285], [0.027, 0.285], [0.018, 0.231], [0.010, 0.2245], [-0.010, 0.2245], [-0.018, 0.231]], -0.002, 0.002).rotateY(Math.PI / 2).translate(x, LIFT, s * 0.148));   // horquilla del pivote de la bandeja
  }
}
