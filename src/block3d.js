// Costados del block y orilla del cárter, sacados de las fotos del desarme en el manual (3-14 y 3-18 a 3-20, ± 4 mm): sellos de agua, nervios, tetones con su
// hilo, asiento del filtro de aceite, repisa del número de motor y tetones de los pernos del cárter. d: mm desde el cilindro 1, + hacia adelante; a: mm desde
// el cigüeñal hacia arriba. El fondo de los costados son los perfiles LS (lado del escape) y RS (lado de la admisión) de engine3d.js
import * as THREE from 'three';
import { loft, smooth } from './frame3d.js';

export const VAL = [-38.6, -193];                                                 // valles del costado de la admisión, frente a las bancadas 2 y 4

export function buildBlock({ P, X1, lathe, discX, poly, rbox, cylX, LS, RS }) {
  const T = 'bloque', C = { casing: true }, m = 0.001;
  // orilla del costado a la altura a, por fuera (s: −1 lado del escape, 1 lado de la admisión)
  const face = (s, a) => { const L = s < 0 ? LS : RS; let q = 0; for (let i = 0; i < L.length - 1; i++) { const [z0, y0] = L[i], [z1, y1] = L[i + 1]; if ((y0 - a) * (y1 - a) > 0 || y0 === y1) continue; q = Math.max(q, Math.abs(z0 + (z1 - z0) * (a - y0) / (y1 - y0))); } return q; };
  const turn = (s, d, a, pf, kind, n = 30) => P(T, lathe(pf.map(([r, h]) => [r * m, h * m]), n).rotateY(s > 0 ? -Math.PI / 2 : Math.PI / 2), kind, { p: [X1(d), a * m, 0], ...C });      // torneado que sale del costado; h: mm desde el plano del cigüeñal
  // tetón: cara trabajada a `h` del plano del cigüeñal, con su agujero; parte bajo la superficie
  const boss = (s, d, a, r, h, hole = 4) => { const b = face(s, a * m) / m - 4; turn(s, d, a, hole ? [[r + 1.2, b], [r + 0.4, h - 1.4], [r - 0.6, h], [hole, h], [hole, h - 5], [0.3, h - 5]] : [[r + 1.2, b], [r + 0.4, h - 1.6], [r - 1, h], [0.3, h]], 'iron', 26); if (hole) turn(s, d, a, [[r - 1.2, h], [r - 1.2, h + 0.15], [hole + 0.4, h + 0.15], [hole + 0.4, h]], 'cast', 26); };
  // sello de agua: anillo de fundición con un vaso de lata metido a presión
  const plug = (s, d, a, r, h) => { const b = face(s, a * m) / m - 3; turn(s, d, a, [[r + 6, b], [r + 4.8, h - 1], [r + 3.6, h], [r, h], [r, h - 4]], 'iron'); turn(s, d, a, [[r, h - 3.4], [r, h - 0.8], [r - 0.9, h - 0.3], [r - 1.8, h - 1], [r - 2.4, h - 3], [0.3, h - 3]], 'zinc'); };
  // nervio parado que sigue el costado entre dos alturas, y nervio acostado
  const rib = (s, d, w, a0, a1, h, in_ = 2.5) => { const L = (s < 0 ? LS : RS).map(([z, y]) => [z, y]).sort((p, q) => p[1] - q[1]).filter(q => q[1] > a0 * m + 1e-4 && q[1] < a1 * m - 1e-4), Q = [[s * face(s, a0 * m), a0 * m], ...L, [s * face(s, a1 * m), a1 * m]];
    P(T, discX(poly([...Q.map(([z, y], i) => [z + s * (i === 0 || i === Q.length - 1 ? 0.3 : h) * m, y]), ...Q.slice().reverse().map(([z, y]) => [z - s * in_ * m, y])]), w * m), 'iron', { p: [X1(d), 0, 0], ...C }); };
  const bar = (s, d0, d1, a, w, h) => { const z = face(s, a * m); P(T, rbox((d0 - d1) * m, w * m, (h + 4) * m, 0.0012), 'iron', { p: [X1((d0 + d1) / 2), a * m, s * (z + (h - 4) / 2 * m)], ...C }); };

  // ——— lado del escape ———
  for (const d of [-36, -168]) plug(-1, d, 124, 15, 71.5); plug(-1, -86.5, 107, 10, 70.5); boss(-1, -4, 76, 11, 84, 0);                 // en el último va el bulbo de aceite
  for (const d of [39, -38.6, -116, -193, -271]) rib(-1, d, 13, 93, 178, 3.2);                                          // columnas de los pernos de culata
  for (const d of [-6, -57, -75.6, -157, -176, -219]) rib(-1, d, 3.2, 93, 178, 2.6);
  for (const [a, b] of [[-4, -15], [-57, -146], [-189, -226]]) bar(-1, a, b, 124, 3.4, 2.6); rib(-1, -36, 8, 36, 66, 4.5);
  for (const [d, a, h] of [[28.5, 48, 88], [28.5, -14.5, 93], [-125, 45, 87], [-125, -18.5, 93], [-212.6, 48, 88], [-212.6, -14.5, 93]]) boss(-1, d, a, 11, h);      // tetones de los soportes
  P(T, rbox(0.0090, 0.0420, 0.0100, 0.0015), 'iron', { p: [X1(-212.6), 0.0167, -0.0830], ...C, r: [-0.09, 0, 0] });
  bar(-1, 26, -8, 25, 8, 4); for (const a of [48, -14.5]) bar(-1, -132, -206, a, 5, 3.6); rib(-1, -181, 4, -38, 60, 3.6); rib(-1, -191, 4, -38, 60, 3.6);
  // asiento del filtro: es parte del block, con tres ventanas por donde entra el aceite y el niple con hilo por donde vuelve
  { const aro = (r, h) => Array.from({ length: 48 }, (_, k) => { const q = k / 24 * Math.PI, y = (3 + r * Math.sin(q)) * m; return [X1(-43 + r * Math.cos(q)), y, -(h || face(-1, y) - 0.002)]; });      // su pie sigue la pared, que va inclinada
    P(T, smooth(loft([aro(40), aro(37.5, 0.084)], false), 0.6), 'iron', { double: true, ...C }); }
  turn(-1, -43, 3, [[37.5, 84], [36.5, 95.2], [35.7, 96], [27.6, 96], [27.6, 88], [16.5, 88], [16.5, 96], [12, 96], [0.3, 96]], 'iron', 48);
  for (const g of [90, 210, 330]) { const q = g * Math.PI / 180; P(T, rbox(0.0120, 0.0160, 0.0080, 0.0010), 'iron', { p: [X1(-43) + Math.cos(q) * 0.0220, 0.003 + Math.sin(q) * 0.0220, -0.0920], r: [0, 0, q], ...C }); }
  turn(-1, -43, 3, [[9.8, 90], [9.8, 112], [9.0, 113], [5.5, 113], [5.5, 92], [0.3, 92]], 'zinc', 24); for (const h of [101, 104, 107, 110]) turn(-1, -43, 3, [[10.3, h], [10.3, h + 1], [9.5, h + 1], [9.5, h]], 'zinc', 24);

  // ——— lado de la admisión ———
  plug(1, -170, 132, 15, 72.5); plug(1, -88, 114, 10, 71.5);                                                          // los sellos son de Ø30 y Ø20 (3.2 y 3.3)
  for (const d of [39, -38.6, -116, -193, -271]) rib(1, d, 13, 76, 178, 3.2);
  for (const d of [-57, -104, -140, -245]) rib(1, d, 3.2, 76, 178, 2.6);
  for (const d of VAL) rib(1, d, 3.6, -39.5, 62, -1.6, 9);                                                                // la pared se hunde frente a dos bancadas, y al fondo corre un nervio
  for (const [d, a] of [[-133.7, 17], [-133.7, -37], [-40, -39]]) boss(1, d, a, 11, 99.4); P(T, rbox(0.0080, 0.0350, 0.0080, 0.0015), 'iron', { p: [X1(-133.7), -0.0100, 0.0950], ...C });
  P(T, rbox(0.0870, 0.0160, 0.0080, 0.0012), 'cast', { p: [X1(-195), -0.0345, 0.0935], ...C });                         // repisa trabajada donde va el número de motor
  P(T, rbox(0.0160, 0.0560, 0.0090, 0.0020), 'iron', { p: [X1(39), 0.0980, 0.0715], ...C }); for (const a of [116, 80]) boss(1, 39, a, 6.5, 76.6, 3.2);

  // ——— adelante y abajo, a los dos lados ———
  for (const a of [148, 115]) boss(-1, 38, a, 8.5, 72.5);
  for (const [s, L] of [[-1, [33, -26, -85, -145, -206]], [1, [33, -85]]]) for (const d of L) { const z = face(s, -0.0545); P(T, cylX(0.0062, 0.0150, 18).rotateZ(Math.PI / 2), 'iron', { p: [X1(d), -0.0470, s * (z - 0.0095)], ...C }); }      // tetones de los pernos del cárter
}

// cárter: pestaña de una pieza con sus esquinas redondas y su orilla doblada, y tres nervios que abrazan el fondo
export function buildPanTrim({ P, X1, tube, panPts }) {
  const rr = (x0, x1, z0, z1, r, n = 8) => { const o = []; for (const [cx, cz, a] of [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, 1], [x0 + r, z0 + r, 2], [x1 - r, z0 + r, 3]]) for (let k = 0; k <= n; k++) { const t = (a + k / n) * Math.PI / 2; o.push(new THREE.Vector2(cx + r * Math.cos(t), cz + r * Math.sin(t))); } return o; };
  const s = new THREE.Shape(rr(X1(-300), X1(104), -0.1060, 0.1105, 0.0260)); s.holes.push(new THREE.Path(rr(X1(-281), X1(75), -0.0850, 0.0885, 0.0140)));
  P('carter', new THREE.ExtrudeGeometry(s, { depth: 0.0026, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, -0.0556, 0), 'steel', { casing: true });
  { const L = rr(X1(-300) + 0.0010, X1(104) - 0.0010, -0.1050, 0.1095, 0.0250).map(q => new THREE.Vector3(q.x, -0.0578, q.y)); P('carter', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L, true, 'catmullrom', 0.1), 150, 0.0017, 7, true), 'steel', { casing: true }); }
  // cada nervio parte y termina a media altura de los costados, y sobresale 2 mm
  const Q = panPts.slice(1, -1), c = Q.reduce((a, q) => [a[0] + q[0] / Q.length, a[1] + q[1] / Q.length], [0, 0]), at = Q.filter(q => q[1] < -0.0980).map(([z, y]) => { const k = 0.0012 / Math.hypot(z - c[0], y - c[1]); return [z + (c[0] - z) * k, y + (c[1] - y) * k]; });
  for (const d of [0, -90, -178]) P('carter', tube(at.map(([z, y]) => [X1(d), y, z]), 0.0034, false, 60, 10), 'steel', { casing: true });
}
