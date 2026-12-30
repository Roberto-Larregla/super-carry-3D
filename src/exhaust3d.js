// Escape debajo del piso (láminas 20 y 93 del catálogo del furgón): tubo de dos conductos con su camisa, brida con resortes y anillo,
// catalizador, tubo que pasa sobre el puente, silenciador y cola; las tres gomas de donde cuelga, y los cuatro protectores de calor.
// Orden y forma: láminas y fotos del manual. Recorrido, altura e inclinación: tres fotos de un furgón gemelo sin catalizador (±2 cm; el silenciador y
// la cola, ±1); el catalizador va donde aquél lleva un silenciador chico. Gomas y protectores quedan donde los dejan los travesaños (aprox.).
import { ES92 } from './modelo.js';
import * as THREE from 'three';
import { TILT, ENG, PISO } from './geom.js';
import { loft, smooth, fold, flank, plate, outward } from './frame3d.js';
import { lathe, discX, poly, hull } from './engine3d.js';

const SF = [-0.965, 0.302, -0.250], SD = [0.9495, -0.0700, 0.3058];       // junta de la brida con resortes, y hacia dónde apunta ahí el tubo (adelante y al centro)
const CAT = { x: -1.235, y: 0.325, z: -0.315 }, RP = 0.0190;               // catalizador, al costado del cajón de la batería, y radio del tubo
const MUF = { a: [-1.960, 0.400, -0.292], b: [-2.326, 0.353, -0.308], r: 0.0765 };   // silenciador: centro de sus tapas de adelante y de atrás; va inclinado, con la cola más baja

export function buildExhaust(ctx, A, E) {
  const { V, rbox, cylX, cylY, cylZ, tube, helix } = ctx, O = [0, 0, 0];
  const eng = q => { const c = Math.cos(TILT), s = Math.sin(TILT); return [ENG[0] + q[0], ENG[1] + q[1] * c - q[2] * s, ENG[2] + q[1] * s + q[2] * c]; };
  const pipe = (id, pts, r, seg, kind = 'steel', o = {}) => A(id, tube(pts, r, false, seg, 20), kind, o);
  const curve = pts => new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', 0.35);
  // marco con el eje x según d y el origen en p: lleva ahí una pieza hecha a lo largo de x
  const frame = (p, d) => { const x = V(...d).normalize(), z = V().crossVectors(x, V(0, 1, 0)).normalize(), y = V().crossVectors(z, x); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...p); };

  // ════════ TUBO DELANTERO: dos conductos hasta la brida, dentro de una camisa de dos mitades con tres cinturas (20.12) ════════
  const a0 = eng(E.pts.collA.toArray()), b0 = eng(E.pts.collB.toArray()), mid = k => (a0[k] + b0[k]) / 2;
  const C = [[mid(0) - 0.004, mid(1), mid(2)], [-0.590, 0.3445, -0.2425], [-0.660, 0.3315, -0.2215], [-0.750, 0.3090, -0.2000], [-0.830, 0.2965, -0.1985], [-0.890, 0.2970, -0.2200], [-0.9403, 0.3002, -0.2421]], MS = frame(SF, SD);
  const H = [[0.0222, 0.0022], [0.0215, 0.0016], [0.0195, 0.0008], [0.0180, 0.0004], [0.0175, 0], [0.0165, 0], [0.0100, 0]];          // media separación de los dos tubos, hacia el lado y hacia arriba
  for (const s of [-1, 1]) pipe('mult_esc', C.map(([x, y, z], i) => [x, y - s * H[i][1], z + s * H[i][0]]), 0.0168, 64, 'iron');
  A('mult_esc', lathe([[0.0270, 0.0540], [0.0262, 0.0380], [0.0228, 0.0200], [0.0215, 0.0115], [0.0195, 0.0115], [0.0240, 0.0540]], 28).applyMatrix4(MS), 'iron');   // se juntan en uno justo antes de la brida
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
  { const pl = hull([[0, 0, 0.0300], [0.0430, 0, 0.0120], [-0.0430, 0, 0.0120]]).map(([z, y]) => [z, y]), J = (id, geo, kind, d = 0, z = 0) => A(id, geo.translate(d, 0, z).applyMatrix4(MS), kind);
    J('mult_esc', discX(poly(pl), 0.0068), 'steel', 0.0080); J('catalizador', discX(poly(pl), 0.0068), 'steel', -0.0080);
    J('catalizador', lathe([[0.0200, -0.0046], [0.0272, -0.0046], [0.0252, 0.0046], [0.0200, 0.0046]], 34), 'dark');
    for (const s of [1, -1]) { const z = s * 0.0430, N = (geo, kind, d) => J('mult_esc', geo, kind, d, z);
      N(helix(0.0068, 0.0250, 5, 0.0014).rotateZ(Math.PI / 2), 'spring', 0.0246); N(cylX(0.0044, 0.0620, 12), 'machined', 0.0118); N(cylX(0.0098, 0.0014, 20), 'steel', 0.0378); N(cylX(0.0076, 0.0064, 6), 'chrome', 0.0416); J('catalizador', cylX(0.0076, 0.0070, 6), 'steel', -0.0149, z); } }

  // ════════ CATALIZADOR: envase ovalado de dos mitades con cuadros estampados (20.19); adentro, el panal de cerámica ════════
  pipe('catalizador', [SF.map((v, i) => v - SD[i] * 0.0100), [-1.0050, 0.3055, -0.2640], [-1.0450, 0.3140, -0.2860], [-1.0800, 0.3225, -0.3060], [-1.1040, CAT.y, CAT.z]], RP, 40);
  { const L = 0.135, B = 0.100, w = 0.0640, h = 0.0540, n = 56, row = 7, cos = x => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
    const X = []; for (const x of [-L, -L + 0.012, -L + 0.024, -B - 0.004]) X.push(x); for (let i = 0; i <= 5; i++) { const c = -B + i * 0.040; for (const d of i === 0 ? [0, 0.0035, 0.0075] : i === 5 ? [-0.0075, -0.0035, 0] : [-0.0075, -0.0035, 0.0035, 0.0075]) X.push(c + d); } for (const x of [B + 0.004, L - 0.024, L - 0.012, L]) X.push(x);
    const win = (v, a, b, e) => cos((v - a) / e) * cos((b - v) / e);
    const ring = x => { const k = Math.abs(x) <= B ? 1 : 1 - cos((Math.abs(x) - B) / (L - B)), rw = 0.0215 + (w - 0.0215) * k, rh = 0.0215 + (h - 0.0215) * k, cx = ((x + B) / 0.040) % 1, px = Math.abs(x) < B ? win(cx * 0.040, 0.0035, 0.0365, 0.004) * (ES92 ? 0 : 1) : 0;
      return Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, ca = Math.cos(a), sa = Math.sin(a), e = 2 / (2 + 0.7 * k), q = (i % (n / 2)) / (n / 2) * 4, fr = q % 1, pt = win(fr * row, 0.7, row - 0.7, 1.0), d = 0.0034 * px * pt; return [CAT.x + x, CAT.y + Math.sign(sa) * Math.abs(sa) ** e * (rh - d), CAT.z + Math.sign(ca) * Math.abs(ca) ** e * (rw - d)]; }); };
    A('catalizador', smooth(outward(loft(X.map(ring), false)), 0.75), 'chrome', { double: true });
    for (const s of [-1, 1]) A('catalizador', plate([[-L + 0.010, 0.0275], [-L + 0.022, 0.0440], [-B - 0.004, w + 0.0070], [-B + 0.006, w + 0.0085], [B - 0.006, w + 0.0085], [B + 0.004, w + 0.0070], [L - 0.022, 0.0440], [L - 0.010, 0.0275], [L - 0.024, 0.0300], [B, w - 0.0040], [-B, w - 0.0040], [-L + 0.024, 0.0300]].map(([x, z]) => [CAT.x + x, CAT.z + s * z]), CAT.y - 0.0014, CAT.y + 0.0014), 'chrome');
    if (!ES92) { const E2 = Array.from({ length: 32 }, (_, i) => { const a = i / 32 * 2 * Math.PI; return [Math.cos(a) * 0.0530, Math.sin(a) * 0.0440]; }); A('catalizador', discX(poly(E2), 0.150), 'ceramic', { p: [CAT.x, CAT.y, CAT.z], casing: false });
    A('catalizador', discX(poly(E2.map(([a, b]) => [a * 1.13, b * 1.155])), 0.138), 'beige', { p: [CAT.x, CAT.y, CAT.z], casing: false }); } }                               // manta de fibra que lo aprieta contra la carcasa
  // ════════ TUBO SOBRE EL PUENTE, SILENCIADOR Y COLA ════════
  const over = [[CAT.x - 0.133, CAT.y, CAT.z], [-1.3950, 0.3290, -0.3145], [-1.4250, 0.3520, -0.3120], [-1.4580, 0.3860, -0.3080], [-1.4900, 0.4120, -0.3070], [-1.5400, 0.4420, -0.3130], [-1.6000, 0.4640, -0.3190], [-1.6800, 0.4710, -0.3180], [-1.7600, 0.4670, -0.3120], [-1.8300, 0.4540, -0.3060], [-1.8900, 0.4320, -0.2990], [-1.9350, 0.4090, -0.2935], [-1.9650, 0.3995, -0.2922], [-2.0050, 0.3942, -0.2940]];
  pipe('silenciador', over, RP, 130);
  { const r = MUF.r, d = MUF.a.map((v, i) => v - MUF.b[i]), L = Math.hypot(...d) / 2, MM = frame(MUF.a.map((v, i) => (v + MUF.b[i]) / 2), d), S = (geo, kind, o = {}) => A('silenciador', geo.applyMatrix4(MM), kind, o), e = L - 0.0240;      // e: hasta dónde llega el cuerpo derecho
    S(lathe([[0.0186, L], [0.0212, L], [0.0224, L - 0.0052], [0.0560, L - 0.0110], [0.0690, L - 0.0185], [r - 0.0022, e], [r - 0.0022, -e], [0.0690, -L + 0.0185], [0.0560, -L + 0.0130], [0.0300, -L + 0.0105], [0.0004, -L + 0.0100]], 48), 'steel');
    for (const s of [-1, 1]) S(lathe([[r - 0.0040, s * (e - 0.0020)], [r, s * (e - 0.0030)], [r + 0.0012, s * (e + 0.0002)], [r, s * (e + 0.0036)], [r - 0.0040, s * (e + 0.0030)]], 48), 'steel');                          // orillas remachadas de las dos tapas
    S(rbox(2 * e - 0.014, 0.0022, 0.0080, 0.0008).rotateX(0.5).translate(0, -r * Math.cos(0.5) + 0.0016, -r * Math.sin(0.5)), 'steel');                                                                      // costura a lo largo
    // la cola sale de la tapa de atrás, corrida hacia el centro y un poco más abajo; va derecha y después dobla hacia afuera y hacia abajo
    const Q = [[-2.3080, 0.3465, -0.2943], [-2.3450, 0.3440, -0.2950], [-2.3780, 0.3425, -0.2965], [-2.4200, 0.3325, -0.3125], [-2.4480, 0.3190, -0.3300], [-2.4720, 0.3055, -0.3460]], end = V(...Q[5]), dir = V(...Q[4]).sub(end);
    pipe('silenciador', Q, RP, 40); A('silenciador', new THREE.TorusGeometry(RP + 0.0010, 0.0026, 8, 30).rotateY(Math.PI / 2).applyMatrix4(frame([-2.3205, 0.3457, -0.2945], d)), 'dark');                   // y su cordón de soldadura
    A('silenciador', lathe([[RP + 0.0014, 0.0220], [RP + 0.0014, -0.0040], [RP - 0.0016, -0.0040], [RP - 0.0016, 0.0220]], 28).applyMatrix4(frame(end.toArray(), dir.toArray())), 'steel', { double: true }); }

  // ════════ GOMAS (20.20): tres iguales. Un perno toma cada una al escape y otro, por el lado contrario, al soporte de la carrocería ════════
  const G = (geo, kind, p = O, o = {}) => A('gomas_escape', geo, kind, { p, ...o });
  const hole = (x, y, r, n = 16) => Array.from({ length: n }, (_, k) => [x + r * Math.cos(k / n * 2 * Math.PI), y - r * Math.sin(k / n * 2 * Math.PI)]);
  const rubber = (x, y, z, s) => {                                         // centro y lado del que entra el perno de abajo (el del escape)
    const D = 0.0190, W = 0.0215, slot = q => { const P = []; for (let k = 0; k <= 8; k++) { const a = -0.72 + 1.44 * k / 8; P.push([q * Math.cos(a) * 0.0225, Math.sin(a) * 0.0225]); } for (let k = 8; k >= 0; k--) { const a = -0.42 + 0.84 * k / 8; P.push([q * Math.cos(a) * 0.0125, Math.sin(a) * 0.0125]); } return P.map(([a, b]) => [x + a, y + b]); };
    G(smooth(flank(hole(x, y, 0.0315, 40).reverse(), z - W / 2, z + W / 2, [hole(x, y + D, 0.0062), hole(x, y - D, 0.0062), slot(1), slot(-1).reverse()]), 0.6), 'rubber');
    for (const [dy, q] of [[D, -s], [-D, s]]) { G(cylZ(0.0061, 0.0235, 18), 'steel', [x, y + dy, z]); G(cylZ(0.0040, 0.0400, 12), 'machined', [x, y + dy, z - q * 0.0010]); G(cylZ(0.0100, 0.0016, 20), 'steel', [x, y + dy, z + q * 0.0126]); G(cylZ(0.0070, 0.0062, 6), 'chrome', [x, y + dy, z + q * 0.0165]); } };
  const T = 0.0030, brk = (id, P, z, holes, o = {}) => A(id, flank(P, z - T / 2, z + T / 2, holes), 'steel', o);
  { // junto al catalizador: del travesaño 5 baja el soporte (93.28)
    const x = -1.384, y = 0.4400, z = -0.2250, yt = 0.5015; rubber(x, y, z, 1);
    A('catalizador', smooth(outward(loft([-0.0150, 0.0150].map(d => fold([[-0.3150, 0.3462], [-0.2980, 0.3480], [-0.2760, 0.3600], [-0.2540, 0.3830], [-0.2383, 0.4040], [-0.2383, 0.4350]], 0.0030).map(([zz, yy]) => [x + d, yy, zz])))), 0.5), 'steel'); A('catalizador', cylZ(0.0078, 0.0060, 6), 'steel', { p: [x, y - 0.019, z - 0.0178] });
    brk('gomas_escape', [[x - 0.0160, y + 0.0060], [x + 0.0160, y + 0.0060], [x + 0.0190, y + 0.0300], [x + 0.0200, yt], [x - 0.0200, yt], [x - 0.0190, y + 0.0300]], z + 0.0133, [hole(x, y + 0.019, 0.0042)]); G(cylZ(0.0076, 0.0058, 6), 'steel', [x, y + 0.019, z + 0.0176]);
    G(rbox(0.0420, 0.0030, 0.0260, 0.001), 'steel', [x, yt, z + 0.0245]); for (const s of [-1, 1]) G(cylY(0.0066, 0.0052, 6), 'chrome', [x + s * 0.0125, yt - 0.0041, z + 0.0255]); }
  { // adelante del silenciador: plancha de canto que el plano del bastidor dibuja en z −0,189, de x −1,88 a −2,02
    const x = -2.006, y = 0.4390, z = -0.2025; rubber(x, y, z, -1);
    A('bastidor', flank([[-1.8400, 0.5165], [-1.8400, 0.5020], [-1.8850, 0.4960], [-1.9450, 0.4740], [-1.9860, 0.4470], [-2.0060, 0.4430], [-2.0200, 0.4520], [-2.0200, 0.4670], [-1.9900, 0.4880], [-1.9400, 0.5090], [-1.9000, 0.5165]], -0.1907, -0.1877, [hole(x, y + 0.019, 0.0042), hole(-1.928, 0.4945, 0.0080)]), 'steel'); G(cylZ(0.0076, 0.0058, 6), 'steel', [x, y + 0.019, -0.1848]);
    A('silenciador', smooth(outward(loft([-0.0180, 0.0180].map(d => fold([[-0.2430, 0.4480], [-0.2310, 0.4455], [-0.2210, 0.4390], [-0.2158, 0.4300], [-0.2158, 0.4080]], -0.0030).map(([zz, yy]) => [x - 0.006 + d, yy, zz])))), 0.5), 'steel'); A('silenciador', cylZ(0.0078, 0.0060, 6), 'steel', { p: [x, y - 0.019, z + 0.0178 - 0.0356 + 0.0020] }); }
  { // al costado izquierdo del silenciador: cuelga del travesaño 8
    const x = -2.163, y = 0.4655, z = -0.3650, yt = 0.5140; rubber(x, y, z, 1);
    A('silenciador', smooth(outward(loft([-0.0200, 0.0200].map(d => fold([[-0.2980, 0.4518], [-0.3200, 0.4485], [-0.3380, 0.4415], [-0.3470, 0.4395], [-0.3516, 0.4470], [-0.3516, 0.4620]], 0.0030).map(([zz, yy]) => [x + d, yy, zz])))), 0.5), 'steel'); A('silenciador', cylZ(0.0078, 0.0060, 6), 'steel', { p: [x, y - 0.019, z + 0.0150] });
    brk('gomas_escape', [[x - 0.0160, y + 0.0060], [x + 0.0160, y + 0.0060], [x + 0.0190, yt], [x - 0.0190, yt]], z - 0.0133, [hole(x, y + 0.019, 0.0042)]); G(cylZ(0.0076, 0.0058, 6), 'steel', [x, y + 0.019, z - 0.0176]);
    G(rbox(0.0380, 0.0030, 0.0280, 0.001), 'steel', [x, yt, z - 0.0255]); for (const s of [-1, 1]) G(cylY(0.0062, 0.0050, 6), 'chrome', [x + s * 0.0100, yt - 0.0040, z - 0.0265]); }

  // ════════ PROTECTORES DE CALOR (93.5 a 93.8): cuatro chapas con nervios, atornilladas bajo el piso con aire por los dos lados ════════
  // Anchos y recortes: a escala de la lámina 93. El primero va pegado al piso; los otros pasan bajo los travesaños (foto de abajo de un furgón gemelo)
  const HP = (geo, kind, p = O, o = {}) => A('protectores_calor', geo, kind, { p, ...o }), FY = PISO - 0.0025, YP = PISO - 0.0175, step = (u, c, e = 0.025) => Math.min(1, Math.max(0, (u - c) / e + 0.5));
  // yf, yr: altura en el borde de adelante y en el de atrás; nerv(u, v): alto del estampado, con u a lo largo y v a lo ancho (0 a 1); lado(u): orillas [izquierda, derecha]; top: contra qué se atornilla
  const panel = (x0, x1, lado, yf, yr, nerv, screws, nx, nz, top = () => FY) => {
    const Y = (u, z) => { const [a, b] = lado(u); return yf + (yr - yf) * u + nerv(u, (z - a) / (b - a)); }, t = 0.0014;
    HP(smooth(outward(loft(Array.from({ length: nx + 1 }, (_, i) => { const u = i / nx, [a, b] = lado(u), L = [[a, Y(u, a) - 0.0065]]; for (let j = 0; j <= nz; j++) { const z = a + (b - a) * j / nz; L.push([z, Y(u, z)]); } L.push([b, Y(u, b) - 0.0065]); return fold(L, t).map(([z, y]) => [x0 + (x1 - x0) * u, y, z]); }))), 0.5), 'alu', O, { double: true });
    for (const [x, z] of screws) { const y = Y((x - x0) / (x1 - x0), z), g = top(x) - y - t; HP(cylY(0.0092, 0.0012, 20), 'steel', [x, y - 0.0006, z]); HP(cylY(0.0068, 0.0034, 16), 'chrome', [x, y - 0.0028, z]); if (g > 0.002) HP(cylY(0.0076, g, 18), 'steel', [x, y + t + g / 2, z]); } };
  const rib = (v, c, w) => { const d = Math.abs(v - c) / w; return d < 1 ? 0.5 + 0.5 * Math.cos(Math.PI * d) : 0; }, ends = (u, a, b, e) => Math.min(1, Math.max(0, (u - a) / e)) * Math.min(1, Math.max(0, (b - u) / e));
  // 1: sobre el tubo delantero, hasta el cajón de la batería · 2: angosto, al lado del cajón de la batería · 3: con una X, donde el tubo sube al puente · 4: sobre el silenciador, con un recorte para el brazo de la goma
  panel(-0.7660, -1.0440, u => [-0.3850, -0.1300 - 0.030 * step(u, 0.36) * (1 - step(u, 0.55))], YP, YP, (u, v) => 0.0050 * rib(v, 0.40, 0.11) * ends(u, 0.16, 0.84, 0.05), [[-0.7840, -0.1500], [-0.7840, -0.3600], [-1.0260, -0.2700]], 30, 20);
  panel(-1.0600, -1.4000, u => [-0.4040 + 0.024 * step(u, 0.12), -0.2700 - 0.012 * step(u, 0.20)], 0.5200, 0.4965, (u, v) => -0.0052 * rib(v, 0.50, 0.20) * ends(u, 0.14, 0.86, 0.04), [[-1.0780, -0.3000], [-1.3560, -0.3620]], 28, 14, x => (x > -1.2 ? FY : 0.5030));
  panel(-1.4120, -1.8260, u => [-0.3480, -0.1000 - 0.085 * step(u, 0.25) * (1 - step(u, 0.50))], 0.4970, 0.5090, (u, v) => -0.0056 * Math.max(rib(v - u, 0, 0.09), rib(v + u, 1, 0.09)) * ends(u, 0.12, 0.88, 0.05) * ends(v, 0.12, 0.88, 0.05), [[-1.4190, -0.1250], [-1.4190, -0.3300], [-1.6000, -0.3320], [-1.8180, -0.2300]], 34, 30, x => (x > -1.5 ? 0.5030 : x > -1.7 ? 0.5120 : 0.5150));
  panel(-1.8700, -2.3380, u => [-0.3750 + 0.0530 * step(u, 0.566, 0.022) * (1 - step(u, 0.690, 0.022)), -0.2080 + 0.034 * step(u, 0.38) - 0.024 * step(u, 0.93)], 0.5110, 0.5085, (u, v) => -0.0055 * Math.max(rib(v, 0.20, 0.10), rib(v, 0.50, 0.10), rib(v, 0.80, 0.10)) * ends(u, 0.10, 0.90, 0.03) * (1 - rib(u, 0.624, 0.10)), [[-1.8790, -0.2350], [-1.8790, -0.3450], [-2.1620, -0.2300]], 34, 22, x => (x > -1.95 ? 0.5150 : 0.5155));
}
