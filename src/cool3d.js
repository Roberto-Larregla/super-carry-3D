// Refrigeración del SK410 (manual secc. 6, fotos bajo los dos asientos y catálogo de repuestos).
// Radiador de flujo descendente, atravesado entre los largueros, justo delante del motor y sobre la palanca central de la
// dirección: estanques de plástico negro engrapados a un panal de 488 × 240 × 43 mm; lugar, tres fotos de este furgón. La tapa va al lado del conductor (se ve
// levantando su asiento) y las dos mangueras al lado del copiloto, por la cara de atrás. El carenado lleva el aire al ventilador,
// que queda unos 6 cm más abajo y 5 más a la izquierda que el centro del panal, apernado a la polea de la bomba.
// El termostato va parado sobre la salida de agua del múltiple de admisión; de ahí salen la manguera superior, la de derivación,
// que baja directo a la toma de agua del block, y la de ida de la calefacción. A la toma llegan la manguera inferior, que pasa
// por fuera y por debajo del alternador, y la vuelta de la calefacción (lámina 6-4 del manual). Las dos de la calefacción se van
// hacia adelante por el lado del copiloto (foto 6-16). Recorridos medidos a ojo en esa lámina y esas fotos: aproximados.
// El depósito transparente va junto a la torre izquierda (foto). Planchas de los lados y tapa superior: lámina 25 del catálogo.
// Esta simulación es la del único motor del modelo: corre siempre, también fuera de la vista Refrigeración (advance).
import * as THREE from 'three';
import { flank, fold, loft, outward, smooth } from './frame3d.js';
import { TILT, PITCH } from './geom.js';
import { boxFront } from './seatbox3d.js';
import { fillet } from './shift3d.js';
import { CK, PROC, coolInit, coolStep, coolRead, coolColor, potInit, potStep, applyFail, refill, warmUp, setTemp } from './coolsim.js';

const RAD = new THREE.Vector3(-0.028, 0.5205, -0.003), RL = 0;          // centro del panal: tres fotos de este furgón bajo el asiento del copiloto (± 5 mm). La boca, a la altura que se ve en un furgón gemelo (±1 cm)
const CW = 0.488, CHt = 0.24, CD = 0.043;                           // panal
const TH = 0.038, TA = 0.024, TD = 0.043, TW = CW + 0.004, HP = 0.004;   // estanques (el de arriba, TA, es más bajo) y placas de los tubos
const YT = CHt / 2 + HP + TA / 2, YB = -(CHt / 2 + HP + TH / 2);     // centro de cada estanque
const XCAP = 0.007, ZCAP = -0.168, ZIN = 0.1265, ZOUT = 0.125, ZDR = -0.138, YCAP = 0.1680;       // boca (conductor) y su alto, entrada y salida (copiloto), tapón
const DEP = new THREE.Vector3(-0.156, 0.5665, -0.3215);             // depósito: detrás de la torre del puntal, por dentro (fotos de un furgón gemelo)
const DW = 0.095, DH = 0.175, DZ = 0.085;                           // medidas del depósito; el alto, por la manguera de adentro, de 170 mm
const POTP = new THREE.Vector3(1.0, 0, -0.85);                      // olla de la prueba del termostato, en el piso
const YRES0 = DEP.y - DH / 2 + 0.006, RESK = 1 / (DW * DZ * 1000);  // fondo y metros por litro del depósito

// puntas de las mangueras de la calefacción en el motor (furgón): sale del termostato y vuelve a la toma de agua
export const HEATW = { out: [-0.2684, 0.6200, -0.0520], ret: [-0.3045, 0.4835, 0.0840] };

export function buildCooling(ctx, { eng, E, HT }) {
  const { V, rbox, cylX, cylY, cylZ, tube, helix, add, group } = ctx;
  const root = ctx.world.root;
  const EL = (x, y, z) => eng.localToWorld(V(x, y, z));
  const ELa = a => EL(a[0], a[1], a[2]);
  const P3 = p => (p.isVector3 ? p : V(...p));
  const dyn = m => { m.userData.dyn = true; return m; };
  const planes = { rad: new THREE.Plane(V(0, 1, 0), 1e4), resv: new THREE.Plane(V(0, 1, 0), 1e4) };
  const EXV = { radiador: [0.3, 0.02, 0], tapa_radiador: [0.3, 0.28, -0.04], carenado: [0.16, 0.02, 0], mangueras: [0.18, 0.12, 0.05], deposito: [0.2, 0.18, -0.12] };
  const A = (part, geo, kind, o = {}) => add(part, geo, kind, { ex: 'ex' in o ? o.ex : EXV[part], ...o });
  const pts = E.pts;
  const fanW = ELa(pts.fan.toArray()), W2 = (x, y, z) => eng.worldToLocal(V(x, y, z));       // furgón → marco del motor
  const press = [];

  // ════════ RADIADOR (marco propio: x a través del panal, y hacia arriba, z a lo ancho) ════════
  ctx.setLevel('ref');
  const rg = group('radiador', root, RAD.toArray(), EXV.radiador); rg.rotation.z = RL; rg.updateMatrixWorld(true);
  const R = (geo, kind, o = {}) => add(o.part || 'radiador', geo, kind, { parent: rg, ex: null, ...o });
  const RW = (x, y, z) => rg.localToWorld(V(x, y, z));
  // panal: tubos planos verticales y aletas onduladas entre ellos
  const PITCH = 0.0125, NT = Math.floor(CW / PITCH), TT = 0.0022;
  const tz = i => -CW / 2 + PITCH / 2 + i * PITCH;
  { const tubes = [];
    for (let i = 0; i < NT; i++) { const g = new THREE.BoxGeometry(CD - 0.002, CHt + 0.004, TT); g.translate(0, 0, tz(i)); tubes.push(g); }
    R(mergeGeos(tubes), 'dark', { cut: 'rad', double: true, press: 'c_core' });
    const pos = [], FP = 0.005;
    for (let i = 0; i < NT - 1; i++) {
      const z0 = tz(i) + TT / 2, z1 = tz(i + 1) - TT / 2; let left = true;
      for (let y = -CHt / 2; y < CHt / 2 - 1e-6; y += FP) {
        const y1 = Math.min(CHt / 2, y + FP), za = left ? z0 : z1, zb = left ? z1 : z0, x0 = -CD / 2 + 0.002, x1 = CD / 2 - 0.002;
        pos.push(x0, y, za, x0, y1, zb, x1, y1, zb, x0, y, za, x1, y1, zb, x1, y, za); left = !left;
      }
    }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.computeVertexNormals();
    R(fg, 'fin', { cut: 'rad', double: true, press: 'c_core' });
    // marco lateral del panal
    for (const s of [-1, 1]) R(rbox(CD + 0.004, CHt + 0.01, 0.006, 0.002), 'steel', { p: [0, 0, s * (CW / 2 + 0.003)], cut: 'rad' }); }
  // placas de los tubos y estanques de plástico engrapados (fotos: dientes de metal a lo largo del borde)
  for (const [y, s] of [[CHt / 2 + HP / 2, 1], [-CHt / 2 - HP / 2, -1]]) {
    R(rbox(TD + 0.006, HP, TW, 0.0015), 'steel', { p: [0, y, 0], cut: 'rad' });
    const tabs = [];
    for (let z = -TW / 2 + 0.008; z < TW / 2 - 0.004; z += 0.0125) for (const x of [-1, 1]) { const g = new THREE.BoxGeometry(0.0012, 0.005, 0.004); g.translate(x * (TD / 2 + 0.0032), y + s * 0.0035, z); tabs.push(g); }
    R(mergeGeos(tabs), 'steel', { cut: 'rad' });
  }
  // el de abajo, con sus lomos redondos (lámina 25); el de arriba, abombado y liso, con la punta del copiloto un escalón más baja (tres fotos de este furgón, ± 3 mm)
  R(rbox(TD, TH, TW, 0.009), 'plastic', { p: [0, YB, 0], cut: 'rad', double: true, press: 'c_bot' });
  for (let i = 0; i < 9; i++) R(rbox(TD + 0.0050, TH + 0.0024, 0.0190, 0.0080), 'plastic', { p: [0, YB - 0.0012, ZCAP + 0.052 + i * 0.0355], cut: 'rad' });
  for (const s of [-1, 1]) R(cylZ(0.0085, 0.010, 12), 'plastic', { p: [0, YB, s * (TW / 2 + 0.004)], cut: 'rad' });   // pasadores de los costados
  { const y0 = CHt / 2 + HP, zR = TW / 2 - 0.0050, zL = -TW / 2 + 0.0010, S = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, U = Array.from({ length: 33 }, (_, k) => { const t = Math.PI * k / 32; return [Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** (2 / 2.7), Math.abs(Math.sin(t)) ** (2 / 2.7)]; });
    const alto = z => 0.0135 + (TA - 0.0135) * S((0.2166 - z) / 0.0046), ring = (z, k, q) => [[k, 0], ...U.map(([u, v]) => [u * k, 0.0030 + v * (alto(z) * q - 0.0030)]), [-k, 0]].map(([x, y]) => [x * TD / 2, y0 + y, z]);
    const Z = [[zR, 0.90, 0.62], [zR - 0.0008, 0.955, 0.82], [zR - 0.0022, 0.985, 0.94], [zR - 0.0045, 1, 1], ...[0.2350, 0.2280, 0.2205, 0.2180, 0.2166, 0.2158, 0.2150, 0.2143, 0.2136, 0.2128, 0.2120, 0.2100, 0.2050, 0.1900, 0.1500, 0.1000, 0.0500, 0, -0.0500, -0.1000, -0.1500, -0.2000].map(z => [z, 1, 1]), [zL + 0.0080, 1, 1], [zL + 0.0040, 0.985, 0.95], [zL + 0.0014, 0.95, 0.84], [zL, 0.89, 0.66]];
    R(smooth(outward(loft(Z.map(q => ring(...q)))), 0.6), 'plastic', { cut: 'rad', double: true, press: 'c_top' });
    R(new THREE.TorusGeometry(0.0040, 0.0005, 8, 26).rotateX(Math.PI / 2), 'plastic', { p: [-0.0040, y0 + TA - 0.0001, 0.2053], cut: 'rad' }); }       // marca redonda del molde
  // agua adentro de los estanques (se ve con el corte)
  const wTop = dyn(R(new THREE.BoxGeometry(TD - 0.012, TA - 0.0080, TW - 0.050), 'coolant', { p: [0, YT - 0.0015, -0.0150], op: 0.75, cut: 'rad', double: true, noAnchor: true, pick: false }));
  const wBot = dyn(R(new THREE.BoxGeometry(TD - 0.008, TH - 0.008, TW - 0.012), 'coolant', { p: [0, YB, 0], op: 0.75, cut: 'rad', double: true, noAnchor: true, pick: false }));
  // boca de llenado (lado conductor) con el tubito al depósito, entrada arriba y salida abajo (lado copiloto)
  const yTop = CHt / 2 + HP + TA;
  R(((L, n) => new THREE.LatheGeometry(L.map(q => new THREE.Vector2(...q)), n))([[0.0225, yTop - 0.0040], [0.0205, yTop + 0.0015], [0.0182, yTop + 0.0060], [0.0175, YCAP - 0.0090], [0.0175, YCAP - 0.0040], [0.0140, YCAP - 0.0040], [0.0140, yTop - 0.0040]], 32), 'plastic', { p: [XCAP, 0, ZCAP], cut: 'rad', double: true });          // cuello de la boca
  R(cylY(0.0165, 0.0140, 20), 'brass', { p: [XCAP, YCAP - 0.0030, ZCAP], cut: 'rad', double: true });
  R(cylY(0.0205, 0.0030, 22), 'brass', { p: [XCAP, YCAP + 0.0030, ZCAP], cut: 'rad' });
  const ovA = V(XCAP, YCAP + 0.0030, ZCAP - 0.0155), ovB = V(XCAP + 0.0010, YCAP + 0.0052, ZCAP - 0.0350);
  R(tube([ovA, ovA.clone().lerp(ovB, 0.5).add(V(0, 0.0006, 0)), ovB], 0.003), 'brass', {});
  const wNeck = dyn(R(cylY(0.0145, 0.0120, 18), 'coolant', { p: [XCAP, YCAP - 0.0040, ZCAP], op: 0.8, cut: 'rad', double: true, noAnchor: true, pick: false }));
  // entrada: un codo que sale de la cara de arriba, a 11 cm de la punta derecha, y se va hacia atrás, algo hacia abajo (fotos de este furgón)
  const CODO = [[-0.0885, 0.6578, 0.1350], [-0.0820, 0.6596, 0.1350], [-0.0660, 0.6638, 0.1343], [-0.0510, 0.6650, 0.1322], [-0.0395, 0.6632, 0.1297], [-0.0295, 0.6582, 0.1273], [-0.0230, 0.6500, 0.1258]].map(([x, y, z]) => [x - RAD.x, y - RAD.y, z - RAD.z]);
  R(tube(CODO, 0.0136, false, 60, 26), 'plastic', { cut: 'rad', press: 'c_top' }); { const p = V(...CODO[0]), d = V(...CODO[0]).sub(V(...CODO[1])).normalize(), m = R(new THREE.TorusGeometry(0.0134, 0.0014, 10, 30), 'plastic', { p: p.clone().addScaledVector(d, -0.0040).toArray(), cut: 'rad' }); m.quaternion.setFromUnitVectors(V(0, 0, 1), d); }
  R(new THREE.SphereGeometry(0.0135, 30, 18), 'plastic', { p: [CODO[5][0] + 0.0010, yTop - 0.0088, CODO[5][2]], s: [1.75, 0.92, 1.45], cut: 'rad', press: 'c_top' });
  R(cylX(0.0205, 0.012, 22), 'plastic', { p: [-TD / 2 - 0.003, YB, ZOUT], press: 'c_bot' }); R(cylX(0.0155, 0.036, 20), 'plastic', { p: [-TD / 2 - 0.016, YB, ZOUT], press: 'c_bot' });    // salida, por la cara de atrás
  // tapón de vaciado (abajo, por la cara de atrás, al lado del conductor) con su aleta
  const drainH = new THREE.Group(); drainH.position.set(-TD / 2 - 0.004, YB + 0.002, ZDR); drainH.rotation.z = Math.PI / 2; rg.add(drainH);
  const drainG = new THREE.Group(); drainH.add(drainG);
  add('radiador', cylY(0.011, 0.014, 16), 'white', { parent: drainG, ex: null });
  add('radiador', rbox(0.004, 0.012, 0.024, 0.0015), 'white', { parent: drainG, ex: null, p: [0, 0.012, 0] });
  dyn(drainG.children[0]); dyn(drainG.children[1]);
  // soportes (lámina 25): a cada costado del panal, una lengüeta con sus agujeros; ahí se aperna una plancha distinta por lado (25.8 y 25.9), que
  // cierra el paso entre el radiador y el frente de la caja de los asientos; arriba, entre las dos, una tapa de lata (25.11)
  for (const y of [-CHt / 2 + 0.066, CHt / 2 - 0.022]) { R(rbox(0.0260, 0.0300, 0.0030, 0.001), 'steel', { p: [0.0220, y, -(CW / 2 + 0.0125)] }); R(rbox(0.0040, 0.0300, 0.0090, 0.001), 'steel', { p: [0.0105, y, -(CW / 2 + 0.0085)] });
    const q = [0.0260, y, -(CW / 2 + 0.0178)]; R(cylZ(0.0085, 0.0014, 18), 'steel', { p: q }); R(cylZ(0.0062, 0.0056, 6), 'chrome', { p: [q[0], q[1], q[2] - 0.0034] }); }
  for (const y of [-0.0350, CHt / 2 - 0.022]) { R(cylZ(0.0085, 0.0014, 18), 'plated', { p: [0.0060, y, 0.2528] }); R(cylZ(0.0062, 0.0056, 6), 'plated', { p: [0.0060, y, 0.2562] }); }          // la del copiloto va directa contra el costado
  { const T = 0.0016, circ = (x, y, r, n = 18) => Array.from({ length: n }, (_, k) => [x + r * Math.cos(k / n * 2 * Math.PI), y - r * Math.sin(k / n * 2 * Math.PI)]), arcN = (x, y, r) => Array.from({ length: 9 }, (_, k) => { const a = Math.PI / 2 + k / 8 * Math.PI; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
    // contorno de costado [x, y]: atrás abraza el radiador; adelante sigue el frente de la caja, baja en punta y trae una muesca redonda
    const ZP = { 1: 0.2475, [-1]: RAD.z - CW / 2 - 0.0157 }, XR0 = RAD.x - 0.0180, zs0 = ZP[1], wx = y => boxFront(y, zs0) - 0.0050, YTP = 0.6600, up = [0.6540, 0.6440, 0.6300, 0.6140, 0.5960];
    const side = (low, nx, ny) => [[XR0, 0.4600], [XR0, YTP], [wx(YTP) - 0.0060, YTP], ...up.filter(y => y > ny + nx + 0.004).map(y => [wx(y), y]), [wx(ny + nx), ny + nx], ...arcN(wx(ny), ny, nx), [wx(ny - nx), ny - nx], [wx(low + 0.0280), low + 0.0280], [wx(low) - 0.0070, low + 0.0060], [wx(low) - 0.0220, low], [wx(low) - 0.0360, low], [0.0480, (low + 0.4600) / 2 + 0.0020]];
    const der = [[-0.0498, 0.4700], [-0.0498, 0.6400], [-0.0300, 0.6425], [-0.0080, 0.6500], [0.0140, YTP], ...side(0.4700, 0.0265, 0.5800).slice(2)];
    for (const [s, P, H] of [[1, der, [[0.0520, 0.5550, 0.0150], [0.0290, 0.6440, 0.0040]]], [-1, side(0.4450, 0.0190, 0.5250), [[0.0850, 0.5850, 0.0040], [0.0560, 0.4750, 0.0055], [-0.0250, 0.6380, 0.0040]]]]) {
      const z = ZP[s], w = s * T;
      A('radiador', flank(P, Math.min(z, z + w), Math.max(z, z + w), H.map(h => circ(...h))), s > 0 ? 'plated' : 'dark', { double: true });
      A('radiador', flank(fold([[s > 0 ? 0.0160 : XR0, YTP], [wx(YTP) - 0.0060, YTP]], -T), Math.min(z, z + s * 0.0200), Math.max(z, z + s * 0.0200)), 'dark');                                  // orilla de arriba, donde se atornilla la tapa
      const yf = s > 0 ? 0.5180 : 0.5790; A('radiador', rbox(T, 0.0560, 0.0180, 0.0006), 'dark', { p: [wx(yf) + 0.0006, yf, z + s * 0.0090] }); for (const y of [yf + 0.0170, yf - 0.0170]) { A('radiador', cylX(0.0080, 0.0014, 18), 'steel', { p: [wx(yf) - 0.0009, y, z + s * 0.0100] }); A('radiador', cylX(0.0060, 0.0050, 6), 'chrome', { p: [wx(yf) - 0.0038, y, z + s * 0.0100] }); }   // pestaña y pernos al frente de la caja
      if (s < 0) A('radiador', rbox(0.0040, 0.1300, 0.0040, 0.0015), 'dark', { p: [0.0660, 0.5700, z + w + 0.0012 * s] });                                                  // nervio de la izquierda
      A('radiador', cylY(0.0080, 0.0014, 18), 'steel', { p: [0.0440, YTP + 0.0008, z + s * 0.0100] }); A('radiador', cylY(0.0060, 0.0050, 6), 'chrome', { p: [0.0440, YTP + 0.0040, z + s * 0.0100] }); }
    const Z0 = ZP[-1] - 0.0173, Z1 = ZP[1] + 0.0173, C = [[0.0350, 0.0052], [0.0375, 0.0004], [0.0420, 0.0004], [0.0440, -0.0030], [0.0540, -0.0030], [0.0560, 0.0004], [0.0620, 0.0004], [0.0650, -0.0040]], end = C.map(([x, y], i) => [x, i === 0 ? y : 0.0004]);   // tapa angosta con un hundido a lo largo, bajo la orilla de adelante de la plataforma
    const zs = [Z0, Z0 + 0.040, Z0 + 0.052, ...Array.from({ length: 6 }, (_, k) => Z0 + 0.052 + (Z1 - Z0 - 0.104) * (k + 1) / 7), Z1 - 0.052, Z1 - 0.040, Z1];
    A('radiador', smooth(loft(zs.map((z, i) => { const k = i < 2 || i > zs.length - 3 ? 0 : 1; return fold(C.map(([x, y], j) => [x, end[j][1] + (y - end[j][1]) * k]), T).map(([x, y]) => [x, YTP - 0.0004 + y, z]); })), 0.5), 'dark', { double: true }); }
  // la derecha trae atrás una pestaña ancha con ranuras y un perno, y de su esquina sale una oreja apernada junto al estanque de arriba (tres fotos de este furgón, ± 4 mm)
  { const PX = z => -0.0507 - (z - 0.2490) * 0.36, O = fillet([[0.2476, 0.6400], [0.2520, 0.6445], [0.2630, 0.6415], [0.2780, 0.6330], [0.2822, 0.5790], [0.2690, 0.5710], [0.2700, 0.5620], [0.2846, 0.5490], [0.2876, 0.4900], [0.2476, 0.4900]], [0, 0.003, 0.006, 0.006, 0.004, 0.003, 0.004, 0.006, 0, 0], 4);
    const sh = new THREE.Shape(O.map(([z, y]) => new THREE.Vector2(z, y))), slot = (z0, z1, y0, y1, r) => { const h = new THREE.Path(), a = Math.atan2(y1 - y0, z1 - z0); h.absarc(z1 - r * Math.cos(a), y1 - r * Math.sin(a), r, a - Math.PI / 2, a + Math.PI / 2, false); h.absarc(z0 + r * Math.cos(a), y0 + r * Math.sin(a), r, a + Math.PI / 2, a + Math.PI * 1.5, false); h.closePath(); sh.holes.push(h); };
    slot(0.2637, 0.2760, 0.6274, 0.6283, 0.0032); slot(0.2679, 0.2798, 0.5433, 0.5449, 0.0024); slot(0.2693, 0.2823, 0.5204, 0.5246, 0.0020); slot(0.2707, 0.2840, 0.4989, 0.5015, 0.0024);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.0016, bevelEnabled: false, curveSegments: 10 }), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getX(i), y = p.getY(i), d = p.getZ(i); p.setXYZ(i, PX(z) - d, y, z); } g.index ? 0 : 0; g.computeVertexNormals(); A('radiador', g, 'plated', { double: true });
    // la oreja sale de la esquina, se apoya ladeada contra un bolsillo del estanque y se aperna a la tuerca que va adentro
    const N = V(0, 0.470, 0.883).normalize(), G = new THREE.Matrix4().makeBasis(V(1, 0, 0), V().crossVectors(N, V(1, 0, 0)), N).setPosition(0, 0.6604, 0.2388), E1 = (geo, kind, x = 0, v = 0, n = 0, o = {}) => A('radiador', geo.translate(x, v, n).applyMatrix4(G), kind, o);
    const oreja = new THREE.Shape(fillet([[-0.0505, -0.0212], [-0.0300, -0.0148], [-0.0279, -0.0095], [-0.0290, -0.0025], [-0.0345, 0.0098], [-0.0410, 0.0128], [-0.0463, 0.0150], [-0.0498, 0.0085], [-0.0530, -0.0060]], [0, 0.003, 0.003, 0.004, 0.003, 0.003, 0.003, 0.004, 0], 4).map(q => new THREE.Vector2(...q)));
    E1(new THREE.ExtrudeGeometry(oreja, { depth: 0.0018, bevelEnabled: false, curveSegments: 8 }), 'plated', 0, 0, -0.0018); E1(cylZ(0.0082, 0.0016, 28), 'plated', -0.0389, 0.0057, 0.0008); E1(cylZ(0.0056, 0.0042, 6), 'plated', -0.0389, 0.0057, 0.0037);
    E1(rbox(0.0108, 0.0108, 0.0050, 0.0006), 'plated', -0.0389, 0.0057, -0.0062); for (const [x, w, z, d] of [[-0.0464, 0.0026, -0.0098, 0.0160], [-0.0314, 0.0026, -0.0098, 0.0160], [-0.0389, 0.0176, -0.0170, 0.0026]]) E1(rbox(w, 0.0260, d, 0.0007), 'plastic', x, -0.0010, z);
    A('radiador', cylX(0.0080, 0.0014, 20), 'plated', { p: [PX(0.2696) - 0.0024, 0.5990, 0.2696] }); A('radiador', cylX(0.0062, 0.0052, 6), 'plated', { p: [PX(0.2696) - 0.0056, 0.5990, 0.2696] }); A('radiador', cylX(0.0030, 0.0180, 12), 'plated', { p: [PX(0.2696) - 0.0080, 0.5990, 0.2696] }); }
  rg.updateMatrixWorld(true);
  const neckW = RW(XCAP, YCAP + 0.006, ZCAP), outEndW = RW(-TD / 2 - 0.034, YB, ZOUT);
  const ovEndW = RW(ovB.x, ovB.y, ovB.z);

  // ════════ TAPA DEL RADIADOR (0,9 kg/cm²): válvula de presión con resorte y de vacío al centro ════════
  const capG = group('tapa_radiador', rg, [XCAP, YCAP + 0.0075, ZCAP], [0, 0.28, -0.04]);
  const CA = (geo, kind, o = {}) => add('tapa_radiador', geo, kind, { parent: capG, ex: null, cut: 'rad', ...o });
  CA(new THREE.SphereGeometry(0.0220, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2.4), 'chrome', { p: [0, -0.001, 0], s: [1, 0.44, 1], double: true });
  CA(cylY(0.0225, 0.004, 28), 'chrome', { p: [0, -0.001, 0] });
  CA(new THREE.CircleGeometry(0.0135, 24).rotateX(-Math.PI / 2), 'label', { p: [0, 0.0095, 0] });            // advertencia amarilla
  for (const s of [-1, 1]) CA(rbox(0.0130, 0.0060, 0.0130, 0.0028), 'chrome', { p: [0, 0.0006, s * 0.0230] });                               // dos orejas: van a lo ancho, una sobre el tubito
  CA(cylY(0.013, 0.012, 18), 'steel', { p: [0, -0.01, 0], double: true });                                    // cuerpo que entra en la boca
  const pv = new THREE.Group(); pv.position.set(0, -0.019, 0); capG.add(pv);                                  // válvula de presión
  add('tapa_radiador', cylY(0.0135, 0.003, 20), 'rubber', { parent: pv, ex: null, cut: 'rad' });
  add('tapa_radiador', cylY(0.009, 0.0012, 18), 'steel', { parent: pv, ex: null, cut: 'rad', p: [0, 0.002, 0] });
  const pspr = add('tapa_radiador', helix(0.0065, 0.012, 4, 0.0007), 'spring', { parent: capG, ex: null, cut: 'rad', p: [0, -0.0115, 0] });
  const vv = add('tapa_radiador', cylY(0.004, 0.002, 12), 'brass', { parent: pv, ex: null, cut: 'rad', p: [0, -0.003, 0] });   // válvula de vacío
  [pv, pspr, vv].forEach(dyn);
  const capHome = capG.position.clone();

  // ════════ CARENADO: plancha contra el panal, con el techo en pendiente y un aro hondo alrededor del ventilador, abierto por abajo. Formas y lugar: tres fotos de este furgón (± 4 mm); el lado del conductor, supuesto ════════
  { const X0 = -0.0520, XA = -0.1155, YA = fanW.y, ZA = fanW.z, RA = 0.1495, HA = RA * Math.sin(Math.PI * 2 / 3), Y0 = 0.3985, Y1 = 0.6470, ZL = -0.2500, ZR = 0.2465, YP = 0.3900;      // plano de la plancha, canto de atrás del aro, su centro y radio, y orillas
    const smax = (...v) => { const k = 0.0035; return k * Math.log(v.reduce((q, x) => q + Math.exp(x / k), 0)); }, cara = (y, z) => { const q = smax(X0 - 0.9205 * (Y1 - y), 0.0161 - 0.2517 * y + 0.2933 * z, 0.0161 - 0.2517 * y - 0.2933 * (z + 0.0040)), t = Math.max(0, Math.min(1, (y - 0.6310) / 0.0035)); return -smax(-X0, -q) + 0.0026 * t * t * (3 - 2 * t) * (q < X0 ? 1 : 0); };
    const M = 16, N = 132, TC1 = Math.PI - Math.atan2(HA, YA - Y0), inn = th => { const a = Math.abs(th), k = a < Math.PI * 2 / 3 ? RA : HA / Math.sin(a); return [YA + Math.cos(th) * k, ZA + Math.sin(th) * k]; }, out = th => { const c = Math.cos(th), q = Math.sin(th); let t = 9; if (c > 1e-6) t = Math.min(t, (Y1 - YA) / c); if (c < -1e-6) t = Math.min(t, (Y0 - YA) / c); if (q > 1e-6) t = Math.min(t, (ZR - ZA) / q); if (q < -1e-6) t = Math.min(t, (ZL - ZA) / q); return [YA + c * t, ZA + q * t]; };
    const cor = [[Y1, ZR], [Y0, ZR], [Y1, ZL], [Y0, ZL]].map(([y, z]) => Math.atan2(z - ZA, y - YA)), TT = [...Array.from({ length: N + 1 }, (_, i) => -TC1 + 2 * TC1 * i / N), ...cor].sort((p, q) => p - q);
    const grid = L => { const n = L[0].length, pos = [], idx = []; for (const l of L) for (const p of l) pos.push(...p); for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < n - 1; i++) { const u = j * n + i; idx.push(u, u + n, u + 1, u + 1, u + n, u + n + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g.translate(-RAD.x, -RAD.y, -RAD.z); };
    const CAR = (g, o = {}) => add('carenado', g, 'plastic', { parent: rg, ex: EXV.carenado, double: true, ...o });
    CAR(smooth(grid(Array.from({ length: M + 1 }, (_, j) => TT.map(th => { const [a, b] = inn(th), [c, d] = out(th), t = j / M, y = a + (c - a) * t, z = b + (d - b) * t; return [cara(y, z), y, z]; }))), 0.5));
    CAR(smooth(grid([TT.map(th => { const [c, d] = out(th); return [cara(c, d), c, d]; }), TT.map(th => { const [c, d] = out(th); return [X0 + 0.0020, c, d]; })]), 0.5));                                                              // canto contra el panal
    const aro = [[YP, ZA - HA], ...TT.map(inn), [YP, ZA + HA]]; CAR(smooth(grid([0, 1, 2, 3, 4, 5, 6].map(k => aro.map(([y, z]) => { const x = Math.min(cara(Math.max(y, Y0), z), -0.0915 * (y < Y0 ? 1 : 0)); return [x + (XA - x) * k / 6, y, z]; }))), 0.6));
    CAR(tube(aro.map(([y, z]) => [XA - RAD.x, y - RAD.y, z - RAD.z]), 0.0013, false, 160, 8));                                                                                             // canto de atrás del aro
    for (const [y, z] of [[0.5350, -0.2360], [0.4120, -0.2360], [0.4700, 0.2320], [0.4120, 0.2320]]) { const x = cara(y, z); add('carenado', cylX(0.0045, 0.012, 6), 'steel', { parent: rg, ex: EXV.carenado, p: [Math.min(x, X0) - 0.0020 - RAD.x, y - RAD.y, z - RAD.z] }); }
  }

  // ════════ DEPÓSITO (de plástico claro; en Refrigeración se trasluce, con FULL y LOW; la manguera llega a 10 mm del fondo) ════════
  const resG = group('deposito', root, [0, 0, 0], EXV.deposito);
  const RS = (geo, kind, o = {}) => add('deposito', geo, kind, { parent: resG, ex: null, ...o });
  RS(rbox(DW, DH, DZ, 0.02), 'resv', { p: DEP.toArray(), opIn: { ref: 0.5 }, double: true });
  const DC = [DEP.x + 0.0030, DEP.y + DH / 2, DEP.z - 0.0100], DN = [DC[0] + 0.0310, DC[1] + 0.0150, DC[2] + 0.0100];                     // centro de su tapa y punta de la boquilla, que mira hacia la boca del radiador
  RS(cylY(0.0215, 0.0100, 24), 'resv', { p: [DC[0], DC[1] + 0.0050, DC[2]] }); RS(cylY(0.0095, 0.0070, 18), 'resv', { p: [DC[0], DC[1] + 0.0130, DC[2]] });
  RS(tube([[DC[0], DC[1] + 0.0140, DC[2]], [DC[0] + 0.0120, DC[1] + 0.0150, DC[2] + 0.0040], DN], 0.0036), 'white', {});
  RS(tube([[DC[0], DC[1] + 0.0060, DC[2]], [DC[0], DEP.y, DC[2]], [DC[0], YRES0 + 0.01, DC[2]]], 0.0032), 'hose', { op: 0.7 });
  const resLiq = dyn(RS((() => { const a = DW / 2 - 0.0070, b = DZ / 2 - 0.0070, r = 0.0150, s = new THREE.Shape(); for (const [k, x, y] of [[0, a - r, b - r], [1, r - a, b - r], [2, r - a, r - b], [3, a - r, r - b]]) s.absarc(x, y, r, k * Math.PI / 2, (k + 1) * Math.PI / 2); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.5).rotateX(-Math.PI / 2); })(), 'coolant', { op: 0.72, noAnchor: true, pick: false }));      // de alto 1: se estira según el nivel
  // marcas FULL y LOW en la cara de afuera (hacia la puerta del conductor)
  const markTex = txt => { const c = document.createElement('canvas'); c.width = 128; c.height = 40; const x = c.getContext('2d');
    x.fillStyle = 'rgba(20,22,24,0.85)'; x.fillRect(0, 34, 128, 4); x.font = '700 26px Archivo, sans-serif'; x.fillText(txt, 4, 28);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const marks = [];
  for (const [txt, L] of [['FULL', CK.resFull], ['LOW', CK.resLow]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.0125), new THREE.MeshBasicMaterial({ map: markTex(txt), transparent: true, depthWrite: false }));
    m.position.set(DEP.x + 0.01, YRES0 + L * RESK + 0.004, DEP.z - DZ / 2 - 0.0008); m.rotation.y = Math.PI; m.userData.noBox = true; m.visible = false; resG.add(m); marks.push(m);
  }
  const resHome = resG.position.clone();

  // ════════ TERMOSTATO: caja parada sobre la salida de agua del múltiple, termostato de cera y tapa con el codo de salida ════════
  ctx.setLevel('eng+ref');
  const TC = V(-0.3114, 0.6209, -0.0100), tcG = new THREE.Group();                        // asiento del termostato (furgón)
  tcG.position.copy(W2(TC.x, TC.y, TC.z)); tcG.rotation.x = -TILT; eng.add(tcG);     // grupo con los ejes del furgón
  const thHold = group('termostato', tcG, [0, 0, 0], [0.05, 0.18, 0.05]), TP = (part, geo, kind, o = {}) => add(part, geo, kind, { parent: thHold, ex: null, ...o });
  const XR = { double: true, cut: 'xray' };
  TP('termostato', new THREE.CylinderGeometry(0.0265, 0.0250, 0.030, 28, 1, true), 'alu', { p: [0, -0.0165, 0], ...XR });          // caja
  TP('termostato', cylY(0.0250, 0.003, 28), 'alu', { p: [0, -0.0325, 0], ...XR });
  for (const y of [-0.0032, 0.0036]) { TP('termostato', cylY(0.0295, 0.0062, 30), 'alu', { p: [0, y, 0], ...XR }); for (const s of [-1, 1]) TP('termostato', cylY(0.0098, 0.0062, 18), 'alu', { p: [s * 0.0300, y, -s * 0.0150], ...XR }); }   // pestañas
  for (const s of [-1, 1]) TP('termostato', cylY(0.0062, 0.0060, 6), 'chrome', { p: [s * 0.0300, 0.0098, -s * 0.0150] });
  TP('termostato', new THREE.SphereGeometry(0.0262, 26, 10, 0, Math.PI * 2, 0, Math.PI / 2), 'alu', { p: [0, 0.0066, 0], s: [1, 0.92, 1], press: 'c_up', ...XR });
  const thOut = [[0.002, 0.0125, 0.006], [0.010, 0.0170, 0.024], [0.0190, 0.0215, 0.0420], [0.0260, 0.0255, 0.0560]];               // codo de salida: hacia el copiloto y algo adelante
  TP('termostato', tube(thOut, 0.0150, false, 24), 'alu', { press: 'c_up' });
  { const d = V(...thOut[3]).sub(V(...thOut[2])).normalize(), m = TP('termostato', new THREE.TorusGeometry(0.0150, 0.0016, 6, 22), 'alu', { p: V(...thOut[3]).addScaledVector(d, -0.003).toArray() }); m.quaternion.setFromUnitVectors(V(0, 0, 1), d); }
  // termostato de cera (eje parado): pestaña con la válvula de purga, puente, cápsula, válvula y resorte
  const thermG = new THREE.Group(); thHold.add(thermG); const thermo = mkThermostat(thermG, 'termostato');
  // salida de la derivación (abajo de la caja, al frente) y niple de la calefacción (al costado izquierdo)
  TP('tubo_agua', cylY(0.0078, 0.018, 16), 'alu', { p: [0.004, -0.0420, 0.012] });
  TP('termostato', tube([[0.014, -0.012, -0.010], [0.029, -0.009, -0.017], [0.0380, -0.0050, -0.0270], [HEATW.out[0] - TC.x, HEATW.out[1] - TC.y, HEATW.out[2] - TC.z]], 0.0080), 'alu', {});

  // ════════ TOMA DE AGUA: codo de fundición apernado al block, detrás de la bomba; recibe la manguera inferior, la derivación y la vuelta de la calefacción ════════
  const TQ = (part, geo, kind, o = {}) => add(part, geo, kind, { parent: eng, ex: [0.03, 0, 0.14], ...o });
  const IX = -0.070, INL = [[IX, 0.110, 0.066], ...[[0.5216, 0.0084], [0.5292, 0.0262], [0.5282, 0.0470], [0.5240, 0.0690], [0.5180, 0.0920]].map(([y, z]) => W2(-0.3041, y, z).toArray())], T0 = V(...INL[0]), T1 = V(...INL[2]), NIP = V(...INL[5]);          // sale del block y se tiende hacia afuera: así llega la manguera en las fotos de este furgón
  TQ('tubo_agua', tube(INL, 0.0172, false, 50), 'alu', { press: 'c_in' });
  TQ('tubo_agua', rbox(0.050, 0.056, 0.008, 0.005), 'alu', { p: [IX, 0.110, 0.0735] });
  for (const s of [-1, 1]) TQ('tubo_agua', cylZ(0.0062, 0.008, 6), 'chrome', { p: [IX + s * 0.0185, 0.110 + s * 0.0200, 0.0805] });
  { const d = NIP.clone().sub(V(...INL[4])).normalize(); TQ('tubo_agua', new THREE.TorusGeometry(0.0172, 0.0016, 8, 28), 'alu', { p: NIP.clone().addScaledVector(d, -0.0040).toArray() }).quaternion.setFromUnitVectors(V(0, 0, 1), d); }
  const byTop = V(TC.x + 0.004, TC.y - 0.051, TC.z + 0.012), byN = W2(TC.x + 0.007, TC.y - 0.0845, TC.z + 0.019);                                  // la derivación baja derecho a la toma
  TQ('tubo_agua', tube([[IX + 0.002, 0.106, 0.093], byN], 0.0078, false, 12), 'alu', {});
  const BY = [W2(byTop.x, byTop.y + 0.012, byTop.z), W2(byTop.x, byTop.y - 0.004, byTop.z), W2(TC.x + 0.0062, TC.y - 0.067, TC.z + 0.015), W2(TC.x + 0.0072, TC.y - 0.089, TC.z + 0.020)];
  TQ('tubo_agua', tube(BY, 0.0100, false, 30), 'hose', { press: 'c_byp' });
  const HRN = W2(...HEATW.ret);
  TQ('tubo_agua', tube([W2(-0.3043, 0.5190, 0.0560), W2(-0.3045, 0.4990, 0.0690), HRN], 0.0065), 'alu', {});

  // ════════ MANGUERAS DEL RADIADOR (van y vuelven por el lado del copiloto) ════════
  ctx.setLevel('ref');
  const thW3 = a => TC.clone().add(V(...a).applyAxisAngle(V(0, 0, 1), PITCH)), thOutW = thW3(thOut[3]), nipW = ELa(NIP.toArray());
  // la de arriba da una vuelta sobre el alternador, hacia el copiloto, y llega al codo desde atrás; la de abajo pasa por fuera y por debajo de él y sube a la toma (tres fotos de este furgón, ± 5 mm)
  const UP = [thW3(thOut[2]), thOutW, thOutW.clone().addScaledVector(thOutW.clone().sub(thW3(thOut[2])).normalize(), 0.0200), V(-0.2735, 0.6500, 0.1050), V(-0.2680, 0.6500, 0.1370), V(-0.2560, 0.6500, 0.1750), V(-0.2440, 0.6440, 0.2030), V(-0.2280, 0.6380, 0.2200), V(-0.2030, 0.6320, 0.2230), V(-0.1790, 0.6320, 0.2110), V(-0.1600, 0.6390, 0.1890), V(-0.1460, 0.6480, 0.1660), V(-0.1280, 0.6520, 0.1460), V(-0.1050, 0.6540, 0.1350), V(-0.0820, 0.6596, 0.1350), V(-0.0660, 0.6638, 0.1343), V(-0.0580, 0.6650, 0.1331)];
  const LO = [V(outEndW.x + 0.020, outEndW.y, outEndW.z), outEndW.clone(), V(-0.0960, 0.3775, 0.1262), V(-0.1130, 0.3795, 0.1390), V(-0.1250, 0.3821, 0.1610), V(-0.1340, 0.3852, 0.1880), V(-0.1440, 0.3878, 0.2110), V(-0.1590, 0.3885, 0.2300), V(-0.1800, 0.3890, 0.2400), V(-0.2090, 0.3890, 0.2440), V(-0.2350, 0.3905, 0.2455), V(-0.2552, 0.3962, 0.2450), V(-0.2790, 0.4070, 0.2430), V(-0.2945, 0.4240, 0.2400), V(-0.3000, 0.4460, 0.2380), V(-0.3003, 0.4640, 0.2327), V(-0.3005, 0.4768, 0.2255), V(-0.3014, 0.4850, 0.2130), V(-0.3024, 0.4890, 0.1960), V(-0.3032, 0.4980, 0.1600), V(-0.3038, 0.5090, 0.1240), nipW, ELa(INL[4])], LOM = LO.slice(0, -1).concat([nipW.clone().lerp(ELa(INL[4]), 0.45)]);
  A('mangueras', tube(UP, 0.0185, false, 130), 'hose', { press: 'c_up' });
  A('mangueras', tube(LOM, 0.0200, false, 130), 'hose', { press: 'c_low' });
  const clamp3 = (part, p, d, r, o = {}) => { const m = A(part, new THREE.TorusGeometry(r, 0.0022, 6, 22), 'steel', { p: p.toArray(), ...o }); m.lookAt(p.clone().add(d)); return m; };
  const dirAt = (Q, end) => (end ? Q[Q.length - 1].clone().sub(Q[Q.length - 2]) : Q[0].clone().sub(Q[1])).normalize();
  // abrazaderas de cinta con su tornillo sin fin; aim: hacia dónde queda el tornillo
  for (const [Q, e, r, aim] of [[UP, 0, 0.0194, [-0.7, 0.2, 0.7]], [UP, 1, 0.0194, [-0.3, -0.1, 1]], [LOM, 0, 0.0209, [-1, 0.2, 0.4]], [LOM, 1, 0.0209, [0, 0, 1]]]) { const d = dirAt(Q, e), p = (e ? Q[Q.length - 1] : Q[0]).clone().addScaledVector(d, -0.011), y = V(...aim).addScaledVector(d, -V(...aim).dot(d)).normalize(), z = d.clone().cross(y), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, y, z)), B = (geo, kind, a = 0, o = {}) => A('mangueras', geo, kind, { p: p.clone().addScaledVector(y, a).toArray(), ...o }).quaternion.copy(q);
    B(new THREE.CylinderGeometry(r, r, 0.0115, 48, 1, true).rotateZ(Math.PI / 2), 'plated', 0, { double: true }); B(rbox(0.0130, 0.0085, 0.0150, 0.0015), 'plated', r + 0.0035); B(cylZ(0.0040, 0.0230, 18), 'plated', r + 0.0045); B(cylZ(0.0052, 0.0050, 6), 'plated', r + 0.0045); }
  // manguera del depósito: del tubito de la boca a la tapa del depósito
  const RH = [ovEndW, ...[[-0.0235, 0.6935, -0.2260], [-0.0310, 0.6905, -0.2570], [-0.0530, 0.6845, -0.2870], [-0.0900, 0.6770, -0.3060]].map(q => V(...q)), V(DN[0] + 0.0020, DN[1], DN[2]), V(DN[0] - 0.0100, DN[1], DN[2] - 0.0030)];      // 200 mm de punta a punta
  A('deposito', tube(RH, 0.0042, false, 60), 'hose', { ex: null, parent: resG });

  // ════════ OLLA PARA PROBAR EL TERMOSTATO (manual 6-3), en el piso junto al furgón ════════
  const potG = new THREE.Group(); potG.position.copy(POTP); potG.visible = false; root.add(potG);
  const PO = (part, geo, kind, o = {}) => add(part, geo, kind, { parent: potG, ex: null, noAnchor: true, pick: false, ...o });
  { const wall = new THREE.CylinderGeometry(0.085, 0.08, 0.115, 40, 1, true);
    PO('olla', wall, 'alu', { p: [0, 0.0775, 0], double: true, op: 0.4 });
    PO('olla', cylY(0.08, 0.004, 40), 'alu', { p: [0, 0.022, 0] });
    PO('olla', new THREE.TorusGeometry(0.085, 0.0035, 6, 40).rotateX(Math.PI / 2), 'alu', { p: [0, 0.135, 0] });
    for (const s of [-1, 1]) PO('olla', new THREE.TorusGeometry(0.02, 0.004, 6, 16, Math.PI).rotateY(Math.PI / 2), 'dark', { p: [0, 0.118, s * 0.09], r: [0, 0, s * Math.PI / 2] });
    PO('olla', cylY(0.079, 0.088, 36), 'water', { p: [0, 0.068, 0], op: 0.28 });
    PO('olla', cylY(0.11, 0.016, 36), 'dark', { p: [0, 0.008, 0] });                                       // anafe
    PO('olla', new THREE.TorusGeometry(0.045, 0.004, 6, 30).rotateX(Math.PI / 2), 'iron', { p: [0, 0.019, 0] }); }
  const flame = dyn(PO('olla', new THREE.TorusGeometry(0.038, 0.005, 6, 30).rotateX(Math.PI / 2), 'flame', { p: [0, 0.02, 0] }));
  PO('olla', cylX(0.003, 0.22, 8), 'iron', { p: [0, 0.142, 0] });                                            // varilla de la que cuelga
  PO('olla', cylY(0.0007, 0.035, 6), 'steel', { p: [0, 0.124, 0] });
  const potTh = new THREE.Group(); potTh.position.set(0, 0.075, 0); potTh.rotation.x = Math.PI; potG.add(potTh);
  const potThermo = mkThermostat(potTh, 'olla', { pick: false, noAnchor: true });
  // termómetro de vidrio con su columna roja
  PO('olla', cylY(0.005, 0.2, 12), 'glassc', { p: [0.052, 0.12, 0.028], op: 0.45 });
  const thermCol = dyn(PO('olla', cylY(0.0022, 1, 8), 'red', { p: [0.052, 0.03, 0.028] }));
  for (let k = 0; k <= 10; k++) PO('olla', rbox(0.005, 0.0008, 0.001, 0.0003), 'dark', { p: [0.0575, 0.045 + k * 0.014, 0.028] });   // 0 a 100 °C cada 10
  const potBox = new THREE.Box3().setFromCenterAndSize(POTP.clone().add(V(0, 0.085, 0)), V(0.2, 0.17, 0.2));

  // ════════ RECORRIDOS DEL AGUA Y DEL AIRE (puntos animados) ════════
  const curve = Q => new THREE.CatmullRomCurve3(Q.map(P3), false, 'catmullrom', 0.35);
  const E3 = a => ELa(a.toArray ? a.toArray() : a);
  const pumpC = E3(pts.pump), thW = TC.clone();
  const MOTOR = [[0.010, 0.123, 0.043], [-0.010, 0.112, -0.010], [-0.040, 0.112, -0.046], [-0.128, 0.122, -0.049], [-0.206, 0.128, -0.049], [-0.284, 0.134, -0.046],
    [-0.325, 0.150, 0.0], [-0.318, 0.174, 0.036], [-0.290, 0.199, 0.030], [-0.206, 0.2015, 0.028], [-0.128, 0.2015, 0.034], [-0.074, 0.2015, 0.050], [-0.062, 0.202, 0.078], [-0.072, 0.194, 0.118]].map(E3).concat([V(-0.3136, 0.5999, -0.0100), V(TC.x, TC.y - 0.024, TC.z)]);
  const RADIN = [thW, V(TC.x, TC.y + 0.012, TC.z + 0.004), thW3(thOut[1]), ...UP, V(-0.0395, 0.6632, 0.1297), V(-0.0230, 0.6500, 0.1258)];
  const LANES = [-0.2, -0.1, 0, 0.1, 0.2].map(z => [RW(0, YT, ZIN), RW(0, YT, (ZIN + z) / 2), RW(0, YT - 0.01, z), RW(0, CHt / 2, z), RW(0, 0, z), RW(0, -CHt / 2, z), RW(0, YB + 0.01, z), RW(0, YB, (z + ZOUT) / 2), RW(0, YB, ZOUT)]);
  const toPump = [E3(T1), E3(T0), E3([-0.050, 0.112, 0.056]), E3([-0.018, 0.120, 0.048]), pumpC];
  const RADOUT = [RW(0, YB, ZOUT), outEndW, ...LO.slice(1), ...toPump];
  const BYP = [V(TC.x, TC.y - 0.020, TC.z), ...BY.map(E3), E3(byN), ...toPump];
  const MANI = [V(TC.x, TC.y - 0.016, TC.z), V(TC.x + 0.026, TC.y - 0.008, TC.z - 0.022), V(...HEATW.out)];
  const RET = [V(...HEATW.ret), E3([IX, 0.082, 0.1150]), ...toPump];
  const RES = [neckW.clone().add(V(0, -0.012, 0)), RW(ovA.x, ovA.y, ovA.z), ovEndW, ...RH.slice(1), V(DEP.x + 0.012, DEP.y + DH / 2, DEP.z + 0.01), V(DEP.x + 0.012, YRES0 + 0.01, DEP.z + 0.01)];
  const DRAIN = [RW(-TD / 2 - 0.012, YB, ZDR), RW(-TD / 2 - 0.030, YB - 0.030, ZDR), RW(-TD / 2 - 0.036, YB - 0.12, ZDR), V(RAD.x - TD / 2 - 0.038, 0.02, RAD.z + ZDR)];
  const NECKB = [RW(XCAP, YCAP - 0.012, ZCAP), RW(XCAP, YCAP + 0.014, ZCAP), RW(XCAP, YCAP + 0.09, ZCAP), RW(XCAP, YCAP + 0.15, ZCAP)];
  const RESB = [V(DEP.x + 0.012, YRES0 + 0.012, DEP.z + 0.01), V(DEP.x + 0.01, DEP.y, DEP.z + 0.005), V(DEP.x + 0.008, DEP.y + DH / 2 - 0.01, DEP.z)];
  const POTB = [V(POTP.x - 0.03, 0.028, POTP.z), V(POTP.x - 0.025, 0.07, POTP.z + 0.015), V(POTP.x - 0.02, 0.11, POTP.z - 0.01)];
  // aire: entra por abajo y por delante, cruza el panal, pasa por el ventilador y sale por encima y por debajo del motor
  const AIRL = [];
  for (const yy of [-0.075, 0.055]) for (const zz of [-0.16, 0.0, 0.17]) {
    const f = RW(0.075, yy, zz), c0 = RW(0.03, yy, zz), c1 = RW(-0.03, yy, zz);
    AIRL.push([V(0.46, 0.16, RAD.z + zz * 0.7), V(0.26, 0.27, RAD.z + zz * 0.8), V(0.115, 0.405 + (yy + 0.08) * 0.4, RAD.z + zz * 0.9), f, c0, c1, V(fanW.x - 0.01, fanW.y + yy * 0.8, fanW.z + zz * 0.45), V(fanW.x - 0.12, fanW.y + (yy + 0.01) * 2.6, fanW.z + zz * 1.25), V(-0.45, fanW.y + (yy + 0.01) * 3.0 - 0.02, RAD.z + zz * 1.3), V(-0.64, 0.20 + (yy + 0.075) * 1.6, RAD.z + zz * 1.2)]);
  }
  const RECIRC = [-0.17, 0.12].map(zz => [V(fanW.x - 0.06, fanW.y + 0.15, fanW.z + zz), V(fanW.x - 0.02, 0.682, RAD.z + zz * 1.1), V(0.020, 0.696, RAD.z + zz * 1.2), V(0.066, 0.650, RAD.z + zz * 1.2), RW(0.05, 0.06, zz), RW(-0.03, 0.04, zz)]);
  const PATHS = [];
  const addPath = (key, Q, kind, spacing) => { const cv = curve(Q), len = cv.getLength(), n = Math.max(3, Math.round(len / spacing)); PATHS.push({ key, cv, len, n, kind }); };
  addPath('motor', MOTOR, 'w', 0.022);
  addPath('radin', RADIN, 'w', 0.024);
  LANES.forEach((Q, i) => addPath('lane' + i, Q, 'w', 0.024));
  addPath('radout', RADOUT, 'w', 0.024);
  addPath('byp', BYP, 'w', 0.022);
  addPath('mani', MANI, 'w', 0.024);
  if (HT && HT.water) for (const k of ['ida', 'rad', 'vuelta']) { const cv = HT.water[k]; PATHS.push({ key: 'h_' + k, cv, len: cv.getLength(), n: Math.max(3, Math.round(cv.getLength() / 0.03)), kind: 'w' }); }
  addPath('ret', RET, 'w', 0.022);
  addPath('res', RES, 'w', 0.02);
  addPath('drain', DRAIN, 'w', 0.012);
  addPath('neckb', NECKB, 'b', 0.014);
  addPath('resb', RESB, 'b', 0.012);
  addPath('potb', POTB, 'b', 0.012);
  AIRL.forEach((Q, i) => addPath('air' + i, Q, 'a', 0.06));
  RECIRC.forEach((Q, i) => addPath('rec' + i, Q, 'a', 0.045));
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.beginPath(); x.arc(32, 32, 26, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 6; x.strokeStyle = 'rgba(20,24,30,0.55)'; x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const ring = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.beginPath(); x.arc(32, 32, 24, 0, Math.PI * 2); x.lineWidth = 7; x.strokeStyle = '#fff'; x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const pr = Math.min(window.devicePixelRatio || 1, 2), small = window.innerWidth < 900;
  const mkPoints = (n, size, tex) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-1000), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ size: size * pr, sizeAttenuation: false, vertexColors: true, map: tex, transparent: true, alphaTest: 0.2, depthTest: false, depthWrite: false }));
    m.frustumCulled = false; m.renderOrder = 3; m.userData.noBox = true; m.visible = false; root.add(m); return m;
  };
  const cnt = { w: 0, a: 0, b: 0 };
  for (const p of PATHS) { p.j0 = cnt[p.kind]; cnt[p.kind] += p.n; }
  const PTS = { w: mkPoints(cnt.w, small ? 3.6 : 5, dot), a: mkPoints(cnt.a, small ? 4.2 : 6, dot), b: mkPoints(cnt.b, small ? 4.2 : 6, ring) };
  const col = new THREE.Color(), pos = new THREE.Vector3();
  ctx.setLevel('van');

  // ════════ termostato de cera (lo usan el motor y la olla) ════════
  function mkThermostat(g, part, extra = {}) {
    const T = (geo, kind, o = {}) => add(part, geo, kind, { parent: g, ex: null, ...extra, ...o });
    T(new THREE.RingGeometry(0.017, 0.026, 28).rotateX(-Math.PI / 2), 'steel', { double: true });              // pestaña
    T(cylY(0.0018, 0.004, 8), 'brass', { p: [0.022, 0.001, 0] });                                               // válvula de purga
    for (const s of [-1, 1]) T(rbox(0.004, 0.016, 0.006, 0.001), 'steel', { p: [s * 0.012, 0.008, 0], r: [0, 0, -s * 0.5] });   // puente
    T(rbox(0.012, 0.003, 0.006, 0.001), 'steel', { p: [0, 0.015, 0] });
    T(cylY(0.0018, 0.022, 8), 'machined', { p: [0, 0.004, 0] });                                               // vástago fijo al puente
    for (const s of [-1, 1]) T(rbox(0.003, 0.03, 0.005, 0.001), 'steel', { p: [s * 0.0165, -0.016, 0] });      // marco de abajo
    T(rbox(0.036, 0.003, 0.005, 0.001), 'steel', { p: [0, -0.031, 0] });
    const mv = new THREE.Group(); g.add(mv);                                                                    // lo que se mueve
    add(part, cylY(0.0172, 0.0025, 26), 'brass', { parent: mv, ex: null, ...extra, p: [0, -0.0015, 0] });     // válvula
    add(part, cylY(0.0085, 0.022, 18), 'copper', { parent: mv, ex: null, ...extra, p: [0, -0.015, 0] });     // cápsula de cera
    const spr = add(part, helix(0.0125, 0.027, 4, 0.0011), 'spring', { parent: g, ex: null, ...extra });
    [mv, spr].forEach(dyn); mv.children.forEach(dyn);
    return { set(mm) { const d = mm / 1000; mv.position.y = -d; const top = -0.003 - d, bot = -0.03, h = Math.max(0.006, top - bot); spr.scale.y = h / 0.027; spr.position.y = (top + bot) / 2; } };
  }
  thermo.set(0); potThermo.set(0);

  // ════════ estado, animación y colores ════════
  const st = coolInit();
  st.active = false; st.cut = false; st.showW = true; st.showA = true; st.tw = 0; st.ta = 0; st.proc = null; st.pt = 0; st.pot = null; st.last = null;
  const fl = (t, a, b) => a + (b - a) * Math.max(0, Math.min(1, t));
  // durante el procedimiento manda el paso, no la simulación
  function procView() {
    const P = PROC[st.proc.step], k = Math.min(1, st.pt / 6), hot = P.hot ? fl(k, P.hot[0], P.hot[1]) : 20;
    const level = fl(k, P.level[0], P.level[1]);
    const open = Math.max(0, Math.min(1, (hot - 82) / 13));
    const q = P.run ? 14 : 0;
    return { proc: true, on: !!P.run, Te: hot, Ts: hot, Tr: P.run ? fl(open, 22, hot - 8) : 20, tIn: hot, tOut: P.run ? fl(open, 22, hot - 10) : 20, lift: open * 8, open,
      P: 0, res: st.proc.res ?? (P.resLevel ?? 0.38), Qp: q * (level > 0.5 ? 1 : 0.3), Qr: q * open * 0.6, Qb: q * (1 - open * 0.6) * 0.75, Qh: 0, rpm: P.run ? 900 : 0,
      air: P.run ? 1 : 0.05, airFan: P.run ? 0.95 : 0, TairIn: 20, TairOut: 20 + open * 10, boil: 0, vent: 0, ret: 0, gas: 0, level, drain: !!P.drain && level > 0.01, bubbles: !!P.bubbles && P.run, fluid: P.fluid,
      cap: P.cap, resOut: P.res === 'out', marks: !!P.marks, k };
  }
  function pose(r) {
    thermo.set(r.lift);
    drainG.rotation.y = r.drain ? 1.4 : 0;
    // tapa: puesta, o levantada y corrida a un lado
    const off = r.cap === false;
    capG.position.set(capHome.x + (off ? -0.02 : 0), capHome.y + (off ? 0.07 : 0), capHome.z + (off ? -0.07 : 0));
    capG.rotation.set(off ? 0.5 : 0, off ? 0 : 0, off ? 0.35 : 0);
    // válvulas de la tapa: la de presión sube cuando sale agua al depósito; la de vacío baja cuando vuelve
    pv.position.y = -0.019 + (r.vent > 4e-5 ? 0.003 : 0); vv.position.y = -0.003 - (r.ret > 4e-5 ? 0.0025 : 0);
    // depósito: nivel del líquido; afuera mientras se lava
    const L = Math.max(0, r.res);
    resLiq.visible = L > 0.004; resLiq.scale.y = Math.max(0.001, L * RESK); resLiq.position.set(DEP.x, YRES0 + L * RESK / 2, DEP.z);
    resG.position.set(resHome.x + (r.resOut ? 0.06 : 0), resHome.y + (r.resOut ? 0.16 : 0), resHome.z + (r.resOut ? -0.14 : 0));
    // agua adentro del radiador (con el corte)
    const lv = r.level ?? 1;
    wTop.visible = lv > 0.82; wTop.scale.y = Math.max(0.05, (lv - 0.82) / 0.18); wTop.position.y = YT - 0.0015 - (TA - 0.008) * (1 - wTop.scale.y) / 2;
    wBot.visible = lv > 0.02; wBot.scale.y = Math.min(1, lv / 0.2); wBot.position.y = YB - (TH - 0.008) * (1 - wBot.scale.y) / 2;
    wNeck.visible = lv > 0.97;
    const fc = r.fluid === 'old' ? '#8a7a3c' : r.fluid === 'water' ? '#8fc4d8' : '#3fb04a';
    for (const m of [wTop, wBot, wNeck, resLiq]) { m.material.userData.real.set(fc); if (st.active) m.material.color.set(fc); }
    for (const m of marks) m.material.opacity = r.marks ? 1 : 0.8;
  }
  const PATHW = r => {
    const w = {}, on = r.on;
    w.motor = r.Qp; w.radin = r.Qr; for (let i = 0; i < 5; i++) w['lane' + i] = r.Qr / 5 * 1.6; w.radout = r.Qr; w.byp = r.Qb;
    w.mani = r.Qh; w.h_ida = w.h_rad = w.h_vuelta = r.Qh; w.ret = r.Qh;
    w.res = (r.vent > 4e-5 || r.ret > 4e-5) ? 6 : 0;
    w.drain = r.drain ? 10 : 0; w.neckb = r.bubbles || (r.boil > 0.05 && r.cap === false) ? 8 : 0;
    w.resb = (r.gas > 0.002 && r.on) || (r.gv > 1e-5 && r.res > CK.hoseEnd) || (r.vent > 1e-4 && r.boil > 0) ? 6 : 0; w.potb = st.pot && st.pot.T > 92 ? (st.pot.T - 92) : 0;
    for (let i = 0; i < AIRL.length; i++) w['air' + i] = r.air > 0.12 ? r.air : 0;
    for (let i = 0; i < RECIRC.length; i++) w['rec' + i] = r.rec > 0.2 && on ? r.air * 2 : 0;
    return w;
  };
  // temperatura de cada punto según el tramo
  const Tmix = r => (r.Qp > 0.01 ? (r.Qr * r.tOut + r.Qb * r.Te + r.Qh * (r.Te - 8)) / Math.max(0.01, r.Qr + r.Qb + r.Qh) : r.Te);
  function tempAt(key, u, r) {
    if (key === 'motor') return Tmix(r) + (r.Te - Tmix(r)) * Math.min(1, u * 1.2);
    if (key === 'radin' || key === 'byp' || key === 'mani' || key === 'h_ida') return r.Te;
    if (key.startsWith('lane')) return u < 0.3 ? r.Te : r.Te + (r.tOut - r.Te) * Math.min(1, (u - 0.3) / 0.45);
    if (key === 'radout') return u < 0.75 ? r.tOut : r.tOut + (Tmix(r) - r.tOut) * (u - 0.75) / 0.25;
    if (key === 'h_rad') return r.Te - 8 * u;
    if (key === 'h_vuelta' || key === 'ret') return r.Te - 8;
    if (key === 'res' || key === 'resb') return r.Te;
    if (key === 'drain') return r.Te;
    if (key.startsWith('air')) return u < 0.32 ? r.TairIn : r.TairIn + (r.TairOut - r.TairIn) * Math.min(1, (u - 0.32) / 0.12);
    if (key.startsWith('rec')) return r.TairOut;
    return r.Te;
  }
  const FLUIDC = { old: [138, 122, 60], water: [143, 196, 216], mix: [63, 176, 74] };
  function animate(dt, r) {
    st.tw += Math.max(0, dt); st.ta += Math.max(0, dt);
    const w = PATHW(r);
    for (const p of PATHS) {
      const shown = p.kind === 'a' ? st.showA : st.showW;
      const weight = shown ? w[p.key] || 0 : 0;
      const speed = p.kind === 'a' ? 0.08 + 0.11 * r.air : p.kind === 'b' ? 0.06 : p.key === 'res' ? (r.ret > 4e-5 && !(r.vent > 4e-5) ? -0.05 : 0.05) : p.key === 'drain' ? 0.18 : 0.03 + 0.0045 * Math.max(weight, 2);
      const thr = p.kind === 'w' && p.key !== 'res' && p.key !== 'drain' ? 0.6 : 0.01;
      const show = Math.round(p.n * Math.min(1, weight >= thr ? 0.3 + weight / (p.kind === 'a' ? 3 : 18) : 0));
      const G = PTS[p.kind].geometry, PA = G.attributes.position.array, CA = G.attributes.color.array;
      for (let j = 0; j < p.n; j++) {
        const k = (p.j0 + j) * 3;
        if (j >= show) { PA[k] = PA[k + 2] = 0; PA[k + 1] = -1000; continue; }
        const u = (((j / p.n) + st.tw * speed / p.len) % 1 + 1) % 1;
        p.cv.getPointAt(u, pos); PA[k] = pos.x; PA[k + 1] = pos.y; PA[k + 2] = pos.z;
        let c;
        if (p.kind === 'b') c = [235, 240, 245];
        else if (p.key === 'drain' && r.fluid) c = FLUIDC[r.fluid] || FLUIDC.mix;
        else c = coolColor(tempAt(p.key, u, r));
        col.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace); CA[k] = col.r; CA[k + 1] = col.g; CA[k + 2] = col.b;
      }
    }
    for (const o of Object.values(PTS)) { o.geometry.attributes.position.needsUpdate = true; o.geometry.attributes.color.needsUpdate = true; }
  }
  function potPose() {
    const p = st.pot; potG.visible = !!p;
    if (!p) return;
    potThermo.set(p.lift);
    thermCol.scale.y = Math.max(0.004, 0.015 + p.T * 0.0014); thermCol.position.y = 0.03 + thermCol.scale.y / 2;
    flame.visible = p.on;
  }
  function recompute() {
    if (st.proc) st.last = procView();
    else { st.last = coolRead(st); st.last.cap = true; st.last.level = Math.max(0, 1 - Math.max(0, (st.void || 0) - 0.12) / 1.2); st.last.fluid = 'mix'; }   // lo primero que falta queda arriba, en la calefacción y la caja del termostato
    pose(st.last); potPose(); return st.last;
  }
  function tick(dt) {
    if (!st.active) return false;
    let busy = false;
    if (st.pot) { potStep(st.pot, st.therm, dt); busy = true; }
    else if (st.proc) { st.pt += dt; busy = true; }
    else if (st.on || st.Te > st.amb + 0.5 || Math.abs(st.gauge - 0) > 0.001) { coolStep(st, dt); busy = st.on || st.Te > st.amb + 0.5; }
    const r = recompute();
    animate(dt, r);
    return busy || r.on || r.drain || r.bubbles || !!st.pot;
  }
  function setCuts(on) {
    st.cut = on;
    if (on) { planes.rad.setFromNormalAndCoplanarPoint(V(-1, 0, 0).applyAxisAngle(V(0, 0, 1), RL), RAD.clone().add(V(0.002, 0, 0))); }   // saca la mitad de adelante
    else planes.rad.set(V(0, 1, 0), 1e4);
  }
  function bind(meshes) { press.length = 0; meshes.forEach(m => press.push(m)); }
  const tmpC = new THREE.Color();
  function paint(mode, colorMode) {
    const r = st.last; if (!r || mode !== 'ref' || colorMode !== 'real') return;
    const flow = r.Qr > 0.3;
    const T = { c_up: flow ? r.Te : Math.min(r.Te, r.Tr + 10), c_top: flow ? r.Te : r.Tr, c_core: (r.Te + r.tOut) / 2 * (flow ? 1 : 0) + (flow ? 0 : r.Tr), c_bot: r.tOut, c_low: r.tOut, c_byp: r.Te, c_in: Tmix(r), c_cam: r.Te };
    for (const m of press) {
      const k = m.material.userData.press, t = T[k]; if (t === undefined) continue;
      const c = coolColor(t), a = Math.max(0, Math.min(1, (t - 25) / 70));
      tmpC.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
      if (k === 'c_cam') { m.material.color.copy(m.material.userData.real).lerp(tmpC, 0.15 + 0.35 * a); continue; }
      m.material.color.copy(m.material.userData.real).lerp(tmpC, 0.12 + 0.5 * a);
    }
  }
  function setActive(on) {
    st.active = on; for (const o of Object.values(PTS)) o.visible = on; for (const m of marks) m.visible = on;
    if (!on) { st.pot = null; st.proc = null; potPose(); }
    recompute(); animate(0, st.last);
  }
  function set(o = {}) {
    if ('fail' in o) applyFail(st, o.fail);
    for (const k of ['on', 'scen', 'amb', 'therm', 'speed', 'showW', 'showA']) if (k in o) st[k] = o[k];
    if (o.heat) Object.assign(st.heat, o.heat);
    if ('setTemp' in o) setTemp(st, o.setTemp);
    if (o.warm) warmUp(st);
    if (o.amb !== undefined && !st.on && Math.abs(st.Te - st.Tr) < 1 && st.t === 0) { st.Te = st.Tr = st.TairOut = o.amb; }
    if (o.reset === 'frio') { const keep = { on: st.on, scen: st.scen, amb: st.amb, heat: st.heat, therm: st.therm, speed: st.speed, fail: st.fail };
      Object.assign(st, coolInit(keep)); applyFail(st, st.fail); }
    if (o.refill) refill(st);
    if ('proc' in o) { st.proc = o.proc ? { step: 0, ...o.proc } : null; st.pt = 0; if (st.proc) st.pot = null; }
    if ('step' in o && st.proc) { st.proc.step = Math.max(0, Math.min(PROC.length - 1, o.step)); st.pt = 0; }
    if ('pot' in o) { st.pot = o.pot ? potInit(o.pot === true ? {} : o.pot) : null; if (st.pot) st.proc = null; }
    if (st.pot && 'potOn' in o) st.pot.on = o.potOn;
    if (st.pot && 'potCond' in o) { st.pot.cond = o.potCond; }
    if (st.pot && o.potReset) { st.pot.T = 20; st.pot.lift = 0; st.pot.on = false; st.pot.openT = null; }
    const r = recompute(); animate(0, r); return r;
  }
  function visOmega() { const r = st.last; return r && r.on ? Math.PI * 2 * (0.55 + r.rpm / 2600) : 0; }
  // fuera de la vista Refrigeración: el mismo motor sigue, a tiempo real, con lo que diga la vista activa (op)
  function advance(dtReal, op) {
    if (st.proc || st.pot) return false;
    const warm = st.Te > st.amb + 0.3 || Math.abs(st.Tr - st.amb) > 0.3;
    if (!st.on && !warm) { st.last = coolRead(st); return false; }
    st.ext = op || null;
    coolStep(st, dtReal, 1);
    st.last = coolRead(st); st.last.cap = true; st.last.level = Math.max(0, 1 - Math.max(0, (st.void || 0) - 0.12) / 1.2); st.last.fluid = 'mix';
    st.ext = null;
    return st.on || warm;
  }
  recompute();
  if (HT && HT.link) HT.link(() => ({ st, r: st.last }));
  return {
    planes, bind, paint, setCuts, setActive, tick, set, visOmega, advance,
    get state() { return st; }, get result() { return st.last; },
    get potBox() { return potBox; },
    debug(sec) { for (let t = 0; t < sec; t += 0.5) { if (st.pot) potStep(st.pot, st.therm, 0.5); else if (!st.proc) coolStep(st, 0.5 / st.speed); else st.pt += 0.5; } const r = recompute(); animate(0, r); return r; },   // sec: segundos del modelo
    groups: { radiador: [rg], termostato: [thermG], bomba: [E.A.pump], deposito: [resG], olla: [potG], tapa: [capG] },
  };
}

function mergeGeos(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0; const idx = []; let base = 0;
  for (const g0 of list) {
    const g = g0.index ? g0 : g0; const p = g.attributes.position.array, nn = g.attributes.normal.array;
    pos.set(p, o * 3); nor.set(nn, o * 3);
    if (g.index) for (const i of g.index.array) idx.push(i + base); else for (let i = 0; i < g.attributes.position.count; i++) idx.push(i + base);
    base += g.attributes.position.count; o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setIndex(idx);
  return out;
}
