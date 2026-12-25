// Cuna del motor (parte del chasis) y soportes de goma. El motor descansa en una viga de chapa que cruza por debajo, de larguero a
// larguero, apernada con gomas (dos pernos por lado); de ella salen los dos soportes del motor, y la cola de la caja cuelga del travesaño 4 por el tercero.
// Forma de cada pieza: lámina 5 del catálogo del SK410; largos, a escala de esa lámina con la distancia entre largueros; lugar a lo largo:
// foto 3-10 del manual. Para sacar el motor se suelta la cuna y todo baja junto (hojas 3-9 y 3-10). Alturas: las que libran el cárter (aprox.).
import * as THREE from 'three';
import { engToWorld } from './geom.js';
import { railAt, loft, smooth, plate, across, fold } from './frame3d.js';
import { fillet } from './shift3d.js';

const CX = -0.360, YP = 0.324, HOLE = [-0.320, -0.400];                         // centro de la cuna, cara de arriba de sus puntas y pernos
// viga: [z, altura de la cara de arriba, medio ancho]; pasa bajo el cárter y a la izquierda sube en rampa, donde se sienta el soporte
const BEAM = [[0.378, 0.3239, 0.0740], [0.354, 0.3228, 0.0720], [0.336, 0.3125, 0.0680], [0.300, 0.2800, 0.0610], [0.262, 0.2440, 0.0560], [0.236, 0.2230, 0.0540], [0.212, 0.2125, 0.0530], [0.180, 0.2090, 0.0530], [0.090, 0.2085, 0.0530], [0, 0.2085, 0.0530], [-0.110, 0.2095, 0.0530], [-0.160, 0.2160, 0.0540],
  [-0.205, 0.2290, 0.0560], [-0.240, 0.2445, 0.0590], [-0.281, 0.2670, 0.0620], [-0.314, 0.2860, 0.0640], [-0.334, 0.3050, 0.0670], [-0.350, 0.3205, 0.0710], [-0.364, 0.3237, 0.0735], [-0.378, 0.3239, 0.0740]];
// asiento de cada soporte de goma en la cuna y su dirección hacia el brazo: el izquierdo va ladeado 30° y el derecho, 55°
const SEAT = { L: { c: [CX, 0.2670, -0.2810], n: [0, 0.866, 0.5] }, R: { c: [CX, 0.3180, 0.3120], n: [0, 0.574, -0.819] } }, MH = 0.046;

export function buildMounts(ctx) {
  const { V, rbox, cylX, cylY, cylZ, tube, add } = ctx, root = ctx.world.root;
  const EX = { cuna: [0, -0.30, 0], soportes_motor: [0, -0.12, 0], soporte_caja: [-0.30, 0.17, 0] };   // el de la caja la sigue y queda encima
  const A = (part, geo, kind, p = [0, 0, 0], o = {}) => add(part, geo, kind, { p, ex: o.parent ? null : EX[part], ...o });
  const bolt = (part, p, r, h, o = {}) => A(part, cylY(r, h, 6), 'chrome', p, o);
  // grupo con el eje y según n, para armar una pieza ladeada
  const tilted = (part, c, n) => { const g = ctx.group(part, root, c, EX[part]), y = V(...n).normalize(), x = V(1, 0, 0); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); return g; };

  // ════════ CUNA: es del chasis, así que se ve con el bastidor y no con el motor ════════
  ctx.setLevel('sus');
  { const T = 0.003, D = 0.024, LP = 0.009, R = 0.009;
    const sec = ([z, y, w]) => [[-w - LP, -D], [-w - LP, -D + T], [-w, -D + T], [-w, -R], [-w + 0.3 * R, -0.3 * R], [-w + R, 0], [w - R, 0], [w - 0.3 * R, -0.3 * R], [w, -R], [w, -D + T], [w + LP, -D + T], [w + LP, -D], [w - T, -D], [w - T, -R], [w - R, -T], [-w + R, -T], [-w + T, -R], [-w + T, -D]].map(([x, dy]) => [CX + x, y + dy, z]);
    A('cuna', smooth(loft(BEAM.map(sec)), 0.55), 'steel', [0, 0, 0], { double: true });
    for (const z of [0.150, 0.085, 0.020, -0.045, -0.110]) A('cuna', rbox(0.078, 0.0034, 0.013, 0.0016), 'steel', [CX, 0.2092, z]);                      // nervios estampados
    for (const z of [0.118, -0.012]) A('cuna', cylY(0.0110, 0.0016, 20), 'dark', [CX, 0.2090, z]);                                                         // agujeros de desagüe
  }
  for (const s of [1, -1]) {                                                    // puntas: plancha con los dos pernos, orillas dobladas hacia abajo
    const H = HOLE.map(x => [x, s * railAt(x).zc]), ring = ([x, z], r) => Array.from({ length: 20 }, (_, k) => [x + r * Math.cos(k / 10 * Math.PI), z + r * Math.sin(k / 10 * Math.PI)]);
    const P = fillet([[CX + 0.0745, s * 0.3600], [CX + 0.0745, s * (railAt(CX + 0.0745).zc + 0.036)], [CX - 0.0745, s * (railAt(CX - 0.0745).zc + 0.036)], [CX - 0.0745, s * 0.3600]], [0.001, 0.020, 0.020, 0.001], 5);
    A('cuna', plate(P, YP - 0.003, YP, H.map(h => ring(h, 0.0150))), 'steel');
    const lip = P.slice(6, 18); A('cuna', loft(lip.map(([x, z]) => { const c = [CX, s * 0.40], d = [x - c[0], z - c[1]], l = Math.hypot(...d), q = [x - d[0] / l * 0.003, z - d[1] / l * 0.003]; return [[x, YP - 0.021, z], [x, YP - 0.0005, z], [q[0], YP - 0.0005, q[1]], [q[0], YP - 0.021, q[1]]]; })), 'steel', [0, 0, 0], { double: true });
    for (const [x, z] of H) {                                                   // perno M10 desde abajo, con goma arriba y abajo de la plancha y sus golillas
      const yb = railAt(x).yb;
      A('cuna', cylY(0.0180, 0.0022, 28), 'bar', [x, yb - 0.0013, z]); A('cuna', cylY(0.0168, yb - 0.0024 - YP, 28), 'rubber', [x, (yb - 0.0024 + YP) / 2, z]);
      A('cuna', cylY(0.0168, 0.0150, 28, 0.0182), 'rubber', [x, YP - 0.0105, z]); A('cuna', cylY(0.0148, 0.0060, 24), 'rubber', [x, YP - 0.0010, z]); A('cuna', cylY(0.0180, 0.0024, 28), 'bar', [x, YP - 0.0192, z]);
      bolt('cuna', [x, YP - 0.0270, z], 0.0092, 0.0068); A('cuna', cylY(0.0050, yb + 0.022 - (YP - 0.030), 14), 'machined', [x, (yb + 0.022 + YP - 0.030) / 2, z]);
    }
    { const [a, b] = H, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l = Math.hypot(a[0] - b[0], a[1] - b[1]), g = { r: [0, Math.atan2(-(a[1] - b[1]), a[0] - b[0]), 0] };   // chapa que traba las cabezas de los dos pernos
      A('cuna', rbox(l + 0.022, 0.0018, 0.0200, 0.0008), 'bar', [m[0], YP - 0.0214, m[1]], g); }
  }
  // torre del soporte derecho: caja de chapa con la cara de arriba ladeada, sobre la rampa de la cuna
  { const C = [[0.2913, 0.2885], [0.3338, 0.3491], [0.3480, 0.3491], [0.3570, 0.3232], [0.3380, 0.3110], [0.3000, 0.2770], [0.2690, 0.2480]];
    A('cuna', across(C, CX + 0.0335, CX - 0.0335), 'steel');
    for (const x of [CX + 0.0350, CX - 0.0350]) A('cuna', cylX(0.0080, 0.0010, 18), 'dark', [x, 0.3030, 0.3240]); }

  ctx.setLevel('eng+sus');
  // ════════ SOPORTES DEL MOTOR: dos iguales, goma pegada entre dos chapas que se abrazan ════════
  const mount = (part, { c, n }, H, w = 0.050, l = 0.086, e = 0.024) => {                                  // e: lo que asoma cada espárrago
    const g = tilted(part, c.map((v, i) => v + n[i] * 0.0005), n), M = (geo, kind, p, o = {}) => A(part, geo, kind, p, { parent: g, ...o }), h = H - 0.006;
    M(rbox(w, 0.003, l, 0.001), 'steel', [0, 0.0015, 0]); for (const s of [-1, 1]) M(rbox(w, h * 0.34, 0.003, 0.001), 'steel', [0, h * 0.17, s * (l / 2 - 0.0015)]);
    M(smooth(loft([0, 0.12, 0.3, 0.5, 0.7, 0.88, 1].map(t => { const k = 1 - 0.16 * Math.sin(Math.PI * t); return fillet([[w * 0.43 * k, -l * 0.40 * k], [w * 0.43 * k, l * 0.40 * k], [-w * 0.43 * k, l * 0.40 * k], [-w * 0.43 * k, -l * 0.40 * k]], 0.005, 3).map(([x, z]) => [x, 0.003 + h * t, z]); })), 0.7), 'rubber', [0, 0, 0]);
    M(rbox(w + 0.007, 0.003, l + 0.006, 0.001), 'steel', [0, H - 0.0015, 0]); for (const s of [-1, 1]) M(rbox(0.003, h * 0.34, l + 0.006, 0.001), 'steel', [s * (w / 2 + 0.002), H - h * 0.17, 0]);
    for (const y of [H - 0.001 + e / 2, 0.001 - e / 2]) M(cylY(0.0050, e, 14), 'machined', [0, y, 0]);
    return (yt, yb) => { for (const [y, s] of [[yt, 1], [-yb, -1]]) { M(cylY(0.0100, 0.0018, 20), 'bar', [0, y + s * 0.0009, 0]); M(cylY(0.0092, 0.0078, 6), 'chrome', [0, y + s * 0.0060, 0]); } };   // golilla y tuerca de cada espárrago
  };
  mount('soportes_motor', SEAT.L, MH)(MH + 0.0066, 0.0034); mount('soportes_motor', SEAT.R, MH)(MH + 0.0036, 0.0034);
  // tapa de chapa sobre el soporte izquierdo
  { const g = tilted('soportes_motor', SEAT.L.c, SEAT.L.n); A('soportes_motor', rbox(0.064, 0.0026, 0.098, 0.001), 'steel', [0, MH + 0.0014, 0], { parent: g }); A('soportes_motor', rbox(0.064, 0.0180, 0.0026, 0.001), 'steel', [0, MH - 0.0068, -0.0490], { parent: g }); }

  // brazo izquierdo: canal que baja del costado del escape al soporte (fotos 3-12 a 3-14); marco del motor [z, y]
  const W3 = ([z, y]) => { const p = engToWorld([0, y, z]); return [p[2], p[1]]; }, HW = 0.0265, TS = 0.0034;
  const skin = (part, line, x0, x1, t = TS) => A(part, across(fold(line, t), x0, x1), 'dark');
  { const web = [[-0.0716, 0.0920], [-0.0716, 0.1520], [-0.0980, 0.1380], [-0.1370, 0.1500], [-0.1750, 0.1740], [-0.2060, 0.2010], [-0.2322, 0.2165], [-0.2350, 0.2150], [-0.2222, 0.1440], [-0.1700, 0.0980], [-0.1220, 0.0800]].map(W3);
    for (const x of [CX + HW, CX - HW + TS]) A('soportes_motor', across(web, x, x - TS), 'dark');
    skin('soportes_motor', [[-0.0760, 0.0905], [-0.0950, 0.0830], [-0.1220, 0.0800], [-0.1700, 0.0980], [-0.2222, 0.1440]].map(W3), CX + HW, CX - HW);                       // fondo del canal
    skin('soportes_motor', [[-0.2205, 0.1345], [-0.2355, 0.2180]].map(W3), CX + 0.0310, CX - 0.0310, 0.0036);                                                 // plancha que se sienta en el soporte
    skin('soportes_motor', [[-0.0712, 0.0900], [-0.0712, 0.1640]].map(W3), CX + 0.0290, CX - 0.0290, 0.0040);                                               // y la que va al block
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(0, -0.764, -0.645));
    for (const y of [0.150, 0.103]) for (const dx of [0.014, -0.014]) { const [z, yy] = W3([-0.0800, y]); bolt('soportes_motor', [CX + dx, yy, z], 0.0070, 0.0056).quaternion.copy(q); const [z2, y2] = W3([-0.0766, y]); A('soportes_motor', cylY(0.0088, 0.0016, 18), 'bar', [CX + dx, y2, z2]).quaternion.copy(q); } }
  // brazo derecho: canal abierto hacia arriba, del costado de la admisión al soporte, con una pata que baja (lámina 5)
  { const HR = 0.0345, web = [[0.0600, 0.4798], [0.0610, 0.4880], [0.0760, 0.4880], [0.1150, 0.4720], [0.1650, 0.4480], [0.2150, 0.4240], [0.2620, 0.4010], [0.2945, 0.3825], [0.2970, 0.3778], [0.2522, 0.3139], [0.2160, 0.3620], [0.1820, 0.4020], [0.1500, 0.4300], [0.1060, 0.4385]];
    for (const x of [CX + HR, CX - HR + TS]) A('soportes_motor', across(web, x, x - TS), 'dark');
    skin('soportes_motor', [[0.2560, 0.3110], [0.2160, 0.3620], [0.1820, 0.4020], [0.1500, 0.4300], [0.1060, 0.4385]], CX + HR, CX - HR);
    skin('soportes_motor', [[0.2990, 0.3806], [0.2510, 0.3122]], CX + 0.0370, CX - 0.0370, 0.0036);
    skin('soportes_motor', [[0.1080, 0.4345], [0.0560, 0.4828]], CX + 0.0370, CX - 0.0370, 0.0040);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(0, 0.734, 0.679));
    for (const [z, y] of [[0.0712, 0.4752], [0.0962, 0.4520]]) for (const dx of [0.021, -0.021]) { bolt('soportes_motor', [CX + dx, y - 0.0001, z - 0.0001], 0.0070, 0.0056).quaternion.copy(q); A('soportes_motor', cylY(0.0088, 0.0016, 18), 'bar', [CX + dx, y - 0.0029, z - 0.0027]).quaternion.copy(q); }
    A('soportes_motor', across([[0.2230, 0.3560], [0.2410, 0.3300], [0.2410, 0.2960], [0.2360, 0.2900], [0.2340, 0.3000], [0.2300, 0.3000], [0.2280, 0.2900], [0.2230, 0.2960]], CX + HR + TS, CX + HR), 'dark'); }   // pata con su muesca

  // ════════ SOPORTE DE LA CAJA: colgador en las orejas del travesaño 4, goma y puente a la cola de la caja ════════
  ctx.setLevel('tra+sus');
  { const S = (geo, kind, p, o) => A('soporte_caja', geo, kind, p, o), X = -1.0360, Z = 0.030, Y0 = 0.4380, H = 0.0340;
    const R = [[-0.112, -0.992, -0.957, 0.4826], [-0.080, -0.992, -0.957, 0.4826], [-0.072, -0.996, -0.963, 0.4795], [-0.048, -1.012, -0.9925, 0.4600], [-0.028, -1.017, -0.9945, 0.4420], [-0.018, -1.018, -0.9955, 0.4380], [0.078, -1.018, -0.9955, 0.4380], [0.088, -1.017, -0.9945, 0.4420], [0.108, -1.012, -0.9925, 0.4600], [0.132, -0.996, -0.963, 0.4795], [0.140, -0.992, -0.957, 0.4826], [0.172, -0.992, -0.957, 0.4826]];
    S(smooth(loft(R.map(([z, a, b, y]) => [[a, y - 0.0040, z], [a, y, z], [b, y, z], [b, y - 0.0040, z]])), 0.5), 'steel', [0, 0, 0], { double: true });
    for (const s of [0, 1]) S(smooth(loft(R.slice(1, -1).map(([z, a, b, y]) => { const x = s ? b : a, d = s ? -0.003 : 0.003; return [[x, y - 0.0080, z], [x, y - 0.001, z], [x + d, y - 0.001, z], [x + d, y - 0.0080, z]]; })), 0.5), 'steel', [0, 0, 0], { double: true, noAnchor: true });   // orillas dobladas
    S(plate(fillet([[-1.0165, Z - 0.0420], [-1.0165, Z + 0.0420], [-1.0580, Z + 0.0420], [-1.0580, Z - 0.0420]], [0, 0, 0.010, 0.010]), Y0 - 0.0040, Y0), 'steel');
    for (const z of [-0.095, 0.155]) { bolt('soporte_caja', [-0.9745, 0.4752, z], 0.0070, 0.0056); S(cylY(0.0090, 0.0016, 18), 'bar', [-0.9745, 0.4778, z]); }
    mount('soporte_caja', { c: [X, Y0, Z], n: [0, 1, 0] }, H, 0.036, 0.070, 0.0145)(H + 0.0044, 0.0042);
    const U = fillet([[Z - 0.0545, 0.3420], [Z - 0.0545, Y0 + H + 0.0042], [Z + 0.0545, Y0 + H + 0.0042], [Z + 0.0545, 0.3420]], [0, 0.016, 0.016, 0], 5), I = fillet([[Z + 0.0503, 0.3420], [Z + 0.0503, Y0 + H], [Z - 0.0503, Y0 + H], [Z - 0.0503, 0.3420]], [0, 0.012, 0.012, 0], 5);
    S(across([...U, ...I], X + 0.0140, X - 0.0140), 'steel');                                                // puente: baja a los dos lados de la cola
    for (const s of [-1, 1]) for (const y of [0.3900, 0.3560]) { S(cylZ(0.0090, 0.0150, 18), 'alu', [X, y, Z + s * 0.0428]); S(cylZ(0.0088, 0.0016, 18), 'bar', [X, y, Z + s * 0.0554]); S(cylZ(0.0068, 0.0054, 6), 'chrome', [X, y, Z + s * 0.0588]); }
  }
  ctx.setLevel('van');
}
