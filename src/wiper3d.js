// Limpiaparabrisas por dentro: motor con su caja de engranajes, soporte de tres patas, biela, dos barras y los ejes que salen al
// cubretablero. Formas: lámina 57 del catálogo y hoja 20-8 del manual. El motor va hacia el copiloto, más allá del eje del centro,
// como en la lámina; a qué distancia y a qué altura es aproximado: donde deja libres los ductos de la calefacción. Largos de biela y
// palancas supuestos: los que dan el barrido de las plumillas.
import * as THREE from 'three';
import { WIPER_Y } from './body3d.js';
import { hull, lathe } from './engine3d.js';
import { flank, loft, outward, smooth } from './frame3d.js';
import { sweep } from './doors3d.js';
import { fillet } from './shift3d.js';

const V = (...a) => new THREE.Vector3(...a), TAU = Math.PI * 2;
// el mecanismo en su plano: X hacia el copiloto, Y hacia arriba. Palancas de L, biela de R y su centro en (ZM, SC), un poco más abajo que el
// recorrido de las palancas; la barra larga mide ZM. DEP: hondura del plano de las palancas bajo la lata, que deja las barras entre ella y el ducto de aire
export const SWEEP = 1.65, WL = { L: 0.0360, ZM: 0.4150, DEP: 0.0462, R1: 0.0060, R2: -0.0060, ZC: 0.0122 };
WL.R = WL.L * Math.sin(SWEEP / 2); WL.SC = -WL.L * Math.cos(SWEEP / 2) - 0.0140;
// en la parte u de la vuelta (0 a 1, desde el reposo): ángulo de la biela, de las palancas y de las plumillas
export function wiperAt(u) {
  const phi = Math.PI + u * TAU, az = WL.ZM + WL.R * Math.cos(phi), as = WL.SC + WL.R * Math.sin(phi), K = (az * az + as * as + WL.L ** 2 - WL.ZM ** 2) / (2 * WL.L), M = Math.hypot(az, as), psi = Math.atan2(as, az) + Math.asin(Math.max(-1, Math.min(1, K / M)));
  return { phi, psi };
}
const PSI0 = wiperAt(0).psi;

export function buildWiper(ctx, BD, EX) {
  const { rbox, cylX, cylY, cylZ, tube } = ctx, root = ctx.world.root, n = BD.wipers[0].n.clone(), ez = V(0, 0, 1), t = V(-n.y, n.x, 0), Q0 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(ez, t, n.clone().negate()));
  const P0 = BD.facePt(WIPER_Y, 0, 0).p.addScaledVector(n, -WL.DEP), S = [0, -0.48].map(z => { const s = BD.facePt(WIPER_Y, z, 0).p, h = s.clone().sub(P0).dot(n); return { s, h, p: s.clone().addScaledVector(n, -h) }; });           // ejes y su pie en el plano de las palancas
  const g0 = ctx.group('limpiaparabrisas', root, P0.toArray(), EX), sub = (par, p) => { const g = new THREE.Group(); g.position.set(...p); par.add(g); return g; }; g0.quaternion.copy(Q0);
  const A = (par, geo, kind, p = [0, 0, 0], o = {}) => ctx.add('limpiaparabrisas', geo, kind, { parent: par, p, ex: null, ...o });
  const loc = v => v.clone().sub(P0).applyQuaternion(Q0.clone().invert()), z3 = q => (q ? WL.R2 : WL.R1);                                                                          // hondura de cada barra: una a cada lado de la palanca del centro
  // ——— ejes: tubo con su base apernada bajo el cubretablero, y la palanca ———
  const lev = S.map((q, i) => {
    const c = loc(q.p), f = sub(g0, c.toArray()), top = -q.h;
    A(f, cylZ(0.0050, q.h + 0.0008, 14), 'steel', [0, 0, top / 2 + 0.0026]); A(f, cylZ(0.0086, q.h - 0.0130, 18), 'alu', [0, 0, top / 2 - 0.0021]);
    A(f, flank(fillet([[-0.0210, -0.0170], [0.0210, -0.0170], [0.0210, 0.0100], [0.0100, 0.0180], [-0.0100, 0.0180], [-0.0210, 0.0100]], 0.005), top * 0.72, top * 0.72 + 0.0024), 'zinc'); A(f, cylZ(0.0135, 0.0080, 22), 'alu', [0, 0, top * 0.72 + 0.0040]);
    for (const [a, b] of [[-0.0155, -0.0115], [0.0155, -0.0115]]) A(f, cylZ(0.0044, 0.0040, 6), 'chrome', [a, b, top * 0.72 + 0.0044]);
    const g = sub(f, [0, 0, 0]); A(g, flank(hull([[0, 0, 0.0090], [0, -WL.L, 0.0078]]), -0.0018, 0.0018), 'zinc'); A(g, cylZ(0.0074, 0.0050, 6), 'chrome', [0, 0, 0.0036]);
    A(g, cylZ(0.0042, i ? 0.0110 : 0.0200, 12), 'machined', [0, -WL.L, i ? -0.0036 : 0]); return g;
  });
  // ——— barras: tubo de punta aplastada y rótula en cada extremo ———
  const bar = Lb => { const g = sub(g0, [0, 0, 0]), w = u => (u < 0.03 || u > 0.97 ? 0.0125 : u < 0.09 || u > 0.91 ? 0.0125 - 0.0040 * Math.min(1, (Math.min(u, 1 - u) - 0.03) / 0.06) : 0.0085), h = u => (Math.min(u, 1 - u) < 0.03 ? 0.0032 : 0.0032 + 0.0048 * Math.min(1, (Math.min(u, 1 - u) - 0.03) / 0.06));
    A(g, sweep([[0.0060, 0, 0], [Lb * 0.5, 0, 0], [Lb - 0.0060, 0, 0]], w, h, [0, 1, 0], 44, 0.5), 'zinc'); for (const x of [0, Lb]) { A(g, cylZ(0.0094, 0.0062, 22), 'trim', [x, 0, 0]); A(g, cylZ(0.0060, 0.0074, 18), 'dark', [x, 0, 0]); } return g; };
  const bars = [bar(WL.ZM), bar(S[1].p.distanceTo(S[0].p))], z2 = loc(S[1].p), th = Math.atan2(-z2.y, -z2.x);
  // ——— motor: tarro con la punta en escalones, caja de engranajes de aluminio con tres postes, y la biela en su eje ———
  const gm = sub(g0, [WL.ZM, WL.SC, 0]), gk = sub(gm, [0, 0, WL.ZC]), X90 = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0);
  A(gk, flank(hull([[0, 0, 0.0105], [WL.R, 0, 0.0078]]), -0.0019, 0.0019), 'zinc'); A(gk, cylZ(0.0078, 0.0054, 6), 'chrome', [0, 0, -0.0045]); A(gk, cylZ(0.0042, 0.0140, 12), 'machined', [WL.R, 0, -0.0050]);
  const zb = WL.ZC + 0.0105, zg = WL.ZC + 0.0140, zk = zg - 0.0405;                                                                                                                                                     // plano del soporte y cara de la caja de engranajes
  A(gm, cylZ(0.0056, 0.0150, 14), 'steel', [0, 0, WL.ZC + 0.0055]);
  const body = (R, z0, z1, k) => smooth(outward(loft([[z0, 1], [z1 - 0.0050, 1], [z1 - 0.0014, 0.965], [z1, 0.90]].map(([z, q]) => R.map(([a, b]) => [a * q, b * q, z])))), 0.7), case0 = hull([[0, 0, 0.0305], [0.0230, -0.0190, 0.0140], [0.0230, -0.0040, 0.0140]], 40);
  A(gm, body(case0, zg, 0.0660 + zk), 'alu'); A(gm, cylZ(0.0120, 0.0046, 24), 'alu', [0, 0, zg - 0.0010]); A(gm, flank(hull([[0, 0, 0.0270], [0.0190, -0.0110, 0.0120]], 36), 0.0660 + zk, 0.0676 + zk), 'zinc');
  const BO = [[-0.0215, 0.0085], [0.0190, 0.0165], [0.0010, -0.0235]]; for (const [a, b] of BO) { A(gm, cylZ(0.0052, 0.0060, 16), 'alu', [a, b, zg - 0.0008]); A(gm, cylZ(0.0050, 0.0040, 6), 'chrome', [a, b, zb - 0.0036]); }
  for (const [a, b] of [[-0.0190, -0.0135], [-0.0040, 0.0215], [0.0240, 0.0030]]) A(gm, cylZ(0.0030, 0.0016, 14), 'chrome', [a, b, 0.0682 + zk]);
  { const m = A(gm, lathe([[0, 0.1040], [0.0085, 0.1040], [0.0095, 0.1030], [0.0098, 0.0995], [0.0150, 0.0985], [0.0165, 0.0970], [0.0170, 0.0930], [0.0222, 0.0918], [0.0245, 0.0895], [0.0252, 0.0860], [0.0268, 0.0845], [0.0272, 0.0820], [0.0272, 0.0330], [0.0262, 0.0310], [0.0180, 0.0305], [0.0170, 0.0230]], 40), 'dark', [0, -0.0145, 0.0530 + zk]); m.quaternion.copy(X90); }
  A(gm, cylX(0.0276, 0.0050, 40), 'zinc', [0.0345, -0.0145, 0.0530 + zk]); for (const a of [0.9, 3.6]) A(gm, cylX(0.0028, 0.0040, 6), 'chrome', [0.0315, -0.0145 + 0.0205 * Math.cos(a), 0.0530 + zk + 0.0205 * Math.sin(a)]);
  { const c = [-0.0120, -0.0330, 0.0560 + zk]; A(gm, rbox(0.0150, 0.0130, 0.0110, 0.002), 'dark', c); }                                                                                       // conector de cuatro patas
  // soporte: plancha con tres brazos doblados que llegan a la lata
  { const Pz = flank(fillet([[-0.0360, 0.0020], [-0.0460, 0.0060], [-0.0460, 0.0200], [-0.0330, 0.0230], [0.0330, 0.0230], [0.0460, 0.0200], [0.0460, 0.0060], [0.0330, -0.0020], [0.0230, -0.0120], [0.0120, -0.0310], [-0.0120, -0.0330], [-0.0260, -0.0160]], 0.005), zb - 0.0011, zb + 0.0011, [Array.from({ length: 22 }, (_, k) => [0.0132 * Math.cos(k / 22 * TAU), 0.0132 * Math.sin(k / 22 * TAU)])]); A(gm, Pz, 'zinc');
    const inv = gm.position.clone(), toL = v => loc(v).sub(inv), gN = m => m.clone().applyQuaternion(Q0.clone().invert());
    for (const [a, b, y, dz, w] of [[-0.0390, 0.0190, 1.1080, -0.0440, 0.0140], [0.0390, 0.0190, 1.1080, 0.0440, 0.0140], [0.0010, -0.0310, 1.0080, 0.0010, 0.0190]]) {
      const F = BD.facePt(y, WL.ZM + dz, -0.0022), e = toL(F.p), nn = gN(F.n), up = b > 0 ? 1 : -1, tan = V(0, 1, 0).applyQuaternion(Q0.clone().invert()), tg = tan.addScaledVector(nn, -tan.dot(nn)).normalize().multiplyScalar(up), e2 = e.clone().addScaledVector(tg, 0.0100), e1 = e.clone().addScaledVector(tg, -0.0060);
      A(gm, sweep([[a, b - up * 0.0040, zb], [a, b + up * 0.0030, zb - 0.0004], [a + (e1.x - a) * 0.25, b + up * 0.0070, zb - 0.0070], [(a + e1.x * 2) / 3, (b + up * 0.007 + e1.y * 2) / 3, (zb + e1.z * 2) / 3], e1.toArray(), e.toArray(), e2.toArray()], w, 0.0022, [1, 0, 0], 40, 0.1), 'zinc');
      const m = A(gm, cylY(0.0052, 0.0040, 6), 'chrome', e.clone().addScaledVector(tg, 0.0040).addScaledVector(nn, -0.0030).toArray()); m.quaternion.setFromUnitVectors(V(0, 1, 0), nn); } }
  void cylX; void tube;
  // posición de todo en la parte u de la vuelta
  function pose(u) {
    const { phi, psi } = wiperAt(u), ang = PSI0 - psi, pin = [WL.L * Math.sin(psi), -WL.L * Math.cos(psi)];
    for (const g of lev) g.rotation.z = psi; gk.rotation.z = phi;
    const az = WL.ZM + WL.R * Math.cos(phi), as = WL.SC + WL.R * Math.sin(phi); bars[0].position.set(pin[0], pin[1], z3(0)); bars[0].rotation.z = Math.atan2(as - pin[1], az - pin[0]);
    bars[1].position.set(z2.x + pin[0], z2.y + pin[1], z3(1)); bars[1].rotation.z = th; return ang;
  }
  pose(0);
  return { pose, plug: g0.localToWorld(V(WL.ZM - 0.0120, WL.SC - 0.0330, 0.0560 + zk)) };
}
