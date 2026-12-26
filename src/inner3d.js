// Caras interiores de la carrocería: pilares, largueros del techo, contrapuertas, marco del portalón y tapiz del techo, con
// sus burletes. Los vanos salen de las juntas de las puertas (fotos y manual, 19-15 a 19-17); las formas, de las láminas 90, 98,
// 116, 117, 120 y 123 del catálogo, de la foto de la contrapuerta del manual (19-5) y de fotos de un furgón gemelo. El grueso de
// las puertas y de los pilares es aproximado (±1 cm).
import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { halfW, xRear, WIN } from './body3d.js';
import { flank, loft, smooth, outward } from './frame3d.js';
import { DECK, fillet } from './shift3d.js';
import { PISO } from './geom.js';

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), S = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const FRAME = 0.036, DOOR_D = 0.042, SLIDE_D = 0.038, SLIDE_LOW = 0.0215;                    // de la lata de afuera a la cara interior: pilares, puerta delantera y corredera

const dense = (P, st = 0.035) => P.flatMap((p, i) => { const q = P[(i + 1) % P.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / st)); return Array.from({ length: n }, (_, k) => [lerp(p[0], q[0], k / n), lerp(p[1], q[1], k / n)]); });   // con puntos también en los tramos rectos

// ════════ VANOS, vistos de costado [x, y] ════════
// el de la puerta delantera sigue la junta de afuera unos 3 cm más adentro; abajo rodea el paso de rueda
export const DOOR = dense(fillet([[-0.437, 0.669], [-0.437, 1.120], [-0.414, 1.215], [-0.414, 1.632], [0.080, 1.635], [0.277, 1.460], [0.428, 1.301], [0.512, 1.148], [0.541, 1.060], [0.555, 0.960], [0.557, 0.870], [0.553, 0.760], [0.546, 0.640], [0.534, 0.540], [0.521, 0.470],
  [0.345, 0.470], [0.322, 0.532], [0.284, 0.585], [0.235, 0.624], [0.180, 0.648], [0.110, 0.663], [0.030, 0.668]], [0.055, 0.06, 0.06, 0.028, 0.06, 0.06, 0.05, 0.05, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.030, 0.016, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03], 5));
export const SLIDE = fillet([[-0.546, 0.416], [-0.546, 1.622], [-1.444, 1.622], [-1.438, 0.416]], [0.050, 0.055, 0.055, 0.050], 7);
// el del portalón, visto de atrás [z, y]: se angosta entre los focos. De la orilla de arriba al cerrojo hay 1.215 mm (hoja 19-15 del manual); la goma de abajo, de fotos
export const GATE = fillet([[-0.490, 0.536], [-0.490, 1.010], [-0.528, 1.100], [-0.530, 1.180], [-0.512, 1.320], [-0.484, 1.480], [-0.442, 1.700], [0.442, 1.700], [0.484, 1.480], [0.512, 1.320], [0.530, 1.180], [0.528, 1.100], [0.490, 1.010], [0.490, 0.536]], [0.045, 0.05, 0.04, 0.05, 0.05, 0.05, 0.055, 0.055, 0.05, 0.05, 0.05, 0.04, 0.05, 0.045], 6);

// ════════ superficies ════════
export const onSideIn = s => (x, y, d) => [x, y, s * (halfW(x, y) - d)];         // a la profundidad d por dentro de la lata del costado s
export const slim = y => 1 - 0.6 * S((y - 1.600) / 0.100);                       // el portalón y su marco se adelgazan arriba, donde van las bisagras
export const onRearIn = (z, y, d) => [xRear(y) + d * slim(y), y, z];             // lo mismo que onSideIn, detrás de la cara trasera
const area = P => P.reduce((t, p, i) => { const q = P[(i + 1) % P.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
// contorno corrido hacia adentro (d > 0) o hacia afuera
export function inset(P, d) {
  const n = P.length, k = Math.sign(area(P));
  return P.map((p, i) => {
    const a = P[(i + n - 1) % n], b = P[(i + 1) % n], lu = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, lv = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const m = [-((p[1] - a[1]) / lu + (b[1] - p[1]) / lv), (p[0] - a[0]) / lu + (b[0] - p[0]) / lv], L = Math.max(1.2, Math.hypot(...m));
    return [p[0] + m[0] * 2 * d * k / (L * L), p[1] + m[1] * 2 * d * k / (L * L)];
  });
}
// deja la superficie mirando hacia adentro del furgón
const mid = p => [clamp(p[0], -2.0, 0.15), 1.12, 0];
export function inward(g) {
  const a = g.attributes.position.array, I = g.index.array, A = [0, 0, 0], C = [0, 0, 0]; let W = 0;
  for (let k = 0; k < I.length; k += 3) {
    const [i, j, l] = [I[k] * 3, I[k + 1] * 3, I[k + 2] * 3], u = [a[j] - a[i], a[j + 1] - a[i + 1], a[j + 2] - a[i + 2]], w = [a[l] - a[i], a[l + 1] - a[i + 1], a[l + 2] - a[i + 2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], L = Math.hypot(...n);
    for (let q = 0; q < 3; q++) { A[q] += n[q]; C[q] += a[i + q] * L; } W += L;
  }
  const c = C.map(v => v / (W || 1)), m = mid(c);                               // suma de las caras: las paredes de un borde cerrado se anulan entre sí
  if (A[0] * (m[0] - c[0]) + A[1] * (m[1] - c[1]) + A[2] * (m[2] - c[2]) < 0) for (let k = 0; k < I.length; k += 3) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; }
  g.computeVertexNormals(); return g;
}
// malla de filas de puntos, todas del mismo largo; closed: cada fila se cierra sobre sí misma
export function grid(rows, closed = false, normals = null) {
  const M = rows[0].length, idx = [];
  for (let i = 1; i < rows.length; i++) for (let j = 0; j < (closed ? M : M - 1); j++) { const k = (j + 1) % M, a = (i - 1) * M + j, b = (i - 1) * M + k, c = i * M + j, d = i * M + k; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3)); g.setIndex(idx); inward(g);
  if (normals) g.setAttribute('normal', new THREE.Float32BufferAttribute(normals.flat(2), 3)); return g;
}
// borde redondeado que recorre un contorno: prof = [[cuánto hacia adentro, profundidad]…]
export const roll = (P0, prof, map) => { const P = dense(P0, 0.045); return grid(prof.map(([i, d]) => (i ? inset(P, i) : P).map(([u, v]) => map(u, v, d))), true); };
// lámina con agujeros que sigue la carrocería a la profundidad depth (número o función)
export function sheet(P, holes, map, depth, len = 0.08) {
  const pts = l => l.map(p => new THREE.Vector2(p[0], p[1])), sh = new THREE.Shape(pts(P)); for (const h of holes) sh.holes.push(new THREE.Path(pts(h)));
  const f = new THREE.ShapeGeometry(sh, 1), g = new TessellateModifier(len, 14).modify(f.index ? f.toNonIndexed() : f), p = g.attributes.position, nr = new Float32Array(p.count * 3), D = typeof depth === 'function' ? depth : () => depth, e = 1.5e-3;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i), q = map(u, v, D(u, v)), a = map(u + e, v, D(u + e, v)), b = map(u - e, v, D(u - e, v)), c = map(u, v + e, D(u, v + e)), d = map(u, v - e, D(u, v - e)), U = a.map((t, k) => t - b[k]), W = c.map((t, k) => t - d[k]);
    let n = [U[1] * W[2] - U[2] * W[1], U[2] * W[0] - U[0] * W[2], U[0] * W[1] - U[1] * W[0]]; const L = Math.hypot(...n) || 1, m = mid(q), sg = n[0] * (m[0] - q[0]) + n[1] * (m[1] - q[1]) + n[2] * (m[2] - q[2]) < 0 ? -1 : 1;
    p.setXYZ(i, ...q); nr.set(n.map(t => t / L * sg), i * 3);
  }
  const a = p.array; let v = 0;
  for (let i = 0; i < a.length; i += 9) { const u = [a[i + 3] - a[i], a[i + 4] - a[i + 1], a[i + 5] - a[i + 2]], w = [a[i + 6] - a[i], a[i + 7] - a[i + 1], a[i + 8] - a[i + 2]]; v += (u[1] * w[2] - u[2] * w[1]) * nr[i] + (u[2] * w[0] - u[0] * w[2]) * nr[i + 1] + (u[0] * w[1] - u[1] * w[0]) * nr[i + 2]; }
  if (v < 0) for (const A of [a, nr]) for (let i = 0; i < A.length; i += 9) for (let k = 0; k < 3; k++) { const t = A[i + 3 + k]; A[i + 3 + k] = A[i + 6 + k]; A[i + 6 + k] = t; }
  g.deleteAttribute('uv'); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); return g;
}
// perfil de goma que recorre un contorno a la profundidad d
export const cord = (P0, map, d, r, closed = true, n = 0, k = 7) => { const P = closed ? dense(P0, 0.05) : P0; return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(([u, v]) => new THREE.Vector3(...map(u, v, d))), closed, 'centripetal'), n || Math.round(P.length * 1.4), r, k, closed); };
const cut = (P, a, b) => { const i = P.findIndex(a), j = P.findIndex(b); return i <= j ? P.slice(i, j + 1) : [...P.slice(i), ...P.slice(0, j + 1)]; };

// ════════ filas del casco, de la esquina de abajo adelante a la de abajo atrás, cada 2 cm ════════
// cada una trae el centro del borde redondeado (x, y), hacia dónde mira afuera (nx, ny), su radio R, el ancho plano M, el abombado A y el grueso t
function shellRows({ PROF, Q, Rr, MID, Ab }) {
  const T = { front: 0.036, cowl: 0.032, ws: 0.024, roof: 0.034, rw: 0.050, rear: 0.050 }, i0 = PROF.findIndex(p => p.tag === 'front' && p.y > 0.47) - 1, i1 = PROF.findIndex((p, i) => p.tag === 'rear' && p.y < 0.51);
  let t = PROF.map(p => T[p.tag] ?? 0.036); for (let k = 0; k < 3; k++) t = t.map((v, i) => (i <= i0 || i >= i1 ? v : (t[i - 1] + 2 * v + t[i + 1]) / 4));
  t = t.map((v, i) => { const p = PROF[i]; if (p.x > -2.12 || p.y < 1.60) return v; const k = clamp((-2.12 - p.x) / 0.07, 0, 1); return lerp(v, 0.050 * slim(p.y) * Math.max(0.5, Math.abs(Q[i].nx)), k); });
  const out = [], at = i => ({ x: Q[i].x, y: Q[i].y, nx: Q[i].nx, ny: Q[i].ny, R: Rr[i], M: MID[i], A: Ab[i], t: t[i], tag: PROF[i].tag });
  for (let i = i0; i < i1; i++) { const a = at(i), b = at(i + 1), n = Math.max(1, Math.ceil(Math.hypot(PROF[i + 1].x - PROF[i].x, PROF[i + 1].y - PROF[i].y) / 0.022)); for (let k = 0; k < n; k++) { const r = {}; for (const q of ['x', 'y', 'nx', 'ny', 'R', 'M', 'A', 't']) r[q] = lerp(a[q], b[q], k / n); const L = Math.hypot(r.nx, r.ny); r.nx /= L; r.ny /= L; r.tag = b.tag; out.push(r); } }
  out.push(at(i1)); return out;
}
const N = 7, arcAt = (r, s, ph) => { const c = (r.R - r.t) * Math.cos(ph); return [r.x + r.nx * c, r.y + r.ny * c, s * (r.M + (r.R - FRAME) * Math.sin(ph))]; };
// hacia dónde mira esa cara en el ángulo ph: del costado, que se inclina hacia el techo, al frente o al techo
const nrmAt = (r, s, ph, c = 0) => { const [x, y] = [r.x + r.nx * c, r.y + r.ny * c], h = 2e-3, w = [(halfW(x + h, y) - halfW(x - h, y)) / (2 * h), (halfW(x, y + h) - halfW(x, y - h)) / (2 * h)], C = Math.cos(ph), Z = Math.sin(ph), v = [-r.nx * C + w[0] * Z, -r.ny * C + w[1] * Z, -s * Z], L = Math.hypot(...v); return v.map(q => q / L); };
const flatAt = (r, z, t) => { const u = Math.min(1, Math.abs(z) / r.M), k = r.R - t + r.A * (1 - u * u) ** 2; return [r.x + r.nx * k, r.y + r.ny * k, z]; };   // a lo ancho, a t de la lata, con el abombado
// dónde corta el borde de un vano a la fila: distancia desde el centro del borde redondeado, hacia afuera
function crossing(P, r) {
  let best = null;
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length], d = [q[0] - p[0], q[1] - p[1]], det = r.nx * -d[1] + r.ny * d[0]; if (Math.abs(det) < 1e-9) return;
    const w = [p[0] - r.x, p[1] - r.y], c = (w[0] * -d[1] + w[1] * d[0]) / det, u = (r.nx * w[1] - r.ny * w[0]) / det;
    if (u >= -1e-6 && u <= 1 + 1e-6 && c > -0.06 && c < r.R && (best === null || Math.abs(c) < Math.abs(best))) best = c;
  });
  return best;
}

export function buildInner(ctx, I, BD) {
  const { rbox, cylX, cylY, cylZ, tube } = ctx, V = ctx.V, O = [0, 0, 0];
  const B = (geo, kind = 'floorp', cat = 'paint', o = {}) => ctx.add('carroceria', geo, kind, { parent: BD.body, body: cat, ex: null, ...o });   // va pegada a la carrocería
  const R = shellRows(BD.shell), k1 = R.findIndex(r => r.tag === 'roof'), DO = inset(DOOR, -0.006), c0 = R.map(r => crossing(DO, r)), k0 = c0.findIndex(c => c !== null); for (let k = 0; k < k0; k++) c0[k] = c0[k0];
  const onRow = (r, c) => [r.x + r.nx * c, r.y + r.ny * c], zRow = (r, c) => (c < 0 ? halfW(...onRow(r, c)) - FRAME : r.M + (r.R - FRAME) * Math.sqrt(Math.max(0, 1 - (c / (r.R - r.t)) ** 2)));   // punto de la cara interior a la distancia c del centro del borde
  const kr = R.findIndex(r => r.tag === 'roof' && r.x < -2.115), kh = R.length - 1 - R.slice().reverse().findIndex(r => r.x < -1 && r.y + r.ny * (r.R - r.t) > 1.7095);                   // fin del techo recto y comienzo de la cara trasera
  const lip = (P, map, d, t = 0.013) => B(roll(P, [[-0.0060, d], [-0.0024, d - 0.0008], [-0.0004, d - 0.0036], [0, d - 0.0075], [0.0004, d - t]], map));  // orilla de un vano

  for (const s of [1, -1]) {
    const M = onSideIn(s);
    // ——— pilar del parabrisas y pilar de abajo: van del borde de la puerta a la goma del vidrio, dando la vuelta a la esquina ———
    const post = R.slice(0, k1 + 1).map((r, i) => { const c = Math.min(c0[i], (r.R - r.t) * 0.97), p0 = Math.acos(Math.max(0, c) / (r.R - r.t)); return [[...onRow(r, Math.min(c, 0)), s * zRow(r, Math.min(c, 0))], ...Array.from({ length: N + 1 }, (_, k) => arcAt(r, s, p0 * (1 - k / N)))].map((p, j) => (j || c < 0 ? p : arcAt(r, s, p0))); });
    B(grid(post, false, R.slice(0, k1 + 1).map((r, i) => { const c = Math.min(c0[i], (r.R - r.t) * 0.97), p0 = Math.acos(Math.max(0, c) / (r.R - r.t)); return [nrmAt(r, s, p0, Math.min(c, 0)), ...Array.from({ length: N + 1 }, (_, k) => nrmAt(r, s, p0 * (1 - k / N)))]; })));
    { const nf = R.findIndex(r => r.tag === 'cowl'); B(grid(R.slice(0, nf + 1).map(r => [[r.R - r.t, 0], [r.R - r.t, -0.006], [r.R - 0.004, -0.010]].map(([c, z]) => [r.x + r.nx * c, r.y + r.ny * c, s * (r.M + z)]))));
      const w = R.slice(nf, k1 + 1).filter(r => r.tag !== 'roof'); B(grid(w.map(r => [[r.R - r.t + 0.0012, 0.0010], [r.R - r.t - 0.0010, -0.0060], [r.R - r.t + 0.0020, -0.0150], [r.R - 0.0080, -0.0210]].map(([c, z]) => [r.x + r.nx * c, r.y + r.ny * c, s * (r.M + z)]))), 'trim', 'trim'); }   // labio de adentro de la goma del parabrisas
    // ——— larguero del techo ———
    B(grid(R.slice(k1, kr + 1).map(r => [...Array.from({ length: N + 1 }, (_, k) => arcAt(r, s, Math.PI / 2 * (1 - k / N))), [r.x + r.nx * (r.R - r.t + 0.003), r.y + r.ny * (r.R - r.t + 0.003), s * (r.M - 0.004)], [r.x + r.nx * (r.R - 0.017), r.y + r.ny * (r.R - 0.017), s * (r.M - 0.004)]]), false, R.slice(k1, kr + 1).map(r => [...Array.from({ length: N + 1 }, (_, k) => nrmAt(r, s, Math.PI / 2 * (1 - k / N))), [0, 0, -s], [0, 0, -s]])));
    // ——— esquina de atrás ———
    B(grid(R.slice(kr).map((r, i) => { const y = r.y + r.ny * (r.R - r.t), z = s * (r.M - 0.002); return [M(r.x - r.nx * 0.003, r.y - r.ny * 0.003, FRAME), ...Array.from({ length: N + 1 }, (_, k) => arcAt(r, s, Math.PI / 2 * (1 - k / N))), i + kr < kh ? flatAt(r, z, r.t) : onRearIn(z, y, 0.050)]; }), false, R.slice(kr).map(r => [nrmAt(r, s, Math.PI / 2), ...Array.from({ length: N + 1 }, (_, k) => nrmAt(r, s, Math.PI / 2 * (1 - k / N))), nrmAt(r, s, 0)])));   // las columnas de las puntas llegan al costado y al marco del portalón
    // ——— costado: franja del techo, pilar del medio y pilar de la corredera, con el hueco que tapa el forro de la carga ———
    const top = R.slice(k1).map(r => [r.x, r.y]), tip = onRow(R[k1], c0[k1]), O2 = inset(SLIDE, -0.006);
    const dTop = cut(DO, p => p[0] < -0.400 && p[1] > 0.70, p => p[0] > tip[0] && p[1] > 1.45).filter(p => p[1] > 0.70 && p[0] < tip[0] - 0.004);
    const PL = PISO + 0.0035, ARCO = [[-2.1180, PL], [-2.0820, 0.6000], [-2.0300, 0.6400], [-1.9600, 0.6560], [-1.8800, 0.6605], [-1.7800, 0.6590], [-1.7140, 0.6430], [-1.6560, 0.6060], [-1.6180, PL]];      // PL: a ras del piso; ARCO: por dentro del paso de rueda
    const slide = cut(O2, p => p[1] > PL + 0.001 && p[0] > -0.6, p => p[1] < PL + 0.001 && p[0] < -1.3).filter(p => p[1] > PL + 0.001);
    const comb = [tip, ...top.filter(p => p[1] > PL), [top[top.length - 1][0], PL], ...ARCO, [-1.432, PL], ...slide.reverse(), [-0.540, PL], [-0.431, PL], ...dTop];
    const felt = fillet([[-1.552, 0.905], [-1.552, 1.590], [-2.180, 1.578], [-2.228, 1.540], [-2.282, 1.370], [-2.300, 1.000], [-2.300, 0.905]], 0.03);
    B(sheet(comb, [felt], M, FRAME, 0.10));
    lip(SLIDE, M, FRAME);
    // bajo el piso: pie del pilar del medio, zócalo y pie del pilar de atrás, en una chapa que dobla hacia adentro en la orilla de abajo (láminas 90 y 93)
    { const lw = O2.filter(p => p[1] < PL), U = [[-0.431, PL], [-0.431, 0.4020], [-1.5150, 0.4020], [-1.5440, 0.4160], [-1.5680, 0.4550], [-1.5880, 0.5130], [-1.6180, PL], [-1.4325, PL], ...lw.filter(p => p[0] < -1), ...lw.filter(p => p[0] > -1), [-0.5400, PL]];
      B(sheet(U, [], M, FRAME, 0.10), 'floorp', 'paint', { double: true });
      B(smooth(loft([-0.431, -0.70, -0.98, -1.26, -1.5150].map(x => [[0.6490, 0.4025], [0.6484, 0.3970], [0.6450, 0.3940], [0.6240, 0.3940], [0.6235, 0.4040]].map(([z, y]) => [x, y, s * z])), false, true), 0.6), 'floorp', 'paint', { double: true }); }
    // la corredera sigue hacia abajo, más angosta: su parte de adentro queda por fuera del zócalo y del burlete
    { const dl = fillet([[-0.5320, 0.4010], [-0.5320, PISO + 0.0155], [-1.4535, PISO + 0.0155], [-1.4505, 0.4010]], [0.030, 0, 0, 0.030], 5); B(roll(dl, [[-0.0050, 0.0040], [0, 0.0095], [0.0016, 0.0175], [0.0055, SLIDE_LOW]], M), 'floorp', 'paint', { double: true }); B(sheet(inset(dl, 0.0055), [], M, SLIDE_LOW, 0.12), 'floorp', 'paint', { double: true }); }
    { const F = R.slice(0, k1 + 3), zIn = ([x, y]) => { let b = [9, 0, F[0]]; for (const r of F) { const u = [x - r.x, y - r.y], d = Math.abs(u[0] * r.ny - u[1] * r.nx); if (d < b[0]) b = [d, u[0] * r.nx + u[1] * r.ny, r]; } return x > -0.40 && b[1] > 0 && b[1] < b[2].R - b[2].t ? zRow(b[2], b[1]) : halfW(x, y) - FRAME; };
      const n = DOOR.findIndex(p => p[1] < 0.475 && p[0] > 0.3) + 1; B(grid([[-0.0060, 0], [-0.0024, 0.0008], [-0.0004, 0.0036], [0, 0.0075], [0.0004, 0.0150]].map(([i, d]) => inset(DOOR, i).slice(0, n).map((p, k) => [p[0], p[1], s * (zIn(DO[k]) + d)])))); }   // orilla del vano de la puerta
    // ——— paso de rueda dentro del vano: una pisadera angosta, con su resalte ———
    { const A = [[0.3660, 0.4135], [0.3530, 0.4485], ...cut(DOOR, p => p[1] > 0.482 && p[1] < 0.60 && p[0] < 0.345 && p[0] > 0, p => p[1] < 0.6695 && p[0] < -0.36), [-0.4000, 0.6690], [-0.4450, 0.6690]], Z = [[0.300, 0.366], [0.296, 0.385], [0.285, 0.439], [0.265, 0.499], [0.234, 0.548], [0.194, 0.587], [0.144, 0.612], [0.104, 0.625], [0.025, 0.635], [-0.095, 0.638], [-0.196, 0.640], [-0.445, 0.640]];
      const cum = P => { const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return c.map(v => v / c[c.length - 1]); }, ca = cum(A), cz = cum(Z), W = ca.map(t => { let i = 1; while (i < cz.length - 1 && cz[i] < t) i++; const u = (t - cz[i - 1]) / (cz[i] - cz[i - 1]); return [lerp(Z[i - 1][0], Z[i][0], u), lerp(Z[i - 1][1], Z[i][1], u)]; });   // orilla de afuera del paso de rueda, a la par
      const at = w => A.map((p, i) => [lerp(p[0], W[i][0], w), lerp(p[1], W[i][1], w)]);
      B(grid([...[[1, 0.004], [0.965, 0.021], [0.875, 0.025], [0.20, 0.0275], [0.04, 0.0300], [0, 0.0340], [-0.013, 0.0420]].map(([w, d]) => at(w).map(([x, y]) => M(x, y, d))), ...[[-0.013, 0.6040], [0.10, 0.5985], [0.96, 0.5970]].map(([w, z]) => at(w).map(([x, y]) => [x, y, s * z]))])); }
    // umbral, frente a los pies: del borde del piso baja a la orilla de la puerta
    B(grid([0.338, 0.40, 0.46, 0.512, 0.530].map(x => { const w = halfW(x, 0.47); return [[0.6260, 0.4582], [0.6300, 0.4640], [w - 0.0390, 0.4700], [w - 0.0330, 0.4706], [w - 0.0295, 0.4680], [w - 0.0280, 0.4600], [w - 0.0270, 0.4130], [w - 0.0220, 0.4010], [w - 0.0060, 0.3990]].map(([z, y]) => [x, y, s * z]); })));
    // costado de la caja de los asientos, de la pisadera a la plataforma
    I(flank([[-0.500, 0.6690], [-0.500, DECK - 0.0010], [0.0380, DECK - 0.0030], [0.0560, DECK - 0.0100], [0.0640, DECK - 0.0190], [0.0700, 0.6780], [0.0790, 0.6665], [0.0300, 0.6690]], s * 0.6262, s * 0.6286), 'floorp', O);

    // ——— contrapuerta delantera ———
    const lo = fillet([[-0.427, 0.679], [-0.427, 1.120], [-0.404, 1.186], [0.492, 1.186], [0.531, 1.060], [0.545, 0.960], [0.547, 0.870], [0.543, 0.760], [0.536, 0.640], [0.524, 0.540], [0.512, 0.481], [0.352, 0.481], [0.331, 0.537], [0.292, 0.592], [0.241, 0.633], [0.184, 0.658], [0.112, 0.673], [0.030, 0.678]], [0.050, 0.04, 0.012, 0.02, 0.05, 0.03, 0.03, 0.03, 0.03, 0.03, 0.026, 0.014, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03], 5);
    const PR = [[-0.0200, 0.0110], [-0.0010, 0.0135], [0, 0.0200], [0.0010, 0.0290], [0.0036, 0.0360], [0.0078, 0.0402], [0.0135, DOOR_D]];
    B(roll(lo, PR, M));
    const HOLES = [SPEAKER.map(p => p), ...SERVICE]; B(sheet(inset(lo, 0.0135), HOLES, M, DOOR_D, 0.075));
    for (const h of HOLES) B(roll(h, [[0, DOOR_D], [0.0012, DOOR_D - 0.0004], [0.0020, DOOR_D - 0.0030]], M));
    // marco de la ventana: canto de chapa y, por dentro, la goma por donde corre el vidrio
    { const op = (P, r, n) => { const f = fillet(P, r, n); return f; }, NS = [16, 14, 13];
      const o = op([[0.498, 1.180], [0.498, 1.180], [0.417, 1.294], [0.268, 1.451], [0.0745, 1.6245], [-0.4045, 1.6215], [-0.4045, 1.180]], [0, 0, 0.05, 0.06, 0.05, 0.020, 0], 6), w = op([[WIN[0][0], WIN[0][1]], WIN[1], WIN[2], WIN[3]], [0.0, 0.05, 0.03, 0.0], 6);
      const len = P => { const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return c; }, pick = (P, c, t) => { let i = 1; while (i < c.length - 1 && c[i] < t) i++; const u = (t - c[i - 1]) / ((c[i] - c[i - 1]) || 1); return [lerp(P[i - 1][0], P[i][0], u), lerp(P[i - 1][1], P[i][1], u)]; };
      const split = (P, a, b) => { const c = len(P), near = q => c[P.reduce((m, p, i) => (Math.hypot(p[0] - q[0], p[1] - q[1]) < Math.hypot(P[m][0] - q[0], P[m][1] - q[1]) ? i : m), 0)], K = [0, near(a), near(b), c[c.length - 1]], out = []; for (let q = 0; q < 3; q++) for (let k = q ? 1 : 0; k <= NS[q]; k++) out.push(pick(P, c, lerp(K[q], K[q + 1], k / NS[q]))); return out; };
      const Po = split(o, [0.0745, 1.6245], [-0.4045, 1.6215]), Pw = split(w, WIN[1], WIN[2]), Pf = inset(Po, -0.0200), PRF = [[0, 0.0140], [0.06, 0.0215], [0.16, 0.0262], [0.30, 0.0280], [0.74, 0.0280], [0.88, 0.0268], [0.96, 0.0236], [1, 0.0190]];
      B(grid([Pf.map(([x, y]) => M(x, y, 0.0100)), Po.map(([x, y]) => M(x, y, 0.0110)), ...PRF.map(([u, d]) => Po.map((p, i) => { const q = Pw[i], x = lerp(p[0], q[0], u), y = lerp(p[1], q[1], u); return M(x, y, d + (u > 0.05 && u < 0.97 ? 0.012 * S((1.225 - y) / 0.05) : 0)); }))]));
      B(grid([[1, 0.0192], [1.0, 0.0125]].map(([u, d], k) => Pw.map(([x, y], i) => M(x + (k ? (Pw[i][0] > 0 ? -1 : 1) * 0.004 : 0), y - (k ? 0.003 : 0), d)))), 'trim', 'trim'); }
    B(grid([[1.1935, 0.0128], [1.1950, 0.0165], [1.1905, 0.0205], [1.1840, 0.0215]].map(([dy, d]) => Array.from({ length: 24 }, (_, k) => { const x = lerp(0.4020, -0.3890, k / 23); return M(x, dy + lerp(0.0020, -0.0080, k / 23), d); }))), 'trim', 'trim');   // goma de la cintura, contra el vidrio
    // burlete de la puerta: se asoma en la ranura, entre el vano y la contrapuerta
    B(cord(inset(DOOR, 0.0050).filter((_, i) => i % 2 === 0), M, 0.0268, 0.0068, true, 190), 'rubber', 'trim');
    // moldura negra del pilar del medio: del techo baja por la orilla del vano y dobla hacia el paso de rueda, con una tapa abajo
    { const P = cut(DOOR, p => p[1] < 0.671 && p[0] < -0.33, p => p[1] > 1.628 && p[0] > -0.400), g = cord(P, M, 0.0335, 0.0062, false, 110); B(g, 'trim', 'trim'); B(new THREE.SphereGeometry(0.0062, 12, 8), 'trim', 'trim', { p: M(...P[P.length - 1], 0.0335) }); B(rbox(0.030, 0.016, 0.017, 0.005), 'trim', 'trim', { p: M(...P[0], 0.0345) }); }

    // ——— corredera por dentro ———
    const sl = fillet([[-0.562, PISO + 0.0135], [-0.562, 1.606], [-1.428, 1.606], [-1.422, PISO + 0.0135]], [0.030, 0.045, 0.045, 0.030], 5), SH = [fillet([[-0.655, 1.205], [-0.655, 1.540], [-1.345, 1.540], [-1.345, 1.205]], 0.04), fillet([[-0.646, 0.800], [-0.646, 0.985], [-0.745, 0.985], [-0.745, 0.800]], 0.022), fillet([[-0.810, 0.835], [-0.810, 1.040], [-1.080, 1.075], [-1.080, 0.835]], 0.035), fillet([[-1.170, 0.835], [-1.170, 1.070], [-1.330, 1.070], [-1.330, 0.835]], 0.035)];
    B(roll(sl, [[-0.0240, 0.0100], [-0.0010, 0.0120], [0, 0.0170], [0.0012, 0.0270], [0.0040, 0.0335], [0.0080, 0.0366], [0.0140, SLIDE_D]], M)); B(sheet(inset(sl, 0.0140), SH, M, SLIDE_D, 0.10));
    for (const h of SH) B(roll(h, [[0, SLIDE_D], [0.0012, SLIDE_D - 0.0004], [0.0020, SLIDE_D - 0.0040]], M));
    B(cord(inset(SLIDE, 0.0040), M, 0.0300, 0.0085, true, 90, 8), 'rubber', 'trim');                                                                                    // burlete del vano
  }

  // ════════ frente del techo, sobre el parabrisas: ahí se atornillan los parasoles, el espejo y la luz ════════
  const NZ = 16, zs = (r, w = 0) => Array.from({ length: NZ + 1 }, (_, j) => lerp(-(r.M - w), r.M - w, j / NZ));
  const ks = R.findIndex(r => r.tag === 'roof'), kf = R.findIndex(r => r.tag === 'roof' && r.x + r.nx * r.R < 0.118);
  B(grid([...R.slice(ks, kf + 1).map(r => zs(r).map(z => flatAt(r, z, r.t))), zs(R[kf]).map(z => flatAt(R[kf], z, 0.016))]));
  B(grid([[0, -0.0010], [0.0100, 0.0010], [0.0160, -0.0010]].map(([d, e]) => zs(R[ks], 0.012).map(z => { const r = R[ks - 1], p = flatAt(r, z, r.t - d - e); return p; }))), 'trim', 'trim');
  // ════════ tapiz del techo, de una pieza, y los dos arcos que lo sostienen (láminas 98.2, 98.3 y 98.7) ════════
  const H = 0.021;
  I(grid(R.slice(kf - 1, kr + 2).filter((_, i, a) => i % 2 === 0 || i === a.length - 1).map(r => zs(r, 0.002).map(z => flatAt(r, z, H)))), 'lining', O);
  for (const xb of [-0.470, -1.490]) {
    const i = R.findIndex(r => r.x < xb && r.tag === 'roof'), r = R[i], w = 0.0235, z1 = r.M - 0.012;
    const sec = z => { const h = 0.0072 * S((r.M + 0.004 - Math.abs(z)) / 0.05) + 0.0016, y = flatAt(r, z, H)[1]; return [[-w, 0.0004], [-w, -h * 0.45], [-w + 0.006, -h], [-0.0075, -h], [-0.0045, -h * 0.45], [0.0045, -h * 0.45], [0.0075, -h], [w - 0.006, -h], [w, -h * 0.45], [w, 0.0004]].map(([dx, dy]) => [xb + dx, y + dy, z]); };
    I(smooth(outward(loft(Array.from({ length: 25 }, (_, k) => sec(lerp(-z1, z1, k / 24))), true)), 0.7), 'lining2', O);
    for (const s of [1, -1]) { // pata: baja sobre el larguero y va con dos tornillos
      const leg = [0.02, 0.30, 0.62, 0.95].map(ph => { const p = arcAt(r, s, ph), q = [p[1] - r.y, Math.abs(p[2]) - r.M], L = Math.hypot(...q); return [p[1] - q[0] / L * 0.0022, s * (Math.abs(p[2]) - q[1] / L * 0.0022)]; });
      I(grid(leg.map(([y, z], k) => [-1, -0.7, 0.7, 1].map(u => [xb + u * (k ? 0.021 : w), y + (Math.abs(u) === 1 ? 0.0016 : 0), z + (Math.abs(u) === 1 ? s * 0.0012 : 0)]))), 'lining2', O);
      const a = arcAt(r, s, 0.66), n = V(0, r.y - a[1], s * r.M - a[2]).normalize(); for (const dx of [-0.0115, 0.0115]) for (const [rr, h, e] of [[0.0052, 0.0022, 0.0034]]) { const m = I(cylY(rr, h, 12), 'dark', [xb + dx, a[1] + n.y * e, a[2] + n.z * e]); m.quaternion.setFromUnitVectors(V(0, 1, 0), n); }
    }
  }
  // ════════ marco del portalón: baja del tapiz al vano y lo rodea; bajo el piso, el escalón donde va el cerrojo ════════
  B(grid([zs(R[kr]).map(z => flatAt(R[kr], z, 0.016)), ...R.slice(kr, kh + 1).map(r => zs(r).map(z => flatAt(r, z, r.t)))]));
  { const side = R.slice(kh).map(q => [q.M, q.y + q.ny * (q.R - q.t)]), e = side[side.length - 1][0], P = [...side, [e, 0.5015], [-e, 0.5015], ...side.slice().reverse().map(([z, y]) => [-z, y])], X = onRearIn;
    B(sheet(P, [inset(GATE, -0.006)], X, 0.050, 0.09)); lip(GATE, X, 0.050, 0.016); B(cord(inset(GATE, 0.0035), X, 0.0420, 0.0085, true, 130, 8), 'rubber', 'trim'); }
}

// agujeros de la contrapuerta delantera: el del parlante y los de servicio, leídos en la foto del manual (19-5) con el largo de la puerta por escala
const round = (x, y, r, n = 26) => Array.from({ length: n }, (_, k) => [x + r * Math.cos(k / n * 2 * Math.PI), y + r * Math.sin(k / n * 2 * Math.PI)]);
export const SPEAKER = round(0.400, 0.600, 0.0560);
export const SERVICE = [
  fillet([[0.385, 0.735], [0.385, 0.828], [0.268, 0.822], [0.262, 0.735]], 0.018), fillet([[0.190, 0.716], [0.205, 0.792], [0.104, 0.800], [0.092, 0.735], [0.112, 0.716]], 0.016),
  fillet([[-0.004, 0.760], [0.004, 0.808], [-0.050, 0.828], [-0.330, 0.822], [-0.384, 0.790], [-0.376, 0.730], [-0.340, 0.706], [-0.070, 0.706]], 0.030), fillet([[-0.250, 0.932], [-0.250, 1.058], [-0.386, 1.062], [-0.392, 0.945], [-0.370, 0.926]], 0.022),
  round(0.275, 0.966, 0.017, 18), round(0.275, 0.896, 0.017, 18), round(0.196, 0.849, 0.016, 18), fillet([[0.2625, 1.000], [0.2625, 1.066], [0.1375, 1.066], [0.1375, 1.000]], 0.010)];
