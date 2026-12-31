// Vista Suspensión y dirección: McPherson adelante (puntal con espiral, mangueta, bandeja, tirante y barra estabilizadora),
// la dirección (volante y columna, junta de goma, piñón y cremallera oblicua al lado del conductor, varilla, palanca central sobre el marco
// y barras detrás del eje) y el puente trasero sobre paquetes de resortes por debajo, con sus amortiguadores y topes. Puntos
// y medidas: dibujos del manual (hojas 16-2 a 16-19 y 17-2 a 17-15); el bastidor va en frame3d.js. Todo se mueve: las ruedas
// siguen el camino, la carrocería sube, cabecea y se inclina, y el volante gira la cadena completa.
import * as THREE from 'three';
import { WB, RW, TF, COLUMN, STRUT, LIFT } from './geom.js';
import { steeringWheel } from './steer3d.js';
import { slabOn, columnPlate } from './pedals3d.js';
import { buildFrame, railAt, loft, plate, flank, fold, smooth } from './frame3d.js';
import { hull } from './engine3d.js';
import { LOAD_Y } from './floor3d.js';
import { STEER, createSus, treadOf, TIRE, LOAD, VEH, ROADS, roadMarks, turnGeo, linkage as linkageAt, rackOf } from './sussim.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Yv = V(0, 1, 0), Zv = V(0, 0, 1), Xv = V(1, 0, 0);
const _m = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
// orienta una malla hecha a lo largo de +z (de 0 a 1) entre dos puntos del marco de su padre
function span(m, a, b, up = Yv, stretch = true) {
  _c.subVectors(b, a); const L = _c.length(); _c.divideScalar(L || 1);
  _a.crossVectors(up, _c); if (_a.lengthSq() < 1e-8) _a.crossVectors(Xv, _c); _a.normalize(); _b.crossVectors(_c, _a);
  _m.makeBasis(_a, _b, _c); m.quaternion.setFromRotationMatrix(_m); m.position.copy(a); if (stretch) m.scale.set(1, 1, L);
  return L;
}
const EX = { bastidor: [0, -0.22, 0], susp_del: [0, 0.14, 0], mangueta: [0, 0, 0], bandeja: [0, -0.1, 0], tirante: [0.14, -0.1, 0], estabilizadora: [0.26, -0.06, 0],
  direccion: [0.3, 0.02, 0], columna: [0.1, 0.2, 0], palanca_central: [0.2, -0.12, 0], barras_dir: [0, -0.14, 0], susp_tras: [-0.25, -0.12, 0], amort_tras: [-0.3, 0.06, 0], topes: [-0.25, 0.14, 0] };

export function buildSuspension(ctx, { wheels, BR, DR, ground }) {
  const { rbox, cylX, cylY, cylZ, tube, add, helix } = ctx;
  const root = ctx.world.root;
  ctx.setLevel('sus');
  const turned = (e, g) => (g ? new THREE.Vector3(...e).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion()).invert()).toArray() : e);      // el desplazamiento del despiece, en los ejes del grupo
  const A = (part, geo, kind, o = {}) => add(part, geo, kind, { ...o, ex: 'ex' in o ? o.ex : turned(EX[part], o.parent) });
  const D = (part, geo, kind, o = {}) => { const m = add(part, geo, kind, { ...o, ex: null }); m.userData.dyn = true; return m; };   // pieza que se mueve
  const unitZ = (geo) => geo.translate(0, 0, 0.5);
  const grp = (parent = root, p = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...p); parent.add(g); g.updateMatrixWorld(true); return g; };
  const SIM = createSus();
  const groups = { delantera: [], direccion: [], volante: [], trasera: [], rueda: [] };

  // formas de esta vista
  const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);     // perfil [radio, alto] girado en torno a y
  const ring = (ro, ri, w, seg = 26) => {                                    // anillo de ancho w a lo largo de z
    const sh = new THREE.Shape(); sh.absarc(0, 0, ro, 0, Math.PI * 2, false); const h = new THREE.Path(); h.absarc(0, 0, ri, 0, Math.PI * 2, true); sh.holes.push(h);
    return new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false, curveSegments: seg / 2 }).translate(0, 0, -w / 2);
  };
  const bellows = (r0, r1, n) => { const p = [[0.004, 0], [r0, 0]]; for (let k = 0; k < n; k++) p.push([r1, (k + 0.35) / n], [r1, (k + 0.65) / n], [r0, (k + 1) / n]); p.push([0.004, 1]); return lathe(p, 22).rotateX(Math.PI / 2); };   // fuelle de largo 1 a lo largo de z
  // espiral con las puntas cerradas y planas: n vueltas, largo L entre centros del alambre
  const coilGeo = (r, L, n, wire) => {
    const e = 0.75, rise = wire * 2.1, f = t => { const a = t * n, w = n - 2 * e; return a < e ? rise * a / e * 0.5 : a > n - e ? L - rise * (n - a) / e * 0.5 : rise * 0.5 + (L - rise) * (a - e) / w; };
    class H extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const a = t * n * Math.PI * 2; return o.set(Math.cos(a) * r, f(t), Math.sin(a) * r); } }
    return new THREE.TubeGeometry(new H(), Math.ceil(n * 30), wire / 2, 8, false);
  };
  const hexY = (r, h) => cylY(r, h, 6), rotAbout = (v, axis, a) => v.clone().applyAxisAngle(axis, a);

  // ════════ BASTIDOR (frame3d.js) ════════
  buildFrame((part, geo, kind, o) => A(part, geo, kind, o), { rbox, cylX, cylY, cylZ, tube });

  // ════════ ADELANTE: McPherson (manual secc. 16) ════════
  // El pivote va de la rótula de la bandeja al apoyo de arriba del puntal, bajo el asiento: avance 5,8° e inclinación 11,7°. El
  // puntal no va por esa línea: su eje pasa por el mismo apoyo, pero abajo entra en la mangueta más hacia el centro.
  const PT = { C: [0, RW, TF / 2], B: [-0.005, 0.220, 0.546], T: STRUT.T, S: STRUT.S, PI: [0.033, 0.2455 + LIFT, 0.148], TB: [0.500, 0.318 + LIFT, 0.195],
    L: [0.009, 0.232 + LIFT * 0.33, 0.416], bar: [0.145, 0.273 + LIFT, 0.280], tie: [STEER.K[0] - STEER.ra * Math.cos(STEER.alpha), STEER.y.tieOut, STEER.K[1] - STEER.ra * Math.sin(STEER.alpha)] };
  const ST = { lo: 0.1125, up: 0.0605, wire: 0.011, r: 0.0398, n: 7.2 };     // espiral: asiento de abajo (desde S) y de arriba (desde el apoyo), alambre, radio medio y vueltas
  const FR = {};
  root.updateMatrixWorld(true);
  for (const s of [-1, 1]) {
    const i = s < 0 ? 0 : 1, at = p => V(p[0], p[1], s * p[2]);
    const C0 = at(PT.C), B0 = at(PT.B), T = at(PT.T), S0 = at(PT.S), PI = at(PT.PI), TBk = at(PT.TB), H0 = at(PT.L), A0 = at(PT.tie);
    const d0 = T.clone().sub(B0).normalize(), ds = T.clone().sub(S0).normalize(), Lax = T.distanceTo(B0), s0 = S0.clone().sub(B0), hinge = TBk.clone().sub(PI).normalize();
    const cg = grp(root, B0.toArray());                                       // la mangueta y todo lo que va con ella (rueda, disco, caliper)
    const L = p => V(p[0] - B0.x, p[1] - B0.y, s * p[2] - B0.z);               // punto de reposo (con |z|) al marco de la mangueta
    // la rueda, el disco y el caliper pasan a colgar de la mangueta
    const wheelG = wheels[i === 0 ? 1 : 0].parent;                             // en van3d: [der., izq., tras. der., tras. izq.]
    const corner = BR.corners.f.find(c => c.s === s);
    for (const o of [wheelG, corner.rot, corner.cal]) cg.attach(o);
    // ——— mangueta de fundición: plato de la maza, brazo hacia adentro con el ojo de la rótula, abrazadera del puntal y brazo de la dirección ———
    const K = (geo, kind, p, o = {}) => A('mangueta', geo, kind, { parent: cg, p: p ? L(p).toArray() : undefined, ...o });
    K(cylZ(0.045, 0.010, 30), 'iron', [0, RW, 0.5705]);
    K(cylZ(0.0370, 0.030, 28), 'machined', [0, RW, 0.5905]);                    // maza, con sus rodamientos adentro
    { const pl = flank([[-0.0200, 0.3220], [0.0300, 0.3570], [0.0460, 0.3600], [0.0600, 0.3515], [0.0610, 0.3390], [0.0480, 0.3240], [0.0430, 0.3000], [0.0500, 0.2810], [0.0680, 0.2690], [0.0885, 0.2620], [0.0910, 0.2500], [0.0830, 0.2400], [0.0620, 0.2420], [0.0200, 0.2400], [-0.0100, 0.2460]], 0.5525, 0.5735); pl.scale(1, 1, s); pl.translate(-B0.x, -B0.y, -B0.z); K(pl, 'iron', null, { double: true }); }   // orejas del caliper
    K(loft([[0.562, 0.026, 0.262, 0.302], [0.548, 0.028, 0.256, 0.292], [0.530, 0.030, 0.254, 0.284], [0.512, 0.031, 0.254, 0.292], [0.500, 0.030, 0.255, 0.302]].map(([z, w, lo, hi]) => {
      const x = -0.004 - (0.562 - z) * 0.12, c = 0.007; return (s > 0 ? q => q : q => q.reverse())([[x - w, lo + c], [x - w, hi - c], [x - w + c, hi], [x + w - c, hi], [x + w, hi - c], [x + w, lo + c], [x + w - c, lo], [x - w + c, lo]]).map(([a, b]) => L([a, b, z]).toArray()); })), 'iron', null, { double: true });
    K(cylY(0.0185, 0.022, 20), 'iron', [B0.x, 0.2515, PT.B[2]]);              // ojo donde entra el perno de la rótula
    K(hexY(0.0115, 0.010), 'steel', [B0.x, 0.2875, PT.B[2]]);                  // tuerca almenada
    { // brazo de la dirección: sale hacia atrás y adentro; el terminal entra por abajo
      const e = PT.tie, y = 0.2585, w = [[-0.018, 0.507, 0.052, 0.006], [-0.046, 0.506, 0.044, 0.006], [-0.078, 0.513, 0.032, 0.003], [-0.104, 0.5195, 0.024, 0], [e[0], e[2], 0.022, 0]];   // pasa sobre los pernos del tirante
      K(loft(w.map(([x, z, b, d]) => [[z - b / 2, y - 0.0075], [z - b / 2, y + 0.0075], [z + b / 2, y + 0.0075], [z + b / 2, y - 0.0075]].map(([zz, yy]) => L([x, yy + d, zz]).toArray()))), 'iron', null, { double: true });
      K(cylY(0.0145, 0.018, 18), 'iron', [e[0], y, e[2]]); K(hexY(0.0095, 0.009), 'steel', [e[0], y + 0.0135, e[2]]); }
    // ——— puntal: el tubo va metido en la abrazadera de la mangueta y se mueve con la rueda ———
    const tubeG = grp(cg, s0.toArray()); tubeG.quaternion.setFromUnitVectors(Yv, ds);
    const TB = (geo, kind, t, o = {}) => A('susp_del', geo, kind, { parent: tubeG, p: [0, t, 0], ...o });
    A('mangueta', cylY(0.0305, 0.048, 24), 'iron', { parent: tubeG, p: [0, 0.007, 0] });                                                          // abrazadera
    A('mangueta', rbox(0.046, 0.034, 0.024, 0.004), 'iron', { parent: tubeG, p: [0, 0.000, -s * 0.030] });                                            // sus orejas, partidas
    A('mangueta', cylX(0.0052, 0.070, 10), 'chrome', { parent: tubeG, p: [0, 0.000, -s * 0.0295] }); A('mangueta', cylX(0.0095, 0.008, 6), 'steel', { parent: tubeG, p: [0.029, 0.000, -s * 0.0295] });
    A('mangueta', cylX(0.0095, 0.009, 6), 'steel', { parent: tubeG, p: [-0.0295, 0.000, -s * 0.0295] });
    TB(rbox(0.026, 0.030, 0.004, 0.0015), 'steel', 0.042, { p: [0.026, 0.040, 0] }); TB(cylZ(0.0075, 0.008, 6), 'chrome', 0, { p: [0.029, 0.036, s * 0.005] });   // lengüeta con el perno que lo ubica
    TB(cylY(0.0225, 0.284, 26), 'dark', 0.1230, { cut: 'xray' });              // cuerpo del amortiguador
    TB(cylY(0.0238, 0.011, 26), 'steel', 0.2605);                              // tuerca del sello
    TB(lathe([[0.0228, 0.128], [0.0295, 0.119], [0.0335, 0.1075], [0.0465, 0.1045], [0.0492, 0.110], [0.0470, 0.1115], [0.0350, 0.1080]], 30), 'steel', 0, { double: true });   // platillo de abajo del espiral
    TB(cylY(0.0195, 0.150, 18), 'oil', 0.075, { op: 0.75 });                   // aceite (se ve en corte)
    // soporte del flexible del freno: dos orejas soldadas al tubo, hacia adentro, y una cara con una ranura abierta hacia atrás, donde entra el terminal y lo traba el anillo E (hoja 16-8)
    for (const y of [0.0690, 0.0990]) TB(rbox(0.0400, 0.0028, 0.0330, 0.001), 'steel', 0, { p: [-0.0170, y, -s * 0.0365] });
    TB(flank([[0.0030, 0.0676], [0.0030, 0.1004], [-0.0370, 0.1004], [-0.0370, 0.0898], [-0.0260, 0.0898], [-0.0219, 0.0881], [-0.0202, 0.0840], [-0.0219, 0.0799], [-0.0260, 0.0782], [-0.0370, 0.0782], [-0.0370, 0.0676]], -s * 0.0530, -s * 0.0502), 'steel', 0);
    // ——— apoyo de arriba: chapa con tres pernos bajo la torre, cono de goma y copa con la tuerca del vástago (la pieza redonda que se ve bajo el asiento) ———
    const mount = grp(root, T.toArray()); mount.quaternion.setFromUnitVectors(Yv, ds);
    const MT = (geo, kind, o = {}) => A('susp_del', geo, kind, { parent: mount, ...o });
    { const lobe = t => 0.0625 + 0.0110 * Math.cos(3 * (t - Math.PI / 2)), Q = [[0.0465, 0.010], [0.0510, 0.0010], [0, -0.0034], [0, -0.0064], [0.0495, -0.0026], [0.0445, 0.006], [0.0465, 0.010]];      // la chapa es un triángulo redondeado, con un perno en cada punta
      MT(smooth(loft(Q.map(([r, y]) => Array.from({ length: 54 }, (_, k) => { const t = k / 54 * Math.PI * 2, R = r || lobe(t); return [R * Math.cos(t), y, s * R * Math.sin(t)]; })), false), 0.6), 'steel', { double: true }); }
    // medidas del apoyo, en las fotos de este furgón bajo el asiento del copiloto (± 3 mm): cono Ø94 en la chapa y Ø80 arriba; plato Ø77 a 23 mm de la chapa, con dos cantos rectos; agujero Ø39
    MT(lathe([[0.0178, -0.012], [0.0300, -0.012], [0.0470, -0.004], [0.0475, 0.0060], [0.0468, 0.0120], [0.0452, 0.0190], [0.0428, 0.0260], [0.0396, 0.0315], [0.0350, 0.0342], [0.0204, 0.0342], [0.0192, 0.0300], [0.0190, 0.0160], [0.0150, 0.0135], [0.0126, 0.0135]], 44), 'gomaP', { double: true });
    { const O = [[0.0196, 0.0290], [0.0198, 0.0352], [0.0208, 0.0382], [0.0224, 0.0394], [0.0240, 0.0390], [0.0256, 0.0374], [0, 0.0368], [0, 0.0352], [0.0258, 0.0356], [0.0210, 0.0340], [0.0196, 0.0290]], a0 = 0.32;                      // plato: tope de rebote (lámina 59)
      MT(smooth(loft(O.map(([r, y]) => Array.from({ length: 60 }, (_, k) => { const t = k / 60 * Math.PI * 2, c = Math.abs(Math.cos(t - a0)), R = r || Math.min(0.0385, 0.0345 / Math.max(0.02, c)); return [R * Math.cos(t), y, s * R * Math.sin(t)]; })), false), 0.6), 'platoZ', { double: true }); }
    for (const [x, z] of [[-0.055, -0.0285], [0.051, -0.0325], [-0.006, 0.0555]]) { MT(cylY(0.004, 0.030, 12), 'machined', { p: [x, 0.0105, s * z] }); MT(cylY(0.0098, 0.0016, 26), 'plated', { p: [x, 0.0150, s * z] }); MT(hexY(0.0080, 0.0066), 'plated', { p: [x, 0.0190, s * z] }); }   // las tres tuercas, con su golilla
    // tapa de goma (41724-85000). En este furgón falta la del lado del copiloto; la del conductor no se ha visto
    if (s < 0) MT(lathe([[0.0002, 0.0399], [0.0180, 0.0399], [0.0290, 0.0398], [0.0360, 0.0392], [0.0393, 0.0372], [0.0405, 0.0325], [0.0411, 0.0265], [0.0411, 0.0240], [0.0398, 0.0232]], 44), 'tapaN', { double: true });
    // vástago, tuerca, tope de goma, platillo de arriba y guardapolvo: siguen la inclinación del puntal
    const top = grp(root, T.toArray());
    const TP = (geo, kind, y = 0, o = {}) => A('susp_del', geo, kind, { parent: top, p: [0, y, 0], ...o });
    TP(cylY(0.0100, 0.0230, 18), 'machined', 0.0010); TP(cylY(0.0122, 0.0022, 26), 'plated', 0.0142); TP(hexY(0.0094, 0.0070), 'plated', 0.0186); TP(cylY(0.0058, 0.0220, 16), 'plated', 0.0195);                                                      // tuerca del vástago, al fondo del agujero
    TP(lathe([[0.0105, -0.0125], [0.0300, -0.0130], [0.0335, -0.0175], [0.0345, -0.0500], [0.0450, -0.0530], [0.0485, -0.0560], [0.0485, -0.0640]], 32), 'steel', 0, { double: true });   // platillo de arriba del espiral
    const stopF = D('susp_del', lathe([[0.0105, -0.014], [0.0215, -0.014], [0.0215, -0.033], [0.0180, -0.0365], [0.0215, -0.040], [0.0205, -0.054], [0.0150, -0.0575], [0.0105, -0.0575]], 24), 'rubber', { parent: top, double: true });   // tope de goma
    TP(lathe([[0.0340, -0.0490], [0.0322, -0.0600], [0.0312, -0.1640]], 26), 'plastic', 0, { double: true, cut: 'xray' });   // guardapolvo
    const rod = D('susp_del', cylY(0.0100, 0.31, 14).translate(0, -0.165, 0), 'chrome', { parent: top });
    D('susp_del', cylY(0.0190, 0.014, 18), 'machined', { parent: top, p: [0, -0.315, 0] });   // pistón con sus válvulas (en corte)
    const coilL = T.distanceTo(S0) - ST.lo - ST.up, coil = D('susp_del', coilGeo(ST.r, coilL, ST.n, ST.wire), 'spring', {});
    // ——— bandeja de chapa: gira en su buje y en los bujes del tirante, que va apernado a ella (los dos se mueven como una pieza) ———
    const armG = ctx.group('bandeja', root, PI.toArray(), EX.bandeja), rise = z => LIFT * (PT.B[2] - z) / (PT.B[2] - PT.PI[2]);      // rise: cuánto sube cada punto de la bandeja respecto del dibujo del manual; adentro va con el bastidor y afuera, con la rueda
    const Q = (part, geo, kind, p, o = {}) => A(part, geo, kind, { parent: armG, ex: null, p: p ? [p[0] - PI.x, p[1] - PI.y, s * p[2] - PI.z] : undefined, ...o });
    { const sec = [[0.166, 0.013, 0.053, 0.2345, 0.2615], [0.200, 0.007, 0.052, 0.2285, 0.2620], [0.260, -0.004, 0.051, 0.2215, 0.2570], [0.330, -0.018, 0.050, 0.2140, 0.2475], [0.400, -0.033, 0.048, 0.2070, 0.2370], [0.460, -0.046, 0.044, 0.2010, 0.2295], [0.500, -0.044, 0.038, 0.1985, 0.2275], [0.522, -0.034, 0.028, 0.2000, 0.2275]], t = 0.0035;
      const G = loft(sec.map(([z, a, b, lo, hi]) => { const P = [[a, lo], [a, hi - 0.006], [a + 0.006, hi], [b - 0.006, hi], [b, hi - 0.006], [b, lo], [b - t, lo], [b - t, hi - 0.007], [b - 0.007, hi - t], [a + 0.007, hi - t], [a + t, hi - 0.007], [a + t, lo]]; return (s > 0 ? P : P.reverse()).map(([x, y]) => [x - PI.x, y + rise(z) - PI.y, s * z - PI.z]); }));
      A('bandeja', G, 'steel', { parent: armG, ex: null, double: true }); }
    Q('bandeja', cylX(0.0185, 0.046, 24), 'steel', PT.PI); Q('bandeja', cylX(0.0136, 0.053, 20), 'rubber', PT.PI);
    A('bandeja', cylX(0.0052, 0.100, 10), 'chrome', { p: [PI.x + 0.0005, PI.y, PI.z] }); for (const x of [0.0495, -0.0435]) A('bandeja', cylX(0.0088, 0.007, 6), 'chrome', { p: [PI.x + x, PI.y, PI.z] });
    Q('bandeja', lathe([[0.004, -0.0205], [0.0180, -0.0195], [0.0225, -0.0120], [0.0232, 0.0060], [0.0190, 0.0120], [0.0120, 0.0130]], 26), 'iron', PT.B);      // caja de la rótula
    Q('bandeja', lathe([[0.0225, 0.0100], [0.0235, 0.0140], [0.0170, 0.0200], [0.0105, 0.0215]], 22), 'rubber', PT.B);                                        // guardapolvo
    Q('bandeja', cylY(0.0095, 0.050, 14), 'machined', [PT.B[0], 0.243, PT.B[2]]);                                                                             // perno de la rótula
    for (const p of [[0.021, 0.465], [-0.040, 0.489]]) Q('bandeja', rbox(0.030, 0.006, 0.030, 0.002), 'steel', [p[0], 0.2245 + rise(p[1]), p[1]]);                                  // refuerzo bajo los pernos
    // tirante: punta de atrás aplastada con dos pernos sobre la bandeja; adelante, bujes de goma y platillos a cada lado del soporte
    { const b1 = [0.021, 0.465], b2 = [-0.040, 0.489], y = 0.2335 + rise(0.477), dir = V(b1[0] - b2[0], 0, b1[1] - b2[1]).normalize(), yaw = -Math.atan2(dir.z * s, dir.x);
      Q('tirante', rbox(0.100, 0.008, 0.030, 0.003), 'steel', [(b1[0] + b2[0]) / 2 + 0.006, y, (b1[1] + b2[1]) / 2 - 0.002], { r: [0, yaw, 0] });
      for (const p of [b1, b2]) { Q('tirante', hexY(0.0095, 0.005), 'chrome', [p[0], y + 0.0065, p[1]]); Q('tirante', cylY(0.005, 0.032, 10), 'chrome', [p[0], y - 0.008, p[1]]); Q('tirante', hexY(0.0095, 0.009), 'chrome', [p[0], y - 0.0165, p[1]]); }
      const a0 = V(0.050, y + 0.001, s * 0.4545), e = TBk.clone().sub(a0).normalize(), a1 = a0.clone().lerp(TBk, 0.12), P = q => q.clone().sub(PI).toArray();
      A('tirante', tube([P(V(0.012, y, s * 0.470)), P(a0), P(a1), P(TBk.clone().addScaledVector(e, -0.045)), P(TBk.clone().addScaledVector(e, 0.045))], 0.009, false, 48), 'steel', { parent: armG, ex: null });
      const bush = grp(root, TBk.toArray()); bush.quaternion.setFromUnitVectors(Zv, e);
      for (const q of [-1, 1]) { A('tirante', lathe([[0.009, 0.003], [0.0205, 0.003], [0.0225, 0.010], [0.0195, 0.019], [0.009, 0.019]], 22).rotateX(Math.PI / 2 * q), 'rubber', { parent: bush }); A('tirante', lathe([[0.0085, 0.0205], [0.0190, 0.0205], [0.0235, 0.0160], [0.0245, 0.0165], [0.0195, 0.0225], [0.0085, 0.0225]], 22).rotateX(Math.PI / 2 * q), 'steel', { parent: bush, double: true }); }
      A('tirante', cylZ(0.0125, 0.011, 6), 'steel', { parent: bush, p: [0, 0, 0.029] }); }
    // ——— barra estabilizadora: su punta va a la bandeja con un perno largo, bujes y golillas ———
    const armB = grp(root, at(PT.bar).toArray()), E0 = V(PT.L[0] - PT.bar[0], PT.L[1] + 0.0315 - PT.bar[1], s * (PT.L[2] - PT.bar[2]));
    A('estabilizadora', tube([[0, 0, -s * 0.030], [0, 0, 0], [-0.020, -0.001, s * 0.020], [E0.x * 0.55, E0.y * 0.5, E0.z * 0.56], [E0.x + 0.009, E0.y, E0.z - s * 0.009]], 0.007, false, 30), 'bar', { parent: armB, ex: null });
    A('estabilizadora', cylY(0.0150, 0.007, 20), 'bar', { parent: armB, p: E0.toArray(), ex: null });
    const link = grp(root);
    for (const [y, r, h, k] of [[0.0505, 0.0085, 0.006, 'chrome'], [0.0465, 0.0145, 0.002, 'steel'], [0.0405, 0.0130, 0.010, 'rubber'], [0.0165, 0.0140, 0.022, 'rubber'], [0.0045, 0.0145, 0.002, 'steel'], [0.0215, 0.0042, 0.062, 'chrome'], [-0.0075, 0.0085, 0.008, 'chrome']]) A('estabilizadora', cylY(r, h, k === 'chrome' && r > 0.005 ? 6 : 18), k, { parent: link, p: [0, y, 0], ex: null });
    FR[s] = { s, i, C0, B0, T, PI, d0, ds, s0, sB: s0.dot(ds), sQ: s0.lengthSq(), hinge, Lax, cg, tubeG, top, mount, rod, coil, coilL, armG, H0, A0, armB, E0, link, stop: stopF, wheelG, corner };
    groups.delantera.push(cg, top, mount, armG);
  }
  groups.rueda = [FR[-1].wheelG];
  // parte recta de la barra estabilizadora, en dos bujes bajo el marco
  A('estabilizadora', cylZ(0.007, 0.504, 14), 'bar', { p: [PT.bar[0], PT.bar[1], 0] });
  for (const s of [1, -1]) {
    A('estabilizadora', cylZ(0.0135, 0.030, 18), 'rubber', { p: [PT.bar[0], PT.bar[1], s * 0.222] });
    A('estabilizadora', flank(fold([[-0.030, 0.0160], [-0.0155, 0.0160], [-0.0155, -0.004], [-0.0095, -0.0125], [0.0095, -0.0125], [0.0155, -0.004], [0.0155, 0.0160], [0.030, 0.0160]], -0.0025), -0.013, 0.013), 'steel', { p: [PT.bar[0], PT.bar[1], s * 0.222], double: true });
    for (const dx of [-0.023, 0.023]) A('estabilizadora', hexY(0.0065, 0.005), 'chrome', { p: [PT.bar[0] + dx, PT.bar[1] + 0.0110, s * 0.222] });
  }

  // ════════ DIRECCIÓN (manual secc. 17; el dibujo es de volante a la derecha y aquí va al revés) ════════
  const SY = STEER.y, P3 = (p, y) => V(p[0], y, p[1]);
  // volante: inclinado 34° hacia el conductor
  const WC = V(...COLUMN.c), WN = V(...COLUMN.n);
  const wheelSG = grp(root, WC.toArray());
  { const yl = V(1, 0, 0).addScaledVector(WN, -WN.x).normalize(), xl = yl.clone().cross(WN); wheelSG.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xl, yl, WN)); }   // y del volante: hacia el parabrisas
  const wsp = grp(wheelSG);
  steeringWheel(ctx, A, wsp);                                              // aro, barra, bocina y la marca de «recto»: en steer3d.js
  groups.volante.push(wheelSG);
  // caja de dirección: aluminio, oblicua, con el piñón cerca de la punta de afuera; se aperna bajo el travesaño delantero y el larguero
  const Ei = P3(STEER.Ein, SY.rackIn), out3 = V(-STEER.dir[0], (SY.rackOut - SY.rackIn) / 0.42, -STEER.dir[1]).normalize(), side3 = V(-STEER.dir[1], 0, STEER.dir[0]).normalize();   // hacia afuera por la cremallera, y de lado (positivo: adelante)
  if (side3.x < 0) side3.negate();
  const up3 = side3.clone().cross(out3).normalize(); if (up3.y < 0) up3.negate();
  const rk = (q, a = 0, h = 0) => Ei.clone().addScaledVector(out3, q).addScaledVector(side3, a).addScaledVector(up3, h);
  const gearQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side3.clone().cross(up3).dot(out3) > 0 ? side3 : side3.clone().negate(), up3, out3));   // z: por la cremallera, hacia afuera; y: arriba
  const gear = grp(root, Ei.toArray()); gear.quaternion.copy(gearQ); gear.updateMatrixWorld(true);
  const sg = side3.clone().cross(up3).dot(out3) > 0 ? 1 : -1;               // en el marco de la caja, x = sg · lado
  const GR = (geo, kind, a, h, q, o = {}) => A('direccion', geo, kind, { parent: gear, p: [sg * a, h, q], ...o });
  const RP = { q: 0.2835, a: -0.0155, in: 0.164, out: 0.325, tip: 0.431, fork: 0.052 };
  GR(cylZ(0.0220, RP.out - RP.in, 28), 'alu', 0, 0, (RP.in + RP.out) / 2, { cut: 'xray' });
  for (const q of [RP.in + 0.007, RP.out - 0.007]) GR(cylZ(0.0250, 0.014, 28), 'alu', 0, 0, q, { cut: 'xray' });
  GR(cylY(0.0210, 0.068, 26), 'alu', RP.a, 0.0085, RP.q, { cut: 'xray' });                                 // torre del piñón
  GR(cylY(0.0225, 0.007, 26), 'alu', RP.a, 0.0445, RP.q, { cut: 'xray' }); GR(cylY(0.0110, 0.005, 18), 'rubber', RP.a, 0.0500, RP.q); GR(cylY(0.0065, 0.038, 14), 'machined', RP.a, 0.057, RP.q);
  GR(cylX(0.0195, 0.026, 24), 'alu', 0.028, 0.0, RP.q, { cut: 'xray' }); GR(cylX(0.0120, 0.010, 6), 'steel', 0.046, 0.0, RP.q);     // tapón del resorte que aprieta la cremallera
  for (const [q, a, w] of [[0.318, 0.0434, 1], [0.1735, -0.0311, -1]]) {                                        // orejas en diagonal y sus pernos
    GR(rbox(Math.abs(a) + 0.010, 0.013, 0.030, 0.004), 'alu', a / 2, 0.0185, q); GR(cylY(0.0150, 0.022, 22), 'alu', a, 0.0190, q);
    GR(cylY(0.0100, 0.002, 18), 'steel', a, 0.0070, q); GR(hexY(0.0085, 0.008), 'chrome', a, 0.0022, q);
  }
  for (const h of [0.0125, -0.0125]) GR(rbox(0.004, 0.006, 0.118, 0.001), 'alu', 0.0205, h, 0.226);          // nervios
  GR(bellows(0.0205, 0.0272, 9).scale(1, 1, RP.tip - RP.out), 'rubber', 0, 0, RP.out); GR(cylZ(0.0180, 0.004, 20), 'rubber', 0, 0, RP.tip - 0.001);   // fuelle de afuera, cerrado
  for (const q of [RP.in - 0.004, RP.out + 0.004]) GR(cylZ(0.0265, 0.004, 26), 'chrome', 0, 0, q);            // abrazaderas de los fuelles
  // cremallera con sus dientes, horquilla y piñón
  const rackG = grp(root, [0, 0, 0]), rackL = grp(rackG, Ei.toArray()); rackL.quaternion.copy(gearQ);
  const RK = (geo, kind, a, h, q, o = {}) => A('direccion', geo, kind, { parent: rackL, p: [sg * a, h, q], ex: null, ...o });
  RK(cylZ(0.0110, 0.300, 16), 'machined', 0, 0, 0.202);
  for (let k = -11; k <= 10; k++) RK(rbox(0.004, 0.017, 0.0032, 0.0005), 'machined', -0.0108, 0, RP.q + k * 0.0067);
  for (const h of [0.0165, -0.0165]) RK(plate([[-0.017, 0.050], [-0.017, 0.004], [-0.013, -0.009], [0, -0.0155], [0.013, -0.009], [0.017, 0.004], [0.017, 0.050]], h - 0.0025, h + 0.0025), 'steel', 0, 0, 0);
  RK(rbox(0.034, 0.038, 0.006, 0.002), 'steel', 0, 0, 0.050); RK(cylZ(0.0135, 0.010, 6), 'steel', 0, 0, 0.058);
  RK(cylY(0.0055, 0.050, 12), 'chrome', 0, 0, 0); for (const h of [0.0235, -0.0235]) RK(hexY(0.0095, 0.008), 'chrome', 0, h, 0);
  const pinH = grp(gear, [sg * RP.a, 0, RP.q]), pinion = grp(pinH);
  A('direccion', cylY(0.0052, 0.030, 14), 'machined', { parent: pinion, ex: null });
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; A('direccion', rbox(0.0030, 0.024, 0.0032, 0.0006), 'machined', { parent: pinion, p: [Math.cos(a) * 0.0060, 0, Math.sin(a) * 0.0060], r: [0, -a, 0], ex: null }); }
  const rboot = D('direccion', bellows(0.0205, 0.0310, 8), 'rubber', {});           // fuelle de adentro: se estira y se junta con la cremallera
  // columna: va perpendicular al volante hasta la cruceta de arriba; de ahí un eje baja casi vertical entre los pedales, cruza
  // el piso por un fuelle (fotos) y una junta de goma lo une al piñón (lámina 68 del catálogo; manual, hojas 17-4 y 17-19)
  const CP = L => WC.clone().addScaledVector(WN, -L), U1 = CP(0.4520), U2 = gear.localToWorld(V(sg * RP.a, 0.0926, RP.q)), dS = U1.clone().sub(U2).normalize(), gUp = V(0, 1, 0).applyQuaternion(gearQ);
  const along = (a, b, r, k, seg = 18) => { const m = A('columna', cylY(r, a.distanceTo(b), seg), k, { p: a.clone().add(b).multiplyScalar(0.5).toArray() }); m.quaternion.setFromUnitVectors(Yv, b.clone().sub(a).normalize()); return m; };
  along(CP(0.0560), CP(0.4120), 0.018, 'dark', 22); along(CP(0.0700), CP(0.1300), 0.030, 'plastic', 22); along(CP(0.3820), CP(0.3990), 0.0205, 'steel', 22); along(CP(0.4120), CP(0.4350), 0.0085, 'machined');
  { // soportes: dos abrazaderas de chapa que toman el tubo contra la plancha del soporte de los pedales, con dos pernos cada una (hojas 17-4 y 17-19)
    const pl = columnPlate(), F = V(...pl.n), G = 0.0215, arc = Array.from({ length: 15 }, (_, k) => { const t = k / 14 * Math.PI; return [-0.0186 * Math.cos(t), -0.0186 * Math.sin(t)]; });
    for (const [L, w, h] of [[0.2970, 0.0405, 0.026], [0.3860, 0.0285, 0.022]]) {
      A('columna', slabOn(fold([[-w - 0.0110, G - 0.0003], [-0.0200, G - 0.0003], [-0.0186, 0.0060], ...arc, [0.0186, 0.0060], [0.0200, G - 0.0003], [w + 0.0110, G - 0.0003]], -0.0028), [], h, CP(L + h / 2).toArray(), [0, 0, 1], pl.n), 'steel', { double: true });
      for (const q of [-1, 1]) { const at = d => CP(L).addScaledVector(F, G - 0.0031 - d).add(V(0, 0, q * w)).toArray(), Q = new THREE.Quaternion().setFromUnitVectors(Yv, F);
        A('columna', cylY(0.0092, 0.0016, 20), 'bar', { p: at(0.0008) }).quaternion.copy(Q); A('columna', cylY(0.0066, 0.0055, 6), 'chrome', { p: at(0.0044) }).quaternion.copy(Q); } } }
  const joint = (c, up, down, side) => {                                      // cruceta: dos horquillas a 90° con su abrazadera, y la cruz
    for (const [d, q] of [[up, side], [down, side.clone().cross(up).normalize()]]) {
      const x = q.clone().addScaledVector(d, -q.dot(d)).normalize(), z = x.clone().cross(d), g = grp(root, c.toArray()); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, d, z));
      for (const e of [-1, 1]) A('columna', rbox(0.0055, 0.028, 0.017, 0.002), 'steel', { parent: g, p: [e * 0.0125, 0.008, 0] });
      A('columna', cylY(0.0135, 0.018, 18), 'steel', { parent: g, p: [0, 0.028, 0] }); A('columna', cylX(0.0042, 0.034, 10), 'chrome', { parent: g, p: [0, 0.029, 0.009] }); A('columna', cylX(0.0048, 0.030, 10), 'machined', { parent: g });
    }
  };
  joint(U1, WN, dS.clone().negate(), Zv.clone());
  along(U2.clone().addScaledVector(dS, 0.012), U1.clone().addScaledVector(dS, -0.030), 0.0085, 'steel');
  { // junta de goma (68.17 a 68.25): un disco grueso entre dos bridas ovaladas puestas a 90°; cada una lo toma con dos pernos. La de abajo aprieta la estría del piñón
    const R = 0.0340, B = 0.0228, oval = (a, r = 0.0092) => hull(a ? [[0, 0, 0.0150], [B, 0, r], [-B, 0, r]] : [[0, 0, 0.0150], [0, B, r], [0, -B, r]]), circ = (x, z, r, n = 18) => Array.from({ length: n }, (_, k) => [x + r * Math.cos(k / n * 2 * Math.PI), z + r * Math.sin(k / n * 2 * Math.PI)]);
    const lo = grp(root, U2.toArray()), hi = grp(root, U2.toArray()); lo.quaternion.setFromUnitVectors(Yv, gUp); hi.quaternion.setFromUnitVectors(Yv, dS); const J = (g, geo, kind, p = [0, 0, 0]) => A('columna', geo, kind, { parent: g, p });
    J(lo, plate(circ(0, 0, R, 48), -0.0045, 0.0045, [circ(0, 0, 0.0085).reverse()]), 'rubber'); J(lo, new THREE.TorusGeometry(R - 0.0008, 0.0045, 10, 48).rotateX(Math.PI / 2), 'rubber');                    // 9 mm de grueso, como sus separadores (68.18)
    for (const [g, s, a] of [[lo, -1, 0], [hi, 1, 1]]) { J(g, plate(oval(a, 0.0102), s > 0 ? 0.0047 : -0.0059, s > 0 ? 0.0059 : -0.0047), 'bar'); J(g, plate(oval(a), s > 0 ? 0.0061 : -0.0095, s > 0 ? 0.0095 : -0.0061), 'steel');
      for (const q of [1, -1]) { const x = a ? q * B : 0, z = a ? 0 : q * B; J(g, cylY(0.0066, 0.0052, 6), 'chrome', [x, s * 0.0121, z]); J(g, cylY(0.0040, 0.0250, 12), 'machined', [x, 0, z]); J(g, cylY(0.0066, 0.0056, 6), 'chrome', [x, -s * 0.0075, z]); } }
    J(lo, cylY(0.0128, 0.0210, 22), 'steel', [0, -0.0198, 0]); J(lo, rbox(0.0130, 0.0170, 0.0150, 0.002), 'steel', [0.0150, -0.0215, 0]); J(lo, cylZ(0.0042, 0.0300, 12), 'machined', [0.0160, -0.0215, 0.0020]); J(lo, cylZ(0.0074, 0.0056, 6), 'chrome', [0.0160, -0.0215, 0.0185]); J(lo, cylZ(0.0086, 0.0014, 18), 'bar', [0.0160, -0.0215, 0.0148]); }
  { const k = (0.484 - U2.y) / dS.y, c = U2.clone().addScaledVector(dS, k), m = A('columna', lathe([[0.0500, -0.026], [0.0500, -0.022], [0.0400, -0.018], [0.0345, -0.004], [0.0210, 0.000], [0.0190, 0.014], [0.0110, 0.019], [0.0100, 0.028]], 24), 'rubber', { p: c.toArray(), double: true }); }

  // ——— varilla de arrastre, palanca central sobre el marco y barras ———
  const F0 = P3(STEER.F0, SY.drag), T0 = P3(STEER.T0, SY.tieIn), PV = P3(STEER.PV, SY.lever);
  const dragG = ctx.group('palanca_central', root, Ei.toArray(), EX.palanca_central);
  { const Ld = Ei.distanceTo(F0), DG = (geo, kind, p, o = {}) => A('palanca_central', geo, kind, { parent: dragG, p, ex: null, ...o });
    DG(cylZ(0.0095, Ld - 0.034, 16), 'bar', [0, 0, Ld / 2 - 0.001]); DG(ring(0.0160, 0.006, 0.024).rotateX(Math.PI / 2), 'iron', [0, 0, 0]); DG(cylY(0.0110, 0.027, 18), 'rubber', [0, 0, 0]);
    DG(lathe([[0.004, -0.012], [0.0165, -0.012], [0.0195, -0.007], [0.0195, 0.008], [0.0150, 0.0115], [0.004, 0.0125]], 26), 'iron', [0, 0, Ld]); DG(lathe([[0.0175, -0.0115], [0.0185, -0.015], [0.0115, -0.0195]], 22), 'rubber', [0, 0, Ld], { double: true }); }
  const lever = ctx.group('palanca_central', root, PV.toArray(), EX.palanca_central);
  { const LV = (geo, kind, p, o = {}) => A('palanca_central', geo, kind, { parent: lever, p, ex: null, ...o }), f = F0.clone().sub(PV), t = T0.clone().sub(PV), fa = Math.atan2(f.z, f.x), fl = Math.hypot(f.x, f.z);
    LV(cylY(0.0235, 0.046, 28), 'iron', [0, 0.0175, 0]); LV(cylY(0.0150, 0.008, 22), 'steel', [0, 0.0430, 0]); LV(hexY(0.0105, 0.009), 'chrome', [0, 0.0510, 0]);
    // brazo de adelante: recto y más angosto en la punta
    LV(plate([[0, -0.0205], [fl - 0.012, -0.0125], [fl, -0.0135], [fl + 0.0125, -0.006], [fl + 0.0125, 0.006], [fl, 0.0135], [fl - 0.012, 0.0125], [0, 0.0205]].map(([x, z]) => [x * Math.cos(fa) - z * Math.sin(fa), x * Math.sin(fa) + z * Math.cos(fa)]), -0.006, 0.006), 'iron');
    LV(cylY(0.0075, 0.026, 14), 'machined', [f.x, 0.002, f.z]); LV(hexY(0.0100, 0.008), 'chrome', [f.x, -0.011, f.z]);
    // brazo de atrás: pasa sobre el marco y baja hasta las dos rótulas de las barras
    const e = t.x, yb = SY.tieIn + 0.034 - PV.y;
    LV(loft([[0.004, 0, 0.0200], [-0.050, -0.002, 0.0195], [-0.068, -0.010, 0.0188], [-0.108, yb + 0.010, 0.0168], [-0.128, yb, 0.0160], [e + 0.012, yb, 0.0155]].map(([x, y, w]) => [[-w, y - 0.0065], [-w, y + 0.0065], [w, y + 0.0065], [w, y - 0.0065]].map(([z, yy]) => [x, yy, z]))), 'iron', null, { double: true });
    LV(plate([[e + 0.018, -0.030], [e + 0.018, 0.030], [e + 0.012, 0.041], [e, 0.0445], [e - 0.013, 0.040], [e - 0.018, 0.028], [e - 0.018, -0.028], [e - 0.013, -0.040], [e, -0.0445], [e + 0.012, -0.041]], yb - 0.0070, yb + 0.0070), 'iron');
    for (const s of [-1, 1]) { LV(cylY(0.0070, 0.020, 12), 'machined', [e, yb + 0.004, s * STEER.tz]); LV(hexY(0.0095, 0.008), 'chrome', [e, yb + 0.0110, s * STEER.tz]); } }
  const ties = {};
  for (const s of [-1, 1]) {
    const J = P3(STEER.side[s].J0, SY.tieIn), W = FR[s].A0, len = J.distanceTo(W), g = ctx.group('barras_dir', root, J.toArray(), EX.barras_dir);
    const TI = (geo, kind, p, o = {}) => A('barras_dir', geo, kind, { parent: g, p, ex: null, ...o });
    TI(cylZ(0.0085, len - 0.108, 18), 'bar', [0, 0, len / 2]);
    for (const [z, q] of [[0, 1], [len, -1]]) {                                  // terminales: caja con su rótula, vástago roscado, contratuerca y guardapolvo
      TI(lathe([[0.004, -0.0125], [0.0150, -0.0120], [0.0185, -0.0070], [0.0185, 0.0060], [0.0160, 0.0095], [0.0085, 0.0110]], 24), 'iron', [0, 0, z]);
      TI(cylZ(0.0070, 0.050, 14), 'machined', [0, 0, z + q * 0.036]); TI(cylZ(0.0115, 0.010, 6), 'steel', [0, 0, z + q * 0.050]);
      TI(lathe([[0.0165, 0.0095], [0.0180, 0.0140], [0.0165, 0.0185], [0.0095, 0.0215]], 22), 'rubber', [0, 0, z], { double: true }); TI(cylY(0.0058, 0.024, 12), 'machined', [0, 0.021, z]);
    }
    ties[s] = { g, len };
  }
  groups.direccion.push(rackL, lever, gear);

  // ════════ ATRÁS: puente rígido bajo los largueros, con los paquetes de resortes por debajo ════════
  // Hojas y abrazaderas, del manual (16-2 y 16-19). Anclajes, gemelos y curva de la hoja maestra con el furgón quieto: fotos de un furgón gemelo (±1 cm)
  const RA = grp(root, [-WB, RW, 0]);
  for (const o of [DR.axle, ...wheels.slice(2).map(w => w.parent), ...BR.corners.r.flatMap(c => [c.rot, c.plate]), ...BR.axle]) RA.attach(o);
  // tres hojas y, abajo, una más gruesa y recta que sólo trabaja con carga. Puntos en [x, y]; «seat»: centro de la hoja maestra bajo el eje
  const LEAF = { w: 0.05, t: [0.0075, 0.006, 0.007, 0.0128], half: [null, [0.417, 0.421], [0.321, 0.329], [0.275, 0.286]], flat: 0.05, seat: -0.05375, r: 0.01875,
    F: [-1.3500, 0.2715], R: [-2.3030, 0.3395], pin: [-2.2950, 0.4100], L: 0.0709 };
  LEAF.off = LEAF.t.map((t, k) => LEAF.t.slice(0, k).reduce((a, q) => a + q + 0.0003, 0) + t / 2 - LEAF.t[0] / 2);
  // curva de la hoja maestra en reposo, de la orilla del asiento (u = 0) al ojo (u = 1): adelante va casi plana y sube recién al llegar al ojo; atrás sube
  // pareja. h: lo que sube, m: pendiente en el ojo. Al moverse la rueda se le suma la flecha de una hoja tomada por una punta
  const REST = { 1: { y: u => -0.0200 * u ** 2 + 0.04765 * u ** 4, h: 0.02765, m: 0.337 }, [-1]: { y: u => 0.0953 * u ** 1.35, h: 0.0953, m: 0.3116 } };
  // punto donde la hoja maestra toca el ojo y su altura sobre el centro del paquete: en el ojo la hoja sube con ángulo a
  const touch = (eye, q, xc, ym) => { const E = REST[q]; let a = Math.atan(E.m), x = eye[0], h = 0; for (let k = 0; k < 3; k++) { x = eye[0] + q * LEAF.r * Math.sin(a); h = eye[1] - LEAF.r * Math.cos(a) - ym; a = Math.atan(E.m + 1.5 * (h - E.h) / Math.max(0.2, Math.abs(x - xc) - LEAF.flat)); } return { x, h, L: Math.abs(x - xc) }; };
  const rest0 = touch(LEAF.R, -1, -WB, RW + LEAF.seat); LEAF.arc = rest0.L + (2 / 3) * rest0.h ** 2 / (rest0.L - LEAF.flat);
  const RS = {}, STOP = { h: 0.082, plate: RW + 0.082 + VEH.gapR };           // punta de la goma sobre el eje y placa que la recibe
  for (const s of [-1, 1]) {
    const z = s * VEH.zs, ST = (geo, kind, p, o = {}) => A('susp_tras', geo, kind, { p, ...o }), AX = (geo, kind, p, o = {}) => A('susp_tras', geo, kind, { parent: RA, p, ...o });
    // hojas: tiras que se curvan según la carga (se rehacen sus vértices)
    const leaves = [];
    for (let k = 0; k < 4; k++) {
      const N = k === 0 ? 48 : 30, geo = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * 4 * 3), idx = [];
      for (let j = 0; j < N; j++) for (let f = 0; f < 4; f++) { const a = j * 4 + f, b = j * 4 + (f + 1) % 4, c = a + 4, d = b + 4; idx.push(a, c, b, b, c, d); }
      idx.push(0, 1, 2, 0, 2, 3); const e = N * 4; idx.push(e, e + 2, e + 1, e, e + 3, e + 2);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
      const m = D('susp_tras', geo, 'spring', { double: true }); m.frustumCulled = false; leaves.push({ m, N, k });
    }
    // ojo fijo de adelante y su soporte: dos costados que cuelgan del larguero, unidos por delante
    const eye = parent => { for (const [g, k] of [[ring(0.0225, 0.0150, 0.05), 'spring'], [cylZ(0.0149, 0.053, 20), 'rubber'], [cylZ(0.0062, 0.080, 12), 'chrome'], [cylZ(0.0095, 0.009, 6), 'chrome']]) { const m = A('susp_tras', g, k, { parent, ex: null }); if (g.parameters && k === 'chrome' && g.parameters.radialSegments === 6) m.position.z = -s * 0.043; } };
    const eF = grp(root, [LEAF.F[0], LEAF.F[1], z]); eye(eF);
    const hang = [[-1.2960, 0.452], [-1.2990, 0.310], [-1.3050, 0.2985], [-1.2935, 0.2900], [-1.2945, 0.2795], [-1.3110, 0.2785], [-1.3225, 0.2650], [-1.3320, 0.2500], [-1.3420, 0.2440], [-1.3520, 0.2430], [-1.3630, 0.2475], [-1.3720, 0.2580], [-1.3810, 0.2730], [-1.4000, 0.3050], [-1.4120, 0.3300], [-1.4240, 0.3700], [-1.4260, 0.470]];
    for (const q of [-1, 1]) ST(flank(hang, z + q * 0.0305 - 0.0018, z + q * 0.0305 + 0.0018), 'steel', undefined, { double: true });
    ST(rbox(0.0035, 0.132, 0.062, 0.001), 'steel', [-1.2995, 0.378, z]); ST(rbox(0.0035, 0.092, 0.062, 0.001), 'steel', [-1.4240, 0.416, z]);
    // gemelo: dos placas entre el soporte de atrás y el ojo de la hoja maestra
    const shk = grp(root, [LEAF.pin[0], LEAF.pin[1], z]), oval = []; for (let k = 0; k <= 10; k++) { const a = Math.PI * k / 10; oval.push([Math.cos(a) * 0.0195, Math.sin(a) * 0.0195]); } for (let k = 0; k <= 10; k++) { const a = Math.PI + Math.PI * k / 10; oval.push([Math.cos(a) * 0.0195, -LEAF.L + Math.sin(a) * 0.0195]); }
    for (const q of [-1, 1]) A('susp_tras', flank(oval, q * 0.0325 - 0.002, q * 0.0325 + 0.002), 'steel', { parent: shk, ex: null });
    A('susp_tras', ring(0.0200, 0.0150, 0.044), 'steel', { parent: shk, ex: null }); A('susp_tras', cylZ(0.0149, 0.052, 20), 'rubber', { parent: shk, ex: null });
    A('susp_tras', cylZ(0.0062, 0.084, 12), 'chrome', { parent: shk, ex: null }); for (const q of [-1, 1]) A('susp_tras', cylZ(0.0095, 0.007, 6), 'chrome', { parent: shk, p: [0, 0, q * 0.0385], ex: null });
    const eR = grp(root, [LEAF.R[0], LEAF.R[1], z]); eye(eR);
    for (const q of [-1, 1]) ST(flank([[-2.2520, 0.466], [-2.2690, 0.4120], [-2.2765, 0.3970], [-2.2950, 0.3905], [-2.3135, 0.3970], [-2.3200, 0.4120], [-2.3240, 0.466]], z + q * 0.0245 - 0.0018, z + q * 0.0245 + 0.0018), 'steel', undefined, { double: true });
    ST(loft([[-2.2520, 0.465], [-2.2690, 0.4125]].map(([x, y]) => [[x + 0.002, y, z - 0.026], [x - 0.0015, y, z - 0.026], [x - 0.0015, y, z + 0.026], [x + 0.002, y, z + 0.026]])), 'steel', undefined, { double: true });
    ST(loft([[-2.3240, 0.465], [-2.3200, 0.4125]].map(([x, y]) => [[x + 0.0015, y, z - 0.026], [x - 0.002, y, z - 0.026], [x - 0.002, y, z + 0.026], [x + 0.0015, y, z + 0.026]])), 'steel', undefined, { double: true });
    // sobre el puente: asiento, abrazaderas en U que abrazan el tubo, perno de centro y placa de abajo
    AX(rbox(0.096, 0.016, 0.066, 0.003), 'steel', [0, -0.0415, z]); for (const q of [-1, 1]) { AX(rbox(0.096, 0.040, 0.003, 0.001), 'steel', [0, -0.069, z + q * 0.0315]); AX(rbox(0.050, 0.030, 0.060, 0.004), 'steel', [q * 0.022, -0.028, z], { r: [0, 0, q * 0.55] }); }
    for (const q of [-1, 1]) {
      const zu = z + q * 0.037, U = []; for (let k = 0; k <= 8; k++) { const a = Math.PI * k / 8; U.push([Math.cos(a) * 0.0368, Math.sin(a) * 0.0368, zu]); }
      AX(tube([[0.0368, -0.113, zu], [0.0368, -0.06, zu], ...U, [-0.0368, -0.06, zu], [-0.0368, -0.113, zu]], 0.005, false, 44), 'steel');
      for (const dx of [-0.0368, 0.0368]) { AX(hexY(0.0095, 0.009), 'chrome', [dx, -0.1025, zu]); AX(cylY(0.0095, 0.002, 16), 'steel', [dx, -0.0965, zu]); }
    }
    AX(rbox(0.110, 0.005, 0.106, 0.002), 'steel', [0, -0.0930, z - s * 0.004]); for (const q of [-1, 1]) AX(rbox(0.005, 0.018, 0.106, 0.002), 'steel', [q * 0.0535, -0.1005, z - s * 0.004]);
    AX(cylY(0.0065, 0.012, 10), 'steel', [0, -0.100, z]);
    // abrazadera que junta las hojas, delante del puente: sigue a la hoja
    const clipG = grp(root, [-1.611, 0.24, z]);
    for (const q of [-1, 1]) A('susp_tras', rbox(0.026, 0.058, 0.004, 0.001), 'steel', { parent: clipG, p: [0, -0.007, q * 0.0275], ex: null });
    A('susp_tras', rbox(0.026, 0.004, 0.058, 0.001), 'steel', { parent: clipG, p: [0, -0.036, 0], ex: null }); A('susp_tras', cylZ(0.0040, 0.068, 10), 'chrome', { parent: clipG, p: [0, 0.0135, 0], ex: null });
    // amortiguador: delante del puente e inclinado hacia adelante; abajo toma la placa de las abrazaderas y arriba, un perno que cruza el larguero
    const lo = V(0.0631, -0.1000, s * 0.379), up = V(-1.688, 0.5365, s * 0.379), DT = (geo, kind, p, o = {}) => A('amort_tras', geo, kind, { p, ...o });
    DT(ring(0.0150, 0.0062, 0.032), 'dark', lo.toArray(), { parent: RA }); DT(cylZ(0.0100, 0.034, 16), 'rubber', lo.toArray(), { parent: RA }); DT(cylZ(0.0058, 0.066, 12), 'chrome', [lo.x, lo.y, s * 0.384], { parent: RA }); DT(cylZ(0.0095, 0.009, 6), 'chrome', [lo.x, lo.y, s * 0.357], { parent: RA });
    DT(ring(0.0150, 0.0062, 0.032), 'dark', up.toArray()); DT(cylZ(0.0100, 0.034, 16), 'rubber', up.toArray()); DT(cylZ(0.0062, 0.144, 12), 'chrome', [up.x, up.y, s * 0.422]);
    DT(cylZ(0.0100, 0.018, 16), 'steel', [up.x, up.y, s * 0.4040]); DT(cylZ(0.0095, 0.009, 6), 'chrome', [up.x, up.y, s * 0.3565]); DT(cylZ(0.0100, 0.007, 6), 'chrome', [up.x, up.y, s * 0.4855]);
    const body = D('amort_tras', cylZ(0.0160, 0.196, 20).translate(0, 0, 0.111), 'dark', { cut: 'xray' }), cover = D('amort_tras', cylZ(0.0200, 0.206, 22).translate(0, 0, 0.116), 'dark', { cut: 'xray' }), srod = D('amort_tras', cylZ(0.0060, 0.230, 12).translate(0, 0, 0.125), 'chrome', {});
    // tope de goma sobre el puente; bajo el larguero, el cajón con la placa que lo recibe
    const stop = D('topes', lathe([[0.0225, 0], [0.0215, 0.006], [0.0170, 0.030], [0.0135, 0.0425], [0.0085, 0.0478], [0.0002, 0.0495]], 24), 'rubber', { parent: RA, p: [0, STOP.h - 0.0495, z] });
    const yT = railAt(-WB - 0.02).yb + 0.004, box = (x0, x1, b, y) => [[x0, y, z - b], [x0, y, z + b], [x1, y, z + b], [x1, y, z - b]];
    A('topes', loft([box(-1.810, -1.912, 0.0315, yT), box(-1.8155, -1.8917, 0.0255, STOP.plate + 0.004)]), 'steel', { double: true });
    A('topes', rbox(0.084, 0.005, 0.064, 0.001), 'steel', { p: [-1.8525, STOP.plate + 0.0025, z] });
    { const xs = []; for (let x = -1.768; x > -1.951; x -= 0.0305) xs.push(x); xs.push(-1.951);                       // refuerzo que abraza el larguero por abajo
      A('topes', loft(xs.map(x => { const r = railAt(x), a = r.zi - 0.003, b = r.zo + 0.003, y = r.yb; return [[a, y + 0.025], [a, y - 0.003], [b, y - 0.003], [b, y + 0.025], [b - 0.003, y + 0.025], [b - 0.003, y], [a + 0.003, y], [a + 0.003, y + 0.025]].map(([zz, yy]) => [x, yy, s * zz]); })), 'steel', { double: true }); }
    RS[s] = { s, z, leaves, eR, shk, clipG, lo, up, body, cover, srod, stop };
  }
  groups.trasera.push(RA);
  // flexibles del freno y cables del freno de mano: cada anillo del tubo sigue en parte a la mangueta o al puente
  const cords = BR.flex.map(({ m, s, w }) => { const at = m.geometry.attributes.position, bone = s ? FR[s].cg : RA; bone.updateMatrix(); return { at, w, bone, rest: at.array.slice(), inv: bone.matrix.clone().invert(), n: at.count / w.length }; });
  function moveCords() {
    for (const { at, w, bone, rest, inv, n } of cords) {
      bone.updateMatrix(); _m.multiplyMatrices(bone.matrix, inv); const a = at.array;
      for (let k = 0; k < at.count; k++) { const q = w[Math.floor(k / n)], o = k * 3; _a.fromArray(rest, o).applyMatrix4(_m); for (let j = 0; j < 3; j++) a[o + j] = rest[o + j] + (_a.getComponent(j) - rest[o + j]) * q; }
      at.needsUpdate = true;
    }
  }
  // los topes se pintan cuando tocan: adelante van dentro del puntal; atrás, sobre el puente
  const stops = [FR[-1].stop, FR[1].stop, RS[-1].stop, RS[1].stop];

  // ════════ CARGA (cajas en el piso de carga) y el camino: no son piezas del furgón ════════
  const cargoG = grp(root); cargoG.visible = false;
  const boxMat = new THREE.MeshStandardMaterial({ color: '#b98b55', roughness: 0.85, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false });
  const boxGeo = new THREE.BoxGeometry(0.36, 0.28, 0.34);
  const boxes = []; for (let k = 0; k < 24; k++) { const b = new THREE.Mesh(boxGeo, boxMat); b.visible = false; cargoG.add(b); boxes.push(b); }
  const passBox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.3), boxMat); passBox.position.set(-0.22, 1.12, 0.33); passBox.visible = false; cargoG.add(passBox);
  function layoutCargo() {
    const n = Math.min(24, Math.ceil(LOAD.cargo / 25)), high = LOAD.high;
    boxes.forEach((b, k) => {
      b.visible = k < n; if (k >= n) return;
      const per = high ? 8 : 12, col = k % per, lay = Math.floor(k / per);
      const cx = -0.84 - (col % 4) * 0.4, cz = high ? (Math.floor(col / 4) - 0.5) * 0.4 : (Math.floor(col / 4) - 1) * 0.37;
      b.position.set(cx, LOAD_Y + 0.14 + lay * 0.285, cz);
    });
    passBox.visible = LOAD.pass;
  }
  const road = new THREE.Group(); road.visible = false; ground.add(road);
  const lineMat = new THREE.MeshBasicMaterial({ color: '#e9eef8', transparent: true, opacity: 0.55, depthWrite: false });
  const dashes = []; for (let k = 0; k < 26; k++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.07), lineMat); d.rotation.x = -Math.PI / 2; d.renderOrder = 3; road.add(d); dashes.push(d); }
  const stripeTex = (() => { const c = document.createElement('canvas'); c.width = 16; c.height = 128; const x = c.getContext('2d'); for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? '#1d1d1d' : '#f0c419'; x.fillRect(0, k * 16, 16, 16); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1.5); return t; })();   // franjas amarillas y negras a lo ancho del camino
  const humpGeo = (() => { const g = new THREE.PlaneGeometry(1, 2.3, 16, 1); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const u = p.getX(k) + 0.5; p.setZ(k, ROADS.lomo.h * Math.sin(Math.PI * u) ** 2); p.setX(k, u * ROADS.lomo.len); } g.rotateX(-Math.PI / 2); g.computeVertexNormals(); return g; })();
  const humpMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.8, side: THREE.DoubleSide });
  const humps = [0, 1].map(() => { const m = new THREE.Mesh(humpGeo, humpMat); m.rotation.y = 0; road.add(m); return m; });
  const holeMat = new THREE.MeshBasicMaterial({ color: '#0d0f14', transparent: true, opacity: 0.85, depthWrite: false });
  const holes = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.5, 28), holeMat); m.rotation.x = -Math.PI / 2; m.scale.set(ROADS.bache.len * 1.05, 0.5, 1); m.renderOrder = 3; road.add(m); return m; });
  const ripMat = new THREE.MeshBasicMaterial({ color: '#c9b48a', transparent: true, opacity: 0.35, depthWrite: false });
  const rips = []; for (let k = 0; k < 18; k++) { const r = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 2.2), ripMat); r.rotation.x = -Math.PI / 2; r.renderOrder = 3; road.add(r); rips.push(r); }
  // trazado de cada rueda en una curva y el centro de giro
  const pathMats = ['#ffb52e', '#ffb52e', '#7fb2ff', '#7fb2ff'].map(c => new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.75, depthWrite: false }));
  const paths = pathMats.map(m => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(97 * 3), 3)); const l = new THREE.Line(g, m); l.frustumCulled = false; l.renderOrder = 4; road.add(l); return l; });
  const center = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.08, 24), new THREE.MeshBasicMaterial({ color: '#ffb52e', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
  center.rotation.x = -Math.PI / 2; center.renderOrder = 4; road.add(center);
  // huellas de los neumáticos: el reparto de la presión a lo ancho de la banda
  const patches = [0, 1, 2, 3].map(() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 32; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2; m.renderOrder = 5; road.add(m); return { m, c, t, key: '' };
  });

  road.traverse(o => { o.userData.noBox = true; }); cargoG.traverse(o => { o.userData.noBox = true; });   // no cuentan para encuadrar la cámara

  // ════════ POSE: todo desde el resultado de la simulación ════════
  const pivot = V(0, 0, 0), qB = new THREE.Quaternion(), tmp = V(0, 0, 0);
  const st = { active: false, last: null, frontPose: {}, rearPose: null, painted: '' };
  // mangueta: la bandeja y su tirante giran en sus bujes hasta que la rueda sube «c» respecto de la carrocería; el eje del
  // puntal, fijo en la mangueta, pasa siempre por el apoyo de arriba; la dirección gira todo alrededor de la línea que va de la
  // rótula a ese apoyo
  function frontPose(f, c, delta) {
    const arm = f.B0.clone().sub(f.PI), Cr = f.C0.clone().sub(f.B0);
    const posAt = beta => {
      const qa = new THREE.Quaternion().setFromAxisAngle(f.hinge, -f.s * beta), B = arm.clone().applyQuaternion(qa).add(f.PI), D2 = f.T.distanceToSquared(B);
      const lam = -f.sB + Math.sqrt(Math.max(0, f.sB * f.sB - f.sQ + D2));      // dónde queda el apoyo a lo largo del puntal
      const d = f.T.clone().sub(B).normalize(), q = new THREE.Quaternion().setFromUnitVectors(f.s0.clone().addScaledVector(f.ds, lam).normalize(), d);
      return { B, d, q, qa, lam, C: Cr.clone().applyQuaternion(q).add(B) };
    };
    let beta = Math.asin(Math.max(-0.5, Math.min(0.5, c / 0.42))), p = posAt(beta);
    for (let k = 0; k < 4; k++) { const e = p.C.y - f.C0.y - c; if (Math.abs(e) < 1e-6) break; const dd = (posAt(beta + 1e-3).C.y - p.C.y) / 1e-3; if (Math.abs(dd) < 1e-6) break; beta -= e / dd; p = posAt(beta); }
    p.Q = _q2.setFromAxisAngle(p.d, delta).clone().multiply(p.q);
    f.cg.position.copy(p.B); f.cg.quaternion.copy(p.Q); f.armG.quaternion.copy(p.qa);
    return p;
  }
  function pose(r) {
    const P = SIM.params();
    // carrocería: sube, cabecea y se inclina alrededor del centro de gravedad del furgón vacío; el piso queda quieto
    pivot.set(P.xr, P.hr, 0);
    qB.setFromEuler(new THREE.Euler(r.ph, 0, r.th, 'XZY'));
    root.quaternion.copy(qB);
    root.position.copy(pivot).add(V(0, r.z, 0)).sub(pivot.clone().applyQuaternion(qB));
    ground.quaternion.copy(qB).invert(); ground.position.copy(root.position).applyQuaternion(ground.quaternion).negate();
    // dirección
    const l = r.l, u = l.u;
    rackG.position.copy(out3).multiplyScalar(-u);
    pinion.rotation.y = sg * u / STEER.rPin;
    wsp.rotation.z = r.sw * Math.PI / 180;
    lever.rotation.y = l.phi;
    const Rj = rk(-u), about = p => rotAbout(p.clone().sub(PV), Yv, l.phi).add(PV);
    span(dragG, Rj, about(F0), Yv, false);
    span(rboot, rk(RP.in - 0.004), rk(RP.fork + 0.012 - u), up3);
    // adelante
    for (const s of [-1, 1]) {
      const f = FR[s], c = r.c[f.i], p = frontPose(f, c, s < 0 ? l.dL : l.dR); st.frontPose[s] = p;
      // puntal: el vástago y el platillo de arriba siguen su eje; el espiral va entre los dos platillos
      const ax = f.ds.clone().applyQuaternion(p.Q), lo = f.s0.clone().addScaledVector(f.ds, ST.lo).applyQuaternion(p.Q).add(p.B), hi = f.T.clone().addScaledVector(ax, -ST.up);
      f.top.quaternion.setFromUnitVectors(Yv, ax);
      f.coil.position.copy(lo); f.coil.quaternion.copy(f.top.quaternion); f.coil.scale.set(1, lo.distanceTo(hi) / f.coilL, 1);
      // barra estabilizadora: su punta sube con la bandeja y tuerce la barra
      const H = f.H0.clone().sub(f.PI).applyQuaternion(p.qa).add(f.PI);
      f.armB.rotation.z = Math.asin(Math.max(-0.7, Math.min(0.7, (H.y - f.H0.y) / f.E0.x)));
      const E = f.E0.clone().applyQuaternion(f.armB.quaternion).add(f.armB.position);
      f.link.position.copy(H); f.link.quaternion.setFromUnitVectors(Yv, E.sub(H).normalize());
      // barra de dirección: de la palanca central al brazo de la mangueta
      span(ties[s].g, about(P3(STEER.side[s].J0, SY.tieIn)), f.A0.clone().sub(f.B0).applyQuaternion(p.Q).add(p.B), Yv, false);
    }
    // atrás: el puente sube y se inclina; cada paquete se curva entre su ojo fijo, el centro y el gemelo
    const cL = r.c[2], cR = r.c[3], psi = (cL - cR) / (2 * VEH.zs);
    RA.position.set(-WB, RW + (cL + cR) / 2, 0); RA.rotation.set(psi, 0, 0);
    RA.updateMatrix();
    for (const s of [-1, 1]) {
      const R = RS[s], seat = V(0, LEAF.seat, R.z).applyMatrix4(RA.matrix), xc = seat.x, ym = seat.y;
      // el gemelo bascula para que el largo de la hoja maestra no cambie
      const eR = [...LEAF.R]; let tR = touch(eR, -1, xc, ym);
      for (let k = 0; k < 4; k++) {
        eR[0] += (tR.L + (2 / 3) * tR.h ** 2 / (tR.L - LEAF.flat)) - LEAF.arc; const dx = Math.max(-0.068, Math.min(0.068, eR[0] - LEAF.pin[0])); eR[0] = LEAF.pin[0] + dx; eR[1] = LEAF.pin[1] - Math.sqrt(LEAF.L ** 2 - dx * dx);
        tR = touch(eR, -1, xc, ym);
      }
      const tF = touch(LEAF.F, 1, xc, ym);
      R.eR.position.set(eR[0], eR[1], R.z); R.shk.rotation.z = Math.asin((eR[0] - LEAF.pin[0]) / LEAF.L);
      const rise = (x, k) => { const f = x > xc, q = f ? tF : tR, E = REST[f ? 1 : -1], v = Math.max(0, Math.abs(x - xc) - LEAF.flat), u = v / (q.L - LEAF.flat), y = E.y(u) + (q.h - E.h) * (1.5 * u * u - 0.5 * u ** 3); return k < 3 ? y : Math.min(y, 0.016 * (v / 0.23) ** 2); };   // la de abajo guarda su forma hasta que las otras la alcanzan
      for (const { m, N, k } of R.leaves) {
        const pos = m.geometry.attributes.position.array, t = LEAF.t[k] / 2, w = LEAF.w / 2;
        const xa = k === 0 ? tR.x : xc - LEAF.half[k][1], xb = k === 0 ? tF.x : xc + LEAF.half[k][0];
        for (let j = 0; j <= N; j++) {
          const x = xa + (xb - xa) * j / N, y = ym - LEAF.off[k] + rise(x, k);
          [[y + t, -w], [y + t, w], [y - t, w], [y - t, -w]].forEach(([yy, zz], f) => { const o = (j * 4 + f) * 3; pos[o] = x; pos[o + 1] = yy; pos[o + 2] = R.z + zz; });
        }
        m.geometry.attributes.position.needsUpdate = true;
        if (!m.geometry.attributes.normal || st.normals !== true) m.geometry.computeVertexNormals();
        m.geometry.computeBoundingSphere();
      }
      { const x = xc + 0.229, y = rise(x, 0); R.clipG.position.set(x, ym + y - 0.007, R.z); R.clipG.rotation.z = Math.atan2(rise(x + 0.01, 0) - y, 0.01); }
      // amortiguador: el cuerpo sale de abajo; la funda y el vástago bajan del perno de arriba
      const lo = R.lo.clone().applyMatrix4(RA.matrix), up = R.up;
      span(R.body, lo, up, Xv, false); span(R.cover, up, lo, Xv, false); span(R.srod, up, lo, Xv, false);
    }
    st.normals = true;
    moveCords();
    // el cardán sigue al puente
    if (DR.prop) { root.updateMatrixWorld(true); const j2 = DR.prop.J2.clone().sub(V(-WB, RW, 0)).applyMatrix4(RA.matrix); DR.prop.g.lookAt(root.localToWorld(j2)); }
    // camino, trazado de la curva y huellas
    drawRoad(r);
  }
  const rowsZ = [-1.05, 1.05];
  function drawRoad(r) {
    const tg = r.tg, turning = !tg.straight;
    const moving = r.v > 0.05 || r.moving;
    // rayas del camino (recto) o arcos alrededor del centro de giro (curva)
    dashes.forEach((d, k) => {
      const row = k % 2, j = Math.floor(k / 2), N = 13;
      if (!turning) { const x = 8 - ((j * 1.5 + r.dist) % 19.5); d.position.set(x, 0.006, rowsZ[row]); d.rotation.z = 0; d.visible = moving; return; }
      // en curva: los bordes del camino son círculos alrededor del centro de giro y el piso gira bajo el furgón
      const zc = tg.zc, sg = Math.sign(zc), R0 = sg * (zc - rowsZ[row]);
      if (R0 < 0.3) { d.visible = false; return; }
      const Wa = Math.min(2 * Math.PI, 15 / R0), a = -Wa * 0.4 + ((((j * Wa / N - r.dist / Math.abs(zc)) % Wa) + Wa) % Wa);
      d.position.set(-WB + R0 * Math.sin(a), 0.006, zc - sg * R0 * Math.cos(a));
      d.rotation.z = Math.atan2(-sg * Math.sin(a), Math.cos(a));
      d.visible = moving;
    });
    // lomos de toro, baches y calamina
    const marks = roadMarks(r.road, r.dist);
    humps.forEach((m, k) => { const x = marks[k]; m.visible = r.road === 'lomo' && !turning && x !== undefined; if (m.visible) m.position.set(x, 0, 0); });
    holes.forEach((m, k) => { const x = marks[k]; m.visible = r.road === 'bache' && !turning && x !== undefined; if (m.visible) m.position.set(x + ROADS.bache.len / 2, 0.005, 0.6); });
    rips.forEach((m, k) => { const w = ROADS.calamina.wave; m.visible = r.road === 'calamina' && !turning; m.position.set(6 - ((k * w + r.dist) % (18 * w)) , 0.005, 0); });
    // trazado de las ruedas (siempre que el volante esté girado)
    const showPath = turning && r.show.path;
    center.visible = showPath;
    paths.forEach((l, k) => {
      l.visible = showPath; if (!showPath) return;
      const zc = tg.zc, wx = k < 2 ? 0 : -WB, wz = (k % 2 ? 1 : -1) * (k < 2 ? 0.605 : 0.6);
      const R0 = Math.hypot(wx + WB, wz - zc), a0 = Math.atan2(wz - zc, wx + WB);
      const arr = l.geometry.attributes.position.array, sweep = Math.min(Math.PI * 1.1, 9 / R0) * Math.sign(-zc);
      for (let j = 0; j <= 96; j++) { const a = a0 + sweep * (j / 96 - 0.35); arr[j * 3] = -WB + Math.cos(a) * R0; arr[j * 3 + 1] = 0.007; arr[j * 3 + 2] = zc + Math.sin(a) * R0; }
      l.geometry.attributes.position.needsUpdate = true;
    });
    if (showPath) center.position.set(-WB, 0.007, tg.zc);
    // huellas
    patches.forEach((p, k) => {
      p.m.visible = r.show.patch; if (!p.m.visible) return;
      const front = k < 2, s = k % 2 ? 1 : -1, kg = r.kg[k], lifted = r.lifted[k];
      const t = treadOf({ psi: r.psi[k], kg, front, toe: r.toe });
      const wpos = front ? st.frontPose[s] && st.frontPose[s].C : null;
      const x = front ? (wpos ? wpos.x : 0) : -WB, z = front ? (wpos ? wpos.z : s * 0.605) : s * 0.6;
      p.m.position.set(x, 0.008, z);
      p.m.rotation.y = front ? (s < 0 ? r.l.dL : r.l.dR) : 0;
      p.m.scale.set(Math.max(0.02, t.len), TIRE.width, 1);
      p.m.visible = !lifted;
      const over = kg / r.cap[k], key = t.prof.map(v => v.toFixed(2)).join(',') + '|' + Math.round(over * 20);
      if (key !== p.key) {
        p.key = key; const x2 = p.c.getContext('2d'); x2.clearRect(0, 0, 64, 32);
        for (let i = 0; i < 9; i++) {
          const v = t.prof[i], col = over > 1 ? [210, 58, 46] : v > 1.15 ? [232, 150, 50] : v < 0.85 ? [120, 160, 230] : [120, 200, 140];
          x2.fillStyle = `rgba(${col.join(',')},${(0.35 + 0.5 * Math.min(1.4, v) / 1.4).toFixed(2)})`;
          x2.fillRect(2, Math.round(2 + i * 28 / 9), 60, Math.ceil(28 / 9));
        }
        x2.strokeStyle = 'rgba(240,244,250,0.9)'; x2.lineWidth = 2; x2.strokeRect(1, 1, 62, 30); p.t.needsUpdate = true;
      }
    });
  }

  // ════════ color según el estado (en «Real»): resortes cargados, topes y amortiguadores trabajando ════════
  const springs = [FR[-1].coil, FR[1].coil], leafMeshes = [RS[-1].leaves.map(l => l.m), RS[1].leaves.map(l => l.m)];
  const HOT = new THREE.Color('#e0702a'), RED = new THREE.Color('#d23a2e'), GLOW = new THREE.Color('#ff9a3c');
  function paint(mode, colorMode) {
    if (mode !== 'sus' || !st.last) return;
    const r = st.last, real = colorMode === 'real';
    const comp = [r.c[0] / VEH.gapF, r.c[1] / VEH.gapF, r.c[2] / VEH.gapR, r.c[3] / VEH.gapR];
    const col = (m, k) => { const ud = m.material.userData; if (!ud.real) return; if (!real) return; m.material.color.copy(ud.real).lerp(k > 1 ? RED : HOT, Math.max(0, Math.min(1, (k - 0.35) / 0.65)) * 0.85); };
    springs.forEach((m, i) => col(m, comp[i])); leafMeshes.forEach((ls, j) => ls.forEach(m => col(m, comp[2 + j])));
    stops.forEach((m, i) => { if (!m || !real) return; const ud = m.material.userData; m.material.color.copy(ud.real).lerp(RED, r.bump[i] ? 0.9 : 0); m.material.emissive.copy(RED); m.material.emissiveIntensity = r.bump[i] ? 0.5 : 0; });
    const dampers = [FR[-1].rod, FR[1].rod, RS[-1].body, RS[1].body];
    dampers.forEach((m, i) => { if (!real) return; const v = Math.min(1, Math.abs(r.cd[i]) / 0.5); m.material.emissive.copy(GLOW); m.material.emissiveIntensity = v * 0.6; });
  }

  // ════════ estado de la vista ════════
  function setActive(on) {
    st.active = on; cargoG.visible = on; road.visible = on;
    if (on) { layoutCargo(); SIM.settle(3); pose(SIM.result()); }
    else { SIM.reset(); restPose(); }
  }
  // en reposo: la pose de fábrica (las otras vistas no ven la carga ni el camino)
  function restPose() {
    const r = SIM.result(); r.z = r.th = r.ph = 0; r.c = [0, 0, 0, 0]; r.l = { u: 0, phi: 0, dL: 0, dR: 0 }; r.sw = 0; r.v = 0; r.dist = 0; r.moving = false;
    pose(r); root.position.set(0, 0, 0); root.quaternion.identity(); ground.position.set(0, 0, 0); ground.quaternion.identity();
  }
  // la vista Transmisión dobla con el volante a tope: las ruedas de adelante y el volante giran igual que aquí
  function steerStatic(turn) {
    const sw = turn < 0 ? STEER.swMax : turn > 0 ? STEER.swMin : 0;
    const r = SIM.result(); r.z = r.th = r.ph = 0; r.c = [0, 0, 0, 0]; r.sw = sw;
    r.l = linkageAt(rackOf(sw)); r.tg = turnGeo(r.l.dL, r.l.dR); r.v = 0; r.moving = false; r.show = { patch: false, path: false };
    pose(r); root.position.set(0, 0, 0); root.quaternion.identity(); ground.position.set(0, 0, 0); ground.quaternion.identity();
  }
  function tick(dt) {
    if (!st.active) return false;
    const r = SIM.step(dt); st.last = r;
    const busy = r.moving || r.v > 0.01 || !r.rest || r.steer !== st.sw;
    st.sw = r.steer;
    if (busy || st.busy) pose(r);
    st.busy = busy; return busy;
  }
  function set(o) { const r = SIM.set(o); if ('load' in o) layoutCargo(); st.last = r; return r; }
  restPose();
  return { sim: SIM, set, tick, pose, paint, setActive, steerStatic, groups, joint: { U1, U2, dn: dS.clone().negate(), floor: U2.clone().addScaledVector(dS, (0.458 - U2.y) / dS.y) }, get result() { return st.last || SIM.result(); }, layoutCargo, planes: {}, bind() {}, setCuts() {} };
}
