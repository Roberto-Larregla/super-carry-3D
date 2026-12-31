// Puertas por dentro: forros, manillas, alzavidrios, chapas, bisagras y topes de las delanteras; rieles, rodillos y chapa de las
// correderas; bisagras, amortiguadores de gas, chapa y forro del portalón. Las piezas y sus formas son las de las láminas 117 a 121,
// 123 y 125 del catálogo; el lugar de cada una en la puerta delantera se leyó en la foto de la contrapuerta del manual (19-5), con
// el largo de la puerta por escala, y se comprobó en fotos de un furgón gemelo. El fondo de cada mecanismo es aproximado.
import * as THREE from 'three';
import { RECESS, halfW, xRear } from './body3d.js';
import { across, flank, loft, outward, plate, smooth } from './frame3d.js';
import { fillet } from './shift3d.js';
import { PISO } from './geom.js';
import { DOOR_D, GATE, SLIDE_D, SLIDE_LOW, cord, grid, inset, onRearIn, onSideIn, roll, sheet } from './inner3d.js';
import { EDGE } from './floor3d.js';

const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, V = (...a) => new THREE.Vector3(...a);
const rect = (x0, y0, x1, y1, r, n = 4) => fillet([[x0, y0], [x0, y1], [x1, y1], [x1, y0]], r, n);
const disc = (x, y, r, n = 24) => Array.from({ length: n }, (_, k) => [x + r * Math.cos(k / n * TAU), y + r * Math.sin(k / n * TAU)]);
// varilla delgada: con seis caras basta
export const thin = (pts, r, n, closed = false, k = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => (Array.isArray(p) ? V(...p) : p)), closed), n, r, k, closed);
// barra de sección redondeada que sigue una línea; w y h pueden cambiar a lo largo (funciones de t). W: hacia dónde va el ancho. r = 0: cinta plana
export function sweep(P, w, h, W, n = 26, r = 0.42) {
  const C = new THREE.CatmullRomCurve3(P.map(p => V(...p)), false, 'centripetal'), f = v => (typeof v === 'function' ? v : () => v), fw = f(w), fh = f(h), ref = V(...W);
  return smooth(outward(loft(Array.from({ length: n + 1 }, (_, k) => {
    const t = k / n, p = C.getPoint(t), T = C.getTangent(t), a = ref.clone().addScaledVector(T, -ref.dot(T)).normalize(), b = V().crossVectors(T, a), x = fw(t) / 2, y = fh(t) / 2;
    return (r ? fillet([[-x, -y], [x, -y], [x, y], [-x, y]], Math.min(x, y) * 2 * r, 3) : [[-x, -y], [x, -y], [x, y], [-x, y]]).map(([u, v]) => [p.x + a.x * u + b.x * v, p.y + a.y * u + b.y * v, p.z + a.z * u + b.z * v]);
  }))), 0.75);
}

export function buildDoors(ctx, BD, EX) {
  const { rbox, cylX, cylY, cylZ, tube } = ctx, O = [0, 0, 0], DS = 0.0112;
  // cerrojo fijo al pilar, por fuera del burlete: placa ovalada con dos tornillos y un aro acostado donde engancha la chapa
  const striker = (F, at, Z, x, y0) => { F(loft([0, 0.0030].map(e => Array.from({ length: 24 }, (_, k) => { const a = k / 24 * TAU, y = y0 + 0.0270 * Math.sin(a); return [x + e, y, Z(x, y, DS - 0.0096 * Math.cos(a))]; }))), 'zinc');
    F(tube([[x + 0.002, y0, DS - 0.0060], [x + 0.0150, y0, DS - 0.0060], [x + 0.0180, y0, DS - 0.0038], [x + 0.0180, y0, DS + 0.0038], [x + 0.0150, y0, DS + 0.0060], [x + 0.002, y0, DS + 0.0060]].map(p => at(...p)), 0.0030, false, 26), 'zinc'); for (const k of [-1, 1]) F(cylX(0.0050, 0.0026, 14), 'dark', at(x + 0.0042, y0 + k * 0.0190, DS)); };

  // ════════ PUERTAS DELANTERAS (láminas 117 a 119) ════════
  for (const s of [1, -1]) {
    const M = onSideIn(s), F = (geo, kind, p = O, o = {}) => ctx.add('puertas_del', geo, kind, { p, body: 'door', ex: [EX.del[0], EX.del[1], s * EX.del[2]], ...o });
    const at = (x, y, d) => M(x, y, d), Z = (x, y, d) => s * (halfW(x, y) - d), slab = (P, d0, d1, holes = []) => { const c = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]); return flank(P, Z(c[0], c[1], d0), Z(c[0], c[1], d1), holes); };
    const pin = (r, h, k = 20) => cylZ(r, h, k), wire = (pts, r = 0.0028) => F(thin(pts.map(p => at(...p)), r, pts.length * 5), 'steel');   // varilla: [x, y, profundidad]
    const D = DOOR_D, T = D + 0.0040;                                              // contrapuerta y cara del forro
    // ——— forro de vinilo gris, liso, con su costura a la orilla ———
    const P = fillet([[0.478, 0.699], [0.478, 1.106], [-0.403, 1.106], [-0.403, 0.699]], [0.014, 0.012, 0.014, 0.062], 6), H = rect(0.2600, 1.0030, 0.1400, 1.0630, 0.008);
    F(roll(P, [[0, D - 0.0006], [0.0002, D + 0.0020], [0.0010, D + 0.0034], [0.0024, T]], M), 'vinyl'); F(sheet(inset(P, 0.0024), [H], M, T, 0.075), 'vinyl', O, { double: true });
    F(cord(inset(P, 0.0110), M, T - 0.0002, 0.0011, true, 120, 5), 'vinyl');
    // ——— manilla interior: marco de dos huecos, palanca y varilla con resorte hasta la chapa ———
    { const q = rect(0.2670, 0.9970, 0.1330, 1.0690, 0.011), h1 = rect(0.2570, 1.0060, 0.1790, 1.0600, 0.006), h2 = rect(0.1720, 1.0360, 0.1430, 1.0600, 0.004), h3 = rect(0.1720, 1.0060, 0.1430, 1.0290, 0.004);
      F(roll(q, [[0, T - 0.0008], [0.0004, T + 0.0050], [0.0020, T + 0.0078], [0.0048, T + 0.0088]], M), 'handle'); F(sheet(inset(q, 0.0048), [h1, h2, h3], M, T + 0.0088, 0.06), 'handle');
      for (const h of [h1, h2, h3]) { F(roll(h, [[0, T + 0.0088], [0.0012, T + 0.0076], [0.0030, T - 0.0110]], M), 'handle'); F(sheet(inset(h, 0.0030), [], M, T - 0.0110, 0.06), 'handle'); }
      for (let k = 0; k < 4; k++) F(rbox(0.0024, 0.0200, 0.0060, 0.0008), 'handle', at(0.1645 - k * 0.0046, 1.0480, T - 0.0070));                  // rejilla
      F(sweep([at(0.1800, 1.0200, T - 0.0060), at(0.2000, 1.0200, T - 0.0020), at(0.2280, 1.0205, T + 0.0006), at(0.2500, 1.0210, T - 0.0012)], t => lerp(0.0150, 0.0210, t), 0.0070, [0, 1, 0], 12), 'handle');
      F(slab(fillet([[0.1840, 0.9930], [0.1840, 1.0440], [0.1530, 1.0440], [0.1360, 1.0230], [0.1530, 0.9930]], 0.006), T - 0.0125, T - 0.0145), 'zinc');
      wire([[0.1530, 1.0170, 0.0290], [0.1100, 1.0110, 0.0285], [-0.0410, 0.9885, 0.0280], [-0.2200, 0.9590, 0.0275], [-0.3300, 0.9400, 0.0270], [-0.3920, 0.9290, 0.0265]]);
      F(ctx.helix ? tube([at(0.1480, 1.0162, 0.0290), at(0.1130, 1.0115, 0.0286)], 0.0052, false, 6) : cylX(0.005, 0.035, 12), 'spring'); F(rbox(0.0180, 0.0300, 0.0130, 0.003), 'rubber', at(-0.0410, 0.9885, 0.0335)); }   // y su almohadilla
    // ——— tirador curvo, con un tornillo en cada punta ———
    { const p0 = [0.0600, 1.0860], p1 = [-0.0110, 0.9480], pt = (t, h) => { const x = lerp(p0[0], p1[0], t) - 0.0150 * Math.sin(Math.PI * t), y = lerp(p0[1], p1[1], t); return at(x, y, T + h); };
      F(sweep([pt(0, 0.0040), pt(0.06, 0.0070), pt(0.17, 0.0200), pt(0.34, 0.0310), pt(0.55, 0.0330), pt(0.76, 0.0270), pt(0.92, 0.0100), pt(1, 0.0050)], t => 0.0190 + 0.0060 * Math.max(0, 1 - t / 0.10) + 0.0060 * Math.max(0, 1 - (1 - t) / 0.10), t => 0.0125 - 0.0050 * Math.max(0, 1 - Math.min(t, 1 - t) / 0.08), [1, 0.35, 0], 30), 'handle');
      for (const t of [0.012, 0.988]) F(pin(0.0046, 0.0030, 16), 'chrome', pt(t, 0.0102)); }
    // ——— alzavidrios: manilla con su escudo; por dentro, piñón, sector, dos brazos en tijera y las guías (vidrio arriba) ———
    { const E = [0.1960, 0.8490], K = [0.2620, 0.9210], P0 = [0.1350, 0.9000], P1 = [-0.1250, 1.0940], G = 'steel';
      F(roll(disc(...E, 0.0270, 32), [[0, T], [0.0004, T + 0.0030], [0.0022, T + 0.0052], [0.0065, T + 0.0060]], M), 'handle'); F(sheet(disc(...E, 0.0206, 24), [], M, T + 0.0060), 'handle');
      F(pin(0.0062, 0.0360, 14), G, at(...E, D + 0.0020));
      F(sweep([at(E[0] - 0.0060, E[1] - 0.0066, T + 0.0150), at(...E, T + 0.0155), at(lerp(E[0], K[0], 0.5), lerp(E[1], K[1], 0.5), T + 0.0215), at(...K, T + 0.0260), at(K[0] + 0.0055, K[1] + 0.0060, T + 0.0262)], t => lerp(0.0240, 0.0185, t), t => lerp(0.0130, 0.0090, t), [0.74, -0.67, 0], 18), 'handle'); F(pin(0.0105, 0.0120, 20), 'handle', at(...E, T + 0.0105));
      F(new THREE.CylinderGeometry(0.0118, 0.0135, 0.0270, 24).rotateX(s * Math.PI / 2), 'handle', at(...K, T + 0.0440)); F(new THREE.SphereGeometry(0.0118, 20, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.35, 1).rotateX(-s * Math.PI / 2), 'handle', at(...K, T + 0.0575));
      F(slab(fillet([[0.2260, 0.8170], [0.2300, 0.8800], [0.1900, 0.9080], [0.1520, 0.9320], [0.1120, 0.9260], [0.1080, 0.8840], [0.1600, 0.8180]], 0.014), 0.0388, 0.0406, [disc(...E, 0.0075, 14)]), G); for (const p of [[0.2160, 0.8300], [0.2200, 0.8740], [0.1200, 0.9180]]) F(pin(0.0052, 0.0052, 6), 'chrome', at(...p, 0.0380));
      F(flank(Array.from({ length: 36 }, (_, k) => { const a = k / 36 * TAU, r = k % 4 < 2 ? 0.0112 : 0.0084; return [r * Math.cos(a), r * Math.sin(a)]; }), -0.0022, 0.0022), 'chrome', at(...E, 0.0350));                                                                    // piñón
      { const a0 = Math.atan2(E[1] - P0[1], E[0] - P0[0]), R = 0.0700, n = 46, tooth = Array.from({ length: n + 1 }, (_, k) => { const a = a0 - 1.42 + k / n * 1.55, r = R + (k % 4 < 2 ? 0.0014 : -0.0014); return [P0[0] + r * Math.cos(a), P0[1] + r * Math.sin(a)]; });
        F(slab([...tooth, [P0[0] + 0.0170, P0[1] + 0.0100], [P0[0], P0[1] + 0.0190], [P0[0] - 0.0170, P0[1] + 0.0080]], 0.0330, 0.0354, [disc(...P0, 0.0060, 14)]), G); }                                                                                                                     // sector dentado
      const arm = (a, b, w0, w1, d) => { const t = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...t), nx = -t[1] / L, ny = t[0] / L, e = 0.010; const q = [[a[0] - t[0] / L * e, a[1] - t[1] / L * e], [b[0] + t[0] / L * e, b[1] + t[1] / L * e]]; F(slab(fillet([[q[0][0] + nx * w0, q[0][1] + ny * w0], [q[1][0] + nx * w1, q[1][1] + ny * w1], [q[1][0] - nx * w1, q[1][1] - ny * w1], [q[0][0] - nx * w0, q[0][1] - ny * w0]], Math.min(w0, w1) * 0.95, 5), d, d + 0.0022), G); };
      arm(P0, P1, 0.0150, 0.0095, 0.0296); arm([P0[0], P1[1]], [P1[0], P0[1]], 0.0095, 0.0095, 0.0258); F(pin(0.0075, 0.0170, 16), 'chrome', at(...P0, 0.0345)); F(pin(0.0065, 0.0092, 16), 'chrome', at((P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2, 0.0288));
      for (const p of [P1, [P0[0], P1[1]]]) F(pin(0.0072, 0.0075, 16), 'chrome', at(...p, 0.0222)); F(pin(0.0072, 0.0060, 16), 'chrome', at(P1[0], P0[1], 0.0306));
      const chan = (x0, x1, y, h, d0, d1) => { F(slab(rect(x0, y - h / 2, x1, y + h / 2, 0.002), d0, d0 + (d1 > d0 ? 0.0014 : -0.0014)), G); for (const k of [-1, 1]) F(slab(rect(x0, y + k * h / 2 - 0.0008, x1, y + k * h / 2 + 0.0008, 0.0004), Math.min(d0, d1), Math.max(d0, d1)), G); };   // guía en U
      chan(0.1750, -0.1950, 1.0940, 0.0180, 0.0170, 0.0250); chan(-0.0550, -0.1950, P0[1], 0.0180, 0.0360, 0.0285); for (const x of [-0.0750, -0.1750]) F(pin(0.0055, 0.0060, 6), 'chrome', at(x, P0[1], 0.0375));
      F(slab(rect(0.1700, 1.0900, -0.1900, 1.1100, 0.002), 0.0080, 0.0168), 'rubber'); F(sheet([[0.3860, 1.1020], [0.3860, 1.1900], [-0.3820, 1.1900], [-0.3820, 1.1020]], [], M, 0.0120, 0.12), 'glass', O, { double: true, body: 'glass' });                                               // calce y orilla de abajo del vidrio
      const guide = (x, y0, y1, d, h, k) => F(sweep(Array.from({ length: 8 }, (_, i) => at(x, lerp(y0, y1, i / 7), d)), 0.0120, h, [1, 0, 0], 14, 0.25), k);
      guide(-0.4020, 0.8450, 1.1700, 0.0174, 0.0150, G); F(slab(rect(-0.4120, 0.8300, -0.3830, 0.8480, 0.004), 0.0215, 0.0400), G); guide(0.4000, 0.7900, 1.1860, 0.0162, 0.0125, 'rubber'); F(slab(rect(0.3900, 0.7920, 0.4120, 0.8080, 0.003), 0.0205, 0.0420), G); }   // guía de atrás, atornillada, y la de adelante
    // ——— seguro: perilla en la orilla de la ventana ———
    F(cylY(0.0036, 0.0420, 12), 'trim', at(-0.3860, 1.1930, 0.0290)); F(new THREE.CapsuleGeometry(0.0058, 0.0110, 4, 14), 'trim', at(-0.3860, 1.2180, 0.0290)); F(cylY(0.0092, 0.0060, 16), 'trim', at(-0.3860, 1.1810, 0.0290));
    // ——— chapa, cilindro, manilla de afuera por dentro, y el cerrojo del pilar ———
    { F(slab(fillet([[-0.3880, 0.8600], [-0.3880, 0.9420], [-0.3980, 0.9540], [-0.4155, 0.9540], [-0.4155, 0.8600]], 0.004), 0.0230, 0.0385), 'zinc'); F(rbox(0.0260, 0.0600, 0.0150, 0.003), 'zinc', at(-0.4020, 0.8990, 0.0150)); F(rbox(0.0024, 0.1080, 0.0330, 0.001), 'zinc', at(-0.4250, 0.9070, 0.0205)); F(rbox(0.0040, 0.0130, 0.0220, 0.001), 'dark', at(-0.4256, 0.9070, 0.0130));
      F(slab(fillet([[-0.3560, 0.9200], [-0.3560, 0.9370], [-0.4060, 0.9500], [-0.4060, 0.9200]], 0.004), 0.0218, 0.0240), 'zinc'); for (const y of [0.8650, 0.9490]) F(cylX(0.0042, 0.0030, 12), 'chrome', at(-0.4268, y, 0.0250));
      wire([[-0.3700, 0.9360, 0.0210], [-0.3720, 0.9900, 0.0210], [-0.3830, 1.0700, 0.0240], [-0.3860, 1.1500, 0.0280], [-0.3860, 1.1780, 0.0290]], 0.0024); wire([[-0.3900, 0.9400, 0.0180], [-0.3840, 0.9900, 0.0165], [-0.3560, 1.0260, 0.0150], [-0.3440, 1.0340, 0.0140]], 0.0022); wire([[-0.3920, 0.8950, 0.0200], [-0.3700, 0.9200, 0.0190], [-0.3500, 0.9500, 0.0185]], 0.0022);
      F(rbox(0.1080, 0.0300, 0.0110, 0.003), 'trim', at(-0.2890, 1.0400, 0.0095)); F(rbox(0.0220, 0.0240, 0.0090, 0.002), 'zinc', at(-0.3420, 1.0360, 0.0140)); for (const x of [-0.2550, -0.3200]) F(pin(0.0050, 0.0060, 6), 'chrome', at(x, 1.0400, 0.0168));
      F(pin(0.0098, 0.0240, 20), 'zinc', at(-0.3430, 0.9600, 0.0140)); F(slab(fillet([[-0.3360, 0.9530], [-0.3360, 0.9670], [-0.3600, 0.9560], [-0.3560, 0.9460]], 0.004), 0.0262, 0.0280), 'zinc'); F(slab(rect(-0.3220, 0.9440, -0.3640, 0.9760, 0.004), 0.0090, 0.0104, [disc(-0.3430, 0.9600, 0.0102, 18)]), 'zinc');
      striker(F, at, Z, -0.4420, 0.9070);
      }
    // ——— dos bisagras y, entre ellas, el tope que limita la apertura ———
    { const cx = 0.5450, post = (ph, e, y) => { const Mw = halfW(cx, y) - 0.0950, r = 0.0950 - e; return [cx + r * Math.sin(ph), y, s * (Mw + r * Math.cos(ph))]; };     // punto por dentro de la esquina de adelante, a e de la lata
      const dp = (x, y, d) => [x, y, s * (halfW(cx, y) - d)], pol = (x, d) => [Math.atan2(x - cx, 0.0950 - d), 0.0950 - Math.hypot(x - cx, 0.0950 - d)];
      for (const y of [0.9100, 0.5470]) { const X = 0.5880, Dp = 0.0365, w = [0, 1, 0], b = y > 0.7 ? 0 : -0.0240;                                                 // el pasador va dentro del pilar, bajo la lata
        F(cylY(0.0074, 0.0580, 18), 'floorp', dp(X, y, Dp)); for (const k of [-1, 1]) F(cylY(0.0084, 0.0030, 18), 'steel', dp(X, y + k * 0.0300, Dp));
        const [p0, e0] = pol(X, Dp); F(sweep([post(p0 + 0.05, e0 + 0.0050, y), post(p0 + 0.13, 0.0300, y), post(p0 + 0.22, 0.0322, y), post(p0 + 0.38, 0.0326, y), post(p0 + 0.56, 0.0326, y)], 0.0400, 0.0034, w, 14, 0.2), 'floorp');                                       // hoja del pilar, contra la chapa de adentro
        for (const [ph, dy] of [[p0 + 0.32, 0.0110], [p0 + 0.48, -0.0110]]) { const m = F(cylY(0.0066, 0.0050, 6), 'chrome', post(ph, 0.0278, y + dy)); m.quaternion.setFromUnitVectors(V(0, 1, 0), V(Math.sin(ph), 0, s * Math.cos(ph))); }
        F(sweep([dp(X - 0.0010, y, Dp + 0.0068), dp(0.5815, y, 0.0455), dp(0.5745, y, 0.0410), dp(0.5685, y, 0.0350), dp(0.5640, y, 0.0250), dp(0.5585, y, 0.0178), dp(0.5480, y, 0.0165), dp(0.5380 + b, y, 0.0165)], 0.0500, 0.0040, w, 34, 0.2), 'floorp');                 // cuello curvo: libra la orilla del pilar cuando la puerta abre
        F(slab(fillet([[0.5430, y - 0.0250], [0.5430, y + 0.0250], [0.5250, y + 0.0250], [0.5000, y + 0.0160], [0.4900, y + 0.0060], [0.4900, y - 0.0060], [0.5000, y - 0.0160], [0.5250, y - 0.0250]].map(([x, v]) => [x + b, v]), 0.005), 0.0145, 0.0185), 'floorp');                                          // lengua, dentro de la puerta
        for (const px of [0.5300 + b, 0.5040 + b]) { F(pin(0.0092, 0.0014, 18), 'steel', at(px, y, 0.0192)); F(pin(0.0066, 0.0050, 6), 'chrome', at(px, y, 0.0221)); } }
      const y = 0.7490; F(sweep([at(0.5740, y, 0.0250), at(0.5560, y, 0.0215), at(0.5300, y, 0.0200), at(0.4960, y, 0.0205), at(0.4620, y, 0.0225)], 0.0030, 0.0160, [0, 0, 1], 14, 0.2), 'steel'); F(rbox(0.0060, 0.0240, 0.0120, 0.002), 'rubber', at(0.4600, y, 0.0225));
      F(rbox(0.0200, 0.0360, 0.0150, 0.003), 'zinc', at(0.5330, y, 0.0200)); F(cylY(0.0036, 0.0280, 12), 'chrome', at(0.5755, y, 0.0256)); for (const k of [-1, 1]) F(rbox(0.0240, 0.0024, 0.0150, 0.001), 'floorp', at(0.5800, y + k * 0.0110, 0.0275)); }
    // tapón del agujero de la bisagra y sello antipolvo sobre el paso de rueda
    F(roll(disc(0.4870, 0.5300, 0.0140, 22), [[0, D], [0.0010, D + 0.0022], [0.0040, D + 0.0030]], M), 'trim'); F(sheet(disc(0.4870, 0.5300, 0.0100, 16), [], M, D + 0.0030), 'trim');
    F(cord([[0.2985, 0.4360], [0.2970, 0.4560], [0.2800, 0.5040], [0.2460, 0.5570], [0.2030, 0.5990], [0.1500, 0.6260], [0.1070, 0.6390], [0.0260, 0.6480], [-0.0950, 0.6510], [-0.1960, 0.6530], [-0.4000, 0.6530]], M, 0.0195, 0.0052, false, 60, 7), 'rubber');
  }

  // ════════ CORREDERAS (láminas 120 y 121; rieles, 90.35 y 93.14) ════════
  for (const s of [1, -1]) {
    const M = onSideIn(s), C = (geo, kind, p = O, o = {}) => ctx.add('correderas', geo, kind, { p, body: 'door', ex: [EX.cor[0], EX.cor[1], s * EX.cor[2]], ...o }), at = (x, y, d) => M(x, y, d), Z = (x, y, d) => s * (halfW(x, y) - d);
    const slab = (P, d0, d1, holes = []) => { const c = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]); return flank(P, Z(c[0], c[1], d0), Z(c[0], c[1], d1), holes); }, wire = (pts, r = 0.0030) => C(thin(pts.map(p => at(...p)), r, pts.length * 5), 'steel');
    // canal que sigue una línea [x, y, |z|]: sección en U, abierta hacia afuera ('o') o hacia abajo ('b')
    const channel = (L, w, h, t, open) => { const n = L.length, sec = open === 'b' ? [[-w, 0], [-w, h], [w, h], [w, 0], [w - t, 0], [w - t, h - t], [-w + t, h - t], [-w + t, 0]] : [[0, -w], [-h, -w], [-h, w], [0, w], [0, w - t], [-h + t, w - t], [-h + t, -w + t], [0, -w + t]];   // [hacia afuera, hacia arriba]
      return smooth(outward(loft(L.map((p, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)], tx = b[0] - a[0], tz = b[2] - a[2], q = Math.hypot(tx, tz), nx = tz / q * Math.sign(-tx || 1) * -1, nz = Math.abs(tx) / q; return sec.map(([o, u]) => [p[0] + nx * o * -1, p[1] + u, s * (p[2] + nz * o)]); }))), 0.5); };
    // ——— riel de arriba, dentro del borde del techo, y el brazo con su rodillo en la esquina de adelante ———
    { const y = 1.6440, w = x => halfW(x, y), L = [[-0.5300, 0.0242], [-0.5650, 0.0226], [-0.6200, 0.0210], [-0.7200, 0.0205], [-0.9000, 0.0205], [-1.1000, 0.0205], [-1.3000, 0.0205], [-1.4650, 0.0205]].map(([x, d]) => [x, y, w(x) - d]);
      C(channel(L, 0.0098, 0.0170, 0.0016, 'b'), 'floorp');
      C(sweep([at(-0.6620, 1.6325, 0.0140), at(-0.6300, 1.6325, 0.0140), at(-0.6060, 1.6332, 0.0145), at(-0.5860, 1.6352, 0.0165), at(-0.5720, 1.6368, 0.0195), at(-0.5560, 1.6374, 0.0215)], t => lerp(0.0170, 0.0150, Math.min(1, t * 1.8)), 0.0040, [0, 0, 1], 26, 0.25), 'zinc');       // plancha apernada al canto de la puerta, que sube al riel por fuera del burlete
      for (const x of [-0.6510, -0.6240]) { C(cylY(0.0078, 0.0014, 18), 'steel', at(x, 1.6352, 0.0140)); C(cylY(0.0062, 0.0046, 6), 'chrome', at(x, 1.6382, 0.0140)); } C(cylY(0.0070, 0.0100, 20), 'white', at(-0.5650, 1.6510, 0.0226)); C(cylY(0.0028, 0.0180, 10), 'chrome', at(-0.5650, 1.6460, 0.0226)); }
    // ——— riel del medio, tras la cubierta de afuera, y la bisagra con rodillos en la orilla de atrás ———
    { const y = 0.8370, L = [[-1.4450, 0.0165], [-1.4600, 0.0130], [-1.4800, 0.0110], [-1.5300, 0.0105], [-1.7000, 0.0105], [-1.9000, 0.0105], [-2.1000, 0.0105], [-2.2700, 0.0105]].map(([x, d]) => [x, y, halfW(x, y) - d]);
      C(channel(L.map(p => [p[0], p[1], p[2] + 0.0040]), 0.0135, 0.0190, 0.0016, 'o'), 'floorp');
      C(slab(fillet([[-1.2900, 0.8240], [-1.2900, 0.8520], [-1.4180, 0.8520], [-1.4180, 0.8240]], 0.005), 0.0165, 0.0197), 'zinc'); for (const x of [-1.3050, -1.3450, -1.3700]) C(cylZ(0.0060, 0.0060, 6), 'chrome', at(x, 0.8380, 0.0220));
      C(cylY(0.0058, 0.0420, 16), 'chrome', at(-1.4210, 0.8380, 0.0140)); C(sweep([at(-1.4180, 0.8380, 0.0140), at(-1.4320, 0.8380, 0.0130), at(-1.4470, 0.8380, 0.0120)], 0.0300, 0.0040, [0, 1, 0], 8, 0.2), 'zinc');
      for (const [x, d] of [[-1.4530, 0.0140], [-1.4720, 0.0105]]) { C(cylY(0.0070, 0.0100, 18), 'white', at(x, 0.8370, d + 0.0015)); C(cylY(0.0024, 0.0220, 8), 'chrome', at(x, 0.8370, d + 0.0015)); } }
    // ——— riel de abajo: una ranura bajo la orilla del piso, con el surco que guía los rodillos; adelante el surco dobla hacia adentro ———
    { const ZC = [[-0.5520, 0.5800], [-0.5660, 0.5840], [-0.5900, 0.5930], [-0.6150, 0.6030], [-0.6450, 0.6125], [-0.6850, 0.6195], [-0.7400, 0.6230], [-0.8500, 0.6235], [-1.1000, 0.6235], [-1.3000, 0.6235], [-1.4360, 0.6235]], zc = x => { let i = 1; while (i < ZC.length - 1 && ZC[i][0] > x) i++; const [a, b] = [ZC[i - 1], ZC[i]]; return lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])); };
      const top = PISO - 0.0290, led = PISO - 0.0910, gr = PISO - 0.1020, g = 0.0095, E = EDGE, sec = z => [[E, PISO - 0.0040], [E, top + 0.0015], [E - 0.0015, top], [z - g, top], [z - g, gr + 0.0015], [z - g + 0.0015, gr], [z + g - 0.0015, gr], [z + g, gr + 0.0015], [z + g, led - 0.0015], [z + g + 0.0015, led], [E - 0.0015, led], [E, led - 0.0015], [E, 0.4240], [E + 0.0030, 0.4130]];
      C(smooth(loft(ZC.map(([x, z]) => sec(z).map(([a, b]) => [x, b, s * a])), false, true), 0.5), 'floorp', O, { double: true });
      for (const [x, d] of [[ZC[0][0], 0.0014], [ZC[ZC.length - 1][0], -0.0014]]) { const z = zc(x); C(across([[z - g, gr], [z - g, top], [E, top], [E, led], [z + g, led], [z + g, gr]].map(([a, b]) => [s * a, b]), x, x + d), 'floorp', O, { double: true }); }
      // brazo: plancha apernada por dentro de la puerta, que entra a la ranura; lleva dos rodillos en el surco y uno que carga sobre la repisa
      const zd = halfW(-0.62, 0.49) - SLIDE_LOW, ya = PISO - 0.0605, P = (l, y0, y1, k = 'zinc') => C(plate(l.map(([x, z]) => [x, s * z]), y0, y1), k);
      C(slab(fillet([[-0.5740, ya - 0.0160], [-0.5740, ya + 0.0260], [-0.6600, ya + 0.0260], [-0.6740, ya + 0.0140], [-0.6740, ya - 0.0040], [-0.6600, ya - 0.0160]], 0.007), SLIDE_LOW + 0.0002, SLIDE_LOW + 0.0036), 'zinc'); for (const [x, y] of [[-0.5860, ya + 0.0160], [-0.6400, ya + 0.0160], [-0.6620, ya + 0.0050]]) { C(cylZ(0.0088, 0.0014, 18), 'steel', at(x, y, SLIDE_LOW + 0.0043)); C(cylZ(0.0064, 0.0052, 6), 'chrome', at(x, y, SLIDE_LOW + 0.0074)); }
      P(fillet([[-0.6700, zd - 0.0004], [-0.6640, 0.6420], [-0.6340, 0.6240], [-0.6170, 0.6100], [-0.6130, 0.5965], [-0.5720, 0.5810], [-0.5690, 0.5940], [-0.5720, 0.6300], [-0.5760, zd - 0.0004]], [0, 0.010, 0.014, 0.008, 0.007, 0.006, 0.010, 0.02, 0]), ya - 0.0032, ya); P(fillet([[-0.6110, 0.6180], [-0.6110, 0.5990], [-0.5740, 0.5835], [-0.5720, 0.6040], [-0.5790, 0.6180]], 0.006), ya, ya + 0.0030);
      for (const x of [-0.5800, -0.6040]) { const z = zc(x); C(cylY(0.0082, 0.0100, 20), 'white', [x, ya - 0.0350, s * z]); C(cylY(0.0030, 0.0430, 10), 'chrome', [x, ya - 0.0190, s * z]); C(cylY(0.0062, 0.0042, 6), x > -0.59 ? 'dark' : 'chrome', [x, ya + 0.0051, s * z]); }
      { const x = -0.5920, z = 0.6115, r = 0.0115; C(cylZ(r, 0.0090, 22), 'white', [x, led + r, s * z]); C(cylZ(0.0030, 0.0200, 10), 'chrome', [x, led + r, s * (z - 0.0040)]); C(rbox(0.0160, 0.0290, 0.0026, 0.001), 'zinc', [x, ya - 0.0150, s * (z - 0.0085)]); }
      C(cylY(0.0080, 0.0090, 18), 'rubber', [-0.6540, ya + 0.0045, s * 0.6480]);                                                                  // tope de goma del brazo
      C(sweep([[-1.4040, ya - 0.0120, s * 0.6150], [-1.3800, ya - 0.0100, s * 0.6185], [-1.3560, ya - 0.0090, s * 0.6200], [-1.3320, ya - 0.0100, s * 0.6185], [-1.3080, ya - 0.0120, s * 0.6150]], 0.0170, 0.0016, [0, 1, 0], 16, 0.2), 'spring'); C(cylZ(0.0044, 0.0040, 14), 'dark', [-1.4000, ya - 0.0120, s * 0.6172]); }   // resorte que la sujeta abierta
    // ——— chapa en la orilla de atrás, mando adelante, la varilla larga que los une, y la manilla interior ———
    { C(slab(fillet([[-1.3930, 0.8800], [-1.3930, 0.9700], [-1.4215, 0.9700], [-1.4215, 0.8800]], 0.004), 0.0030, 0.0290), 'zinc'); C(rbox(0.0024, 0.1080, 0.0270, 0.001), 'zinc', at(-1.4262, 0.9250, 0.0165)); C(rbox(0.0040, 0.0130, 0.0200, 0.001), 'dark', at(-1.4268, 0.9080, 0.0125));
      striker(C, at, Z, -1.4445, 0.9080);
      C(slab(fillet([[-0.6080, 0.8500], [-0.6080, 0.9350], [-0.6500, 0.9560], [-0.6950, 0.9350], [-0.6950, 0.8600], [-0.6600, 0.8400]], 0.012), 0.0280, 0.0304), 'zinc'); C(cylZ(0.0180, 0.0070, 24), 'zinc', at(-0.6480, 0.8980, 0.0245)); C(cylZ(0.0065, 0.0190, 14), 'chrome', at(-0.6480, 0.8980, 0.0270));
      C(slab(fillet([[-0.6300, 0.8880], [-0.6300, 0.9060], [-0.7040, 0.8960], [-0.7040, 0.8820]], 0.006), 0.0190, 0.0212), 'zinc'); C(slab(fillet([[-0.6400, 0.9260], [-0.6600, 0.9420], [-0.7000, 0.9680], [-0.7060, 0.9560], [-0.6700, 0.9240]], 0.005), 0.0190, 0.0212), 'zinc'); for (const [px, py] of [[-0.6180, 0.8620], [-0.6180, 0.9240], [-0.6850, 0.9300]]) C(cylZ(0.0048, 0.0050, 6), 'chrome', at(px, py, 0.0322));
      wire([[-0.6980, 0.8880, 0.0220], [-0.8000, 0.8850, 0.0220], [-1.0500, 0.8850, 0.0220], [-1.2500, 0.8900, 0.0220], [-1.3500, 0.9050, 0.0220], [-1.3950, 0.9150, 0.0220]], 0.0032); C(rbox(0.0220, 0.0280, 0.0140, 0.003), 'rubber', at(-0.9600, 0.8850, 0.0300));
      wire([[-0.7000, 0.9620, 0.0220], [-0.6960, 1.0300, 0.0230], [-0.6900, 1.1000, 0.0280], [-0.6900, 1.1360, 0.0420]], 0.0024);
      const T = SLIDE_D + 0.0036; C(cylY(0.0092, 0.0070, 16), 'trim', at(-0.6900, 1.1360, T + 0.0100)); C(new THREE.CapsuleGeometry(0.0056, 0.0150, 4, 14), 'trim', at(-0.6900, 1.1530, T + 0.0100));                                                                    // seguro
      const g = y => at(-0.6240, y, T); C(sweep([at(-0.6240, 0.8420, T + 0.0100), at(-0.6240, 0.8580, T + 0.0140), at(-0.6240, 0.8780, T + 0.0320), at(-0.6240, 0.9300, T + 0.0370), at(-0.6240, 0.9820, T + 0.0320), at(-0.6240, 1.0020, T + 0.0140), at(-0.6240, 1.0180, T + 0.0100)], t => 0.0260 + 0.0060 * Math.max(0, 1 - Math.min(t, 1 - t) / 0.14), 0.0150, [1, 0, 0], 30), 'handle'); void g;
      for (const y of [0.8500, 1.0100]) { C(rbox(0.0320, 0.0360, 0.0120, 0.005), 'handle', at(-0.6240, y, T + 0.0050)); C(cylZ(0.0046, 0.0030, 14), 'chrome', at(-0.6240, y, T + 0.0190)); }
      C(sweep([at(-0.6080, 0.8700, T + 0.0060), at(-0.6040, 0.9000, T + 0.0160), at(-0.6000, 0.9500, T + 0.0260), at(-0.5970, 0.9720, T + 0.0270)], t => lerp(0.0200, 0.0150, t), 0.0060, [0.55, 0, -s * 0.8], 14), 'handle'); }                                                                       // palanca
    // topes: uno de nylon en la puerta y otro estampado en el pilar del medio; manilla de afuera por dentro
    C(slab(rect(-0.5236, 0.4270, -0.5318, 0.4870, 0.003), 0.0080, 0.0205), 'white'); C(rbox(0.0024, 0.0640, 0.0200, 0.001), 'zinc', at(-0.5130, 0.4570, 0.0145)); C(rbox(0.0090, 0.0340, 0.0110, 0.004), 'zinc', at(-0.5190, 0.4570, 0.0145)); for (const y of [0.4320, 0.4820]) C(cylX(0.0044, 0.0026, 12), 'dark', at(-0.5155, y, 0.0145));
    C(rbox(0.0240, 0.1500, 0.0120, 0.004), 'trim', at(-0.6950, 0.9890, 0.0100)); for (const y of [0.9350, 1.0430]) { C(rbox(0.0360, 0.0160, 0.0024, 0.001), 'zinc', at(-0.6900, y, 0.0165)); C(cylZ(0.0048, 0.0050, 6), 'chrome', at(-0.6780, y, 0.0190)); }
  }

  // ════════ PORTALÓN (láminas 123 y 125) ════════
  { const X = onRearIn, G = (geo, kind, p = O, o = {}) => ctx.add('portalon', geo, kind, { p, body: 'door', ex: EX.por, ...o }), B = (geo, kind = 'floorp', cat = 'paint', o = {}) => ctx.add('carroceria', geo, kind, { parent: BD.body, body: cat, ex: null, ...o });
    const plate2 = (P, d0, d1, y) => flank(P.map(([z, v]) => [z, v]), 0, d1 - d0).rotateY(Math.PI / 2).translate(xRear(y) + d0, 0, 0);                                                                                  // plancha paralela a la cola: contorno [z, y]
    // ——— chapa interior: pestaña ancha bajo el vidrio, marco de la ventana y paño de abajo ———
    const P = inset(GATE, 0.0125), W = fillet([[-0.462, 1.196], [-0.382, 1.622], [0.382, 1.622], [0.462, 1.196]], [0.055, 0.050, 0.050, 0.055], 6), Dg = (z, y) => 0.0360 + 0.0050 * (y < 1.16 ? 1 : Math.max(0, 1 - (y - 1.16) / 0.03));
    B(roll(P, [[-0.0750, 0.0110], [-0.0010, 0.0130], [0, 0.0190], [0.0012, 0.0280], [0.0042, 0.0345], [0.0090, 0.0370], [0.0140, 0.0385]], X)); B(sheet(inset(P, 0.0140), [inset(W, -0.0100)], X, (z, y) => 0.0385, 0.08));
    B(roll(W, [[-0.0100, 0.0385], [-0.0040, 0.0375], [-0.0008, 0.0340], [0, 0.0290], [0.0010, 0.0110]], X)); B(cord(W, X, 0.0125, 0.0050, true, 90, 7), 'trim', 'trim'); void Dg;
    // ——— forro gris con sus broches negros ———
    { const T = 0.0425, Y = y => 1.120 - (1.120 - y) * 1.157, Q = fillet([[-0.440, Y(0.705)], [-0.452, 0.980], [-0.462, 1.120], [0.462, 1.120], [0.452, 0.980], [0.440, Y(0.705)]], [0.030, 0.05, 0.018, 0.018, 0.05, 0.030], 5);
      G(roll(Q, [[0, 0.0380], [0.0002, 0.0405], [0.0010, 0.0418], [0.0024, T]], X), 'vinyl'); G(sheet(inset(Q, 0.0024), [], X, T, 0.09), 'vinyl', O, { double: true }); G(cord(inset(Q, 0.0110), X, T - 0.0002, 0.0011, true, 110, 5), 'vinyl');
      for (const [z, y] of [[0.425, 1.090], [0.215, 1.100], [0, 1.100], [0.436, 0.968], [0.430, 0.846], [0.405, 0.735], [0.205, 0.725], [0, 0.725]]) for (const k of z ? [-1, 1] : [1]) G(new THREE.SphereGeometry(0.0085, 14, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.38, 1).rotateZ(-Math.PI / 2), 'trim', X(k * z, Y(y), T - 0.0002)); }
    // ——— hueco estampado de la patente, la patente (sin número) en sus dos apoyos y la moldura que tapa las luces (123.14) ———
    { const T = 0.0012, ring = i => fillet([[-(RECESS.w1 - T - i), RECESS.y1 - T - i * 0.12], [RECESS.w1 - T - i, RECESS.y1 - T - i * 0.12], [RECESS.w0 - T - i, RECESS.y0 + T + i], [-(RECESS.w0 - T - i), RECESS.y0 + T + i]], [0.012, 0.012, 0.026, 0.026], 6), o = { double: true };
      B(sheet([[-RECESS.w1, RECESS.y1], [RECESS.w1, RECESS.y1], [RECESS.w0, RECESS.y0], [-RECESS.w0, RECESS.y0]], [ring(0)], X, 0, 0.2), 'paint', 'paint', o); const D = [[0, 0], [0.0008, 0.0006], [0.0022, 0.0040], [0.0056, 0.0215], [0.0076, 0.0266], [0.0116, 0.0294], [0.0160, RECESS.d]];
      B(grid(D.map(([i, d]) => ring(i).map(([z, y]) => X(z, y, d))), true), 'paint', 'paint', o); B(sheet(ring(0.0160), [], X, RECESS.d, 0.2), 'paint', 'paint', o);
      const yp = 0.918, dp = 0.0222; B(rbox(0.0014, 0.130, 0.360, 0.0006), 'white', 'trim', { p: X(0, yp, dp) }); B(rbox(0.0034, 0.138, 0.368, 0.0015), 'trim', 'trim', { p: X(0, yp, dp + 0.0026) });
      for (const z of [-0.1300, 0.1300]) { B(cylX(0.0105, 0.0058, 18), 'rubber', 'trim', { p: X(z, 0.862, dp + 0.0052) }); B(cylX(0.0052, 0.0034, 6), 'chrome', 'trim', { p: X(z, 0.862, dp - 0.0022) }); }
      const S = [[0.0004, 0.9995], [-0.0200, 0.9995], [-0.0226, 1.0012], [-0.0238, 1.0180], [-0.0230, 1.0215], [-0.0098, 1.0845], [-0.0062, 1.0880], [0.0004, 1.0885]], end = y => 0.3110 - 0.0095 * Math.max(0, y - 1.020) / 0.0685;
      B(smooth(outward(loft([[-1, 0.30], [-0.986, 0.80], [-0.965, 1], [0, 1], [0.965, 1], [0.986, 0.80], [1, 0.30]].map(([q, k]) => S.map(([d, y]) => X(q * end(y), y, d > 0 ? d : d * k))))), 0.5), 'trim', 'trim'); }
    // ——— dos bisagras: una hoja bajo el techo y otra en el portalón; por dentro asoman los tapones de sus tuercas ———
    for (const k of [-1, 1]) { const c = [xRear(1.700) + 0.0115, 1.6905], z = k * 0.365, n = [-0.76, 0.65], t = [0.65, 0.76];                                                                                                  // n: hacia afuera; t: hacia el techo
      const leaf = (u0, u1, h) => { const m = G(rbox(Math.abs(u1 - u0), 0.0034, 0.0520, 0.0012), 'floorp', [c[0] + t[0] * (u0 + u1) / 2 - n[0] * h, c[1] + t[1] * (u0 + u1) / 2 - n[1] * h, z]); m.rotation.z = Math.atan2(t[1], t[0]); }; G(cylZ(0.0078, 0.0540, 18), 'floorp', [...c, z]); for (const q of [-1, 1]) G(cylZ(0.0086, 0.0030, 18), 'steel', [...c, z + q * 0.0285]);
      leaf(0.004, 0.046, 0.0050); leaf(-0.046, -0.004, 0.0060); for (const u of [-0.030, 0.030]) for (const q of [-1, 1]) { const m = G(cylY(0.0060, 0.0050, 6), 'chrome', [c[0] + t[0] * u - n[0] * 0.0095, c[1] + t[1] * u - n[1] * 0.0095, z + q * 0.0150]); m.quaternion.setFromUnitVectors(V(0, 1, 0), V(-n[0], -n[1], 0)); } }
    // ——— amortiguadores de gas: el cilindro cuelga de un soporte en el pilar y el vástago llega al portalón ———
    for (const k of [-1, 1]) { const a = V(...X(k * 0.5270, 1.4880, 0.0300)), b = V(...X(k * 0.5680, 1.1360, 0.0270)), d = b.clone().sub(a), L = d.length(), u = d.clone().normalize(), rod = (r, l0, l1, kind, n = 18) => { const m = G(cylY(r, l1 - l0, n), kind, a.clone().addScaledVector(u, (l0 + l1) / 2).toArray()); m.quaternion.setFromUnitVectors(V(0, 1, 0), u); };
      rod(0.0092, 0.0220, 0.2120, 'trim'); rod(0.0070, 0.0040, 0.0240, 'trim'); rod(0.0066, 0.2100, 0.2200, 'dark'); rod(0.0040, 0.2180, L - 0.0100, 'chrome'); rod(0.0070, L - 0.0240, L - 0.0040, 'trim');
      G(new THREE.SphereGeometry(0.0072, 16, 10), 'zinc', b.toArray()); G(cylX(0.0042, 0.0200, 12), 'zinc', [b.x - 0.0090, b.y, b.z]); G(new THREE.SphereGeometry(0.0072, 16, 10), 'zinc', a.toArray());
      { const sl = 0.424, [bx, by, bz] = X(k * 0.5250, 1.5170, 0.0475), T = (m, u, d) => { m.position.set(bx + Math.sin(sl) * u - Math.cos(sl) * d, by + Math.cos(sl) * u + Math.sin(sl) * d, bz); m.rotation.z = -sl; }; T(G(rbox(0.0030, 0.0640, 0.0240, 0.002), 'zinc'), 0, 0); for (const u of [-0.0110, 0.0190]) T(G(cylX(0.0050, 0.0040, 14), 'chrome'), u, 0.0032); } G(rbox(0.0160, 0.0030, 0.0200, 0.001), 'zinc', X(k * 0.5250, 1.4900, 0.0370)); }
    // ——— chapa abajo al centro, la varilla a la cerradura de afuera y el cerrojo en el umbral; un tope de goma a cada lado ———
    { const y0 = 0.5235, yc = 0.5050; G(rbox(0.0270, 0.0300, 0.1120, 0.004), 'zinc', X(0, y0 + 0.0150, 0.0175)); G(rbox(0.0280, 0.0024, 0.1240, 0.001), 'zinc', X(0, y0, 0.0175)); G(rbox(0.0180, 0.0030, 0.0140, 0.001), 'dark', X(0, y0 - 0.0008, 0.0200)); for (const z of [-0.0540, 0.0540]) G(cylY(0.0046, 0.0030, 12), 'chrome', X(z, y0 - 0.0020, 0.0200));
      G(tube([X(0.0380, y0 + 0.0280, 0.0200), X(0.0390, 0.6700, 0.0205), X(0.0360, 0.7100, 0.0200), X(0.0300, 0.7220, 0.0170)], 0.0026, false, 24), 'steel'); G(cylX(0.0100, 0.0180, 18), 'zinc', X(0, 0.7300, 0.0100)); G(plate2(fillet([[0.0080, 0.7220], [0.0080, 0.7380], [0.0400, 0.7300], [0.0380, 0.7180]], 0.005), 0.0190, 0.0212, 0.73), 'zinc');
      G(plate2(fillet([[-0.0900, 0.7520], [-0.0900, 0.7360], [-0.0700, 0.7360], [-0.0640, 0.7480], [0.0640, 0.7480], [0.0700, 0.7360], [0.0900, 0.7360], [0.0900, 0.7640], [-0.0900, 0.7640]], 0.003), 0.0004, 0.0022, 0.73), 'zinc'); for (const z of [-0.0800, 0.0800]) G(cylX(0.0050, 0.0050, 6), 'chrome', X(z, 0.7500, 0.0044));
      G(rbox(0.0260, 0.0030, 0.0640, 0.002), 'zinc', X(0, yc, 0.0180)); G(tube([X(-0.0090, yc + 0.0010, 0.0200), X(-0.0090, yc + 0.0245, 0.0200), X(-0.0060, yc + 0.0280, 0.0200), X(0.0060, yc + 0.0280, 0.0200), X(0.0090, yc + 0.0245, 0.0200), X(0.0090, yc + 0.0010, 0.0200)], 0.0034, false, 30), 'zinc'); for (const z of [-0.0240, 0.0240]) G(cylY(0.0056, 0.0036, 14), 'dark', X(z, yc + 0.0026, 0.0200));
      for (const k of [-1, 1]) { G(cylX(0.0190, 0.0215, 24), 'rubber', X(k * 0.5240, 0.5900, 0.0244)); G(cylX(0.0150, 0.0160, 24), 'zinc', X(k * 0.5240, 0.5900, 0.0425)); } }
    B(rbox(0.0500, 0.0018, 1.1500, 0.0006), 'floorp', 'paint', { p: [xRear(0.503) + 0.0275, 0.5030, 0] });                                                                                                             // umbral
  }
}
