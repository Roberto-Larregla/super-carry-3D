// Vista Suspensión y dirección: bastidor, McPherson adelante (puntal con espiral, mangueta, bandeja, tirante y barra
// estabilizadora), la dirección del manual (volante y columna, piñón y cremallera oblicua al lado del conductor, varilla,
// palanca central y barras detrás del eje) y el puente trasero sobre paquetes de resortes por debajo, con sus
// amortiguadores y topes. Todo se mueve: las ruedas siguen el camino, la carrocería sube, cabecea y se inclina, y el
// volante gira la cadena completa. Las cotas que no da el manual son estimadas (ver datos).
import * as THREE from 'three';
import { WB, RW } from './geom.js';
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
  const A = (part, geo, kind, o = {}) => add(part, geo, kind, { ...o, ex: 'ex' in o ? o.ex : EX[part] });
  const D = (part, geo, kind, o = {}) => { const m = add(part, geo, kind, { ...o, ex: null }); m.userData.dyn = true; return m; };   // pieza que se mueve
  const unitZ = (geo) => geo.translate(0, 0, 0.5);
  const grp = (parent = root, p = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(...p); parent.add(g); g.updateMatrixWorld(true); return g; };
  const SIM = createSus();
  const groups = { delantera: [], direccion: [], volante: [], trasera: [], rueda: [] };

  // ════════ BASTIDOR: largueros, travesaño delantero, marco de la suspensión y travesaños de atrás ════════
  // Atrás los largueros suben sobre el puente: deja lugar al recorrido del eje y a los topes de goma (manual, fig. 16-2).
  const railShape = new THREE.Shape(); railShape.moveTo(-0.025, -0.05); railShape.lineTo(0.025, -0.05); railShape.lineTo(0.025, 0.05); railShape.lineTo(-0.025, 0.05); railShape.lineTo(-0.025, -0.05);
  const railY = x => (x > -1.18 ? 0.33 : x < -1.45 ? 0.53 + (x + 1.45) * -0.006 : 0.33 + 0.2 * (0.5 - 0.5 * Math.cos(Math.PI * (-1.18 - x) / 0.27)));
  for (const s of [1, -1]) {
    const pts = []; for (let x = 0.62; x >= -2.36; x -= 0.06) pts.push(V(x, railY(x), s * 0.4));
    A('bastidor', new THREE.ExtrudeGeometry(railShape, { steps: 90, extrudePath: new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1) }), 'steel');
  }
  // travesaño delantero: lleva los soportes de los tirantes y de la barra estabilizadora
  A('bastidor', rbox(0.06, 0.06, 0.85, 0.01), 'steel', { p: [0.50, 0.30, 0] });
  for (const s of [1, -1]) {
    A('bastidor', rbox(0.05, 0.11, 0.012, 0.003), 'steel', { p: [0.50, 0.215, s * 0.17] });
    A('bastidor', rbox(0.05, 0.11, 0.012, 0.003), 'steel', { p: [0.50, 0.215, s * 0.23] });
    A('bastidor', rbox(0.1, 0.012, 0.05, 0.003), 'steel', { p: [0.46, 0.262, s * 0.26] });   // apoyo de la barra estabilizadora
  }
  // marco de la suspensión (manual: «marco de suspensión»): bajo el eje, con los pivotes de las bandejas y la palanca central
  A('bastidor', rbox(0.07, 0.06, 0.86, 0.012), 'steel', { p: [0.0, 0.175, 0] });
  for (const s of [1, -1]) {
    A('bastidor', rbox(0.06, 0.14, 0.04, 0.008), 'steel', { p: [0.0, 0.255, s * 0.41] });                  // al larguero
    for (const dx of [-0.032, 0.032]) A('bastidor', rbox(0.006, 0.07, 0.06, 0.002), 'steel', { p: [dx, 0.16, s * 0.24] });   // horquilla del pivote de la bandeja
  }
  A('bastidor', rbox(0.15, 0.014, 0.08, 0.004), 'steel', { p: [0.07, 0.206, 0] });                         // brazo de la palanca central
  for (const [x, y] of [[-0.96, 0.33], [-1.52, railY(-1.52)], [-2.3, railY(-2.3)]]) A('bastidor', rbox(0.06, 0.07, 0.78, 0.01), 'steel', { p: [x, y, 0] });

  // ════════ ADELANTE: McPherson (manual secc. 16) ════════
  // Eje del pivote: de la rótula de la bandeja al apoyo de arriba del puntal (bajo el asiento). Avance 5° y pivote ≈ 10°.
  const FR = {};
  root.updateMatrixWorld(true);
  for (const s of [-1, 1]) {
    const i = s < 0 ? 0 : 1;
    const C0 = V(0, RW, s * 0.605), B0 = V(-0.010, 0.135, s * 0.565), T = V(-0.068, 0.800, s * 0.448), PI = V(0.0, 0.165, s * 0.24);
    const d0 = T.clone().sub(B0).normalize(), Lax = T.distanceTo(B0);
    const ax = t => B0.clone().addScaledVector(d0, t);                       // punto del eje a t m de la rótula
    const cg = grp(root, B0.toArray());                                       // la mangueta y todo lo que va con ella (rueda, disco, caliper)
    const L = p => V(p[0] - B0.x, p[1] - B0.y, p[2] - B0.z);
    // la rueda, el disco y el caliper pasan a colgar de la mangueta
    const wheelG = wheels[i === 0 ? 1 : 0].parent;                             // en van3d: [der., izq., tras. der., tras. izq.]
    const corner = BR.corners.f.find(c => c.s === s);
    for (const o of [wheelG, corner.rot, corner.cal]) cg.attach(o);
    // mangueta: cuerpo de fundición del pivote al puntal, maza, brazo de dirección y rótula
    const K = (geo, kind, p, o = {}) => A('mangueta', geo, kind, { parent: cg, p: L(p).toArray(), ...o });
    A('mangueta', tube([L([-0.012, 0.15, s * 0.556]), L([-0.016, 0.22, s * 0.552]), L([-0.024, 0.30, s * 0.54]), L([-0.03, 0.37, s * 0.528])], 0.021, false, 20), 'iron', { parent: cg });
    K(cylZ(0.042, 0.03, 24), 'iron', [0, RW, s * 0.552]);                     // asiento de la maza
    K(cylZ(0.024, 0.05, 16), 'machined', [0, RW, s * 0.575]);                  // mangón
    A('mangueta', tube([L([-0.018, 0.20, s * 0.552]), L([-0.08, 0.20, s * 0.545]), L([-0.144, 0.20, s * 0.533])], 0.012, false, 12), 'iron', { parent: cg });   // brazo de la dirección (hacia atrás)
    K(cylY(0.016, 0.03, 14), 'iron', [-0.144, 0.20, s * 0.533]);
    K(new THREE.SphereGeometry(0.022, 14, 10), 'iron', B0.toArray());          // rótula
    K(cylY(0.024, 0.02, 14, 0.016), 'rubber', [B0.x, B0.y + 0.022, B0.z]);     // guardapolvo
    K(cylY(0.011, 0.02, 6), 'steel', [B0.x, B0.y - 0.026, B0.z]);              // tuerca almenada
    // puntal: el cuerpo del amortiguador va apernado a la mangueta (se mueve con la rueda)
    const tubeG = grp(cg, [0, 0, 0]); tubeG.quaternion.setFromUnitVectors(Yv, d0);
    const TB = (geo, kind, t, o = {}) => A('susp_del', geo, kind, { parent: tubeG, p: [0, t, 0], ...o });
    TB(cylY(0.025, 0.29, 20), 'dark', 0.145 + 0.145, { cut: 'xray' });        // cuerpo (0,145–0,435)
    TB(cylY(0.0255, 0.012, 20), 'steel', 0.437);                               // sello de arriba
    TB(cylY(0.068, 0.006, 28), 'steel', 0.40);                                 // platillo de abajo del espiral
    TB(cylY(0.022, 0.18, 16), 'oil', 0.25, { op: 0.75 });                     // aceite (se ve en corte)
    for (const t of [0.19, 0.25]) TB(rbox(0.03, 0.016, 0.06, 0.004), 'iron', t, { r: [0, 0, 0] });   // orejas de la abrazadera con sus 2 pernos
    for (const t of [0.19, 0.25]) TB(cylX(0.006, 0.08, 8), 'chrome', t);
    // vástago, apoyo de arriba, platillo superior, tope de goma y fuelle: cuelgan del apoyo (carrocería)
    const top = grp(root, T.toArray());
    const TP = (geo, kind, y, o = {}) => A('susp_del', geo, kind, { parent: top, p: [0, -y, 0], ...o });
    TP(cylY(0.048, 0.022, 24), 'rubber', 0.012);                               // goma del apoyo (lo que se ve bajo el asiento)
    TP(cylY(0.06, 0.006, 24), 'steel', 0.0);
    TP(cylY(0.009, 0.03, 8), 'machined', -0.012);                              // tuerca del vástago
    TP(cylY(0.066, 0.006, 28), 'steel', 0.065);                                // platillo de arriba del espiral
    TP(cylY(0.022, 0.05, 16, 0.016), 'rubber', 0.11);                          // tope de goma
    const rod = D('susp_del', cylY(0.0105, 0.34, 12).translate(0, -0.17, 0), 'chrome', { parent: top, p: [0, -0.012, 0] });
    D('susp_del', cylY(0.021, 0.012, 16), 'machined', { parent: top, p: [0, -0.345, 0] });   // pistón con sus válvulas (en corte)
    const boot = D('susp_del', cylY(0.028, 1, 18).translate(0, -0.5, 0), 'rubber', { parent: top, p: [0, -0.13, 0], op: 0.92 });
    const coil = D('susp_del', helix(0.056, 0.215, 6, 0.0085).translate(0, 0.1075, 0), 'spring', { p: [0, 0, 0] });
    // bandeja: brazo inferior de la rótula al marco, con su buje
    const arm = D('bandeja', unitZ(rbox(0.05, 0.032, 1, 0.01)), 'steel', {});
    A('bandeja', cylX(0.026, 0.05, 18), 'rubber', { p: PI.toArray() });
    A('bandeja', cylX(0.008, 0.1, 8), 'chrome', { p: PI.toArray() });
    // tirante: de la bandeja hacia adelante y adentro, al soporte del travesaño (bujes de goma a cada lado)
    const TBk = V(0.50, 0.175, s * 0.20);
    const trod = D('tirante', unitZ(cylZ(0.011, 1, 12)), 'steel', {});
    for (const dx of [-0.028, 0.028]) A('tirante', cylZ(0.024, 0.016, 16), 'rubber', { p: [TBk.x + dx, TBk.y, TBk.z], r: [0, Math.atan2(0.25, 0.5) * -s + Math.PI / 2, 0] });
    A('tirante', cylX(0.012, 0.012, 6), 'steel', { p: [TBk.x + 0.05, TBk.y, TBk.z] });
    const tnut = D('tirante', new THREE.SphereGeometry(0.016, 10, 8), 'steel', {});
    // barra estabilizadora: brazo hacia atrás hasta la bandeja (buje, golilla y tuerca)
    const SB = V(0.43, 0.235, s * 0.35);
    const sarm = D('estabilizadora', unitZ(cylZ(0.0095, 1, 12)), 'bar', {});
    const sdrop = D('estabilizadora', unitZ(cylZ(0.0095, 1, 10)), 'bar', {});
    const sbush = D('estabilizadora', cylY(0.02, 0.04, 14), 'rubber', {});
    A('estabilizadora', new THREE.SphereGeometry(0.0095, 10, 8), 'bar', { p: SB.toArray() });
    FR[s] = { s, i, C0, B0, T, PI, d0, Lax, ax, cg, tubeG, top, rod, boot, coil, arm, trod, tnut, TBk, sarm, sdrop, sbush, SB, wheelG, corner };
    groups.delantera.push(cg, top);
  }
  groups.rueda = [FR[-1].wheelG];
  A('estabilizadora', tube([[0.43, 0.235, -0.35], [0.432, 0.236, -0.3], [0.432, 0.236, 0.3], [0.43, 0.235, 0.35]], 0.0095, false, 24), 'bar');
  for (const s of [1, -1]) { A('estabilizadora', cylZ(0.019, 0.04, 16), 'rubber', { p: [0.432, 0.236, s * 0.26] }); A('estabilizadora', rbox(0.045, 0.026, 0.03, 0.004), 'steel', { p: [0.442, 0.246, s * 0.26] }); }

  // ════════ DIRECCIÓN (manual secc. 17; el dibujo es de volante a la derecha y aquí va al revés) ════════
  const SY = STEER.y, P3 = (p, y) => V(p[0], y, p[1]);
  // volante y columna (fotos): el volante casi horizontal; la columna baja entre los pedales hasta un fuelle en el piso
  const DZ = -0.33, WC = V(0.29, 1.09, DZ), WN = V(-0.42, 0.9, 0).normalize();
  const wheelSG = grp(root, WC.toArray());
  { const yl = V(1, 0, 0).addScaledVector(WN, -WN.x).normalize(), xl = yl.clone().cross(WN); wheelSG.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xl, yl, WN)); }   // y del volante: hacia el parabrisas
  const wsp = grp(wheelSG);
  A('columna', new THREE.TorusGeometry(0.19, 0.016, 10, 48), 'dark', { parent: wsp });
  A('columna', cylZ(0.042, 0.05, 20), 'dark', { parent: wsp, p: [0, 0, -0.012] });
  A('columna', cylZ(0.034, 0.012, 20), 'plastic', { parent: wsp, p: [0, 0, 0.014] });    // botón de la bocina
  for (const a of [Math.PI / 2, Math.PI / 2 + 2.1, Math.PI / 2 - 2.1]) A('columna', rbox(0.17, 0.02, 0.012, 0.006).translate(0.085, 0, 0), 'dark', { parent: wsp, p: [0, 0, -0.01], r: [0, 0, a] });
  A('columna', cylZ(0.006, 0.02, 8), 'amber', { parent: wsp, p: [0, 0.17, 0.006], noAnchor: true, pick: false });   // marca de arriba: se ve cuánto se giró
  groups.volante.push(wheelSG);
  A('columna', tube([[0.283, 1.07, DZ], [0.33, 0.93, DZ], [0.385, 0.70, DZ], [0.43, 0.475, DZ]], 0.016, false, 30), 'dark');
  A('columna', tube([[0.31, 0.99, DZ], [0.36, 0.80, DZ]], 0.03, false, 6), 'plastic');
  A('columna', rbox(0.05, 0.03, 0.09, 0.006), 'steel', { p: [0.372, 0.80, DZ], r: [0, 0, -0.22] });
  A('columna', new THREE.ConeGeometry(0.04, 0.05, 18), 'rubber', { p: [0.433, 0.478, DZ] });
  // eje intermedio con dos crucetas hasta el piñón, en la punta de afuera de la caja
  const PIN = P3(STEER.Eout, SY.rack).add(V(-0.008, 0.035, 0.012));
  A('columna', tube([[0.432, 0.45, DZ], [0.405, 0.42, -0.334], [PIN.x + 0.03, PIN.y + 0.05, PIN.z + 0.004], [PIN.x + 0.004, PIN.y + 0.012, PIN.z]], 0.011, false, 20), 'steel');
  for (const q of [[0.418, 0.436, -0.332], [PIN.x + 0.024, PIN.y + 0.04, PIN.z + 0.003]]) A('columna', new THREE.SphereGeometry(0.017, 10, 8), 'steel', { p: q });
  // caja de dirección: tubo de aluminio oblicuo, con el piñón arriba en la punta de afuera
  const dir3 = V(STEER.dir[0], 0, STEER.dir[1]), Eo = P3(STEER.Eout, SY.rack), Ei = P3(STEER.Ein, SY.rack);
  const Hin = Ei.clone().addScaledVector(dir3, -0.085);
  { const g = unitZ(cylZ(0.021, 1, 20)); const m = A('direccion', g, 'alu', { cut: 'xray' }); span(m, Eo.clone().addScaledVector(dir3, -0.02), Hin); }
  A('direccion', cylY(0.028, 0.07, 20), 'alu', { p: [PIN.x, PIN.y - 0.03, PIN.z], cut: 'xray' });
  for (const t of [0.05, 0.19]) { const p = Eo.clone().addScaledVector(dir3, t); A('direccion', rbox(0.05, 0.05, 0.05, 0.008), 'rubber', { p: [p.x, p.y + 0.005, p.z] }); A('direccion', rbox(0.06, 0.008, 0.075, 0.003), 'steel', { p: [p.x, p.y + 0.032, p.z] }); }
  const rackG = grp(root, [0, 0, 0]);
  { const m = A('direccion', unitZ(cylZ(0.0105, 1, 12)), 'machined', { parent: rackG, ex: null }); span(m, Eo.clone().addScaledVector(dir3, 0.01), Ei); m.updateMatrix();
    for (let k = 0; k < 14; k++) { const p = Eo.clone().addScaledVector(dir3, 0.03 + k * 0.006); A('direccion', rbox(0.016, 0.006, 0.004, 0.001), 'machined', { parent: rackG, p: [p.x, p.y + 0.009, p.z], ex: null, r: [0, Math.atan2(STEER.dir[0], STEER.dir[1]), 0] }); }
    A('direccion', new THREE.SphereGeometry(0.016, 12, 10), 'steel', { parent: rackG, p: Ei.toArray(), ex: null }); }
  const pinion = grp(root, [PIN.x, PIN.y - 0.03, PIN.z]);
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; A('direccion', rbox(0.006, 0.03, 0.005, 0.001), 'machined', { parent: pinion, p: [Math.cos(a) * 0.012, 0, Math.sin(a) * 0.012], r: [0, -a, 0], ex: null }); }
  A('direccion', cylY(0.011, 0.034, 12), 'machined', { parent: pinion, ex: null });
  const rboot = D('direccion', unitZ(cylZ(0.019, 1, 16)), 'rubber', {});          // fuelle de la punta de la cremallera
  // varilla de arrastre, palanca central y barras
  const dragG = D('palanca_central', unitZ(cylZ(0.0105, 1, 12)), 'bar', {});
  const dragEnd = D('palanca_central', new THREE.SphereGeometry(0.017, 12, 10), 'iron', {});
  const PV = P3(STEER.PV, SY.lever);
  A('palanca_central', cylY(0.013, 0.09, 12), 'machined', { p: [PV.x, PV.y - 0.012, PV.z] });   // perno del pivote
  const lever = grp(root, PV.toArray());
  { const F0 = P3(STEER.F0, SY.drag).sub(PV), T0 = P3(STEER.T0, SY.tie).sub(PV);
    A('palanca_central', cylY(0.03, 0.05, 20), 'iron', { parent: lever, ex: null });
    const lf = A('palanca_central', unitZ(rbox(0.034, 0.022, 1, 0.006)), 'iron', { parent: lever, ex: null }); span(lf, V(0, 0.008, 0), F0);
    const lr = A('palanca_central', unitZ(rbox(0.04, 0.024, 1, 0.006)), 'iron', { parent: lever, ex: null }); span(lr, V(0, -0.012, 0), T0.clone().add(V(0, 0.004, 0)));
    A('palanca_central', cylY(0.016, 0.03, 12), 'iron', { parent: lever, p: F0.toArray(), ex: null });
    for (const s of [-1, 1]) A('palanca_central', new THREE.SphereGeometry(0.015, 12, 10), 'iron', { parent: lever, p: [T0.x, T0.y, s * STEER.tz], ex: null }); }
  const ties = {};
  for (const s of [-1, 1]) {
    ties[s] = { rod: D('barras_dir', unitZ(cylZ(0.0095, 1, 12)), 'bar', {}), sleeve: D('barras_dir', unitZ(cylZ(0.014, 1, 14)), 'steel', {}),
      end: D('barras_dir', new THREE.SphereGeometry(0.019, 12, 10), 'iron', {}), boot: D('barras_dir', new THREE.SphereGeometry(0.017, 12, 8), 'rubber', {}) };
  }
  groups.direccion.push(rackG, lever, pinion);

  // ════════ ATRÁS: puente rígido bajo largueros, paquetes de resortes por debajo del puente (manual, fig. 16-2) ════════
  const RA = grp(root, [-WB, RW, 0]);
  for (const o of [DR.axle, ...wheels.slice(2).map(w => w.parent), ...BR.corners.r.flatMap(c => [c.rot, c.plate])]) RA.attach(o);
  const LEAF = { n: 5, t: 0.0062, gap: 0.0012, w: 0.05, xF: -WB + 0.47, xR0: -WB - 0.48, yF: 0.33, sh: { x: -WB - 0.505, y: 0.445, L: 0.095 }, seat: RW - 0.038, half: [0.475, 0.39, 0.31, 0.23, 0.15] };
  const RS = {};
  for (const s of [-1, 1]) {
    const z = s * VEH.zs;
    // hojas: tiras que se curvan según la carga (se rehacen sus vértices)
    const leaves = [];
    for (let k = 0; k < LEAF.n; k++) {
      const N = k === 0 ? 48 : 30, geo = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * 4 * 3), idx = [];
      for (let j = 0; j < N; j++) for (let f = 0; f < 4; f++) { const a = j * 4 + f, b = j * 4 + (f + 1) % 4, c = a + 4, d = b + 4; idx.push(a, c, b, b, c, d); }
      idx.push(0, 1, 2, 0, 2, 3); const e = N * 4; idx.push(e, e + 2, e + 1, e, e + 3, e + 2);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
      const m = D('susp_tras', geo, 'spring', { double: true }); m.frustumCulled = false; leaves.push({ m, N, k });
    }
    const eyeF = A('susp_tras', new THREE.TorusGeometry(0.017, 0.0065, 8, 18), 'spring', { p: [LEAF.xF, LEAF.yF, z] });
    A('susp_tras', cylZ(0.013, 0.06, 12), 'rubber', { p: [LEAF.xF, LEAF.yF, z] });
    A('susp_tras', rbox(0.05, railY(LEAF.xF) - 0.05 - LEAF.yF + 0.03, 0.07, 0.006), 'steel', { p: [LEAF.xF, (railY(LEAF.xF) - 0.05 + LEAF.yF) / 2 + 0.01, z] });   // soporte del ojo fijo
    A('susp_tras', rbox(0.05, 0.05, 0.075, 0.006), 'steel', { p: [LEAF.sh.x, LEAF.sh.y + 0.02, z] });                                        // soporte del gemelo
    A('susp_tras', cylZ(0.011, 0.075, 10), 'chrome', { p: [LEAF.sh.x, LEAF.sh.y, z] });
    const eyeR = D('susp_tras', new THREE.TorusGeometry(0.017, 0.0065, 8, 18), 'spring', { p: [LEAF.xR0, 0.35, z] });
    const shk = [-1, 1].map(d => D('susp_tras', unitZ(rbox(0.024, 0.008, 1, 0.003)), 'steel', {}));
    // abrazaderas en U, placa y asiento: van con el puente
    for (const dx of [-0.045, 0.045]) {
      A('susp_tras', tube([[dx, -0.09, z - 0.034], [dx, 0.0, z - 0.034], [dx, 0.04, z - 0.022], [dx, 0.047, z], [dx, 0.04, z + 0.022], [dx, 0.0, z + 0.034], [dx, -0.09, z + 0.034]], 0.0055, false, 24), 'steel', { parent: RA });
      for (const dz of [-0.034, 0.034]) A('susp_tras', cylY(0.009, 0.012, 6), 'steel', { parent: RA, p: [dx, -0.094, z + dz] });
    }
    A('susp_tras', rbox(0.14, 0.008, 0.09, 0.003), 'steel', { parent: RA, p: [0, -0.087, z] });
    A('susp_tras', rbox(0.1, 0.008, 0.06, 0.003), 'steel', { parent: RA, p: [0, -0.04, z] });
    // amortiguador: abajo en la placa, detrás del puente; arriba en un soporte del larguero, por dentro
    const lo = V(-0.07, -0.09, s * 0.355), up = V(-WB - 0.12, railY(-WB - 0.12) - 0.045, s * 0.37);
    A('amort_tras', rbox(0.03, 0.03, 0.03, 0.006), 'steel', { parent: RA, p: [lo.x, lo.y + 0.004, lo.z] });
    A('amort_tras', rbox(0.04, 0.03, 0.04, 0.006), 'steel', { p: [up.x, up.y + 0.02, up.z] });
    const body = D('amort_tras', unitZ(cylZ(0.024, 0.17, 18).translate(0, 0, -0.5 + 0.085)), 'dark', { cut: 'xray' });
    const cover = D('amort_tras', unitZ(cylZ(0.028, 0.12, 18).translate(0, 0, -0.5 + 0.06)), 'dark', {});
    const srod = D('amort_tras', unitZ(cylZ(0.0085, 0.25, 10).translate(0, 0, -0.5 + 0.125)), 'chrome', {});
    const eyes = [0, 1].map(() => D('amort_tras', cylZ(0.013, 0.03, 12), 'rubber', {}));
    // tope de goma bajo el larguero, sobre el puente
    const sy = RW + 0.047 + VEH.gapR;                                          // la abrazadera en U lo toca después de 10 cm (est.)
    const stop = A('topes', cylY(0.026, 0.035, 16, 0.018), 'rubber', { p: [-WB + 0.02, sy + 0.0175, s * 0.42] });
    stop.userData.dyn = true;
    A('topes', rbox(0.07, railY(-WB) - 0.05 - sy - 0.035 + 0.004, 0.06, 0.003), 'steel', { p: [-WB + 0.02, (railY(-WB) - 0.05 + sy + 0.035) / 2, s * 0.42] });
    RS[s] = { s, z, leaves, eyeF, eyeR, shk, lo, up, body, cover, srod, eyes, stop };
  }
  groups.trasera.push(RA);
  // el tope de goma de adelante va dentro del puntal; los de atrás se pintan cuando el puente los toca
  const stops = [FR[-1].top.children.find(m => m.geometry.type === 'CylinderGeometry' && m.position.y < -0.1), FR[1].top.children.find(m => m.geometry.type === 'CylinderGeometry' && m.position.y < -0.1), RS[-1].stop, RS[1].stop];
  stops.forEach(m => { if (m) m.userData.dyn = true; });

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
      b.position.set(cx, 0.624 + 0.14 + lay * 0.285, cz);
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
  // mangueta: la bandeja gira en su pivote hasta que la rueda sube «c» respecto de la carrocería; el eje del puntal pasa
  // siempre por el apoyo de arriba (eso cambia un poco la caída); la dirección gira todo alrededor de ese eje
  function frontPose(f, c, delta) {
    const a0 = f.B0.clone().sub(f.PI);
    const posAt = beta => {
      const g = -f.s * beta, cy = Math.cos(g), sy = Math.sin(g);
      const B = V(f.PI.x + a0.x, f.PI.y + a0.y * cy - a0.z * sy, f.PI.z + a0.y * sy + a0.z * cy);
      const d = f.T.clone().sub(B).normalize(); _q.setFromUnitVectors(f.d0, d);
      const C = f.C0.clone().sub(f.B0).applyQuaternion(_q).add(B);
      return { B, d, q: _q.clone(), C };
    };
    let beta = Math.asin(Math.max(-0.6, Math.min(0.6, c / 0.33))), p = posAt(beta);
    for (let k = 0; k < 3; k++) { const e = p.C.y - f.C0.y - c; const p2 = posAt(beta + 1e-3), dd = (p2.C.y - p.C.y) / 1e-3; if (Math.abs(dd) < 1e-6) break; beta -= e / dd; p = posAt(beta); }
    _q2.setFromAxisAngle(p.d, delta);
    f.cg.position.copy(p.B); f.cg.quaternion.copy(_q2).multiply(p.q);
    return p;
  }
  const leafY = (xr, L, x, ym, yEye, half) => { const u = Math.min(1, Math.abs(x - xr) / L), flat = 0.05 / L; const k = Math.max(0, (u - flat) / (1 - flat)); return ym + (yEye - ym) * k * k; };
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
    rackG.position.copy(dir3).multiplyScalar(u);
    pinion.rotation.y = -u / STEER.rPin;
    wsp.rotation.z = r.sw * Math.PI / 180;
    lever.rotation.y = l.phi;
    const Rj = Ei.clone().addScaledVector(dir3, u), Fw = P3(STEER.F0, SY.drag).sub(PV).applyAxisAngle(Yv, l.phi).add(PV);
    span(dragG, Rj, Fw); dragEnd.position.copy(Fw);
    span(rboot, Hin, Rj.clone().addScaledVector(dir3, -0.012));
    // adelante
    for (const s of [-1, 1]) {
      const f = FR[s], c = r.c[f.i], dl = s < 0 ? l.dL : l.dR;
      const p = frontPose(f, c, dl); st.frontPose[s] = p;
      // puntal: el vástago apunta a la mangueta; el espiral entre sus dos platillos
      const dn = p.B.clone().sub(f.T).normalize();
      f.top.quaternion.setFromUnitVectors(V(0, -1, 0), dn);
      const seatLo = p.B.clone().addScaledVector(p.d, 0.40), seatUp = f.T.clone().addScaledVector(dn, 0.065);
      const Lc = span(f.coil, seatLo, seatUp, Yv, false); f.coil.quaternion.setFromUnitVectors(Yv, _c.copy(seatUp).sub(seatLo).normalize()); f.coil.scale.set(1, Lc / 0.215, 1);
      const tubeTop = p.B.clone().addScaledVector(p.d, 0.44), bootLen = Math.max(0.02, f.T.distanceTo(tubeTop) - 0.13 + 0.01);
      f.boot.scale.set(1, bootLen, 1);
      // bandeja, tirante y barra estabilizadora
      span(f.arm, f.PI, p.B);
      const TA = f.PI.clone().lerp(p.B, 0.62).add(V(0.0, -0.012, 0));
      span(f.trod, TA, f.TBk.clone().add(V(0.05, 0, 0))); f.tnut.position.copy(TA);
      const SA = f.PI.clone().lerp(p.B, 0.40).add(V(0, 0.018, 0)), Dp = SA.clone().add(V(0, 0.06, 0));
      span(f.sarm, f.SB, Dp); span(f.sdrop, Dp, SA, Xv); f.sbush.position.copy(SA).add(V(0, 0.012, 0));
      // barra de dirección: de la palanca central al brazo de la mangueta
      const J = P3(STEER.side[s].J0, SY.tie).sub(PV).applyAxisAngle(Yv, l.phi).add(PV);
      const Aw = V(-0.144, 0.20, s * 0.533).sub(f.B0).applyQuaternion(f.cg.quaternion).add(f.cg.position);
      const T = ties[s];
      span(T.rod, J, Aw); span(T.sleeve, J.clone().lerp(Aw, 0.48), J.clone().lerp(Aw, 0.68)); T.end.position.copy(Aw).add(V(0, 0.012, 0)); T.boot.position.copy(J.clone().lerp(Aw, 0.92));
    }
    // atrás: el puente sube y se inclina; cada paquete se curva entre su ojo fijo, el centro y el gemelo
    const cL = r.c[2], cR = r.c[3], psi = (cL - cR) / (2 * VEH.zs);
    RA.position.set(-WB, RW + (cL + cR) / 2, 0); RA.rotation.set(psi, 0, 0);
    RA.updateMatrix();
    for (const s of [-1, 1]) {
      const R = RS[s];
      const seat = V(0, LEAF.seat - RW, R.z).applyMatrix4(RA.matrix);          // asiento del paquete (bajo el puente)
      const xc = seat.x, ym = seat.y - 0.003;
      // el gemelo bascula para que el largo de la hoja maestra no cambie
      let xR = LEAF.xR0, yR = 0.35;
      for (let k = 0; k < 3; k++) {
        const hr = xc - xR, a = yR - ym, arc = 0.48 + (2 / 3) * (0.35 - 0.245) ** 2 / 0.48;
        const want = arc - (2 / 3) * a * a / Math.max(0.2, hr);
        xR = xc - want; const dx = xR - LEAF.sh.x; yR = LEAF.sh.y - Math.sqrt(Math.max(1e-6, LEAF.sh.L ** 2 - dx * dx));
      }
      R.eyeR.position.set(xR, yR, R.z);
      R.shk.forEach((m, k) => span(m, V(LEAF.sh.x, LEAF.sh.y, R.z + (k ? 0.032 : -0.032)), V(xR, yR, R.z + (k ? 0.032 : -0.032)), Zv));
      for (const lf of R.leaves) {
        const { m, N, k } = lf, pos = m.geometry.attributes.position.array;
        const off = k * (LEAF.t + LEAF.gap), half = LEAF.half[k];
        const xa = k === 0 ? xR : xc - half, xb = k === 0 ? LEAF.xF : xc + half;
        for (let j = 0; j <= N; j++) {
          const x = xa + (xb - xa) * j / N;
          const front = x > xc, Lh = front ? LEAF.xF - xc : xc - xR, yE = front ? LEAF.yF : yR;
          const yc = leafY(xc, Lh, x, ym - off, yE - off, half);
          const corners = [[yc + LEAF.t / 2, -LEAF.w / 2], [yc + LEAF.t / 2, LEAF.w / 2], [yc - LEAF.t / 2, LEAF.w / 2], [yc - LEAF.t / 2, -LEAF.w / 2]];
          for (let f = 0; f < 4; f++) { const o = (j * 4 + f) * 3; pos[o] = x; pos[o + 1] = corners[f][0]; pos[o + 2] = R.z + corners[f][1]; }
        }
        m.geometry.attributes.position.needsUpdate = true;
        if (!m.geometry.attributes.normal || st.normals !== true) m.geometry.computeVertexNormals();
        m.geometry.computeBoundingSphere();
      }
      // amortiguador: el cuerpo sale de abajo, la funda y el vástago bajan del soporte de arriba
      const lo = R.lo.clone().applyMatrix4(RA.matrix), up = R.up;
      span(R.body, lo, up, Xv, false);
      span(R.cover, up, lo, Xv, false); span(R.srod, up, lo, Xv, false);
      R.eyes[0].position.copy(lo); R.eyes[1].position.copy(up);
    }
    st.normals = true;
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
  return { sim: SIM, set, tick, pose, paint, setActive, steerStatic, groups, get result() { return st.last || SIM.result(); }, layoutCargo, planes: {}, bind() {}, setCuts() {} };
}
