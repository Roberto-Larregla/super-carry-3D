// Escape debajo del piso (láminas 20 y 93 del catálogo del furgón): tubo de dos conductos con su camisa, brida con resortes y anillo,
// catalizador, tubo que pasa sobre el puente, silenciador y cola; las tres gomas de donde cuelga, y los cuatro protectores de calor.
// Orden, lado y forma: láminas y fotos del manual. Las alturas no aparecen en ninguna: van supuestas, y cada goma y cada protector queda
// donde lo dejan los travesaños, porque sus largos calzan con la separación entre ellos.
import * as THREE from 'three';
import { TILT, ENG } from './geom.js';
import { loft, smooth, fold, flank, plate, outward } from './frame3d.js';
import { lathe, discX, poly, hull } from './engine3d.js';

const SF = [-0.900, 0.280, -0.120];                                      // junta de la brida con resortes
const CAT = { x: -1.235, y: 0.275, z: -0.140 }, MUF = { x: -2.160, y: 0.358, z: -0.230, r: 0.0765 };

export function buildExhaust(ctx, A, E) {
  const { V, rbox, cylX, cylY, cylZ, tube, helix } = ctx, O = [0, 0, 0];
  const eng = q => { const c = Math.cos(TILT), s = Math.sin(TILT); return [ENG[0] + q[0], ENG[1] + q[1] * c - q[2] * s, ENG[2] + q[1] * s + q[2] * c]; };
  const pipe = (id, pts, r, seg, kind = 'steel', o = {}) => A(id, tube(pts, r, false, seg, 20), kind, o);
  const curve = pts => new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', 0.35);

  // ════════ TUBO DELANTERO: dos conductos hasta la brida, dentro de una camisa de dos mitades con tres cinturas (20.12) ════════
  const a0 = eng(E.pts.collA.toArray()), b0 = eng(E.pts.collB.toArray()), mid = k => (a0[k] + b0[k]) / 2;
  const C = [[mid(0) - 0.004, mid(1), mid(2)], [-0.590, 0.3445, -0.2425], [-0.660, 0.3315, -0.2180], [-0.760, 0.3010, -0.1680], [-0.836, 0.2835, -0.1325], [-0.874, 0.2800, -0.1205]];
  const H = [[0.0222, 0.0022], [0.0215, 0.0016], [0.0195, 0.0008], [0.0180, 0.0004], [0.0165, 0], [0.0100, 0]];          // media separación de los dos tubos, hacia el lado y hacia arriba
  for (const s of [-1, 1]) pipe('mult_esc', C.map(([x, y, z], i) => [x, y - s * H[i][1], z + s * H[i][0]]), 0.0168, 64, 'iron');
  A('mult_esc', lathe([[0.0270, -0.846], [0.0262, -0.862], [0.0228, -0.880], [0.0215, -0.8885], [0.0195, -0.8885], [0.0240, -0.846]], 28), 'iron', { p: [0, SF[1] + 0.0010, SF[2] - 0.0015] });   // se juntan en uno justo antes de la brida
  // brida de tres espárragos, la misma forma que la del múltiple, con sus tuercas
  { const F = E.A.collFlange, put = geo => geo.applyMatrix4(new THREE.Matrix4().makeRotationX(TILT)).translate(...ENG);
    A('mult_esc', put(discX(poly(F.pts), 0.0014).translate(F.x - 0.0007, 0, 0)), 'dark'); A('mult_esc', put(discX(poly(F.pts), 0.0090).translate(F.x - 0.0060, 0, 0)), 'iron');
    for (const [z, y] of F.st) for (const [r, h, n, k, d] of [[0.0098, 0.0016, 20, 'steel', -0.0113], [0.0080, 0.0078, 6, 'chrome', -0.0160]]) A('mult_esc', put(cylX(r, h, n).translate(F.x + d, y, z)), k); }
  // camisa: contorno ovalado que sigue a los dos tubos
  { const c = curve(C), h = curve(H.map(([a, b]) => [a, b, 0])), up = V(0, 1, 0), at = t => { const p = c.getPoint(t), T = c.getTangent(t), q = h.getPoint(t), S = V(0, -q.y, q.x).normalize(); S.addScaledVector(T, -S.dot(T)).normalize(); return { p, S, N: V().crossVectors(T, S).normalize(), w: Math.hypot(q.x, q.y) }; };
    const T0 = 0.085, T1 = 0.842, ring = (t, g, k) => { const { p, S, N, w } = at(t); return Array.from({ length: 30 }, (_, i) => { const a = i / 30 * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a), e = 2 / 2.7, u = Math.sign(ca) * Math.abs(ca) ** e * (w + 0.0168 + 0.0066 * k + g), v = Math.sign(sa) * Math.abs(sa) ** e * (0.0168 + 0.0066 * k + g); return p.clone().addScaledVector(S, u).addScaledVector(N, v).toArray(); }); };
    const M = [[0, 0.06], [0.012, 0.10], [0.045, 1], ...Array.from({ length: 34 }, (_, i) => [0.045 + 0.910 * (i + 1) / 35, 1]), [0.955, 1], [0.988, 0.10], [1, 0.06]];
    A('mult_esc', smooth(outward(loft(M.map(([u, k]) => ring(T0 + (T1 - T0) * u, 0, k)), false)), 0.7), 'steel', { double: true });
    for (const u of [0.20, 0.47, 0.76]) A('mult_esc', smooth(outward(loft([-0.016, -0.011, 0.011, 0.016].map((d, i) => ring(T0 + (T1 - T0) * (u + d), i % 3 ? 0.0024 : 0.0001, 1)), false)), 0.6), 'steel', { double: true });            // cinturas
    for (const s of [-1, 1]) A('mult_esc', smooth(outward(loft(Array.from({ length: 26 }, (_, i) => { const { p, S, N, w } = at(T0 + (T1 - T0) * (0.055 + 0.89 * i / 25)), e = w + 0.0168 + 0.0066; return [[e - 0.0015, 0.0013], [e + 0.0075, 0.0013], [e + 0.0075, -0.0013], [e - 0.0015, -0.0013]].map(([u, v]) => p.clone().addScaledVector(S, s * u).addScaledVector(N, v).toArray()); }))), 0.4), 'steel');   // pestañas donde se sueldan las dos mitades
    { const { p } = at(T0 + (T1 - T0) * 0.80); A('mult_esc', cylY(0.0085, 0.0100, 6), 'steel', { p: [p.x, p.y + 0.0275, p.z] }); } }

  // ════════ BRIDA CON RESORTES (20.16 a 20.18): deja que el motor se mueva sin tirar del escape; el anillo sella entre las dos planchas ════════
  { const pl = hull([[0, 0, 0.0300], [0.0430, 0, 0.0120], [-0.0430, 0, 0.0120]]).map(([z, y]) => [z, y]), P = [SF[0], SF[1], SF[2]], face = (id, d, t) => A(id, discX(poly(pl), t), 'steel', { p: [P[0] + d, P[1], P[2]] });
    face('mult_esc', 0.0080, 0.0068); face('catalizador', -0.0080, 0.0068);
    A('catalizador', lathe([[0.0200, -0.0046], [0.0272, -0.0046], [0.0252, 0.0046], [0.0200, 0.0046]], 34), 'dark', { p: P });
    for (const s of [1, -1]) { const q = [P[0], P[1], P[2] + s * 0.0430], N = (geo, kind, d) => A('mult_esc', geo, kind, { p: [q[0] + d, q[1], q[2]] });
      N(helix(0.0068, 0.0250, 5, 0.0014).rotateZ(Math.PI / 2), 'spring', 0.0246); N(cylX(0.0044, 0.0620, 12), 'machined', 0.0118); N(cylX(0.0098, 0.0014, 20), 'steel', 0.0378); N(cylX(0.0076, 0.0064, 6), 'chrome', 0.0416); A('catalizador', cylX(0.0076, 0.0070, 6), 'steel', { p: [q[0] - 0.0149, q[1], q[2]] }); } }

  // ════════ CATALIZADOR: envase ovalado de dos mitades con cuadros estampados (20.19); adentro, el panal de cerámica ════════
  pipe('catalizador', [[SF[0] - 0.0100, SF[1], SF[2]], [-0.955, 0.2776, -0.1252], [-1.035, 0.2755, -0.1355], [-1.104, CAT.y, CAT.z]], 0.0215, 36);
  { const L = 0.135, B = 0.100, w = 0.0640, h = 0.0540, n = 56, row = 7, cos = x => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
    const X = []; for (const x of [-L, -L + 0.012, -L + 0.024, -B - 0.004]) X.push(x); for (let i = 0; i <= 5; i++) { const c = -B + i * 0.040; for (const d of i === 0 ? [0, 0.0035, 0.0075] : i === 5 ? [-0.0075, -0.0035, 0] : [-0.0075, -0.0035, 0.0035, 0.0075]) X.push(c + d); } for (const x of [B + 0.004, L - 0.024, L - 0.012, L]) X.push(x);
    const win = (v, a, b, e) => cos((v - a) / e) * cos((b - v) / e);
    const ring = x => { const k = Math.abs(x) <= B ? 1 : 1 - cos((Math.abs(x) - B) / (L - B)), rw = 0.0215 + (w - 0.0215) * k, rh = 0.0215 + (h - 0.0215) * k, cx = ((x + B) / 0.040) % 1, px = Math.abs(x) < B ? win(cx * 0.040, 0.0035, 0.0365, 0.004) : 0;
      return Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a), e = 2 / (2 + 0.7 * k), q = (i % (n / 2)) / (n / 2) * 4, fr = q % 1, pt = win(fr * row, 0.7, row - 0.7, 1.0), d = 0.0034 * px * pt; return [CAT.x + x, CAT.y + Math.sign(sa) * Math.abs(sa) ** e * (rh - d), CAT.z + Math.sign(ca) * Math.abs(ca) ** e * (rw - d)]; }); };
    A('catalizador', smooth(outward(loft(X.map(ring), false)), 0.75), 'chrome', { double: true });
    for (const s of [-1, 1]) A('catalizador', plate([[-L + 0.010, 0.0275], [-L + 0.022, 0.0440], [-B - 0.004, w + 0.0070], [-B + 0.006, w + 0.0085], [B - 0.006, w + 0.0085], [B + 0.004, w + 0.0070], [L - 0.022, 0.0440], [L - 0.010, 0.0275], [L - 0.024, 0.0300], [B, w - 0.0040], [-B, w - 0.0040], [-L + 0.024, 0.0300]].map(([x, z]) => [CAT.x + x, CAT.z + s * z]), CAT.y - 0.0014, CAT.y + 0.0014), 'chrome');
    const E2 = Array.from({ length: 32 }, (_, i) => { const a = i / 32 * 2 * Math.PI; return [Math.cos(a) * 0.0530, Math.sin(a) * 0.0440]; }); A('catalizador', discX(poly(E2), 0.150), 'ceramic', { p: [CAT.x, CAT.y, CAT.z], casing: false });
    A('catalizador', discX(poly(E2.map(([a, b]) => [a * 1.13, b * 1.155])), 0.138), 'beige', { p: [CAT.x, CAT.y, CAT.z], casing: false }); }                               // manta de fibra que lo aprieta contra la carcasa

  // ════════ TUBO SOBRE EL PUENTE, SILENCIADOR Y COLA ════════
  const over = [[CAT.x - 0.133, CAT.y, CAT.z], [-1.430, 0.2760, -0.1460], [-1.540, 0.3050, -0.1680], [-1.660, 0.3920, -0.1980], [-1.750, 0.4480, -0.2150], [-1.835, 0.4620, -0.2220], [-1.888, 0.4530, -0.2250], [-1.926, 0.4180, -0.2275], [-1.954, 0.3800, -0.2290], [-1.985, 0.3604, MUF.z], [-2.030, MUF.y, MUF.z]];
  pipe('silenciador', over, 0.0205, 120);
  { const r = MUF.r, S = (geo, kind, o = {}) => A('silenciador', geo, kind, o), p = [MUF.x, MUF.y, MUF.z];
    S(lathe([[0.0196, 0.1800], [0.0224, 0.1800], [0.0236, 0.1748], [0.0560, 0.1690], [0.0690, 0.1615], [r - 0.0022, 0.1560], [r - 0.0022, -0.1560], [0.0690, -0.1615], [0.0560, -0.1690], [0.0230, -0.1748], [0.0216, -0.1800], [0.0188, -0.1800]], 48), 'steel', { p });
    for (const s of [-1, 1]) { S(lathe([[r - 0.0040, s * 0.1540], [r, s * 0.1530], [r + 0.0012, s * 0.1562], [r, s * 0.1596], [r - 0.0040, s * 0.1590]], 48), 'steel', { p }); }                          // orillas remachadas de las dos tapas
    S(rbox(0.300, 0.0022, 0.0080, 0.0008), 'steel', { p: [p[0], p[1] - r * Math.cos(0.5) + 0.0016, p[2] - r * Math.sin(0.5)], r: [0.5, 0, 0] });                                                                 // costura a lo largo
    pipe('silenciador', [[-2.320, MUF.y, MUF.z], [-2.345, 0.3550, -0.2335], [-2.385, 0.3385, -0.2530], [-2.424, 0.3245, -0.2665], [-2.462, 0.3200, -0.2700]], 0.0195, 34);
    S(lathe([[0.0250, 0.030], [0.0250, -0.030], [0.0232, -0.030], [0.0210, 0.000], [0.0198, 0.030]], 26), 'chrome', { p: [-2.460, 0.3200, -0.2700], double: true }); }                                                    // cola: foto de atrás

  // ════════ GOMAS (20.20): tres iguales. Un perno toma cada una al escape y otro, por el lado contrario, al soporte de la carrocería ════════
  const G = (geo, kind, p = O, o = {}) => A('gomas_escape', geo, kind, { p, ...o });
  const hole = (x, y, r, n = 16) => Array.from({ length: n }, (_, k) => [x + r * Math.cos(k / n * 2 * Math.PI), y - r * Math.sin(k / n * 2 * Math.PI)]);
  const rubber = (x, y, z, s) => {                                         // centro y lado del que entra el perno de abajo (el del escape)
    const D = 0.0190, W = 0.0215, slot = q => { const P = []; for (let k = 0; k <= 8; k++) { const a = -0.72 + 1.44 * k / 8; P.push([q * Math.cos(a) * 0.0225, Math.sin(a) * 0.0225]); } for (let k = 8; k >= 0; k--) { const a = -0.42 + 0.84 * k / 8; P.push([q * Math.cos(a) * 0.0125, Math.sin(a) * 0.0125]); } return P.map(([a, b]) => [x + a, y + b]); };
    G(smooth(flank(hole(x, y, 0.0315, 40).reverse(), z - W / 2, z + W / 2, [hole(x, y + D, 0.0062), hole(x, y - D, 0.0062), slot(1), slot(-1).reverse()]), 0.6), 'rubber');
    for (const [dy, q] of [[D, -s], [-D, s]]) { G(cylZ(0.0061, 0.0235, 18), 'steel', [x, y + dy, z]); G(cylZ(0.0040, 0.0400, 12), 'machined', [x, y + dy, z - q * 0.0010]); G(cylZ(0.0100, 0.0016, 20), 'steel', [x, y + dy, z + q * 0.0126]); G(cylZ(0.0070, 0.0062, 6), 'chrome', [x, y + dy, z + q * 0.0165]); } };
  const T = 0.0030, brk = (id, P, z, holes, o = {}) => A(id, flank(P, z - T / 2, z + T / 2, holes), 'steel', o);
  { // junto al catalizador: del travesaño 5 baja el soporte (93.28)
    const x = -1.396, y = 0.3300, z = -0.0945; rubber(x, y, z, 1);
    A('catalizador', smooth(outward(loft([-0.0150, 0.0150].map(d => fold([[-0.1450, 0.2952], [-0.1260, 0.2958], [-0.1135, 0.2990], [-0.1078, 0.3060], [-0.1078, 0.3235]], 0.0030).map(([zz, yy]) => [x + d, yy, zz])))), 0.5), 'steel'); A('catalizador', cylZ(0.0078, 0.0060, 6), 'steel', { p: [x, y - 0.019, z - 0.0178] });
    brk('gomas_escape', [[x - 0.0160, y + 0.0060], [x + 0.0160, y + 0.0060], [x + 0.0200, y + 0.0600], [x + 0.0260, 0.4785], [x - 0.0220, 0.4785], [x - 0.0190, y + 0.0600]], z + 0.0133, [hole(x, y + 0.019, 0.0042), hole(x + 0.001, y + 0.075, 0.0085)]); G(cylZ(0.0076, 0.0058, 6), 'steel', [x, y + 0.019, z + 0.0176]);
    G(rbox(0.0480, 0.0030, 0.0260, 0.001), 'steel', [x + 0.002, 0.4785, z + 0.0245]); for (const s of [-1, 1]) G(cylY(0.0066, 0.0052, 6), 'chrome', [x + 0.002 + s * 0.0150, 0.4744, z + 0.0255]); }
  { // adelante del silenciador: plancha de canto que el plano del bastidor dibuja en z −0,189, de x −1,88 a −2,02
    const x = -2.006, y = 0.4990, z = -0.2025; rubber(x, y, z, -1);
    A('bastidor', flank([[-1.8400, 0.5765], [-1.8400, 0.5620], [-1.8850, 0.5560], [-1.9450, 0.5340], [-1.9860, 0.5070], [-2.0060, 0.5030], [-2.0200, 0.5120], [-2.0200, 0.5270], [-1.9900, 0.5480], [-1.9400, 0.5690], [-1.9000, 0.5765]], -0.1907, -0.1877, [hole(x, y + 0.019, 0.0042), hole(-1.928, 0.5545, 0.0080)]), 'steel'); G(cylZ(0.0076, 0.0058, 6), 'steel', [x, y + 0.019, -0.1848]);
    A('silenciador', smooth(outward(loft([-0.0180, 0.0180].map(d => fold([[-0.2700, 0.4238], [-0.2480, 0.4330], [-0.2280, 0.4362], [-0.2185, 0.4420], [-0.2158, 0.4520], [-0.2158, 0.4935]], -0.0030).map(([zz, yy]) => [x - 0.006 + d, yy, zz])))), 0.5), 'steel'); A('silenciador', cylZ(0.0078, 0.0060, 6), 'steel', { p: [x, y - 0.019, z + 0.0178 - 0.0356 + 0.0020] }); }
  { // al costado izquierdo del silenciador: cuelga del travesaño 8
    const x = -2.163, y = 0.4720, z = -0.3180; rubber(x, y, z, 1);
    A('silenciador', smooth(outward(loft([-0.0200, 0.0200].map(d => fold([[-0.2500, 0.4315], [-0.2720, 0.4215], [-0.2900, 0.4060], [-0.2985, 0.4090], [-0.3046, 0.4200], [-0.3046, 0.4660]], 0.0030).map(([zz, yy]) => [x + d, yy, zz])))), 0.5), 'steel'); A('silenciador', cylZ(0.0078, 0.0060, 6), 'steel', { p: [x, y - 0.019, z + 0.0150] });
    brk('gomas_escape', [[x - 0.0160, y + 0.0060], [x + 0.0160, y + 0.0060], [x + 0.0190, 0.5690], [x - 0.0190, 0.5690]], z - 0.0133, [hole(x, y + 0.019, 0.0042)]); G(cylZ(0.0076, 0.0058, 6), 'steel', [x, y + 0.019, z - 0.0176]);
    G(rbox(0.0380, 0.0030, 0.0280, 0.001), 'steel', [x, 0.5685, z - 0.0255]); for (const s of [-1, 1]) G(cylY(0.0062, 0.0050, 6), 'chrome', [x + s * 0.0100, 0.5645, z - 0.0265]); }

  // ════════ PROTECTORES DE CALOR (93.5 a 93.8): cuatro chapas con nervios, atornilladas bajo el piso con aire por los dos lados ════════
  // Largos, anchos y recortes: a escala de la lámina 93. Los tres primeros van pegados al piso; el cuarto pasa bajo el travesaño 8
  const HP = (geo, kind, p = O, o = {}) => A('protectores_calor', geo, kind, { p, ...o }), FY = 0.6180, YP = 0.6030, step = (u, c, e = 0.025) => Math.min(1, Math.max(0, (u - c) / e + 0.5));
  // yf, yr: altura en el borde de adelante y en el de atrás; nerv(u, v): alto del estampado, con u a lo largo y v a lo ancho (0 a 1); lado(u): orillas [izquierda, derecha]; top: contra qué se atornilla
  const panel = (x0, x1, lado, yf, yr, nerv, screws, nx, nz, top = () => FY) => {
    const Y = (u, z) => { const [a, b] = lado(u); return yf + (yr - yf) * u + nerv(u, (z - a) / (b - a)); }, t = 0.0014;
    HP(smooth(outward(loft(Array.from({ length: nx + 1 }, (_, i) => { const u = i / nx, [a, b] = lado(u), L = [[a, Y(u, a) - 0.0065]]; for (let j = 0; j <= nz; j++) { const z = a + (b - a) * j / nz; L.push([z, Y(u, z)]); } L.push([b, Y(u, b) - 0.0065]); return fold(L, t).map(([z, y]) => [x0 + (x1 - x0) * u, y, z]); }))), 0.5), 'alu', O, { double: true });
    for (const [x, z] of screws) { const y = Y((x - x0) / (x1 - x0), z), g = top(x) - y - t; HP(cylY(0.0092, 0.0012, 20), 'steel', [x, y - 0.0006, z]); HP(cylY(0.0068, 0.0034, 16), 'chrome', [x, y - 0.0028, z]); if (g > 0.002) HP(cylY(0.0076, g, 18), 'steel', [x, y + t + g / 2, z]); } };
  const rib = (v, c, w) => { const d = Math.abs(v - c) / w; return d < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * d) : 0; }, ends = (u, a, b, e) => Math.min(1, Math.max(0, (u - a) / e)) * Math.min(1, Math.max(0, (b - u) / e));
  // 1: sobre el tubo delantero, hasta el cajón de la batería · 2: angosto, al lado del cajón de la batería · 3: con una X, donde el tubo sube al puente · 4: sobre el silenciador, con un recorte para el brazo de la goma
  panel(-0.7660, -1.0440, u => [-0.3850, -0.1300 - 0.030 * step(u, 0.36) * (1 - step(u, 0.55))], YP, YP, (u, v) => 0.0050 * rib(v, 0.40, 0.11) * ends(u, 0.16, 0.84, 0.05), [[-0.7840, -0.1500], [-0.7840, -0.3600], [-1.0260, -0.2700]], 30, 20);
  panel(-1.1060, -1.4460, u => [-0.4300, -0.2760 - 0.022 * step(u, 0.20)], YP, YP, (u, v) => 0.0052 * rib(v, 0.50, 0.20) * ends(u, 0.14, 0.86, 0.04), [[-1.1240, -0.3000], [-1.4280, -0.3750]], 28, 14);
  panel(-1.4680, -1.7980, u => [-0.3750, -0.0850 - 0.026 * step(u, 0.90)], YP, YP, (u, v) => 0.0056 * Math.max(rib(v - u, 0, 0.09), rib(v + u, 1, 0.09)) * ends(u, 0.12, 0.88, 0.05) * ends(v, 0.12, 0.88, 0.05), [[-1.4860, -0.1100], [-1.4860, -0.3500], [-1.7800, -0.2300]], 30, 30);
  panel(-1.8700, -2.3380, u => [-0.3750 + 0.0530 * step(u, 0.566, 0.022) * (1 - step(u, 0.690, 0.022)), -0.2080 + 0.034 * step(u, 0.38) - 0.024 * step(u, 0.93)], 0.5726, 0.5655, (u, v) => 0.0055 * Math.max(rib(v, 0.20, 0.10), rib(v, 0.50, 0.10), rib(v, 0.80, 0.10)) * ends(u, 0.10, 0.90, 0.03) * (1 - rib(u, 0.624, 0.10)), [[-1.8790, -0.2350], [-1.8790, -0.3450], [-2.1620, -0.2300]], 34, 22, x => (x > -1.95 ? 0.5750 : 0.5700));
}
