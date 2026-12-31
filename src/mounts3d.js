// Cuna del motor (parte del chasis) y soportes de goma. El motor descansa en una viga de chapa que cruza por debajo, de larguero a
// larguero, apernada con gomas (dos pernos por lado); de ella salen los dos soportes del motor, y la cola de la caja cuelga del travesaño 4 por el tercero.
// Forma de cada pieza: lámina 5 del catálogo del SK410; largos, a escala de esa lámina con la distancia entre largueros; lugar a lo largo:
// tres fotos de este furgón (±5 mm); alturas del lado derecho: tres fotos de este furgón, bajo el asiento del copiloto (±1 cm). Contorno y altura de la viga: fotos de un furgón gemelo por debajo (±1 cm). Para sacar el motor se suelta la cuna y todo
// baja junto (hojas 3-9 y 3-10).
import * as THREE from 'three';
import { LIFT } from './geom.js';
import { railAt, loft, smooth, plate, across, flank, fold } from './frame3d.js';
import { fillet } from './shift3d.js';

const CX = -0.385, XS = CX, YP = 0.324 + LIFT, HOLE = [CX + 0.040, CX - 0.040];                         // centro de la cuna, cara de arriba de sus puntas y pernos
// viga: [z, altura de la cara de arriba, medio ancho]; pasa plana bajo el cárter, a 2 o 3 mm, y sube en rampa a los dos lados; en la izquierda se sienta el soporte
const FLAT = 0.2325, BEAM = [[0.378, YP - 0.0001, 0.0740], [0.357, YP - 0.0012, 0.0720], [0.336, 0.3340, 0.0680], [0.307, 0.3118, 0.0620], [0.281, 0.2830, 0.0580], [0.255, 0.2575, 0.0555], [0.236, 0.2415, 0.0540], [0.214, 0.2340, 0.0530], [0.185, FLAT, 0.0530], [0.090, FLAT, 0.0530], [0, FLAT, 0.0530], [-0.110, FLAT, 0.0530], [-0.215, FLAT, 0.0530],
  [-0.248, 0.2326, 0.0540], [-0.262, 0.2347, 0.0550], [-0.275, 0.2400, 0.0565], [-0.290, 0.2500, 0.0585], [-0.313, 0.2681, 0.0610], [-0.336, 0.2866, 0.0640], [-0.350, 0.2985, 0.0665], [-0.362, 0.3150, 0.0695], [-0.372, 0.3330, 0.0720], [-0.380, 0.3415, 0.0735], [-0.388, YP - 0.0001, 0.0740]];
const DRAIN = [-0.3662, 0.1270, 0.0165];                                         // agujero de la cuna bajo el tapón de vaciado: [x, z, radio]
// asiento de cada soporte de goma en la cuna y su dirección hacia el brazo: el izquierdo va ladeado 39° y el derecho, 55°
const SEAT = { L: { c: [CX, 0.2681, -0.3130], n: [0, 0.773, 0.635] }, R: { c: [XS, 0.4280, 0.3210], n: [0, 0.574, -0.819] } }, MH = 0.046;     // el derecho, medido en tres fotos de este furgón (± 1 cm)

export const LEG = [CX + 0.0680, 0.3520, 0.2670];                                      // muesca de la pata del brazo derecho, donde se afirma la funda de la piola del embrague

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
    const side = q => ([z, y, w]) => [[-w - LP, -D], [-w - LP, -D + T], [-w, -D + T], [-w, -R], [-w + 0.3 * R, -0.3 * R], [-w + R, 0], [-w + R, -T], [-w + T, -R], [-w + T, -D]].map(([x, dy]) => [CX + q * x, y + dy, z]), W = 0.0530;
    // la viga se corta donde va el agujero del tapón: ahí la cara de arriba es una plancha aparte, a ras
    const a = [DRAIN[1] + 0.024, FLAT, W], b = [DRAIN[1] - 0.024, FLAT, W], up = BEAM.filter(p => p[0] > a[0]), dn = BEAM.filter(p => p[0] < b[0]);
    A('cuna', smooth(loft([...up, a].map(sec), 'a'), 0.55), 'steel', [0, 0, 0], { double: true }); A('cuna', smooth(loft([b, ...dn].map(sec), 'b'), 0.55), 'steel', [0, 0, 0], { double: true });
    for (const q of [1, -1]) A('cuna', smooth(loft([a, b].map(side(q)), false), 0.55), 'steel', [0, 0, 0], { double: true });
    A('cuna', plate([[CX - W + R, a[0]], [CX + W - R, a[0]], [CX + W - R, b[0]], [CX - W + R, b[0]]], FLAT - T, FLAT, [Array.from({ length: 36 }, (_, k) => [DRAIN[0] + DRAIN[2] * Math.cos(k / 18 * Math.PI), DRAIN[1] + DRAIN[2] * Math.sin(k / 18 * Math.PI)])]), 'steel');
    for (const z of [0.188, 0.055, 0.010, -0.035]) A('cuna', rbox(0.078, 0.0024, 0.013, 0.0011), 'steel', [CX, FLAT - 0.0002, z]);                      // nervios estampados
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
  // caja alta, abierta hacia afuera: por ahí asoma la tuerca de abajo del soporte. Dos agujeros en la cara de adelante (fotos de este furgón)
  { const C = [[0.3035, 0.4030], [0.3490, 0.4679], [0.3530, 0.4640], [0.3560, 0.3420], [0.3360, 0.3325], [0.3070, 0.3105], [0.3035, 0.3070]], w = 0.0335, t = 0.0030;
    for (const x of [XS + w, XS - w + t]) A('cuna', across(C, x, x - t), 'steel');
    A('cuna', across(fold([[0.3490, 0.4679], [0.3035, 0.4030], [0.3035, 0.3060]], t), XS + w, XS - w), 'steel');                                       // asiento ladeado y pared de adentro
    for (const y of [0.4070, 0.3735]) A('cuna', cylX(0.0040, 0.0010, 18), 'dark', [XS + w + 0.0002, y, 0.3225]); }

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

  // brazo izquierdo: canal que baja del costado del escape al soporte (fotos 3-12 a 3-14). Puntos de los dos brazos: [z, y] del furgón
  const HW = 0.0265, TS = 0.0034, skin = (part, line, x0, x1, t = TS) => A(part, across(fold(line, t), x0, x1), 'dark');
  const bolts = (P, D, n) => { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...n)); for (const [z, y] of P) for (const dx of D) { bolt('soportes_motor', [CX + dx, y, z], 0.0070, 0.0056).quaternion.copy(q); A('soportes_motor', cylY(0.0088, 0.0016, 18), 'bar', [CX + dx, y - n[1] * 0.0036, z - n[2] * 0.0036]).quaternion.copy(q); } };
  { const web = [[-0.0815, 0.3844], [-0.1316, 0.4158], [-0.1404, 0.3849], [-0.1847, 0.3556], [-0.2403, 0.3384], [-0.2814, 0.3388], [-0.3114, 0.3337], [-0.3125, 0.3307], [-0.2568, 0.2849], [-0.1655, 0.3007], [-0.1048, 0.3382]];
    for (const x of [CX + HW, CX - HW + TS]) A('soportes_motor', across(web, x, x - TS), 'dark');
    skin('soportes_motor', [[-0.0832, 0.3801], [-0.0897, 0.3608], [-0.1048, 0.3382], [-0.1655, 0.3007], [-0.2568, 0.2849]], CX + HW, CX - HW);                       // fondo del canal
    skin('soportes_motor', [[-0.2493, 0.2788], [-0.3149, 0.3327]], CX + 0.0310, CX - 0.0310, 0.0036);                                                 // plancha que se sienta en el soporte
    skin('soportes_motor', [[-0.0797, 0.3835], [-0.1418, 0.4213]], CX + 0.0290, CX - 0.0290, 0.0040);                                               // y la que va al block
    bolts([[-0.1365, 0.4070], [-0.0953, 0.3851]], [0.014, -0.014], [0, -0.764, -0.645]); }
  // brazo derecho: canal abierto hacia arriba, del costado de la admisión al soporte (lámina 5; alturas, de las fotos de este furgón). De la cara de adelante cuelga una
  // pata con una muesca abajo: ahí termina la funda de la piola del embrague
  { const XF = -0.3275, XR = XS - 0.0300, low = [[0.2600, 0.4222], [0.2530, 0.4300], [0.2485, 0.4560], [0.2400, 0.4720], [0.2070, 0.4870], [0.1650, 0.4790], [0.1350, 0.4600], [0.1108, 0.4488]], web = [[0.0650, 0.4896], [0.0660, 0.4977], [0.0810, 0.4977], [0.1100, 0.4990], [0.1500, 0.5070], [0.2000, 0.5135], [0.2600, 0.5140], [0.2880, 0.5160], [0.3130, 0.5195], [0.3190, 0.5165], [0.3185, 0.5060], [0.3085, 0.4913], ...low];
    A('soportes_motor', across(web, XF, XF - TS), 'dark'); A('soportes_motor', across(web.map(([z, y]) => [z, Math.min(y, 0.4977)]), XR + TS, XR), 'dark');
    skin('soportes_motor', low, XF, XR);
    skin('soportes_motor', [[0.3080, 0.4906], [0.2600, 0.4222]], XF + 0.0025, XR - 0.0025, 0.0036);
    for (const [y, z, l] of [[0.5110, 0.3120, 0.0150], [0.4900, 0.2330, 0.0170]]) A('soportes_motor', rbox(0.0006, 0.0060, l, 0.0002), 'plastic', [XF + 0.0002, y, z]);                        // calados de la cara de adelante
    skin('soportes_motor', [[0.1127, 0.4450], [0.0610, 0.4926]], XF + 0.0025, XR - 0.0025, 0.0040);
    bolts([[0.0762, 0.4850], [0.1012, 0.4618]], [0.021, -0.021], [0, 0.734, 0.679]);
    const X = LEG[0], z0 = LEG[2] - 0.0115, z1 = LEG[2] + 0.0115, leg = (P, a, b) => A('soportes_motor', flank(fold(P, -0.0028), a, b), 'dark');
    leg([[XF, 0.5010], [XF + 0.0004, 0.4920], [X, 0.4830], [X, LEG[1] + 0.0060]], z0, z1);                                                      // pata: arriba sale en un quiebre de la cara de adelante
    for (const q of [-1, 1]) leg([[X, LEG[1] + 0.0065], [X, LEG[1] - 0.0080]], q > 0 ? LEG[2] + 0.0046 : z0, q > 0 ? z1 : LEG[2] - 0.0046);                      // la muesca de abajo
    A('soportes_motor', flank([[X - 0.0004, 0.4760], [XF, 0.4760], [XF, 0.4560], [X - 0.0115, 0.4000], [X - 0.0070, LEG[1] - 0.0040], [X - 0.0004, LEG[1] - 0.0080]], z0, z0 + 0.0024), 'dark'); }   // orilla doblada hacia atrás

  // ════════ SOPORTE DE LA CAJA: colgador bajo el travesaño 4, goma y puente a la cola de la caja ════════
  // El colgador es una pletina atravesada: a la izquierda termina en una oreja con un perno hacia arriba y a la derecha dobla y sube hasta una escuadra (lámina 5 y
  // plano del bastidor). La goma va 86 mm a la derecha de la oreja: justo sobre el eje de la caja
  ctx.setLevel('tra+sus');
  { const S = (geo, kind, p, o) => A('soporte_caja', geo, kind, p, o), X = -1.0620, Z = 0.035, Y0 = 0.4215, H = 0.0340, YC = 0.3528, x0 = X - 0.0185, T = 0.0036, BX = -1.0395, x1 = BX + 0.0072;   // YC: eje de la caja a esa altura; BX: pernos al travesaño
    const L = [[-0.0660, 0.4667], [-0.0300, 0.4667], [-0.0240, 0.4640], [-0.0130, 0.4245], [-0.0070, Y0], [0.0980, Y0], [0.1035, 0.4240], [0.1072, 0.4300], [0.1072, 0.4720]], P = fillet(L, [0, 0.006, 0.006, 0.006, 0.006, 0.006, 0.004, 0.006, 0], 4);      // línea de arriba, de izquierda a derecha
    S(across(fold(P, -T), x1, x0), 'steel'); for (const x of [x0, x1 - 0.0026]) S(across(fold(P.filter(([z]) => z > -0.0280 && z < 0.1050), -T - 0.0060), x + 0.0026, x), 'steel', [0, 0, 0], { noAnchor: true });      // orillas dobladas hacia abajo
    bolt('soporte_caja', [BX, 0.4667 - T - 0.0044, -0.046], 0.0070, 0.0056); S(cylY(0.0090, 0.0016, 18), 'bar', [BX, 0.4667 - T - 0.0008, -0.046]);                       // el de la izquierda entra por abajo
    S(cylZ(0.0090, 0.0016, 18), 'bar', [BX, 0.4570, 0.1072 - 0.0008]); S(cylZ(0.0068, 0.0056, 6), 'chrome', [BX, 0.4570, 0.1072 - 0.0044]); S(cylZ(0.0040, 0.0180, 12), 'machined', [BX, 0.4570, 0.1120]);      // y el de la derecha, de lado
    mount('soporte_caja', { c: [X, Y0, Z], n: [0, 1, 0] }, H, 0.034, 0.070, 0.0145)(H + 0.0044, 0.0042);
    const U = fillet([[Z - 0.0545, YC - 0.0280], [Z - 0.0545, Y0 + H + 0.0042], [Z + 0.0545, Y0 + H + 0.0042], [Z + 0.0545, YC - 0.0280]], [0, 0.016, 0.016, 0], 5), I = fillet([[Z + 0.0503, YC - 0.0280], [Z + 0.0503, Y0 + H], [Z - 0.0503, Y0 + H], [Z - 0.0503, YC - 0.0280]], [0, 0.012, 0.012, 0], 5);
    S(across([...U, ...I], X + 0.0140, X - 0.0140), 'steel');                                                // puente: baja a los dos lados de la cola
    for (const s of [-1, 1]) for (const y of [YC + 0.0200, YC - 0.0140]) { S(cylZ(0.0090, 0.0150, 18), 'alu', [X, y, Z + s * 0.0428]); S(cylZ(0.0088, 0.0016, 18), 'bar', [X, y, Z + s * 0.0554]); S(cylZ(0.0068, 0.0054, 6), 'chrome', [X, y, Z + s * 0.0588]); }
  }
  ctx.setLevel('van');
}
