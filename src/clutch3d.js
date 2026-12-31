// Embrague monodisco de diafragma, sacado del despiece y las fotos del manual (3-46, 11-4 a 11-7, ± 2 mm). La prensa es de lata: pestaña con seis asientos
// hundidos para sus pernos, tres ventanas en el hombro y tres más abajo, por donde asoman las orejas del plato con sus flejes. El diafragma tiene 18 dedos, y
// lo sujetan seis remaches que pasan por sus ojales. El disco lleva 16 sectores por cara, con un remache hundido cada uno, y cuatro gomas en sus ventanas
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loft, smooth } from './frame3d.js';
import { discX, gearShape, lathe, poly } from './engine3d.js';

const TAU = Math.PI * 2, rad = g => g * Math.PI / 180, v2 = p => new THREE.Vector2(...p);
const zy = (r, a) => [r * Math.cos(a), r * Math.sin(a)];                          // ángulo visto desde atrás: 0 hacia el copiloto, 90 hacia arriba
const dif = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180), ease = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const circ = (r, n) => Array.from({ length: n }, (_, k) => zy(r, k / n * TAU));
const ring = (r0, r1, n = 72) => { const s = poly(circ(r1, n)); s.holes.push(new THREE.Path(circ(r0, n).map(v2))); return s; };
const join = L => mergeGeometries(L.map(g => { g = g.index ? g.toNonIndexed() : g; return g.type === 'ExtrudeGeometry' ? smooth(g, 0.55) : g; }), false);
const PER = [30, 90, 150, 210, 270, 330], VEN = [60, 180, 300], FLE = [105, 225, 345];      // pernos y remaches, ventanas del hombro, flejes

// cáscara de revolución de doble pared con ventanas. Perfil: [radio, mm detrás del volante] por fuera y por dentro; ventana: [tramo, tramo, centro, medio ancho en grados]
function shell(P, W, X) {
  const A = [...new Set([...Array.from({ length: 90 }, (_, k) => k * 4), ...W.flatMap(([, , c, h]) => [c - h, c + h].map(a => (a + 360) % 360))])].sort((a, b) => a - b), n = A.length, pos = [];
  const at = (i, a, q) => { const [r, d] = P[i][q], [z, y] = zy(r / 1000, rad(a)); return [X - d / 1000, y, z]; }, quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  const mid = k => { k = (k + n) % n; return (A[k] + (k + 1 < n ? A[k + 1] : 360)) / 2; }, hole = (i, k) => i < 0 || i > P.length - 2 || W.some(([a, b, c, h]) => i >= a && i < b && dif(mid(k), c) < h);
  for (let k = 0; k < n; k++) for (let i = 0; i < P.length - 1; i++) {
    if (hole(i, k)) continue; const a = A[k], b = k + 1 < n ? A[k + 1] : 360, o = [at(i, a, 0), at(i, b, 0), at(i + 1, b, 0), at(i + 1, a, 0)], u = [at(i, a, 1), at(i, b, 1), at(i + 1, b, 1), at(i + 1, a, 1)];
    quad(...o); quad(u[0], u[3], u[2], u[1]);
    if (hole(i - 1, k)) quad(u[0], u[1], o[1], o[0]); if (hole(i + 1, k)) quad(o[3], o[2], u[2], u[3]);
    if (hole(i, k - 1)) quad(o[0], o[3], u[3], u[0]); if (hole(i, k + 1)) quad(o[2], o[1], u[1], u[2]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return smooth(g, 0.62);
}

// prensa: K(pieza, geometría, material, opciones); X, cara del volante; spin, plate y dia, los grupos que giran, se apartan y se aplastan
export function buildCover({ cylX, rbox }, { K, dyn, X, spin, plate, dia, CASE }) {
  const T = 'embrague', at = (r, a, d) => { const [z, y] = zy(r / 1000, rad(a)); return [X - d / 1000, y, z]; }, C = { parent: spin, cut: 'tcase' };
  // pestaña: baja hasta el volante en los asientos de los pernos y va levantada entre ellos; muesca frente a cada fleje
  const seat = a => Math.max(...[[23, 15], [146, 16], [266, 15], [90, 8], [210, 8], [330, 8]].map(([c, h]) => ease((h + 1.5 - dif(a, c)) / 3))), out = a => 118 - 9 * Math.max(...FLE.map(c => ease((8.5 - dif(a, c)) / 2.5)));
  K(T, smooth(loft(Array.from({ length: 181 }, (_, k) => { const a = k * 2, d = 9.7 + 3 * (1 - seat(a)), R = out(a); return [[100.4, d], [R, d], [R, d + 2.8], [100.4, d + 2.8]].map(([r, q]) => at(r, a, q)); }), false), 0.62), 'lata', { parent: spin, ...CASE });
  // campana de lata: pared, hombro redondeado, nervio, cara plana y la boca vuelta hacia adentro
  K(T, shell([[[102.6, 10.2], [99.9, 10.2]], [[102.0, 14.5], [99.3, 14.5]], [[101.0, 24.0], [98.3, 23.8]], [[99.6, 32.0], [97.0, 31.2]], [[97.8, 36.6], [95.5, 35.0]], [[94.8, 40.2], [93.0, 38.0]], [[90.0, 42.8], [89.1, 40.1]], [[84.6, 43.9], [84.3, 41.1]], [[80.6, 44.2], [80.5, 41.4]], [[79.6, 43.3], [79.4, 40.5]],
    [[72.0, 43.5], [72.0, 40.7]], [[62.0, 43.6], [62.0, 40.8]], [[55.4, 43.2], [55.6, 40.4]], [[52.8, 41.6], [54.2, 39.4]], [[52.4, 39.2], [54.6, 38.6]]], [...VEN.map(a => [5, 8, a, 7]), ...FLE.map(a => [0, 2, a + 3, 12])], X), 'lata', { parent: spin, ...CASE });
  for (const a of PER) {
    K(T, cylX(0.0069, 0.0018, 22), 'steel', { ...C, p: at(110, a, 13.4) }); K(T, cylX(0.00693, 0.0055, 6), 'chrome', { ...C, p: at(110, a, 17.0) });                                                // perno M8 con su golilla
    K(T, cylX(0.0026, 0.0170, 14), 'bar', { ...C, p: at(65.5, a, 36.0) }); K(T, cylX(0.0046, 0.0022, 20), 'bar', { ...C, p: at(65.5, a, 44.6) }); K(T, cylX(0.0052, 0.0018, 20), 'bar', { ...C, p: at(65.5, a, 27.3) });        // remache del diafragma
  }
  for (const d of [28.6, 33.2]) K(T, new THREE.TorusGeometry(0.0710, 0.0013, 8, 60).rotateY(Math.PI / 2), 'steel', { ...C, p: [X - d / 1000, 0, 0] });                                                          // alambres donde pivota
  // plato de presión: cara lisa hacia el disco, canto donde empuja el diafragma y tres orejas con su fleje
  const P = { parent: plate, cut: 'tcase', double: true, press: 'p_cl' };
  dyn(K(T, lathe([[65.5, 9.0], [96.0, 9.0], [96.0, 19.0], [91.0, 21.0], [90.5, 27.5], [86.5, 27.5], [85.0, 21.0], [65.5, 19.0]].map(([r, d]) => [r / 1000, X - d / 1000]), 60), 'brushed', P));
  for (const a of FLE) {
    const ej = rad(a), lug = rbox(0.0050, 0.0120, 0.0150, 0.0015); lug.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, Math.sin(ej), Math.cos(ej)), new THREE.Vector3(0, Math.cos(ej), -Math.sin(ej))).setPosition(...at(101, a, 13.0)));
    dyn(K(T, lug, 'brushed', P)); dyn(K(T, cylX(0.0034, 0.0022, 16), 'bar', { parent: plate, cut: 'tcase', p: at(105, a, 18.2) }));
    const A = at(105, a, 16.2), B = at(110, a + 19, 16.6), u = new THREE.Vector3(...B).sub(new THREE.Vector3(...A)), L = u.length(), f = rbox(0.0012, L + 0.0100, 0.0110, 0.0005), m = new THREE.Matrix4(), q = u.clone().normalize();
    f.applyMatrix4(m.makeBasis(new THREE.Vector3(1, 0, 0), q, new THREE.Vector3(1, 0, 0).cross(q)).setPosition(...A.map((c, i) => (c + B[i]) / 2)));
    K(T, f, 'bar', C); K(T, cylX(0.0034, 0.0030, 16), 'bar', { ...C, p: at(110, a + 19, 17.8) });
  }
  // diafragma: anillo cónico con 18 dedos; cada ranura termina en un ojal, y por uno de cada tres pasa un remache
  { const s = poly(circ(0.0935, 108)), H = [], hw = (w, r) => Math.asin(w / r);
    for (let k = 0; k < 18; k++) { const a = rad(30 + 20 * k), p = (r, w) => H.push(zy(r / 1000, a + (w < 0 ? -hw(-w, r) : hw(w, r))));
      p(21.5, -1.2); p(28.5, -1.2); p(45, -1.2); p(61.2, -1.2); p(62.4, -3.2); p(68, -3.2); p(69.6, -1.8); p(70, 0.01); p(69.6, 1.8); p(68, 3.2); p(62.4, 3.2); p(61.2, 1.2); p(45, 1.2); p(28.5, 1.2); p(21.5, 1.2); H.push(zy(0.0215, a + rad(10))); }
    s.holes.push(new THREE.Path(H.map(v2)));
    const g = new THREE.BufferGeometry().copy(discX(s, 0.0020)), q = g.attributes.position; g.clearGroups();
    for (let i = 0; i < q.count; i++) q.setX(i, q.getX(i) - 0.0070 * Math.min(1, (0.0935 - Math.hypot(q.getY(i), q.getZ(i))) / 0.0650));
    dyn(K(T, smooth(g, 0.4), 'spring', { parent: dia, cut: 'tcase', double: true })); }
}

// disco: gira con el eje de entrada y se corre por sus estrías
export function buildDisc({ cylX, cylY }, { K, dyn, X, disc }) {
  const lam = (s, a, b, seg = 8) => discX(s, (b - a) / 1000, seg).translate(X - (a + b) / 2000, 0, 0), pin = (r, R, a, d0, d1, n = 16) => { const [z, y] = zy(R, rad(a)); return cylX(r, (d1 - d0) / 1000, n).translate(X - (d0 + d1) / 2000, y, z); };      // lámina o remache, entre dos distancias al volante
  const D = (L, kind) => dyn(K('emb_disco', join(L), kind, { parent: disc, press: 'p_cl' }));
  const pads = [], brass = [], steel = [], S = Array.from({ length: 16 }, (_, k) => k * 22.5);
  for (const k of S) { const alt = (k / 22.5) % 2, g = r => rad(11.25) - Math.asin(0.0011 / r), arc = (r, q) => Array.from({ length: 7 }, (_, i) => zy(r, rad(k) + q * g(r) * (1 - i / 3)));
    const s = poly([...arc(0.0950, -1), ...arc(0.0650, 1)]), h = new THREE.Path(), [cx, cy] = zy(alt ? 0.0740 : 0.0860, rad(k)); h.absarc(cx, cy, 0.0042, 0, TAU, true); s.holes.push(h);
    pads.push(lam(s, 0.2, 1.3), lam(s, 7.5, 8.6)); const R = alt ? 0.0740 : 0.0860; brass.push(pin(0.0031, R, k, 1.0, 1.6), pin(0.0031, R, k, 7.2, 7.8)); steel.push(pin(0.0023, 0.0605, k + 11.25, 2.9, 5.9)); }
  D([...pads, lam(ring(0.0650, 0.0950), 1.3, 3.6), lam(ring(0.0650, 0.0950), 5.2, 7.5)], 'forro');                 // forros: dos anillos con sus sectores
  D(brass, 'brass');
  // alma, dos tapas onduladas con sus cuatro ventanas, y los remaches que las unen
  const tapa = poly(Array.from({ length: 96 }, (_, k) => zy(0.0555 + 0.0014 * Math.cos(k / 12 * TAU), k / 96 * TAU))); tapa.holes.push(new THREE.Path(circ(0.0160, 40).map(v2)));
  for (let q = 0; q < 4; q++) { const c = Math.cos(q * Math.PI / 2), s = Math.sin(q * Math.PI / 2), r = 0.0022, a = 0.0085, b = 0.0110, P = []; for (const [i, u, w] of [[0, a - r, b - r], [1, r - a, b - r], [2, r - a, r - b], [3, a - r, r - b]]) for (let j = 0; j <= 4; j++) { const t = (i + j / 4) * Math.PI / 2; P.push([0.0375 + u + r * Math.cos(t), w + r * Math.sin(t)]); }
    tapa.holes.push(new THREE.Path(P.map(([x, y]) => new THREE.Vector2(x * c - y * s, x * s + y * c)))); }
  D([lam(ring(0.0153, 0.0930), 3.8, 5.0), lam(tapa, 0.9, 2.1), lam(tapa, 6.9, 8.1), ...steel, ...[45, 135, 225, 315].map(a => pin(0.0043, 0.0400, a, 0.2, 8.8, 20))], 'steel');
  D([0, 90, 180, 270].map(a => { const [z, y] = zy(0.0375, rad(a)); return cylY(0.0074, 0.0196, 24).rotateX(-rad(a)).translate(X - 0.0045, y, z); }), 'rubber');         // gomas que amortiguan el tirón
  const cubo = poly(circ(0.0155, 40)); cubo.holes.push(new THREE.Path(gearShape(0.01145, 18, 0.0013).getPoints())); D([lam(cubo, -1, 21, 12)], 'machined');                                                   // cubo, con sus 18 estrías
}
