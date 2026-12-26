// Alimentación del SK410 en detalle (manual secc. 4 y 5 + fotos de los pedales y bajo el asiento del copiloto):
// estanque con su aforador, filtro y bomba eléctrica en el larguero derecho, líneas de alimentación, retorno y vapores,
// cánister, carburador de tiro horizontal abierto en corte (cuba, flotador y aguja, surtidores, mariposas, bomba de
// aceleración, solenoide de corte), pedal del acelerador con su piola y ahogador con la suya.
// Del manual: el orden estanque → filtro → bomba → carburador, el retorno al estanque, la bomba y el filtro en el larguero
// derecho y los circuitos del carburador. De las fotos: el pedal, el filtro de aire y el cánister. Del catálogo del furgón: la forma
// del estanque, los largos de las mangueras y las válvulas. El recorrido exacto bajo el piso y el interior del carburador son aproximados.
import * as THREE from 'three';
import { onSide, FUEL_LID } from './body3d.js';
import { railAt, loft, smooth, plate, across, outward } from './frame3d.js';
import { fillet } from './shift3d.js';
import { TANK, PISO } from './geom.js';
import { fuelSolve } from './fuelsim.js';
import { CHOKE } from './dash3d.js';

const COL = { fuel: [226, 150, 40], air: [150, 196, 226], mix: [236, 214, 150], vap: [170, 190, 150], ret: [200, 128, 60] };

// puntos de paso de las mangueras del cánister (furgón), tendidas sin tocar otras piezas: e, la que llega; p1 y p2, las de purga; air, la de abajo
const FUELR = { e: [[-0.2646, 0.6942, 0.3629], [-0.2393, 0.6973, 0.3463]], p1: [[-0.2146, 0.6803, 0.3086], [-0.2397, 0.6742, 0.2654], [-0.2666, 0.6735, 0.2228], [-0.2954, 0.6760, 0.1816], [-0.3242, 0.6713, 0.1406], [-0.3303, 0.6494, 0.0967]],
  p2: [[-0.1793, 0.6755, 0.3024], [-0.2000, 0.6513, 0.2572], [-0.2257, 0.6350, 0.2110], [-0.2493, 0.6290, 0.1614], [-0.2670, 0.6285, 0.1090], [-0.2783, 0.6353, 0.0553], [-0.2782, 0.6504, 0.0022], [-0.2850, 0.6300, -0.0450], [-0.2850, 0.6120, -0.0450]], air: [[-0.1722, 0.4720, 0.3654], [-0.1697, 0.4500, 0.3620]] };

export function buildFuel(ctx, { E, eng, CAN }) {
  const { V, rbox, cylX, cylY, cylZ, tube, helix, add, group } = ctx;
  const root = ctx.world.root, carbG = E.carbG;
  const dyn = m => { m.userData.dyn = true; return m; };
  const P3 = p => (p.isVector3 ? p : V(...p));
  const planes = { carb: new THREE.Plane(V(0, 1, 0), 1e4), tank: new THREE.Plane(V(0, 1, 0), 1e4) };
  const EXV = { estanque: [0, -0.12, 0.3], bomba_comb: [0, -0.1, 0.4], filtro_comb: [0, -0.08, 0.38], lineas_comb: [0, -0.05, 0.2], canister: [0, 0.18, 0.15], pedal_acel: [0.25, 0.2, 0], ahogador: [-0.1, 0.1, -0.1], s_bencina: [0, 0.06, 0.3] };
  ctx.setLevel('ali');
  const A = (part, geo, kind, o = {}) => add(part, geo, kind, { ex: 'ex' in o ? o.ex : EXV[part], ...o });

  // ════════ ESTANQUE (lámina 128 del catálogo; planta de la hoja 4-17 del manual) ════════
  // alargado, a lo largo del furgón, entre el larguero derecho y el cardán, más angosto atrás: dos mitades de lata soldadas por una pestaña, con la que
  // cuelga de cuatro pernos M8: dos en los asientos del larguero y dos en los travesaños 4 y 5. Se llena por la punta de adelante
  const TK = V(...TANK.p), TS = TANK.s, TBOT = TK.y - TS[1] / 2, TTOP = TK.y + TS[1] / 2, YF = 0.3620;           // YF: altura de la pestaña
  const inset = (P, d) => { const n = P.length, area = P.reduce((q, p, k) => q + p[0] * P[(k + 1) % n][1] - P[(k + 1) % n][0] * p[1], 0), sg = Math.sign(area);
    return P.map((p, k) => { const a = P[(k + n - 1) % n], b = P[(k + 1) % n], u = [p[0] - a[0], p[1] - a[1]], w = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lw = Math.hypot(...w), n1 = [-u[1] / lu * sg, u[0] / lu * sg], n2 = [-w[1] / lw * sg, w[0] / lw * sg], q = d / (1 + n1[0] * n2[0] + n1[1] * n2[1]);
      return [p[0] + (n1[0] + n2[0]) * q, p[1] + (n1[1] + n2[1]) * q]; }); };
  // más puntos en los lados largos, para poder bajar la punta de adelante (pasa bajo el travesaño 4) y redondear la orilla derecha de abajo (foto)
  const fine = P => P.flatMap((p, i) => { const q = P[(i + 1) % P.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.020)); return Array.from({ length: n }, (_, k) => [p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]); });
  const st01 = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, down = x => (TTOP - TANK.front) * st01((x + 1.160) / 0.045);               // cuánto baja la cara de arriba en x
  const belly = (y, z) => z - 0.055 * st01((YF - 0.012 - y) / (YF - 0.012 - TBOT)) ** 0.8 * Math.max(0, (z - 0.205) / 0.150) ** 2;                               // a la derecha, el fondo se recoge
  const outl = d => fillet(inset(TANK.plan, d), 0.014, 4), ringT = ([y, d]) => fine(outl(d)).map(([x, z]) => [x, y, z]), form = L => L.map(r => r.map(([x, y, z]) => (y > YF + 1e-6 ? [x, YF + (y - YF) * (TTOP - down(x) - YF) / (TTOP - YF), z] : [x, y, belly(y, z)]))), XR = { cut: 'xray', double: true };
  const same = (L, step = false) => { const n = Math.max(...L.map(r => r.length)), len = r => { const c = [0]; for (let i = 1; i <= r.length; i++) { const a = r[i - 1], b = r[i % r.length]; c.push(c[i - 1] + Math.hypot(b[0] - a[0], b[2] - a[2])); } return c; }, C = L.map(len);
    const at = (r, c, u) => { const s = c[c.length - 1] * u; let i = 1; while (i < r.length && c[i] < s) i++; const a = r[i - 1], b = r[i % r.length], t = (s - c[i - 1]) / (c[i] - c[i - 1] || 1); return a.map((v, j) => v + (b[j] - v) * t); };
    const X = k => at(L[0], C[0], (k % n) / n)[0], near = k => step && Math.min(X(k), X(k + 1)) < -1.105 && Math.max(X(k), X(k + 1)) > -1.170, T = []; for (let k = 0; k < n; k++) { const m = near(k) ? 6 : 1; for (let j = 0; j < m; j++) T.push((k + j / m) / n); }
    return L.map((r, q) => T.map(u => at(r, C[q], u))); };
  const lower = form(same([[TBOT, 0.0300], [TBOT + 0.0025, 0.0190], [TBOT + 0.0090, 0.0090], [TBOT + 0.0200, 0.0030], [TBOT + 0.0450, 0.0012], [TBOT + 0.0750, 0.0005], [YF, 0]].map(ringT))), upper = form(same([[YF, 0], [TTOP - 0.0200, 0.0030], [TTOP - 0.0090, 0.0090], [TTOP - 0.0025, 0.0190], [TTOP, 0.0300]].map(ringT), true));
  A('estanque', smooth(loft(lower, 'a'), 0.55), 'steel', XR); A('estanque', smooth(loft(upper, false), 0.75), 'steel', XR);
  { const P = upper[upper.length - 1], edges = x => { const Q = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], t = (x - p[0]) / (q[0] - p[0] || 1e-12); if ((p[0] - x) * (q[0] - x) <= 0 && Math.abs(p[0] - q[0]) > 1e-9) Q.push(p.map((v, j) => v + (q[j] - v) * t)); }); Q.sort((a, b) => a[2] - b[2]); return [Q[0], Q[Q.length - 1]]; };        // la cara de arriba, con su escalón: sale del borde del costado
    const X = P.map(p => p[0]).sort((a, b) => b - a), xs = X.filter((x, i) => i === 0 || x < X[i - 1] - 2e-4); xs[0] -= 1e-5; xs[xs.length - 1] += 1e-5;
    A('estanque', smooth(outward(loft(xs.map(x => { const [a, b] = edges(x); return [a, b, [b[0], b[1] - 0.0006, b[2]], [a[0], a[1] - 0.0006, a[2]]]; }))), 0.55), 'steel', XR); }
  A('estanque', plate(outl(-0.0120), YF - 0.0014, YF + 0.0014, [outl(0.0004)]), 'steel', XR);
  for (const [x, w] of [[-1.188, 0.205], [-1.300, 0.205], [-1.600, 0.150]]) A('estanque', rbox(0.034, 0.006, w, 0.0028), 'steel', { p: [x, TTOP + 0.0002, x < -1.5 ? 0.232 : 0.242], cut: 'xray' });   // estampados
  for (const z of [0.160, 0.215, 0.270]) A('estanque', rbox(0.480, 0.006, 0.026, 0.0028), 'steel', { p: [-1.340, TBOT + 0.0002, z], cut: 'xray' });
  A('estanque', cylY(0.0110, 0.0070, 6), 'chrome', { p: [-1.360, TBOT - 0.0030, 0.206] }); A('estanque', cylY(0.0150, 0.0016, 24), 'steel', { p: [-1.360, TBOT - 0.0006, 0.206] });   // tapón de vaciado
  for (const x of [-1.170, -1.340]) A('estanque', across([[0.116, TBOT + 0.030], [0.146, TBOT + 0.012], [0.280, TBOT + 0.012], [0.318, TBOT + 0.030], [0.352, TBOT + 0.062], [0.368, YF - 0.006], [0.368, TTOP - 0.040], [0.330, TTOP - 0.022], [0.154, TTOP - 0.022], [0.116, TTOP - 0.040]], x, x - 0.0015), 'steel', XR);   // rompeolas
  for (const x of [-1.170, -1.340]) for (const z of [0.188, 0.244]) { A('estanque', rbox(0.0015, 0.0140, 0.0300, 0.0005), 'steel', { p: [x - 0.0008, TBOT + 0.0072, z], cut: 'xray' }); A('estanque', rbox(0.0140, 0.0015, 0.0300, 0.0005), 'steel', { p: [x - 0.0070, TBOT + 0.0012, z], cut: 'xray' }); }   // sus pies, soldados al fondo
  // bencina: sigue la forma del fondo; al cambiar el nivel se rehacen sus anillos
  const FUELP = fine(outl(0.0155)), FRG = [0, 0.05, 0.12, 0.22, 0.35, 0.55, 0.78, 1], fGeo = new THREE.BufferGeometry();
  { const n = FUELP.length, I = [], o = (FRG.length - 1) * n; for (let i = 0; i < FRG.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, a = i * n + j, b = i * n + k; I.push(a, b, a + n, b, b + n, a + n); }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(FUELP.map(p => new THREE.Vector2(p[0], p[1])), [])) I.push(a, b, c, o + a, o + c, o + b);
    fGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * FRG.length * 3), 3)); fGeo.setIndex(I); }
  let fuelH = -1; const setFuel = h => { if (Math.abs(h - fuelH) < 0.0004) return; fuelH = h; const a = fGeo.attributes.position.array; let o = 0; for (const t of FRG) { const y = TBOT + 0.0085 + h * t; for (const [x, z] of FUELP) { a[o++] = x; a[o++] = y; a[o++] = belly(y, z); } } fGeo.attributes.position.needsUpdate = true; fGeo.computeVertexNormals(); fGeo.computeBoundingSphere(); fGeo.computeBoundingBox(); };
  setFuel(0.07); const fuelLvl = dyn(A('estanque', fGeo, 'fluid', { op: 0.82, double: true }));
  // colgadores: a la derecha, una escuadra sube de la pestaña a cada asiento del larguero; a la izquierda, dos pletinas bajan de los travesaños
  { const M8 = (x, y, z, up = 1) => { A('estanque', cylY(0.0105, 0.0016, 20), 'bar', { p: [x, y + up * 0.0008, z] }); A('estanque', cylY(0.0074, 0.0056, 6), 'chrome', { p: [x, y + up * 0.0044, z] }); }, T = 0.0028;
    for (const x of [-1.0975, -1.4725]) { const yt = railAt(x).yb + 0.0100, w = 0.022, S = (geo, p) => A('estanque', geo, 'dark', { p });
      S(rbox(2 * w, T, 0.0190, 0.001), [x, YF + 0.0014 + T / 2, 0.3905]); S(rbox(2 * w, yt - YF - 0.0014, T, 0.001), [x, (yt + YF + 0.0014) / 2, 0.4000]); S(rbox(2 * w, T, 0.0125, 0.001), [x, yt - T / 2, 0.4048]); M8(x + 0.008, YF - 0.0014, 0.3905, -1); M8(x, yt - T, 0.4052, -1); }
    { const x = -0.9680, y = 0.4705, z = 0.1900, S = (geo, p) => A('estanque', geo, 'dark', { p });                                              // la de adelante baja por delante, al lado del soporte de la caja de cambios
      S(rbox(0.0220, T, 0.0400, 0.001), [x - 0.0095, YF + 0.0014 + T / 2, z]); S(rbox(T, y - YF - 0.0014, 0.0400, 0.001), [x, (y + YF + 0.0014) / 2, z]); S(rbox(0.0040, y - YF - 0.0300, 0.0100, 0.0015), [x + 0.0025, (y + YF) / 2, z]); S(rbox(0.0300, T, 0.0400, 0.001), [x - 0.0140, y - T / 2, z]); M8(x - 0.0080, YF - 0.0014, z + 0.0100, -1); M8(x - 0.0180, y - T, z, -1); }
    for (const [x, y, z] of [[-1.3840, 0.4800, 0.0890]]) { const S = (geo, p) => A('estanque', geo, 'dark', { p });
      S(rbox(0.0400, T, 0.0220, 0.001), [x, YF + 0.0014 + T / 2, z + 0.0080]); S(rbox(0.0400, y - YF - 0.0014, T, 0.001), [x, (y + YF + 0.0014) / 2, z - 0.0030]); S(rbox(0.0100, y - YF - 0.0300, 0.0040, 0.0015), [x, (y + YF) / 2, z - 0.0055]); S(rbox(0.0400, T, 0.0240, 0.001), [x, y - T / 2, z - 0.0145]); M8(x + 0.010, YF - 0.0014, z + 0.0050, -1); M8(x, y - T, z - 0.0165, -1); } }
  // llenado: de la tapa (foto), un tubo de lata pasa por fuera del larguero, apoyado en su gancho, lo cruza por arriba y sigue en una manguera hasta la punta de adelante.
  // El respiradero lo acompaña: un tubo delgado entre dos mangueras
  { const f = onSide(FUEL_LID.x, FUEL_LID.y, 1, -0.012), F = [f.toArray(), [f.x - 0.026, f.y - 0.020, f.z - 0.060], [-0.475, 0.4860, 0.5640], [-0.560, 0.4680, 0.5410], [-0.700, 0.4640, 0.5350], [-0.795, 0.4640, 0.5280], [-0.826, 0.4660, 0.4950], [-0.840, 0.4680, 0.4480], [-0.847, 0.4705, 0.4110], [-0.852, 0.4620, 0.3820], [-0.859, 0.4350, 0.3640], [-0.873, 0.4085, 0.3530], [-0.900, 0.3955, 0.3455], [-0.935, 0.3930, 0.3405], [-0.968, 0.3930, 0.3385], [-0.990, 0.3930, 0.3385]];
    const B = [[f.x - 0.022, f.y + 0.012, f.z - 0.050], [-0.510, 0.5320, 0.5540], [-0.660, 0.5180, 0.5400], [-0.722, 0.5130, 0.5330], [-0.752, 0.5120, 0.4900], [-0.765, 0.5130, 0.4250], [-0.783, 0.5110, 0.3580], [-0.812, 0.4980, 0.3020], [-0.858, 0.4640, 0.2720], [-0.905, 0.4310, 0.2640], [-0.945, 0.4110, 0.2690], [-0.984, 0.4080, 0.2735]];
    const cut = (P, a, b, r, kind) => { const cv = new THREE.CatmullRomCurve3(P.map(P3), false, 'catmullrom', 0.35), n = Math.ceil((b - a) * 5), q = Array.from({ length: n + 1 }, (_, k) => cv.getPoint((a + (b - a) * k / n) / (P.length - 1))); A('estanque', tube(q, r, false, n * 3), kind); return [q[0], q[q.length - 1]]; };
    const ring = (c, q, r) => { const m = A('estanque', new THREE.TorusGeometry(r, 0.0016, 6, 30), 'steel', { p: c.toArray() }); m.quaternion.setFromUnitVectors(V(0, 0, 1), q.clone().sub(c).normalize()); };
    cut(F, 0, 7.6, 0.0190, 'steel'); { const n = F.length - 1; cut(F, 7.2, n, 0.0225, 'rubber'); const cv = new THREE.CatmullRomCurve3(F.map(P3), false, 'catmullrom', 0.35); for (const t of [7.35, n - 0.5]) ring(cv.getPoint(t / n), cv.getPoint((t + 0.05) / n), 0.0232); }
    A('estanque', cylX(0.0190, 0.0260, 28), 'steel', { p: [-0.972, 0.3932, 0.3385] }); A('estanque', cylX(0.0046, 0.0240, 14), 'steel', { p: [-0.970, 0.4080, 0.2728] });                      // bocas del estanque
    A('estanque', tube([[f.x - 0.0240, f.y - 0.0040, f.z - 0.0520], [f.x - 0.0220, f.y + 0.0120, f.z - 0.0500]], 0.0045, false, 4), 'steel'); cut(B, 0, 1.4, 0.0062, 'hose'); cut(B, 1.2, 7.7, 0.0045, 'steel'); cut(B, 7.5, 11, 0.0062, 'hose');
    { const cv = new THREE.CatmullRomCurve3(B.map(P3), false, 'catmullrom', 0.35); for (const t of [1.4, 7.5]) { const a = cv.getPoint(t / 11), m = A('estanque', new THREE.TorusGeometry(0.0053, 0.0011, 6, 18), 'hose', { p: a.toArray() }); m.quaternion.setFromUnitVectors(V(0, 0, 1), cv.getPoint((t + 0.05) / 11).sub(a).normalize()); } } }
  // unidad de la tapa redonda: aforador con flotador (sensor 6), con sus cinco tornillos, hacia la mitad de atrás
  const SU = V(-1.500, TTOP, 0.226), SB = (geo, kind, p, o = {}) => A('s_bencina', geo, kind, { p: [SU.x + p[0], SU.y + p[1], SU.z + p[2]], ...o });
  SB(cylY(0.0365, 0.0030, 36), 'rubber', [0, 0.0012, 0]); SB(cylY(0.0360, 0.0024, 36), 'steel', [0, 0.0038, 0]); SB(cylY(0.0200, 0.0060, 28), 'steel', [0, 0.0072, 0]);
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + 0.3; SB(cylY(0.0046, 0.0034, 14), 'chrome', [Math.cos(a) * 0.0300, 0.0066, Math.sin(a) * 0.0300]); }
  SB(cylY(0.0060, 0.0100, 14), 'dark', [0.0060, 0.0150, 0]); SB(cylY(0.0024, 0.0120, 10), 'brass', [0.0060, 0.0190, 0]);
  SB(rbox(0.0120, 0.0900, 0.0040, 0.001), 'steel', [0, -0.0460, 0]); SB(rbox(0.0140, 0.0460, 0.0220, 0.003), 'ceramic', [0, -0.0800, 0.0100]);                  // resistencia
  const sender = group('s_bencina', root, [SU.x, SU.y - 0.0950, SU.z], EXV.s_bencina);
  A('s_bencina', cylX(0.0014, 0.130, 8), 'machined', { parent: sender, p: [0.065, 0, -0.006], ex: null });
  A('s_bencina', cylZ(0.0024, 0.0100, 10), 'brass', { parent: sender, p: [0, 0, -0.0030], ex: null });                                                      // su eje
  A('s_bencina', cylZ(0.0165, 0.040, 20), 'beige', { parent: sender, p: [0.130, 0, 0], ex: null });
  const PICK = V(-1.530, TTOP, 0.274);                       // toma de bencina: tubo hasta el fondo, con su colador
  A('estanque', cylY(0.0040, TS[1] - 0.022, 12), 'steel', { p: [PICK.x, TBOT + 0.022 + (TS[1] - 0.022) / 2, PICK.z] }); A('estanque', cylY(0.0125, 0.020, 20), 'brass', { p: [PICK.x, TBOT + 0.0200, PICK.z] });
  A('estanque', cylY(0.0100, 0.0030, 24), 'steel', { p: [PICK.x, TTOP + 0.0012, PICK.z] }); A('estanque', cylX(0.0040, 0.0260, 14), 'steel', { p: [PICK.x + 0.0110, TTOP + 0.0095, PICK.z] }); A('estanque', cylY(0.0040, 0.0100, 14), 'steel', { p: [PICK.x, TTOP + 0.0050, PICK.z] });
  A('estanque', cylX(0.0034, 0.0240, 14), 'steel', { p: [-0.970, 0.3780, 0.3050] }); A('estanque', cylY(0.0034, 0.0130, 14), 'steel', { p: [-1.215, TTOP + 0.0045, 0.3000] });         // retorno, por adelante, y vapores, por arriba

  // ════════ FILTRO Y BOMBA ELÉCTRICA (parados, por dentro del larguero derecho; láminas 22 y 24, hoja 4-17) ════════
  const WL = (x, dy) => { const r = railAt(x); return [x, r.yb + dy, r.zi - 0.0062]; };                         // los tubos van pegados a la pared de adentro del larguero
  const FI = V(-1.0760, 0.4820, 0.3620), FC = (geo, kind, y, o = {}) => A('filtro_comb', geo, kind, { ...o, p: [FI.x + (o.x || 0), FI.y + y, FI.z + (o.z || 0)] });
  FC(new THREE.LatheGeometry([[0.0010, -0.0350], [0.0170, -0.0350], [0.0205, -0.0310], [0.0205, 0.0310], [0.0170, 0.0350], [0.0010, 0.0350]].map(([r, y]) => new THREE.Vector2(r, y)), 32), 'ceramic', 0, { op: 0.85 });
  FC(cylY(0.0150, 0.0520, 24), 'beige', 0); for (const q of [1, -1]) FC(cylY(0.0200, 0.0020, 28), 'plastic', q * 0.0262);              // elemento, con sus dos tapas
  for (const q of [1, -1]) { FC(cylY(0.0060, 0.0060, 16), 'plastic', q * 0.0375); FC(cylY(0.0040, 0.0140, 12), 'plastic', q * 0.0440); }
  FC(new THREE.CylinderGeometry(0.0216, 0.0216, 0.0120, 32, 1, true), 'steel', -0.0180, { double: true }); FC(rbox(0.0180, 0.0140, 0.0290, 0.0015), 'steel', -0.0180, { z: 0.0355 }); FC(cylZ(0.0055, 0.0050, 6), 'chrome', -0.0180, { z: 0.0200, x: 0.0190 });   // abrazadera al larguero
  // bomba: en una plancha en U tomada al larguero, de la que cuelga con sus dos orejas entre gomas; las bocas, abajo
  const PU = V(-0.9350, 0.4820, 0.3620), PC = (geo, kind, p, o = {}) => A('bomba_comb', geo, kind, { p: [PU.x + p[0], PU.y + p[1], PU.z + p[2]], ...o });
  PC(cylY(0.0245, 0.0520, 32), 'dark', [0, 0.0080, 0], { cut: 'xray' }); PC(cylY(0.0290, 0.0060, 36), 'steel', [0, -0.0190, 0], { cut: 'xray' }); PC(cylY(0.0290, 0.0140, 36), 'alu', [0, -0.0295, 0], { cut: 'xray' });   // bobina, unión y tapa de las válvulas
  PC(cylY(0.0225, 0.0110, 28), 'steel', [0, 0.0390, 0]); PC(cylY(0.0060, 0.0080, 14), 'dark', [0, 0.0480, 0]);     // tapa del contactor
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.5; PC(cylY(0.0030, 0.0200, 10), 'chrome', [Math.cos(a) * 0.0255, -0.0290, Math.sin(a) * 0.0255]); }
  for (const q of [1, -1]) { PC(cylX(0.0040, 0.0240, 14), 'brass', [q * 0.0380, -0.0295, 0]); PC(rbox(0.0250, 0.0030, 0.0200, 0.001), 'steel', [q * 0.0345, 0.0140, 0.0060]); PC(cylY(0.0090, 0.0130, 20), 'rubber', [q * 0.0370, 0.0140, 0.0100]); PC(cylY(0.0050, 0.0180, 6), 'chrome', [q * 0.0370, 0.0140, 0.0100]); PC(rbox(0.0200, 0.0030, 0.0340, 0.001), 'steel', [q * 0.0370, 0.0060, 0.0200]); }
  PC(rbox(0.0880, 0.0780, 0.0030, 0.001), 'steel', [0, -0.0310, 0.0380]);                                         // plancha
  for (const [x, y] of [[-0.034, -0.060], [0.034, -0.060], [0, -0.052]]) { PC(cylZ(0.0092, 0.0090, 20), 'rubber', [x, y, 0.0435]); PC(cylZ(0.0056, 0.0050, 6), 'chrome', [x, y, 0.0340]); }
  A('bomba_comb', tube([[PU.x, PU.y + 0.0520, PU.z], [PU.x + 0.006, PU.y + 0.0620, PU.z - 0.004], [PU.x + 0.050, PU.y + 0.0660, PU.z - 0.020], [PU.x + 0.160, PU.y + 0.0640, PU.z - 0.030]], 0.0025, false, 30), 'lead');   // cable (con el contacto puesto)
  const plunger = dyn(A('bomba_comb', cylY(0.0080, 0.0300, 16), 'machined', { p: PU.toArray(), ex: null }));
  const diaph = dyn(A('bomba_comb', cylY(0.0235, 0.0024, 28), 'hose2', { p: [PU.x, PU.y - 0.0200, PU.z], ex: null }));

  // ════════ LÍNEAS: alimentación, retorno y vapores: cañerías de acero por el larguero, con mangueras en las puntas (láminas 22, 24 y 128; recorrido aprox.) ════════
  carbG.updateMatrixWorld(true);
  const CW = (x, y, z) => carbG.localToWorld(V(x, y, z));
  const cIn = CW(-0.01, -0.03, 0.074), cRet = CW(-0.024, -0.03, 0.074);
  const FEED1 = [[PICK.x + 0.0200, TTOP + 0.0095, PICK.z], [-1.4650, 0.4680, 0.2820], [-1.4000, 0.4690, 0.3260], [-1.3200, 0.4690, 0.3300], [-1.2300, 0.4670, 0.3180], [-1.1600, 0.4660, 0.3180], [-1.1260, 0.4640, 0.3280], [-1.1060, 0.4500, 0.3420], [-1.0920, 0.4350, 0.3560], [-1.0800, 0.4320, 0.3615], [FI.x, FI.y - 0.0450, FI.z]];
  const FEED2 = [[FI.x, FI.y + 0.0460, FI.z], [FI.x + 0.0030, FI.y + 0.0580, FI.z], [-1.0580, 0.5450, 0.3620], [-1.0350, 0.5420, 0.3610], [-1.0050, 0.5220, 0.3600], [-0.9930, 0.4900, 0.3600], [-0.9890, 0.4600, 0.3615], [PU.x - 0.0420, PU.y - 0.0295, PU.z]];
  const FEED3a = [[PU.x + 0.0420, PU.y - 0.0295, PU.z], [-0.8800, 0.4520, 0.3490], [-0.8650, 0.4515, 0.3280], [-0.8450, 0.4510, 0.3220], [-0.8250, 0.4480, 0.3310], [-0.8150, 0.4360, 0.3510], [-0.8120, 0.4120, 0.3700]], FEED3b = [[-0.8123, 0.4190, 0.3655], [-0.8115, 0.3980, 0.3790], [-0.8070, 0.3760, 0.3880], [-0.7960, 0.3590, 0.3970], WL(-0.7750, 0.0130), WL(-0.6800, 0.0120), WL(-0.6000, 0.0120), WL(-0.5640, 0.0115)];
  const FEED3c = [[-0.5760, 0.3528, 0.3992], [-0.5400, 0.3560, 0.3985], [-0.5100, 0.3660, 0.3870], [-0.4820, 0.3930, 0.3560], [-0.4680, 0.4380, 0.3100], [-0.4660, 0.4850, 0.2500], [-0.4650, 0.5200, 0.1900], [-0.4350, 0.5400, 0.1400], [cIn.x - 0.022, cIn.y - 0.012, cIn.z + 0.016], cIn];
  const RV = V(-0.4960, 0.4040, 0.3520), RETa = [cRet, [cRet.x - 0.022, cRet.y - 0.006, cRet.z + 0.018], [-0.4420, 0.5370, 0.1520], [-0.4760, 0.5060, 0.2020], [-0.4900, 0.4680, 0.2590], [-0.4910, 0.4280, 0.3160], [RV.x + 0.0010, RV.y + 0.0120, RV.z - 0.0150]];
  const RETb = [[RV.x - 0.0020, RV.y - 0.0110, RV.z + 0.0150], [-0.5120, 0.3790, 0.3790], [-0.5400, 0.3680, 0.3920], WL(-0.5700, 0.0230), WL(-0.6000, 0.0225)], RETc = [WL(-0.5900, 0.0228), ...[-0.62, -0.70, -0.78, -0.85].map(x => WL(x, 0.0215)), WL(-0.9150, 0.0190)], RETd = [WL(-0.9050, 0.0192), [-0.9180, 0.3740, 0.4010], [-0.9250, 0.3710, 0.3890], [-0.9310, 0.3620, 0.3660], [-0.9360, 0.3590, 0.3450], [-0.9390, 0.3620, 0.3190], [-0.9430, 0.3740, 0.3060], [-0.9520, 0.3780, 0.3050], [-0.9640, 0.3780, 0.3050]];
  const SEP = V(-1.2250, 0.5140, 0.3700), V2 = V(-1.1640, 0.5240, 0.3080);
  const VAPa = [[-1.2150, TTOP + 0.0040, 0.3000], [-1.2150, TTOP + 0.0130, 0.3003], [-1.2165, 0.4755, 0.3070], [-1.2200, 0.4775, 0.3220], [-1.2235, 0.4780, 0.3400], [-1.2250, 0.4800, 0.3490], [SEP.x, SEP.y - 0.0260, SEP.z - 0.0170]], VAPb = [[SEP.x, SEP.y + 0.0200, SEP.z - 0.0160], [-1.2220, 0.5350, 0.3390], [-1.2130, 0.5320, 0.3210], [-1.2010, 0.5260, 0.3120], [V2.x - 0.0200, V2.y, V2.z]];
  const VAPc = [[V2.x + 0.0200, V2.y, V2.z], [-1.0900, 0.5300, 0.3040], [-1.0200, 0.5280, 0.3000], [-0.9900, 0.5140, 0.2990], [-0.9840, 0.4860, 0.3060], [-0.9840, 0.4550, 0.3330], [-0.9840, 0.4350, 0.3680], [-0.9830, 0.4160, 0.3920], [-0.9780, 0.4000, 0.4020], [-0.9550, 0.3890, 0.4040], WL(-0.9300, 0.0245), WL(-0.8900, 0.0310)], VAPd = [WL(-0.9000, 0.0308), ...[-0.86, -0.82, -0.70, -0.60].map(x => WL(x, 0.0310)), [-0.568, 0.3730, 0.3910], [-0.535, 0.3850, 0.3810], [-0.500, 0.4100, 0.3770], [-0.455, 0.430, 0.3715], [-0.400, 0.4500, 0.3760], [-0.352, 0.4590, 0.390], [-0.3100, 0.4720, 0.4000], [-0.2860, 0.5050, 0.4120], [-0.2800, 0.5450, 0.4180], [-0.2790, 0.5950, 0.4150], [-0.2780, 0.6400, 0.4060], [-0.2700, 0.6680, 0.3930]];
  const purge = CW(0.012, 0.038, 0.030);
  // boquillas de la válvula del cánister, [punta, hacia dónde mira en planta], y las mangueras que salen de ellas: de 145 mm al tubo que viene del
  // estanque; de 550 al carburador y de 580 al múltiple (lámina 28)
  const CNIP = { in: [[CAN.x - 0.0060, CAN.y + 0.0900, CAN.z - 0.0360], [-0.80, -0.60]], p1: [[CAN.x + 0.0110, CAN.y + 0.0950, CAN.z - 0.0450], [-0.25, -0.97]], p2: [[CAN.x + 0.0250, CAN.y + 0.1010, CAN.z - 0.0450], [0.25, -0.97]] }, off = ([p, d], k) => [p[0] + d[0] * k, p[1], p[2] + d[1] * k];
  const VAPe = [[-0.2770, 0.6500, 0.4030], [-0.2700, 0.6680, 0.3930], ...FUELR.e, off(CNIP.in, 0.004), off(CNIP.in, -0.010)];
  const VAP2 = [off(CNIP.p1, -0.010), off(CNIP.p1, 0.004), ...FUELR.p1, purge], VAP3 = [off(CNIP.p2, -0.010), off(CNIP.p2, 0.004), ...FUELR.p2];
  const AIRH = [[CAN.x + 0.0320, CAN.y - 0.0780, CAN.z - 0.0350], [CAN.x + 0.0320, CAN.y - 0.0920, CAN.z - 0.0350], ...FUELR.air];
  const LI = (P, r, kind, press) => A('lineas_comb', tube(P, r, false, Math.max(20, P.length * 14)), kind, press ? { press } : {});
  LI(FEED1, 0.0052, 'hose', 'feed'); LI(FEED2, 0.0052, 'hose', 'feed'); LI(FEED3a, 0.0052, 'hose', 'feed'); LI(FEED3b, 0.0038, 'steel', 'feed'); LI(FEED3c, 0.0052, 'hose', 'feed');
  LI(RETa, 0.0044, 'hose', 'ret'); LI(RETb, 0.0044, 'hose', 'ret'); LI(RETc, 0.0030, 'steel', 'ret'); LI(RETd, 0.0044, 'hose', 'ret');
  LI(VAPa, 0.0044, 'hose'); LI(VAPb, 0.0044, 'hose'); LI(VAPc, 0.0044, 'hose'); LI(VAPd, 0.0030, 'steel'); LI(VAPe, 0.0068, 'hose'); LI(VAP2, 0.0040, 'hose'); LI(VAP3, 0.0040, 'hose'); A('lineas_comb', cylY(0.0062, 0.0080, 6), 'brass', { p: [-0.2850, 0.6070, -0.0450] }); A('lineas_comb', cylY(0.0036, 0.0240, 12), 'brass', { p: [-0.2850, 0.6180, -0.0450] });
  // abrazaderas de las mangueras, protectores corrugados de las dos que suben al carburador, y grapas de los tubos al larguero
  { const cv = P => new THREE.CatmullRomCurve3(P.map(P3), false, 'catmullrom', 0.35), on = (c, t, r, w, kind) => { const m = A('lineas_comb', new THREE.TorusGeometry(r, w, 6, 22), kind, { p: c.getPointAt(t).toArray() }); m.quaternion.setFromUnitVectors(V(0, 0, 1), c.getTangentAt(t)); };
    for (const [P, r] of [[FEED1, 0.0058], [FEED2, 0.0058], [FEED3a, 0.0058], [FEED3c, 0.0058], [RETa, 0.0050], [RETb, 0.0050], [RETd, 0.0050], [VAPa, 0.0050], [VAPb, 0.0050], [VAPc, 0.0050]]) { const c = cv(P), l = c.getLength(); for (const t of [0.008 / l, 1 - 0.008 / l]) on(c, t, r, 0.0011, 'steel'); }
    for (const [P, t0, t1, r] of [[FEED3c, 0.40, 0.66, 0.0074], [RETa, 0.34, 0.66, 0.0066]]) { const c = cv(P), n = Math.round(c.getLength() * (t1 - t0) / 0.0058); A('lineas_comb', tube(Array.from({ length: 13 }, (_, k) => c.getPointAt(t0 + (t1 - t0) * k / 12)), r - 0.0008, false, 40), 'plastic'); for (let k = 0; k <= n; k++) on(c, t0 + (t1 - t0) * k / n, r, 0.0014, 'plastic'); }
    for (const x of [-0.60, -0.70, -0.785]) { const r = railAt(x); A('lineas_comb', rbox(0.012, 0.0330, 0.0030, 0.001), 'steel', { p: [x, r.yb + 0.0215, r.zi - 0.0112] }); A('lineas_comb', cylZ(0.0036, 0.0036, 6), 'chrome', { p: [x, r.yb + 0.0070, r.zi - 0.0142] }); } }
  { const m = A('lineas_comb', cylZ(0.0074, 0.0300, 20), 'plastic', { p: RV.toArray() }); m.rotation.x = 0.62; const n = A('lineas_comb', cylZ(0.0090, 0.0060, 20), 'plastic', { p: RV.toArray() }); n.rotation.x = 0.62; }           // válvula antirretorno del retorno
  A('lineas_comb', rbox(0.0520, 0.0700, 0.0340, 0.008), 'plastic', { p: SEP.toArray() }); A('lineas_comb', rbox(0.0540, 0.0040, 0.0360, 0.002), 'plastic', { p: [SEP.x, SEP.y + 0.0120, SEP.z] }); A('lineas_comb', rbox(0.0220, 0.0180, 0.0250, 0.001), 'steel', { p: [SEP.x, 0.5000, 0.3990] });   // separador de bencina y vapores
  A('lineas_comb', cylX(0.0145, 0.0240, 26), 'plastic', { p: V2.toArray() }); A('lineas_comb', cylX(0.0165, 0.0050, 26), 'plastic', { p: V2.toArray() }); A('lineas_comb', cylX(0.0050, 0.0420, 14), 'plastic', { p: V2.toArray() });                                                             // válvula de dos vías de los vapores
  A('lineas_comb', rbox(0.0140, PISO - 0.0025 - V2.y - 0.0100, 0.0030, 0.001), 'steel', { p: [V2.x, (PISO - 0.0025 + V2.y + 0.0100) / 2, V2.z + 0.0150] });
  const FEED3 = [...FEED3a.slice(0, -1), ...FEED3b.slice(1, -1), ...FEED3c.slice(1)], RETL = [...RETa, RV.toArray(), ...RETb.slice(1), ...RETc.slice(1, -1), ...RETd.slice(1)], VAP1 = [...VAPa, SEP.toArray(), ...VAPb, ...VAPc, ...VAPd.slice(1, -1), ...VAPe.slice(1)];
  // cánister (lámina 28 y foto bajo el asiento del copiloto): envase de esquinas redondas que se angosta hacia arriba, con reborde al pie y, arriba,
  // la válvula con sus tres salidas: la que llega del estanque y las dos de purga. Por abajo toma aire limpio con una manguera corta
  { const ring = (y, w, d, r) => fillet([[-w, -d], [-w, d], [w, d], [w, -d]], r, 5).map(([x, z]) => [CAN.x + x, CAN.y + y, CAN.z + z]);
    A('canister', smooth(outward(loft([[-0.0750, 0.0525, 0.0600, 0.014], [-0.0690, 0.0535, 0.0610, 0.015], [-0.0660, 0.0535, 0.0610, 0.015], [-0.0645, 0.0508, 0.0583, 0.014], [0.0560, 0.0490, 0.0565, 0.016], [0.0670, 0.0470, 0.0545, 0.017], [0.0735, 0.0425, 0.0500, 0.017], [0.0755, 0.0360, 0.0435, 0.015]].map(a => ring(...a)))), 0.55), 'dark', { cut: 'xray', double: true });
    A('canister', rbox(0.0960, 0.1040, 0.1110, 0.012), 'rubber', { p: [CAN.x, CAN.y - 0.0100, CAN.z] });                                         // carbón activado
    const cx = CAN.x + 0.0180, cz = CAN.z - 0.0180, C = (geo, kind, y, p = [0, 0]) => A('canister', geo, kind, { p: [cx + p[0], CAN.y + y, cz + p[1]] });
    C(cylY(0.0250, 0.0040, 30), 'dark', 0.0770); C(cylY(0.0200, 0.0060, 28), 'dark', 0.0815); C(cylY(0.0155, 0.0200, 26), 'plastic', 0.0940); C(cylY(0.0178, 0.0050, 28), 'plastic', 0.1060); C(new THREE.SphereGeometry(0.0168, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 1), 'plastic', 0.1084);
    for (const [k, r] of [['in', 0.0052], ['p1', 0.0036], ['p2', 0.0036]]) { const [n, d] = CNIP[k]; A('canister', tube([[cx, n[1], cz], [n[0] - d[0] * 0.012, n[1], n[2] - d[1] * 0.012], n], r, false, 6), 'plastic'); }                                       // las tres salidas
    A('canister', new THREE.TorusGeometry(0.0095, 0.0016, 8, 18, Math.PI), 'steel', { p: [CAN.x - 0.0230, CAN.y + 0.0750, CAN.z + 0.0060], r: [0, 0.4, 0] });       // asa
    A('canister', rbox(0.0045, 0.1180, 0.0480, 0.002), 'steel', { p: [CAN.x - 0.0530, CAN.y - 0.0020, CAN.z] });                                      // soporte
    A('canister', cylY(0.0080, 0.0160, 18), 'plastic', { p: [CAN.x + 0.0320, CAN.y - 0.0820, CAN.z - 0.0350] }); A('canister', tube(AIRH, 0.0085, false, 30), 'hose'); }

  // ════════ PEDAL DEL ACELERADOR (fotos del furgón; lámina 83 del catálogo) ════════
  // Plancha estampada con dos nervios y punta redonda, con la bisagra abajo, apernada al piso entre el freno y la caja de la calefacción.
  // Su eje sale hacia la derecha, entra por el costado de la tapa blanca y ahí un brazo tira de la piola, que cruza el frente de la caja de los asientos.
  const AZ = -0.124, AH = V(0.345, 0.4785, AZ), AEX = EXV.pedal_acel, AR0 = -0.33, AR1 = -0.31, ZT = -0.035;     // inclinación en reposo y lo que gira a fondo (rad); plano del brazo y la piola
  A('pedal_acel', rbox(0.034, 0.003, 0.064, 0.0012), 'steel', { p: [AH.x + 0.002, 0.4668, AZ] });                  // asiento de la bisagra y lengüeta con su perno, a la izquierda
  A('pedal_acel', rbox(0.022, 0.003, 0.030, 0.0012), 'steel', { p: [AH.x + 0.002, 0.4668, AZ - 0.045] });
  A('pedal_acel', cylY(0.0085, 0.0014, 18), 'bar', { p: [AH.x + 0.002, 0.4690, AZ - 0.047] }); A('pedal_acel', cylY(0.0060, 0.0050, 6), 'chrome', { p: [AH.x + 0.002, 0.4720, AZ - 0.047] });
  for (const dz of [-0.0335, 0.0335]) A('pedal_acel', rbox(0.016, 0.019, 0.003, 0.0012), 'steel', { p: [AH.x, 0.4755, AZ + dz] });   // orejas de la bisagra
  A('pedal_acel', cylZ(0.0045, 0.0660 + ZT - AZ - 0.0330 + 0.004, 14), 'machined', { p: [AH.x, AH.y, (AZ - 0.0360 + ZT + 0.0040) / 2] });                // eje, hasta la tapa blanca
  const apedal = group('pedal_acel', root, AH.toArray(), AEX);
  { const pl = (geo, kind, p = [0, 0, 0], o = {}) => add('pedal_acel', geo, kind, { parent: apedal, ex: null, p, ...o });
    // contorno de la plancha [ancho hacia un lado, alto desde el eje]: abajo se abre y arriba termina en punta redonda
    const HALF = [[0.0300, 0.004], [0.0300, 0.014], [0.0278, 0.026], [0.0246, 0.042], [0.0228, 0.060], [0.0220, 0.084], [0.0213, 0.120], [0.0208, 0.155], ...Array.from({ length: 7 }, (_, k) => [0.0206 * Math.cos((k + 1) / 8 * Math.PI / 2), 0.164 + 0.0206 * Math.sin((k + 1) / 8 * Math.PI / 2)])];
    const OUT = [...HALF, [0, 0.1846], ...HALF.slice().reverse().map(([w, u]) => [-w, u])], ring = (k, x) => OUT.map(([w, u]) => [x, 0.092 + (u - 0.092) * (1 - 0.0022 * k / 0.0925), w - Math.sign(w) * 0.0022 * k]);
    pl(smooth(loft([ring(0, 0.0085), ring(0, 0.0012), ring(0.45, 0.0003), ring(1, 0)], false), 0.7), 'steel', [0, 0, 0], { double: true });      // borde doblado hacia adelante
    { const sh = new THREE.Shape(ring(1, 0).map(([, u, w]) => new THREE.Vector2(w, u))), g = new THREE.ExtrudeGeometry(sh, { depth: 0.0016, bevelEnabled: false }); g.rotateY(Math.PI / 2); pl(g, 'steel', [0, 0, 0]); }
    for (const w of [-0.0085, 0.0085]) { pl(new THREE.CapsuleGeometry(0.0034, 0.118, 5, 12), 'steel', [0.0010, 0.100, w], { s: [0.75, 1, 1] }); }   // nervios
    pl(cylZ(0.0070, 0.0620, 18), 'steel'); pl(rbox(0.0060, 0.0120, 0.0580, 0.002), 'steel', [0.0030, 0.0080, 0]);
    pl(rbox(0.0140, 0.0160, 0.0026, 0.001), 'steel', [0.0080, 0.1360, -0.0185]); pl(cylX(0.0030, 0.0300, 10), 'machined', [0.0230, 0.1360, -0.0120]); pl(cylX(0.0052, 0.0048, 6), 'bar', [0.0120, 0.1360, -0.0120]); pl(cylX(0.0052, 0.0040, 6), 'chrome', [0.0390, 0.1360, -0.0120]); }   // perno tope de fondo, con su tuerca
  apedal.rotation.z = AR0;
  // tapa blanca (fotos): chapa pintada, larga hacia atrás, angosta y baja, atornillada al piso entre el pedal y el frente de la caja de los asientos; su frente
  // baja en rampa. Largo, alto y ancho, sacados de la foto con el pedal de referencia (≈ 25 cm, 5,5 y 3)
  { const FL = 0.458, X0 = 0.1375, X1 = 0.386, HT = 0.057, W = 0.034, Z0 = ZT - W / 2;
    const sh = new THREE.Shape([[X0, FL], [X0, FL + 0.046], [X0 + 0.100, FL + HT], [X1 - 0.052, FL + HT], [X1, FL + 0.006], [X1, FL]].map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: W - 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.0025, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0.0028, Z0 + 0.004);
    A('pedal_acel', g, 'white', { cut: 'xray', double: true });
    for (const x of [X0 + 0.030, X1 - 0.078]) { A('pedal_acel', rbox(0.018, 0.0016, 0.014, 0.0007), 'white', { p: [x, FL + 0.0010, Z0 + W + 0.006] }); A('pedal_acel', cylY(0.0044, 0.0030, 14), 'chrome', { p: [x, FL + 0.0032, Z0 + W + 0.007] }); } }   // aletas con tornillo
  const alever = group('pedal_acel', root, [AH.x, AH.y, ZT], AEX), ATIP = [-0.0285, 0.0320];                       // brazo del eje, hacia atrás y arriba, con el gancho de la piola
  { const L = Math.hypot(...ATIP), ang = Math.atan2(ATIP[1], ATIP[0]); A('pedal_acel', rbox(L + 0.010, 0.0100, 0.0036, 0.0015), 'steel', { parent: alever, p: [ATIP[0] / 2, ATIP[1] / 2, 0], r: [0, 0, ang], ex: null });
    A('pedal_acel', cylZ(0.0080, 0.0080, 16), 'steel', { parent: alever, ex: null }); A('pedal_acel', cylZ(0.0034, 0.0100, 12), 'machined', { parent: alever, p: [ATIP[0], ATIP[1], 0], ex: null }); }
  const AG = V(0.196, 0.4925, ZT), apull = dyn(A('pedal_acel', cylY(0.0011, 1, 6), 'machined', { parent: group('pedal_acel', root, [0, 0, 0], AEX), ex: null }));                 // alma de la piola, del gancho al comienzo de la funda
  A('pedal_acel', cylX(0.0046, 0.0260, 12), 'bar', { p: [0.183, 0.4921, ZT] }); for (const x of [0.176, 0.186]) A('pedal_acel', cylX(0.0072, 0.0042, 6), 'brass', { p: [x, 0.4921, ZT] });   // regulación
  for (const x of [0.1395, 0.1300]) A('pedal_acel', cylX(0.0105, 0.0042, 18), 'rubber', { p: [x, 0.4905, ZT] });                 // pasamuros en el frente de la caja
  const tLever = CW(-0.036, 0.002, 0.018);                    // eje de la mariposa, por atrás del carburador
  // la piola del acelerador cruza el frente de la caja de los asientos (lámina 19) y, como la del ahogador, pasa bajo el radiador, por el lado del copiloto, y sube al carburador por detrás del filtro (recorrido supuesto)
  const ACAB = [[0.172, 0.4918, ZT], [0.134, 0.4905, ZT], [0.1080, 0.4820, -0.0320], [0.0885, 0.4452, 0.0026], [0.0770, 0.4083, 0.0407], [0.0593, 0.3687, 0.0731], [0.0204, 0.3431, 0.0988], [-0.0276, 0.3376, 0.1229], [-0.0772, 0.3469, 0.1421], [-0.1249, 0.3693, 0.1513], [-0.1603, 0.4067, 0.1683], [-0.1962, 0.4435, 0.1852], [-0.2409, 0.4726, 0.1805], [-0.2909, 0.4804, 0.1617], [-0.3414, 0.4870, 0.1434], [-0.3958, 0.4963, 0.1363], [-0.440, 0.521, 0.131], [-0.439, 0.589, 0.096], [tLever.x - 0.030, tLever.y + 0.034, tLever.z + 0.034], [tLever.x - 0.012, tLever.y + 0.028, tLever.z + 0.016]];
  A('pedal_acel', tube(ACAB, 0.004, false, 170), 'rubber');
  const awire = dyn(A('pedal_acel', cylY(0.0012, 1, 6), 'machined', { ex: null }));
  // ahogador: perilla en la parte de abajo del tablero, a la izquierda de la columna (foto; hoja 18-29 del manual), y piola hasta la palanca del carburador
  const KD = V(...CHOKE.d).normalize(), KN = V(...CHOKE.p).addScaledVector(KD, 0.0280), KB = d => V(...CHOKE.p).addScaledVector(KD, d);          // mira hacia el que maneja
  const knob = group('ahogador', root, KN.toArray(), EXV.ahogador); knob.quaternion.setFromUnitVectors(V(-1, 0, 0), KD); const knobM = new THREE.Group(); knob.add(knobM);          // knobM: lo que sale al tirarla
  A('ahogador', cylX(0.0145, 0.0130, 28), 'dark', { parent: knobM, p: [-0.0060, 0, 0], ex: null }); A('ahogador', cylX(0.0118, 0.0014, 28), 'plastic', { parent: knobM, p: [-0.0131, 0, 0], ex: null });
  A('ahogador', cylX(0.0085, 0.0160, 22), 'dark', { parent: knobM, p: [0.0070, 0, 0], ex: null }); A('ahogador', cylX(0.0030, 0.0400, 12), 'machined', { parent: knobM, p: [0.0240, 0, 0], ex: null });
  { const m = A('ahogador', cylX(0.0092, 0.0100, 24), 'chrome', { p: KB(0.0050).toArray() }); m.quaternion.setFromUnitVectors(V(-1, 0, 0), KD); }
  const cLever = CW(-0.036, 0.004, 0.066);
  const CCAB = [KB(-0.0080).toArray(), KB(-0.0220).toArray(), [0.3560, 0.9330, -0.4230], [0.3660, 0.8960, -0.4380], [0.3800, 0.8400, -0.4560], [0.4000, 0.7850, -0.4680], [0.4300, 0.7400, -0.4800], [0.4900, 0.6950, -0.5150], [0.5600, 0.6500, -0.5270], [0.5900, 0.5800, -0.5260], [0.5920, 0.5000, -0.5250], [0.5920, 0.4300, -0.5240], [0.5970, 0.3900, -0.5000], [0.6050, 0.3720, -0.4400], [0.6080, 0.3660, -0.3500], [0.607, 0.364, -0.247], [0.602, 0.358, -0.130], [0.575, 0.350, 0.001], [0.512, 0.345, 0.109], [0.418, 0.346, 0.166], [0.290, 0.351, 0.186], [0.155, 0.356, 0.198], [0.036, 0.355, 0.208], [-0.060, 0.355, 0.229], [-0.146, 0.370, 0.258], [-0.234, 0.397, 0.283], [-0.322, 0.429, 0.294], [-0.393, 0.460, 0.279], [-0.431, 0.498, 0.235], [-0.441, 0.549, 0.183], [-0.433, 0.601, 0.143], [cLever.x - 0.030, cLever.y + 0.032, cLever.z + 0.030], [cLever.x - 0.012, cLever.y + 0.026, cLever.z + 0.018]];
  A('ahogador', tube(CCAB, 0.0035, false, 200), 'rubber');
  const cwire = dyn(A('ahogador', cylY(0.001, 1, 6), 'machined', { ex: null }));

  // ════════ CARBURADOR EN DETALLE (en su lugar, ejes del furgón: el aire entra por +z desde el filtro y sale por −z al múltiple) ════════
  ctx.setLevel('eng+ali');
  const cb = (part, geo, kind, o = {}) => add(part, geo, kind, { parent: carbG, ex: null, ...o });
  const CUT = { cut: 'carb', double: true };
  const BY = 0.002;                                           // eje del conducto
  // conducto con venturi (perfil de revolución alrededor de z)
  { const pf = [[0.0215, 0.008], [0.0215, 0.07], [0.0148, 0.07], [0.0146, 0.062], [0.0106, 0.046], [0.0138, 0.03], [0.014, 0.008], [0.0215, 0.008]].map(([r, z]) => new THREE.Vector2(r, z));
    const g = new THREE.LatheGeometry(pf, 40); g.rotateX(Math.PI / 2);
    cb('carburador', g, 'alu', { p: [0, BY, 0], ...CUT }); }
  cb('carburador', rbox(0.062, 0.062, 0.008, 0.003), 'dark', { p: [0, 0, 0.004], ...CUT });                         // aislador contra el múltiple
  cb('carburador', rbox(0.058, 0.01, 0.062, 0.003), 'alu', { p: [0, BY + 0.024, 0.039], ...CUT });                  // lomo de arriba
  // cuba: caja abierta por el corte, con su tapa de junta
  const BW = { x: 0.05, y0: -0.068, y1: -0.022, z0: 0.02, z1: 0.07 };
  const bmy = (BW.y0 + BW.y1) / 2, bmz = (BW.z0 + BW.z1) / 2, bh = BW.y1 - BW.y0, bl = BW.z1 - BW.z0;
  cb('carb_cuba', rbox(BW.x, 0.003, bl, 0.001), 'alu', { p: [0, BW.y0, bmz], ...CUT });
  cb('carb_cuba', rbox(BW.x, bh, 0.003, 0.001), 'alu', { p: [0, bmy, BW.z0], ...CUT });
  cb('carb_cuba', rbox(BW.x, bh, 0.003, 0.001), 'alu', { p: [0, bmy, BW.z1], ...CUT });
  for (const s of [-1, 1]) cb('carb_cuba', rbox(0.003, bh, bl, 0.001), 'alu', { p: [s * BW.x / 2, bmy, bmz], ...CUT });
  cb('carb_cuba', rbox(BW.x + 0.004, 0.003, bl + 0.004, 0.001), 'steel', { p: [0, BW.y1, bmz], ...CUT });          // junta
  const bowlFuel = dyn(cb('carb_cuba', rbox(BW.x - 0.005, 1, bl - 0.005, 0.001), 'fluid', { p: [0, BW.y0, bmz], op: 0.8, ...CUT }));
  // flotador con su brazo y válvula de aguja en la entrada de bencina (atrás-derecha de la cuba)
  const FP = [0, -0.03, BW.z1 - 0.006];                       // eje del flotador
  const floatG = new THREE.Group(); floatG.position.set(...FP); carbG.add(floatG);
  cb('carb_cuba', rbox(0.03, 0.016, 0.026, 0.005), 'dark', { parent: floatG, p: [0, -0.008, -0.026] });             // flotador de plástico (manual)
  cb('carb_cuba', rbox(0.006, 0.002, 0.03, 0.0008), 'brass', { parent: floatG, p: [0, 0, -0.014] });
  cb('carb_cuba', cylX(0.0015, 0.034, 6), 'machined', { p: FP });
  const needle = dyn(cb('carb_cuba', new THREE.ConeGeometry(0.0028, 0.01, 10).rotateX(Math.PI), 'machined', { p: [0, -0.026, BW.z1 - 0.012] }));
  cb('carb_cuba', cylY(0.0045, 0.008, 10), 'brass', { p: [0, -0.02, BW.z1 - 0.012] });                              // asiento de la aguja
  cb('carb_cuba', tube([[0, -0.018, BW.z1 - 0.012], [-0.004, -0.02, BW.z1 + 0.002], [-0.01, -0.03, 0.074]], 0.0032, false, 12), 'brass');   // niple de entrada
  cb('carb_cuba', tube([[-0.014, -0.024, BW.z1 - 0.004], [-0.02, -0.027, BW.z1 + 0.002], [-0.024, -0.03, 0.074]], 0.0026, false, 12), 'brass');   // niple de retorno
  // circuito principal: surtidor principal al fondo, tubo de emulsión y salida en la garganta del venturi
  cb('carb_surtidores', cylY(0.0034, 0.006, 8), 'brass', { p: [0, BW.y0 + 0.008, 0.046] });
  cb('carb_surtidores', cylY(0.0022, 0.05, 8), 'brass', { p: [0, -0.036, 0.046] });
  cb('carb_surtidores', cylY(0.0028, 0.006, 8), 'brass', { p: [0, -0.008, 0.046] });
  // circuito lento: surtidor lento y conducto hasta los orificios junto a la mariposa; tornillo de mezcla de ralentí
  cb('carb_surtidores', cylY(0.0018, 0.036, 8), 'brass', { p: [0.006, -0.038, 0.034] });
  cb('carb_surtidores', tube([[0.006, -0.02, 0.034], [0.006, -0.0185, 0.028], [0.004, -0.0175, 0.021], [0.002, -0.0168, 0.0165]], 0.0012, false, 14), 'brass');
  cb('carb_surtidores', cylY(0.0026, 0.02, 8), 'brass', { p: [0.002, -0.026, 0.0145] });                            // tornillo de mezcla
  cb('carb_surtidores', helix(0.0034, 0.008, 5, 0.0006), 'steel', { p: [0.002, -0.036, 0.0145] });
  cb('carb_surtidores', cylY(0.0045, 0.003, 10), 'steel', { p: [0.002, -0.0415, 0.0145] });
  cb('carb_surtidores', tube([[0, BY + 0.016, 0.066], [0, BY + 0.02, 0.05], [0, BY + 0.02, 0.036], [0, BY + 0.0145, 0.03]], 0.001, false, 12), 'brass');   // aire del circuito lento
  // enriquecedor por vacío (cápsula arriba) y su manguera al múltiple
  cb('carb_surtidores', cylY(0.011, 0.008, 16), 'alu', { p: [0.012, BY + 0.033, 0.03] });
  cb('carb_surtidores', tube([[0.012, BY + 0.038, 0.03], [0.012, BY + 0.046, 0.02], [0.012, BY + 0.03, 0.006]], 0.002, false, 10), 'hose');
  // solenoide de corte del circuito lento (costado de atrás), con su aguja
  cb('carb_solenoide', cylX(0.009, 0.028, 14), 'dark', { p: [-0.042, -0.04, 0.034] });
  cb('carb_solenoide', cylX(0.0055, 0.006, 6), 'steel', { p: [-0.027, -0.04, 0.034] });
  const solPin = dyn(cb('carb_solenoide', cylX(0.0013, 0.03, 6), 'machined', { p: [-0.012, -0.04, 0.034] }));
  cb('carb_solenoide', tube([[-0.056, -0.04, 0.034], [-0.066, -0.03, 0.04], [-0.08, -0.01, 0.07]], 0.0016, false, 10), 'lead');
  // bomba de aceleración: cámara con diafragma bajo el conducto, palanca al eje de la mariposa y boquilla en el venturi
  cb('carb_bomba', cylY(0.011, 0.012, 16), 'alu', { p: [0, -0.034, 0.012], ...CUT });
  const pumpD = dyn(cb('carb_bomba', cylY(0.0095, 0.0016, 16), 'hose2', { p: [0, -0.034, 0.012] }));
  cb('carb_bomba', tube([[0, -0.029, 0.012], [0.004, -0.024, 0.02], [0.006, -0.018, 0.04], [0.004, BY - 0.012, 0.056]], 0.0011, false, 14), 'brass');   // a la boquilla
  cb('carb_bomba', cylZ(0.0016, 0.006, 6), 'brass', { p: [0.004, BY - 0.011, 0.054] });
  const pumpRod = dyn(cb('carb_bomba', cylY(0.0012, 0.038, 6), 'machined', { p: [-0.0345, -0.02, 0.0145] }));
  // mariposa del acelerador y del ahogador, con sus ejes y palancas (por atrás)
  cb('carb_mariposas', cylX(0.0022, 0.075, 8), 'machined', { p: [-0.002, BY, 0.018] });
  const thr = new THREE.Group(); thr.position.set(0, BY, 0.018); carbG.add(thr);
  dyn(cb('carb_mariposas', cylZ(0.0134, 0.0012, 28), 'brass', { parent: thr }));
  const thrLever = new THREE.Group(); thrLever.position.set(-0.036, BY, 0.018); carbG.add(thrLever);
  dyn(cb('carb_mariposas', rbox(0.003, 0.03, 0.008, 0.001), 'steel', { parent: thrLever, p: [0, 0.011, 0] }));
  dyn(cb('carb_mariposas', cylX(0.003, 0.006, 8), 'machined', { parent: thrLever, p: [-0.003, 0.024, 0] }));
  cb('carb_mariposas', cylX(0.0022, 0.075, 8), 'machined', { p: [-0.002, BY + 0.002, 0.066] });
  const chk = new THREE.Group(); chk.position.set(0, BY + 0.002, 0.066); carbG.add(chk);
  dyn(cb('carb_mariposas', cylZ(0.0142, 0.0012, 28), 'steel', { parent: chk }));
  const chkLever = new THREE.Group(); chkLever.position.set(-0.036, BY + 0.002, 0.066); carbG.add(chkLever);
  dyn(cb('carb_mariposas', rbox(0.003, 0.024, 0.007, 0.001), 'steel', { parent: chkLever, p: [0, 0.009, 0] }));
  cb('carb_mariposas', rbox(0.003, 0.018, 0.046, 0.001), 'steel', { p: [-0.0355, BY - 0.009, 0.042] });              // varilla de ralentí rápido entre los dos ejes
  cb('carb_mariposas', cylY(0.0018, 0.014, 6), 'brass', { p: [-0.03, BY - 0.02, 0.006] });                          // tornillo de ralentí
  cb('carb_mariposas', rbox(0.012, 0.004, 0.03, 0.001), 'steel', { p: [-0.05, BY + 0.045, 0.03] });                 // soporte de las piolas
  carbG.updateMatrixWorld(true);
  ctx.setLevel('van');

  // ════════ recorridos animados ════════
  const curve = pts => new THREE.CatmullRomCurve3(pts.map(P3), false, 'catmullrom', 0.3);
  const cw = pts => pts.map(p => CW(...p));
  // del centro del múltiple a los cilindros 1 y 4, por dentro de sus conductos, hasta la válvula
  const RUN = [[0.0433, 0.0729, 0.104], [-0.0476, -0.0868, -0.128]].map(([a, b, c]) => [CW(0, BY - 0.002, -0.036), CW(a, -0.005, -0.059), CW(b, -0.008, -0.0765), CW(c, -0.014, -0.090), CW(c, -0.027, -0.1025), CW(c, -0.045, -0.119), CW(c, -0.076, -0.129)]);
  const PATHS = [];
  const addPath = (key, pts, kind, col, spacing, micro) => { const cv = curve(pts), len = cv.getLength(); PATHS.push({ key, cv, len, n: Math.max(3, Math.round(len / spacing)), kind, col, micro: !!micro }); };
  addPath('aire', [CW(0, -0.180, 0.264), CW(0, -0.115, 0.260), CW(0, -0.055, 0.250), CW(0, -0.024, 0.205), CW(0, BY - 0.010, 0.145), CW(0, BY, 0.09), CW(0, BY + 0.004, 0.05), CW(0, BY, 0.02)], 'air', COL.air, 0.02);   // entra por la boca de abajo de la caja y cruza el elemento
  addPath('aire2', cw([[0, BY - 0.004, 0.09], [0, BY - 0.003, 0.05], [0, BY - 0.002, 0.02]]), 'air', COL.air, 0.008, true);
  for (const [i, r] of RUN.entries()) addPath('mezcla' + i, [CW(0, BY, 0.02), CW(0, BY, -0.004), ...r], 'air', COL.mix, 0.014);
  addPath('ida1', FEED1, 'fuel', COL.fuel, 0.03); addPath('ida2', FEED2, 'fuel', COL.fuel, 0.03); addPath('ida3', FEED3, 'fuel', COL.fuel, 0.03);
  addPath('cuba', cw([[-0.01, -0.03, 0.074], [-0.004, -0.02, BW.z1 + 0.002], [0, -0.018, BW.z1 - 0.012], [0, -0.03, BW.z1 - 0.012], [0, -0.045, 0.05]]), 'fuel', COL.fuel, 0.004, true);
  addPath('retorno', RETL, 'fuel', COL.ret, 0.034);
  addPath('vapor1', VAP1, 'fuel', COL.vap, 0.05); addPath('vapor2', VAP2, 'fuel', COL.vap, 0.03);
  addPath('principal', cw([[0, BW.y0 + 0.012, 0.046], [0, -0.03, 0.046], [0, -0.008, 0.046], [0, -0.003, 0.04], [0, BY, 0.028], [0.006, BY + 0.004, 0.012], [0, BY, -0.004]]), 'fuel', COL.fuel, 0.0035, true);
  addPath('lento', cw([[0.006, -0.05, 0.034], [0.006, -0.02, 0.034], [0.004, -0.0175, 0.021], [0.002, -0.0145, 0.0155], [0.002, -0.011, 0.01], [0.001, -0.008, -0.002]]), 'fuel', COL.fuel, 0.0035, true);
  addPath('pique', cw([[0, -0.029, 0.012], [0.006, -0.018, 0.04], [0.004, BY - 0.011, 0.054], [0.003, BY - 0.006, 0.04], [0.002, BY - 0.002, 0.02], [0, BY, 0.0]]), 'fuel', COL.fuel, 0.003, true);
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.beginPath(); x.arc(32, 32, 26, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 6; x.strokeStyle = 'rgba(42,36,32,0.55)'; x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const pr = Math.min(window.devicePixelRatio || 1, 2), small = window.innerWidth < 900;
  const mkPoints = (n, size) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-1000), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ size: size * pr, sizeAttenuation: false, vertexColors: true, map: dot, transparent: true, alphaTest: 0.2, depthTest: false, depthWrite: false }));
    m.frustumCulled = false; m.renderOrder = 3; m.userData.noBox = true; m.visible = false; root.add(m); return m;
  };
  const cnt = { big: 0, micro: 0 };
  for (const p of PATHS) { const k = p.micro ? 'micro' : 'big'; p.j0 = cnt[k]; cnt[k] += p.n; }
  const ptsBig = mkPoints(cnt.big, small ? 4.2 : 6), ptsMicro = mkPoints(cnt.micro, small ? 2.6 : 3.4);
  const col = new THREE.Color(), pos = new THREE.Vector3();

  // ════════ estado, pose y animación ════════
  let thermal = () => null;   // el agua del único motor del modelo (la entrega van3d)
  const st = { pedal: 0, target: 0, choke: 0, fail: 'ok', on: false, level: 0.6, cut: false, showFuel: true, showAir: true, showVap: true, t: 0, shot: 0, pumpT: 0, last: null, far: true };
  const wire = (m, a, b) => { const d = b.clone().sub(a), l = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.scale.y = Math.max(1e-4, l); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); };
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  function pose(r) {
    const p = st.pedal;
    apedal.rotation.z = AR0 + AR1 * p; alever.rotation.z = AR1 * p;      // al pisar, el pedal se tiende hacia adelante y el brazo tira de la piola
    { const c = Math.cos(AR1 * p), q = Math.sin(AR1 * p); tmpA.set(AH.x + ATIP[0] * c - ATIP[1] * q, AH.y + ATIP[0] * q + ATIP[1] * c, ZT); wire(apull, AG, tmpA); }
    const ta = -(0.16 + 1.26 * r.throttle);                    // mariposa: casi cerrada → paralela al aire
    thr.rotation.x = ta; thrLever.rotation.x = -0.25 + 1.0 * r.throttle;   // la palanca gira hacia el final de la funda: la piola la tira
    const ca = -(Math.PI / 2 - 1.38 * st.choke);               // ahogador: abierto (paralelo) → cerrado al tirar la perilla
    chk.rotation.x = ca; chkLever.rotation.x = ca + Math.PI / 2 - 0.5;
    knobM.position.x = -0.030 * st.choke;
    // piolas: alma a la vista entre el final de la funda y cada palanca
    thrLever.updateMatrixWorld(true); chkLever.updateMatrixWorld(true);
    tmpA.set(-0.003, 0.024, 0).applyMatrix4(thrLever.matrixWorld); wire(awire, P3(ACAB[ACAB.length - 1]), tmpA);
    tmpB.set(0, 0.02, 0).applyMatrix4(chkLever.matrixWorld); wire(cwire, P3(CCAB[CCAB.length - 1]), tmpB);
    // cuba: nivel, flotador y aguja
    const lv = 0.012 + 0.03 * r.bowl;
    bowlFuel.scale.y = lv; bowlFuel.position.y = BW.y0 + 0.0015 + lv / 2;
    const fa = (r.bowl - 0.5) * 0.9;                           // el flotador sube con el nivel y empuja la aguja contra su asiento
    floatG.rotation.x = fa;
    needle.position.y = -0.0265 + (r.fail === 'aguja' ? -0.003 : Math.min(0.0035, Math.max(-0.003, fa * 0.012 + 0.002)));
    solPin.position.x = -0.012 + (r.on && r.fail !== 'solenoide' ? -0.006 : 0.004);   // con corriente se retira y deja pasar la bencina
    // bomba de aceleración: el diafragma sube al abrir la mariposa
    pumpD.position.y = -0.037 + 0.006 * p; pumpRod.position.y = -0.018 + 0.008 * p; pumpRod.scale.y = 1;
    // estanque y aforador
    setFuel((TANK.front - TBOT - 0.0160) * Math.max(0.02, st.level));
    sender.rotation.z = -0.62 + 1.24 * st.level;                 // el flotador sube con el nivel
  }
  function weights(r) {
    const w = {}, f = st.showFuel, a = st.showAir, on = r.on, run = r.running;
    const q = run ? 0.25 + 0.75 * Math.min(1, r.air / 22) : 0;
    w.aire = a ? q : 0; w.aire2 = a ? q : 0; w.mezcla0 = w.mezcla1 = a ? q : 0;
    w.ida1 = w.ida2 = w.ida3 = f && on ? Math.max(0.12, r.feed) : 0;
    w.cuba = f && on ? Math.max(0.15, Math.min(1, r.used * 0.7)) : 0;
    w.retorno = f && on ? Math.min(1, r.ret / 4.5) : 0;
    w.vapor1 = st.showVap && on ? 0.35 : 0; w.vapor2 = st.showVap && run ? 0.4 : 0;
    w.principal = f ? r.main * (0.5 + 0.5 * r.power) * (1 - 0.7 * r.starve) : 0;
    w.lento = f ? r.slow * 0.8 : 0;
    w.pique = f && on ? st.shot : 0;
    return w;
  }
  function animate(dt) {
    const r = st.last; if (!r) return;
    st.t += Math.max(0, dt);
    const w = weights(r);
    for (const p of PATHS) {
      const weight = w[p.key] || 0;
      const speed = p.kind === 'air' ? 0.1 + 0.9 * Math.min(1, r.air / 22) : p.micro ? 0.02 + 0.05 * (p.key === 'pique' ? 1.5 : 1) : 0.05 + 0.2 * r.feed;
      const show = Math.round(p.n * Math.min(1, weight * 1.3 + (weight > 0 ? 0.2 : 0)));
      const G = (p.micro ? ptsMicro : ptsBig).geometry, PA = G.attributes.position.array, CA = G.attributes.color.array;
      for (let j = 0; j < p.n; j++) {
        const k = (p.j0 + j) * 3;
        if (j >= show || weight <= 0) { PA[k] = PA[k + 2] = 0; PA[k + 1] = -1000; continue; }
        const u = (((j / p.n) + st.t * speed / p.len) % 1 + 1) % 1;
        p.cv.getPointAt(u, pos); PA[k] = pos.x; PA[k + 1] = pos.y; PA[k + 2] = pos.z;
        const c = p.col; col.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
        CA[k] = col.r; CA[k + 1] = col.g; CA[k + 2] = col.b;
      }
    }
    for (const o of [ptsBig, ptsMicro]) { o.geometry.attributes.position.needsUpdate = true; o.geometry.attributes.color.needsUpdate = true; }
    // bomba eléctrica: el émbolo late mientras hay contacto
    if (r.pumpOn) { st.pumpT += dt * (4 + 6 * r.feed); const k = Math.sin(st.pumpT * 6.28) * 0.5 + 0.5; plunger.position.y = PU.y + 0.006 * k; diaph.position.y = PU.y - 0.0205 + 0.004 * k; }
  }
  function recompute() { const T = thermal(); const r = fuelSolve({ ...st, Te: T ? T.st.Te : 85 }); st.last = r; pose(r); return r; }
  function tick(dt) {
    let active = st.on;
    // el pedal sigue al mando; si se pisa rápido, la bomba de aceleración da su chorro
    if (Math.abs(st.target - st.pedal) > 1e-4) {
      const d = Math.sign(st.target - st.pedal) * Math.min(Math.abs(st.target - st.pedal), dt * 2.6);
      if (d > 0 && st.on) st.shot = Math.min(1, st.shot + d * 4);
      st.pedal += d; active = true; recompute();
    }
    if (st.shot > 0) { st.shot = Math.max(0, st.shot - dt * 1.3); active = true; }
    if (st.on && st.last && st.last.running && st.level > 0) { st.level = Math.max(0, st.level - dt * st.last.lph / 3600 / 37); }   // el estanque baja a tiempo real (el tiempo acelerado es sólo de Refrigeración)
    if (st.on) { recompute(); animate(dt); }   // el agua del motor se va calentando: cambia la mezcla en frío
    return active;
  }
  function setCuts(on) {
    st.cut = on;
    const x0 = CW(0, 0, 0).x;
    if (on) planes.carb.set(V(-1, 0, 0), x0 - 0.0005); else planes.carb.set(V(0, 1, 0), 1e4);   // quita la mitad de adelante: se mira desde el frente
  }
  function setActive(on) { ptsBig.visible = ptsMicro.visible = on; if (!on) { st.target = 0; st.pedal = 0; st.shot = 0; } recompute(); }
  const pressMats = [];
  function bind(meshes) { pressMats.length = 0; meshes.forEach(m => pressMats.push(m)); }
  function paint(mode, colorMode) {
    const r = st.last; if (!r || mode !== 'ali' || colorMode !== 'real') return;
    for (const m of pressMats) {
      const ud = m.material.userData, c = ud.press === 'feed' ? COL.fuel : COL.ret, k = r.on ? (ud.press === 'feed' ? 0.25 + 0.4 * r.feed : Math.min(0.6, 0.15 + r.ret / 6)) : 0;
      m.material.color.copy(ud.real).lerp(col.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace), k);
    }
  }
  // demostración al elegir el pedal o el ahogador fuera de la vista Alimentación
  function demo(what, k) { if (what === 'pedal') { st.pedal = st.target = k; } else st.choke = k; recompute(); }

  recompute();
  return {
    planes, bind, paint, setCuts, setActive, recompute, tick, demo,
    link(fn) { thermal = fn; recompute(); },
    set(o) { if ('pedal' in o) { st.target = o.pedal; delete o.pedal; } Object.assign(st, o); const r = recompute(); if (st.on) animate(0); return r; },
    get state() { return st; },
    get result() { return st.last; },
    groups: { carb: [thr, chk, floatG, bowlFuel], estanque: [fuelLvl, sender, plunger], pedal: [apedal, alever, knob], bomba: [plunger, diaph] },
  };
}
