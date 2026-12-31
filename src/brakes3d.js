// Frenos del SK410 en detalle: pedal, servofreno, bomba tándem, depósito remoto, cañerías con junta de 5 vías,
// válvula DSP, discos con caliper flotante, tambores con zapatas autoajustables y freno de mano por cable.
// Cotas de discos, tambores, pastillas, balatas y pistón del caliper: manual. Forma y lugar del servofreno, la bomba, el caliper
// y las cañerías: láminas 77 a 83 del catálogo del furgón y las hojas 16-8, 18-2 y 18-49 del manual, a escala (aprox.).
import * as THREE from 'three';
import { WB, RW, STRUT, PCD, STUD0 } from './geom.js';
import { MOUTH } from './seatbox3d.js';
import { BK, solve, wearState, handbrake, FORCE_NORMAL } from './brakesim.js';
import { railAt, flank, across, fold, loft, smooth, plate as sheet } from './frame3d.js';
import { fillet } from './shift3d.js';
import { PED, SERVO, brakeArm, slabOn, hull } from './pedals3d.js';

const TH_CAL = 0.30;          // ángulo del caliper (rad, desde adelante): delante del eje y un poco sobre su centro (hojas 16-8 y 18-14 del manual)
const FZ = 0.597;             // plano del disco delantero (|z|): casi al medio de la rueda (corte del manual, hoja 16-2)
const RZ = 0.603;             // plano medio del tambor trasero (|z|): el plato queda a 574 mm del centro, donde termina el puente
const GAP_PAD = 0.0015, GAP_SHOE = 0.0045;   // holguras exageradas para que se vea el movimiento
const HOT = new THREE.Color('#e8402f'), HOTE = new THREE.Color('#ff3b1f'), GLOW = new THREE.Color('#ff6a1a');

export function buildBrakes(ctx, { ELv, E }) {
  const { V, rbox, cylX, cylY, cylZ, tube, helix, add, group } = ctx;
  const root = ctx.world.root;
  ctx.setLevel('brk');
  const A = (part, geo, kind, o = {}) => add(part, geo, kind, { ex: null, ...o });
  const dyn = m => { m.userData.dyn = true; return m; };
  const planes = {};
  const plane = id => (planes[id] ||= new THREE.Plane(V(0, 1, 0), 1e4));
  const cutOn = {};                         // id → [normal, constante] cuando el corte está activo

  // ——— geometrías ———
  const shape = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return s; };
  function sector(r0, r1, a0, a1, seg = 18) {          // corona circular entre a0 y a1, extruida de z=0 a z=1
    const s = new THREE.Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: seg });
  }
  function ringGeo(rOut, rIn, depth, seg = 48) {       // anillo extruido en z, centrado
    const s = new THREE.Shape(); s.absarc(0, 0, rOut, 0, Math.PI * 2, false);
    const h = new THREE.Path(); h.absarc(0, 0, rIn, 0, Math.PI * 2, true); s.holes.push(h);
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: seg }); g.translate(0, 0, -depth / 2); return g;
  }
  const alongX = g => g.rotateY(Math.PI / 2);            // eje z → x
  const latheX = (pts, seg = 40) => new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg).rotateZ(-Math.PI / 2);  // eje y → x
  const turned = (pts, seg = 24) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);      // torneado en torno al eje y
  const helixX = (r, len, turns, wire) => helix(r, len, turns, wire).rotateZ(-Math.PI / 2).translate(len / 2, 0, 0);   // empieza en x = 0
  const slab = (m, a, b) => { const lo = Math.min(a, b), hi = Math.max(a, b); m.position.z = lo; m.scale.z = Math.max(1e-4, hi - lo); };

  const R = { press: [], rotors: [], disc: [], drum: [], pads: [], cal: [], shoes: [], wc: [], mcP: null, leaks: {}, bubbles: [], boxes: {} };

  // ════════ PEDAL (colgante; gira en el soporte común, pedals3d.js) ════════
  // Al pisarlo, su ojo de arriba empuja la varilla del servofreno (horquilla) hacia atrás y el brazo se separa del interruptor de la luz de freno.
  const PEX = [0.3, 0.25, 0], pedal = group('pedal_freno', root, [...PED.p, PED.zb], PEX);
  brakeArm(ctx, pedal);
  // interruptor de luz de freno (sensor 7), en su escuadra del soporte, detrás del brazo: en reposo el brazo le mantiene hundido el vástago
  const sw = group('s_freno', root, [PED.p[0] + PED.stop[0], PED.p[1] + PED.stop[1], PED.zb + 0.004], PEX); sw.rotation.z = Math.atan2(PED.ax[1], PED.ax[0]);   // x local: hacia atrás y arriba, como el servofreno
  const S = (geo, kind, x, o = {}) => A('s_freno', geo, kind, { parent: sw, ex: null, ...o, p: [x, o.y || 0, o.z || 0] });
  S(cylX(0.0050, 0.0400, 16), 'steel', 0.0215); for (const x of [0.0185, 0.0290]) S(cylX(0.0086, 0.0052, 6), 'chrome', x);        // rosca con sus dos tuercas, una a cada lado de la escuadra
  S(cylX(0.0118, 0.0120, 20), 'steel', 0.0460); S(rbox(0.0300, 0.0280, 0.0240, 0.005), 'dark', 0.0660); S(rbox(0.0060, 0.0300, 0.0255, 0.002), 'plastic', 0.0790);
  const swPin = dyn(S(cylX(0.0034, 0.0180, 12), 'chrome', 0.0090));
  for (const y of [-0.0065, 0.0065]) S(rbox(0.0120, 0.0030, 0.0055, 0.0008), 'brass', 0.0875, { y });   // terminales

  // ════════ SERVOFRENO + BOMBA TÁNDEM (láminas 77 y 78 del catálogo; hojas 18-30, 18-35 y 18-49 del manual) ════════
  // Va detrás del soporte de los pedales, bajo el tablero, inclinado como él; la bomba sigue hacia atrás y arriba, apuntando al asiento. El pedal
  // lo empuja por adelante. Marco local: x por el eje, de los pedales a la bomba; y atravesado, hacia arriba y adelante; z hacia la puerta.
  const ax = V(...PED.ax, 0), ay = V(PED.ax[1], -PED.ax[0], 0), az = ax.clone().cross(ay), M = V(...SERVO), MEX = [0.35, 0.3, -0.15];
  const mc = group('bomba_freno', root, M.toArray(), MEX);
  mc.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ax, ay, az));
  const B = (part, geo, kind, p, o = {}) => A(part, geo, kind, { parent: mc, p, ...o });
  // servofreno de 6" (un diafragma): dos carcasas engrapadas; la de los pedales, honda, con cuatro espárragos, y la de atrás, donde va la bomba
  B('servofreno', latheX([[0.0290, 0.0060], [0.0330, 0.0010], [0.0500, 0], [0.0560, 0.0030], [0.0660, 0.0100], [0.0740, 0.0190], [0.0785, 0.0270], [0.0800, 0.0330], [0.0820, 0.0350], [0.0820, 0.0400], [0.0795, 0.0420], [0.0780, 0.0540], [0.0720, 0.0690], [0.0600, 0.0790], [0.0440, 0.0830], [0.0130, 0.0830]], 60), 'dark', [0, 0, 0], { double: true, cut: 'mc' });
  B('servofreno', new THREE.TorusGeometry(0.0822, 0.0026, 8, 60).rotateY(Math.PI / 2), 'dark', [0.0375, 0, 0], { cut: 'mc' });
  for (let k = 0; k < 10; k++) { const a = (k + 0.5) / 10 * Math.PI * 2; B('servofreno', rbox(0.0075, 0.0044, 0.0120, 0.0014), 'dark', [0.0375, Math.cos(a) * 0.0838, Math.sin(a) * 0.0838], { r: [a, 0, 0] }); }   // grapas del borde
  for (const a of [1, -1]) for (const b of [1, -1]) B('servofreno', cylX(0.0040, 0.0240, 12), 'machined', [-0.0085, a * 0.03525, b * 0.03525]);   // espárragos al soporte
  const bst = {};
  bst.diaph = dyn(B('servofreno', latheX([[0.0796, 0], [0.0765, 0.02], [0.0738, 0.35], [0.0715, 0.85], [0.0685, 1]], 52), 'hose2', [0.0375, 0, 0], { double: true }));       // diafragma: orilla fija, el resto sigue al plato (x a escala)
  bst.plate = dyn(B('servofreno', latheX([[0.0190, 0.0050], [0.0600, 0.0050], [0.0670, 0], [0.0688, 0], [0.0615, 0.0066], [0.0190, 0.0066]], 48), 'steel', [0.0205, 0, 0]));
  bst.hub = dyn(B('servofreno', latheX([[0.0010, 0], [0.0180, 0], [0.0180, 0.0140], [0.0300, 0.0180], [0.0300, 0.0260], [0.0170, 0.0290], [0.0010, 0.0290]], 32), 'ceramic', [0.0060, 0, 0]));   // cuerpo de la válvula
  bst.spring = dyn(B('servofreno', helixX(0.0235, 1, 4.2, 0.0019), 'spring', [0.0270, 0, 0]));
  bst.prod = dyn(B('servofreno', cylX(0.0048, 0.0440, 12), 'machined', [0.0555, 0, 0]));                         // vástago que empuja el pistón primario
  for (let k = -1; k < 6; k++) B('servofreno', new THREE.TorusGeometry(0.0262 - k * 0.0030, 0.0038, 8, 28).rotateY(Math.PI / 2), 'rubber', [-0.0010 - k * 0.0062, 0, 0]);   // fuelle
  const rodG = new THREE.Group(); mc.add(rodG); bst.rod = rodG;                                                    // varilla del pedal con su tuerca y su horquilla
  { const P = (geo, kind, x, o = {}) => A('pedal_freno', geo, kind, { parent: rodG, ...o, p: [x, o.y || 0, o.z || 0] }), eye = -PED.rod;
    P(cylX(0.0048, 0.0720, 14), 'machined', -0.0500); P(cylX(0.0088, 0.0060, 6), 'chrome', -0.0735);
    P(cylX(0.0095, 0.0120, 18), 'steel', -0.0820); for (const z of [-0.0065, 0.0065]) P(rbox(0.0330, 0.0190, 0.0030, 0.0014), 'steel', eye + 0.0075, { z }); P(rbox(0.0050, 0.0190, 0.0160, 0.001), 'steel', eye + 0.0225);
    P(cylZ(0.0049, 0.0210, 16), 'chrome', eye); P(cylZ(0.0078, 0.0022, 18), 'chrome', eye, { z: 0.0098 }); P(cylY(0.0011, 0.0200, 8), 'bar', eye, { z: -0.0098 }); }   // pasador con su chaveta
  // válvula de retención del vacío, por el lado del copiloto: codo en la carcasa de atrás
  const VX = [0.0790, 0.0400, -0.0450];
  B('servofreno', cylX(0.0125, 0.0050, 20), 'rubber', [VX[0], VX[1], VX[2]]); B('servofreno', cylX(0.0098, 0.0150, 18), 'dark', [VX[0] + 0.0080, VX[1], VX[2]]);
  B('servofreno', cylY(0.0048, 0.0260, 14), 'dark', [VX[0] + 0.0105, VX[1] + 0.0160, VX[2]]);
  // bomba tándem: cuerpo de fundición con dos pistones y dos cámaras; todas las bocas miran hacia arriba (lámina 77)
  { const c = (y, z, r, n = 20) => Array.from({ length: n }, (_, k) => [y + r * Math.cos(k / n * 2 * Math.PI), z + r * Math.sin(k / n * 2 * Math.PI)]);
    const ears = [[0.0060, -0.0500], [0.0100, -0.0440], [0.0180, -0.0180], [0.0205, 0], [0.0180, 0.0180], [0.0100, 0.0440], [0.0060, 0.0500], [-0.0060, 0.0500], [-0.0100, 0.0440], [-0.0180, 0.0180], [-0.0205, 0], [-0.0180, -0.0180], [-0.0100, -0.0440], [-0.0060, -0.0500]];
    B('bomba_freno', slabOn(fillet(ears, 0.004), [c(0, 0.0395, 0.0046), c(0, -0.0395, 0.0046), c(0, 0, 0.0111, 28)], 0.0085, [0.0835, 0, 0], [0, 1, 0], [0, 0, 1]), 'iron', [0, 0, 0]); }
  for (const z of [-0.0395, 0.0395]) { B('servofreno', cylX(0.0040, 0.0240, 12), 'machined', [0.0930, 0, z]); B('bomba_freno', cylX(0.0085, 0.0062, 6), 'chrome', [0.0955, 0, z]); B('bomba_freno', cylX(0.0105, 0.0014, 18), 'bar', [0.0922, 0, z]); }
  B('bomba_freno', alongX(ringGeo(0.0158, 0.0111, 0.1300, 36)), 'iron', [0.1560, 0, 0], { double: true, cut: 'mc' });
  B('bomba_freno', latheX([[0.0158, 0], [0.0158, 0.0030], [0.0128, 0.0060], [0.0010, 0.0060]], 32), 'iron', [0.2190, 0, 0], { double: true, cut: 'mc' });
  for (const x of [0.1025, 0.2060]) B('bomba_freno', alongX(ringGeo(0.0176, 0.0150, 0.0080, 32)), 'iron', [x, 0, 0], { double: true, cut: 'mc' });     // refuerzos del cuerpo
  const NIP = [0.1170, 0.1850], OUT = [0.1600, 0.2130];
  for (const [k, x] of NIP.entries()) {                                                                             // entradas del depósito: boca, codo de plástico y la orquilla con su perno que lo sujeta
    B('bomba_freno', cylY(0.0125, 0.0160, 24), 'iron', [x, 0.0190, 0]); B('bomba_freno', cylY(0.0088, 0.0140, 20), 'plastic', [x, 0.0325, 0]); B('bomba_freno', new THREE.SphereGeometry(0.0088, 18, 10), 'plastic', [x, 0.0395, 0]);
    B('bomba_freno', cylZ(0.0044, 0.0280, 14), 'plastic', [x, 0.0355, 0.0170]); B('bomba_freno', cylZ(0.0056, 0.0030, 14), 'plastic', [x, 0.0355, 0.0300]);
    const d = k ? 1 : -1; B('bomba_freno', rbox(0.0300, 0.0020, 0.0190, 0.001), 'steel', [x + d * 0.0060, 0.0278, -0.0020]); B('bomba_freno', cylY(0.0062, 0.0180, 16), 'iron', [x + d * 0.0165, 0.0180, 0]); B('bomba_freno', cylY(0.0062, 0.0050, 6), 'chrome', [x + d * 0.0165, 0.0310, 0]); }
  for (const x of OUT) { B('bomba_freno', cylY(0.0082, 0.0200, 22), 'iron', [x, 0.0215, 0]); B('canerias', cylY(0.0060, 0.0120, 6), 'brass', [x, 0.0370, 0]); }   // salidas, con la tuerca de cada cañería
  const mp = {};
  mp.p1 = dyn(B('bomba_freno', latheX([[0.0010, 0], [0.0070, 0], [0.0070, 0.0060], [0.0108, 0.0060], [0.0108, 0.0150], [0.0070, 0.0170], [0.0070, 0.0330], [0.0108, 0.0350], [0.0108, 0.0440], [0.0010, 0.0440]], 28), 'machined', [0.0750, 0, 0]));
  mp.p2 = dyn(B('bomba_freno', latheX([[0.0010, 0], [0.0108, 0], [0.0108, 0.0085], [0.0070, 0.0105], [0.0070, 0.0215], [0.0108, 0.0235], [0.0108, 0.0315], [0.0010, 0.0315]], 28), 'machined', [0.1615, 0, 0]));
  for (const [g, x] of [[mp.p1, 0.0380], [mp.p2, 0.0045], [mp.p2, 0.0275]]) dyn(A('bomba_freno', new THREE.TorusGeometry(0.0100, 0.0013, 6, 26).rotateY(Math.PI / 2), 'rubber', { parent: g, p: [x, 0, 0] }));   // copas de goma
  dyn(A('bomba_freno', cylX(0.0024, 0.0335, 12), 'machined', { parent: mp.p1, p: [0.0607, 0, 0] })); dyn(A('bomba_freno', cylX(0.0024, 0.0170, 12), 'machined', { parent: mp.p2, p: [0.0400, 0, 0] }));   // topes: si un circuito se vacía, el pistón avanza hasta apoyar
  mp.s1 = dyn(B('bomba_freno', helixX(0.0080, 1, 6, 0.0011), 'spring', [0.1190, 0, 0]));
  mp.s2 = dyn(B('bomba_freno', helixX(0.0080, 1, 4, 0.0011), 'spring', [0.1930, 0, 0]));
  mp.f1 = dyn(B('bomba_freno', new THREE.CylinderGeometry(0.0109, 0.0109, 1, 22).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), 'fluid', [0, 0, 0], { press: 'f', op: 0.85 }));
  mp.f2 = dyn(B('bomba_freno', new THREE.CylinderGeometry(0.0109, 0.0109, 1, 22).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), 'fluid', [0, 0, 0], { press: 'rm', op: 0.85 }));   // desde x hacia +x, largo = escala
  mc.updateMatrixWorld(true);
  const MCW = (x, y, z) => mc.localToWorld(V(x, y, z));

  // ════════ DEPÓSITO REMOTO (punta izquierda del tablero, detrás de la ventana de su costado; foto y lámina 81) ════════
  // frasco cilíndrico en su abrazadera, con el cuello inclinado hacia atrás y hacia la puerta: la tapa asoma por la ventana del costado (medida en
  // dos fotos de un furgón gemelo) y se llena con la puerta abierta
  const DEX = [0.3, 0.4, -0.25], res = group('deposito_freno', root, [0.4600, 1.0260, -0.5430], DEX);
  const RS = (geo, kind, p, o = {}) => A('deposito_freno', geo, kind, { parent: res, p, ...o });
  RS(new THREE.LatheGeometry([[0.0010, -0.0440], [0.0270, -0.0440], [0.0310, -0.0400], [0.0310, 0.0300], [0.0290, 0.0350], [0.0180, 0.0385], [0.0010, 0.0385]].map(([r, y]) => new THREE.Vector2(r, y)), 40), 'resv', [0, 0, 0], { op: 0.45, double: true });
  const fluidRes = dyn(RS(cylY(0.0292, 1, 36), 'fluid', [0, 0, 0], { op: 0.8 }));
  for (const y of [-0.0210, 0.0190]) RS(new THREE.TorusGeometry(0.0311, 0.0007, 6, 40).rotateX(Math.PI / 2), 'dark', [0, y, 0]);                                   // MIN y MAX
  { const nk = new THREE.Group(); nk.position.set(0, 0.0300, -0.0060); nk.quaternion.setFromUnitVectors(V(0, 1, 0), V(-0.450, 0.850, -0.270).normalize()); res.add(nk); const N = (geo, kind, y, o = {}) => A('deposito_freno', geo, kind, { parent: nk, ...o, p: [0, y, 0] });
    N(cylY(0.0175, 0.0320, 28), 'resv', 0.0140, { op: 0.7 }); N(cylY(0.0232, 0.0130, 34), 'dark', 0.0360); N(cylY(0.0212, 0.0030, 34), 'dark', 0.0440);            // cuello y tapa
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; A('deposito_freno', rbox(0.0026, 0.0115, 0.0026, 0.0008), 'dark', { parent: nk, p: [Math.cos(a) * 0.0233, 0.0360, Math.sin(a) * 0.0233] }); }
    N(cylX(0.0062, 0.0200, 14).rotateY(0.4), 'plastic', 0.0480); }                                                    // conector del sensor de nivel, en la tapa
  RS(new THREE.CylinderGeometry(0.0322, 0.0322, 0.0150, 40, 1, true), 'steel', [0, 0.0040, 0], { double: true }); RS(rbox(0.0220, 0.0150, 0.0030, 0.001), 'steel', [0.0400, 0.0040, 0.0060]); RS(cylX(0.0026, 0.0140, 10).rotateY(Math.PI / 2), 'chrome', [0.0440, 0.0040, 0.0060]);   // abrazadera
  for (const x of [-0.0130, 0.0130]) RS(cylY(0.0046, 0.0160, 14), 'resv', [x, -0.0510, 0]);
  res.updateMatrixWorld(true);
  // mangueras a las dos bocas de la bomba: la primaria mide 240 mm (lámina 78) y va a la primera cámara
  for (const [k, x] of [[0, 0.0130], [1, -0.0130]]) {
    const a = res.localToWorld(V(x, -0.0520, 0)), b = MCW(NIP[k], 0.0355, 0.0250), q = MCW(NIP[k], 0.0355, 0.0560);
    A('deposito_freno', tube([a, a.clone().add(V(0.002, -0.022, 0.002)), ...(k ? [V(0.4320, 0.9340, -0.5250), V(0.4150, 0.9540, -0.5000), V(0.4090, 0.9840, -0.4780)] : [V(0.4771, 0.9021, -0.5540), V(0.4717, 0.8806, -0.5309), V(0.4647, 0.9120, -0.4911)]), q, b], 0.0056, false, 60), 'hose', { ex: [0.3, 0.35, -0.2] });
    for (const c of [a.clone().add(V(0, -0.006, 0)), MCW(NIP[k], 0.0355, 0.0270)]) { const m = A('deposito_freno', new THREE.TorusGeometry(0.0062, 0.0011, 6, 22), 'steel', { p: c.toArray(), ex: [0.3, 0.35, -0.2] }); if (c.y > a.y - 0.007 && c.z < -0.52) m.rotation.x = Math.PI / 2; }
  }

  // ════════ CAÑERÍAS: bomba → junta de 5 vías → ruedas (láminas 81 y 82 del catálogo; planta 18-49 del manual) ════════
  // lo que cuelga del puente, y los tubos flexibles y cables con una punta fija y la otra que sigue a la rueda («w»: cuánto la sigue cada anillo)
  R.axle = []; R.flex = [];
  const flex = (m, s, w) => { dyn(m); const { path, tubularSegments: n } = m.geometry.parameters; R.flex.push({ m, s, w: Array.from({ length: n + 1 }, (_, k) => w(path.getPointAt(k / n), k / n, path)) }); return m; };
  const ease = t => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
  const LN = (pts, press, kind = 'copper', r = 0.0042, o = {}) => A('canerias', tube(pts.map(p => (Array.isArray(p) ? V(...p) : p)), r, false, Math.max(24, pts.length * 16)), kind, { press, ex: [0, -0.08, 0], noAnchor: true, ...o });
  const CEX = [0, -0.08, 0], N5 = (geo, kind, p, o = {}) => A('canerias', geo, kind, { p, ex: CEX, noAnchor: true, ...o }), pipe = 0.0033;
  const grom = (x, y, s) => { const r = railAt(x); for (const z of [r.zi - 0.002, r.zo + 0.002]) N5(cylZ(0.0078, 0.006, 16), 'rubber', [x, y, s * z]); };
  // de la bomba suben, pasan sobre el servofreno, cruzan por la lata de adelante hasta el centro, bajan por el piso y siguen bajo el travesaño delantero
  // hasta la junta, apernada bajo el piso, un poco a la derecha del centro
  const J5 = V(0.327, 0.4430, 0.108);
  A('canerias', rbox(0.0500, 0.0200, 0.0260, 0.004), 'brass', { p: J5.toArray(), ex: CEX }); N5(cylY(0.0100, 0.0040, 18), 'steel', [J5.x + 0.001, J5.y + 0.0120, J5.z]); N5(cylY(0.0046, 0.0300, 12), 'chrome', [J5.x + 0.001, J5.y - 0.0010, J5.z]); N5(cylY(0.0080, 0.0056, 6), 'chrome', [J5.x + 0.001, J5.y - 0.0132, J5.z]);
  for (const [dx, dz, q] of [[0.0290, 0.0065, 0], [0.0290, -0.0065, 0], [-0.0290, 0.0060, 0], [0.0060, -0.0170, 1], [-0.0120, 0.0170, 1]]) N5(q ? cylZ(0.0056, 0.0110, 6) : cylX(0.0056, 0.0110, 6), 'steel', [J5.x + dx, J5.y, J5.z + dz]);
  const topF = [[0.4270, 0.9960, -0.4050], [0.4236, 1.0071, -0.3999], [0.4316, 0.9862, -0.3861], [0.4403, 0.9712, -0.3663], [0.4515, 0.9600, -0.3451], [0.4634, 0.9497, -0.3239], [0.4769, 0.9378, -0.3047], [0.4935, 0.9236, -0.2899], [0.5132, 0.9098, -0.2789], [0.5342, 0.8964, -0.2701], [0.5559, 0.8832, -0.2626], [0.5779, 0.8701, -0.2562], [0.6003, 0.8573, -0.2504], [0.6236, 0.8466, -0.2446], [0.6320, 0.8440, -0.2200]];
  const topR = [[0.3870, 1.0300, -0.4050], [0.3900, 1.0404, -0.4057], [0.4120, 1.0254, -0.4050], [0.4358, 1.0135, -0.4037], [0.4581, 0.9993, -0.4080], [0.4807, 0.9853, -0.4105], [0.5051, 0.9744, -0.4080], [0.5305, 0.9673, -0.4036], [0.5548, 0.9580, -0.3973], [0.5757, 0.9432, -0.3894], [0.5931, 0.9245, -0.3811], [0.6068, 0.9035, -0.3718], [0.6136, 0.8811, -0.3588], [0.6153, 0.8590, -0.3439], [0.6290, 0.8460, -0.3250]];
  LN([...topF, [0.6325, 0.8330, -0.1200], [0.6310, 0.8000, -0.0560], [0.6290, 0.7300, -0.0360], [0.6240, 0.6200, -0.0345], [0.6090, 0.5100, -0.0345], [0.6000, 0.4679, -0.0345], [0.5980, 0.4370, -0.0335], [0.5850, 0.4155, -0.0280], [0.5450, 0.4110, -0.0090], [0.4700, 0.4105, 0.0310], [0.4120, 0.4130, 0.0700], [0.3780, 0.4270, 0.1010], [J5.x + 0.0330, J5.y, J5.z + 0.0065]], 'f', 'copper', pipe);
  LN([...topR, [0.6325, 0.8400, -0.2950], [0.6325, 0.8350, -0.2200], [0.6325, 0.8240, -0.1240], [0.6310, 0.7940, -0.0650], [0.6290, 0.7300, -0.0455], [0.6240, 0.6200, -0.0440], [0.6090, 0.5100, -0.0440], [0.6000, 0.4679, -0.0440], [0.5980, 0.4370, -0.0430], [0.5850, 0.4155, -0.0375], [0.5450, 0.4110, -0.0185], [0.4700, 0.4105, 0.0215], [0.4060, 0.4130, 0.0630], [0.3740, 0.4270, 0.0890], [J5.x + 0.0330, J5.y, J5.z - 0.0065]], 'rm', 'copper', pipe);
  for (const [x, y, z] of [[0.6370, 0.8390, -0.1800], [0.6330, 0.7000, -0.0405]]) N5(rbox(0.0040, z < -0.1 ? 0.0300 : 0.0140, z < -0.1 ? 0.0140 : 0.0300, 0.001), 'steel', [x, y, z]);                            // grapas a la lata
  for (const z of [-0.0440, -0.0345]) N5(cylY(0.0062, 0.0100, 16), 'rubber', [0.6000, 0.4550, z]);
  const FB = s => V(0.056, 0.4470, s * 0.392);  // soporte del flexible, dentro de la torre: el tubo llega por arriba y el flexible sale hacia abajo
  const riser = s => [[0.0800, 0.4465, s * 0.3925], [0.0768, 0.4570, s * 0.3925], [0.0735, 0.4660, s * 0.3922], [0.0660, 0.4725, s * 0.3920], [0.0585, 0.4695, s * 0.3920], [0.0560, 0.4605, s * 0.3920]];
  LN([[J5.x + 0.0060, J5.y, J5.z - 0.0210], [0.3330, 0.4430, 0.0600], [0.3330, 0.4430, -0.0100], [0.3230, 0.4430, -0.0560], [0.2500, 0.4430, -0.1360], [0.1500, 0.4430, -0.2470], [0.1080, 0.4430, -0.2980], [0.1010, 0.4440, -0.3300], [0.0990, 0.4445, -0.3760], [0.0895, 0.4430, -0.3900], ...riser(-1)], 'f', 'copper', pipe);
  LN([[J5.x - 0.0120, J5.y, J5.z + 0.0210], [0.3090, 0.4430, 0.1420], [0.2800, 0.4430, 0.1470], [0.1900, 0.4430, 0.1530], [0.1350, 0.4430, 0.1850], [0.1000, 0.4430, 0.2300], [0.0950, 0.4430, 0.3000], [0.0942, 0.4445, 0.3760], [0.0885, 0.4430, 0.3900], ...riser(1)], 'f', 'copper', pipe);
  grom(0.1010, 0.4445, -1); grom(0.0948, 0.4435, 1);
  // la de atrás cruza bajo el piso hacia la derecha y corre por dentro del larguero derecho hasta la válvula
  const DSP = V(-1.515, 0.4985, 0.3800), RL = (x, dy = 0.0405) => { const r = railAt(x); return V(x, r.yb + dy, r.zi - 0.0062); };
  LN([[J5.x - 0.0330, J5.y, J5.z + 0.0060], [0.2700, 0.4395, 0.1200], [0.2050, 0.4360, 0.1430], [0.1530, 0.4335, 0.1850], [0.1200, 0.4310, 0.2100], [0.0980, 0.4305, 0.2450], [0.0740, 0.4240, 0.2720], [0.0350, 0.4090, 0.2800], [0.0100, 0.3990, 0.2860], [-0.0300, 0.3970, 0.2900], [-0.0680, 0.4010, 0.2945], ...[-0.10, -0.18, -0.25, -0.31, -0.37, -0.44, -0.52, -0.66, -0.80, -0.86].map(x => RL(x)), RL(-0.94, 0.0385), RL(-1.03, 0.0370), [-1.0500, 0.4330, 0.4030], [-1.0660, 0.4377, 0.3885], [-1.0975, 0.4435, 0.3860], [-1.1300, 0.4504, 0.3885], [-1.1500, 0.4553, 0.4010], RL(-1.1750, 0.0440), RL(-1.2500, 0.0350), RL(-1.3300, 0.0260), RL(-1.4100, 0.0230), [-1.4500, 0.4740, 0.3860], [-1.5400, 0.4730, 0.3850], [-1.5760, 0.4760, 0.3840], [-1.5850, 0.4880, 0.3820], [-1.5760, 0.4975, DSP.z], [-1.5580, 0.4985, DSP.z]], 'rm', 'copper', pipe);
  for (const x of [-0.25, -0.56, -0.835, -1.24]) { const q = RL(x); N5(rbox(0.0120, 0.0140, 0.0030, 0.001), 'steel', [q.x, q.y, q.z - 0.0045]); }                                        // grapas al larguero
  for (const s of [1, -1]) {                                 // escuadra soldada a la torre, con el terminal del flexible trabado por su anillo y la tuerca del tubo
    const f = FB(s); N5(rbox(0.0260, 0.0026, 0.0590, 0.001), 'steel', [f.x, f.y, s * 0.3855]); N5(rbox(0.0260, 0.0240, 0.0026, 0.001), 'steel', [f.x, f.y + 0.0110, s * 0.3572]);
    N5(cylY(0.0084, 0.0060, 6), 'steel', [f.x, f.y - 0.0044, f.z]); N5(cylY(0.0068, 0.0240, 18), 'machined', [f.x, f.y - 0.0194, f.z]); N5(cylY(0.0098, 0.0014, 20), 'machined', [f.x, f.y + 0.0021, f.z]);
    N5(cylY(0.0062, 0.0080, 16), 'steel', [f.x, f.y + 0.0060, f.z]); N5(cylY(0.0060, 0.0090, 6), 'steel', [f.x, f.y + 0.0130, f.z]);
  }

  // ════════ VÁLVULA DSP (sensible a la desaceleración): atrás, por dentro del larguero derecho (láminas 81 y 82) ════════
  const dspG = group('valvula_dsp', root, DSP.toArray(), [0, -0.12, 0]);
  dspG.rotation.z = 0.17;                                   // inclinada: la bola sube la rampa al frenar fuerte
  const DG = (geo, kind, p, o = {}) => A('valvula_dsp', geo, kind, { parent: dspG, p, ...o });
  DG(alongX(ringGeo(0.0215, 0.0125, 0.0560, 36)), 'iron', [0, 0, 0], { double: true, cut: 'dsp' });
  DG(latheX([[0.0215, 0], [0.0215, 0.0040], [0.0170, 0.0080], [0.0080, 0.0100], [0.0080, 0.0170], [0.0010, 0.0170]], 32), 'iron', [0.0280, 0, 0], { double: true, cut: 'dsp' });
  DG(latheX([[0.0125, 0], [0.0200, 0], [0.0200, 0.0100], [0.0080, 0.0130], [0.0080, 0.0190], [0.0010, 0.0190]], 6).scale(-1, 1, 1), 'steel', [-0.0270, 0, 0], { double: true, cut: 'dsp' });
  const ball = dyn(DG(new THREE.SphereGeometry(0.0105, 20, 14), 'chrome', [-0.0130, -0.0019, 0]));
  DG(cylY(0.0062, 0.0100, 14), 'iron', [0.0120, 0.0240, 0]); DG(cylY(0.0032, 0.0180, 10), 'steel', [0.0120, 0.0340, 0]); DG(cylY(0.0050, 0.0080, 12), 'rubber', [0.0120, 0.0430, 0]);     // purgador con su goma
  { const r = railAt(DSP.x), z = r.zi - DSP.z; DG(rbox(0.0620, 0.0400, 0.0030, 0.001), 'steel', [0, 0, z - 0.0020]); for (const x of [-0.0200, 0.0200]) { DG(rbox(0.0110, 0.0300, Math.max(0.004, z - 0.0230), 0.002), 'iron', [x, 0, 0.0200 + (z - 0.0230) / 2]); DG(cylZ(0.0072, 0.0050, 6), 'chrome', [x, 0.0135, z - 0.0060]); } }   // patas al larguero
  dspG.updateMatrixWorld(true);
  // de la válvula sale un tubo corto al flexible, que salta al puente. No hay una T: un tubo sigue de ahí al cilindro derecho, y de ése sale otro que
  // vuelve por detrás del eje hasta el izquierdo (láminas 81 y 83 del catálogo; hoja 18-50 del manual)
  const FB2 = V(-1.7810, 0.4940, 0.3750), TEE = V(-1.8420, 0.3310, 0.2330), UD = V(-0.42, -0.80, -0.42).normalize();                 // TEE: unión del flexible con el tubo, sobre el eje
  LN([dspG.localToWorld(V(0.0440, 0, 0)), [-1.4540, 0.5110, 0.3780], [-1.4460, 0.5260, 0.3680], [-1.4600, 0.5360, 0.3560], [-1.5000, 0.5360, 0.3500], [-1.5450, 0.5220, 0.3520], [-1.5760, 0.5050, 0.3600], [-1.6050, 0.5010, 0.3820], [-1.6350, 0.5000, 0.4020], [-1.6620, 0.5000, 0.4082], [-1.6970, 0.5010, 0.4086], [-1.7320, 0.5030, 0.4080], [-1.7560, 0.5080, 0.3980], [-1.7740, 0.5100, 0.3810], [-1.7810, 0.5010, 0.3750]], 'r', 'copper', pipe);
  { const r = railAt(FB2.x); N5(rbox(0.0260, 0.0030, r.zi - FB2.z + 0.0140, 0.001), 'steel', [FB2.x, FB2.y - 0.0050, (r.zi + FB2.z - 0.0140) / 2]); N5(cylY(0.0062, 0.0120, 6), 'steel', [FB2.x, FB2.y, FB2.z]); }
  N5(cylY(0.0068, 0.0220, 18), 'machined', [FB2.x, FB2.y - 0.0180, FB2.z]);
  flex(A('canerias', tube([FB2.clone().add(V(0, -0.0060, 0)), [-1.7815, 0.4620, 0.3710], [-1.7860, 0.4260, 0.3440], [-1.7970, 0.3930, 0.3010], [-1.8160, 0.3650, 0.2590], TEE.clone().addScaledVector(UD, -0.0180), TEE], 0.0052, false, 44), 'hose', { press: 'r', ex: CEX, noAnchor: true }), 0, (p, t) => ease(t));
  { const UQ = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), UD.clone().negate()), U = (geo, kind, d) => { const m = N5(geo, kind, TEE.clone().addScaledVector(UD, d).toArray()); m.quaternion.copy(UQ); return m; };
    R.axle.push(U(cylY(0.0068, 0.0200, 18), 'machined', -0.0150), U(cylY(0.0084, 0.0060, 6), 'steel', -0.0020), U(cylY(0.0058, 0.0100, 6), 'steel', 0.0100), U(rbox(0.0220, 0.0026, 0.0260, 0.001), 'steel', 0.0030), N5(rbox(0.0180, 0.0170, 0.0026, 0.001), 'steel', [TEE.x + 0.0030, TEE.y - 0.0130, TEE.z - 0.0120])); }
  const wcIn = (s, q) => V(-WB, RW + 0.083 + q * 0.0070, s * (RZ - 0.046)), RB = -1.8970;                              // RB: por detrás de las abrazaderas del paquete de hojas
  R.axle.push(LN([TEE.clone().addScaledVector(UD, 0.0120), [-1.8530, 0.3165, 0.2230], [-1.8690, 0.3110, 0.2250], [-1.8865, 0.3040, 0.2390], [RB, 0.3000, 0.2720], [RB, 0.3000, 0.3700], [RB, 0.3000, 0.4400], [RB, 0.3000, 0.4980], [-1.8900, 0.3130, 0.5300], [-1.8660, 0.3400, 0.5440], wcIn(1, -1)], 'r', 'copper', pipe),
    LN([wcIn(1, 1), [-1.8680, 0.3580, 0.5420], [-1.8930, 0.3320, 0.5230], [RB, 0.3110, 0.4930], [RB, 0.3096, 0.4400], [RB, 0.3096, 0.3700], [RB, 0.3096, 0.2500], [RB, 0.3110, 0.1500], [RB, 0.3125, 0.1150], [RB, 0.3220, 0.0900], [RB, 0.3400, 0.0720], [RB, 0.3530, 0.0450], [RB, 0.3605, 0.0200], [RB, 0.3615, 0.0000], [RB, 0.3605, -0.0200], [RB, 0.3530, -0.0450], [RB, 0.3400, -0.0720], [RB, 0.3210, -0.0900], [RB, 0.3080, -0.1150], [RB, 0.3020, -0.1500], [RB, 0.3000, -0.2000], [RB, 0.3000, -0.4400], [RB, 0.3000, -0.4980], [-1.8900, 0.3130, -0.5300], [-1.8660, 0.3400, -0.5440], wcIn(-1, -1)], 'r', 'copper', pipe));
  // grapas al puente: una doble a la derecha, donde van los dos tubos juntos, y las demás sencillas (C3 y C1 en la hoja 18-50)
  for (const [z, y0, y1] of [[0.3900, 0.2930, 0.3170], [0.1900, 0.3050, 0.3190], [-0.2100, 0.2930, 0.3070], [-0.3300, 0.2930, 0.3070]]) R.axle.push(N5(rbox(0.0022, y1 - y0, 0.0120, 0.0008), 'steel', [RB - 0.0043, (y0 + y1) / 2, z]), N5(rbox(0.0360, 0.0022, 0.0120, 0.0008), 'steel', [RB + 0.0132, y0, z]));

  // ════════ FRENOS DELANTEROS: disco macizo + caliper flotante de un pistón ════════
  // El caliper abraza el disco por delante: el cilindro con su pistón queda por dentro y los dedos, por fuera. Se desliza en dos pasadores con
  // fuelle de goma, uno arriba y otro abajo, sobre un soporte apernado a la mangueta (láminas 79 y 80; hojas 16-8, 18-14 y 18-21 del manual).
  const padGeo = sector(0.066, 0.104, -0.42, 0.42, 14), latheZ = (pts, seg = 44) => new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg).rotateX(Math.PI / 2);
  for (const s of [1, -1]) {
    const na = s > 0;                              // del lado derecho no se anclan etiquetas (se usan las del conductor)
    const C = V(0, RW, s * FZ), ex = [0, 0, s * 0.42];
    const rot = group('frenos_del', root, C.toArray(), ex); R.rotors.push(rot);
    const disc = dyn(A('frenos_del', ringGeo(BK.discR, 0.064, 1, 56), 'iron', { parent: rot, noAnchor: na })); R.disc.push(disc);
    A('frenos_del', ringGeo(BK.discR - 0.004, BK.discR - 0.0055, 0.0108, 56), 'machined', { parent: rot, noAnchor: na });   // canto maquinado
    A('frenos_del', cylZ(0.064, 0.024, 40), 'iron', { parent: rot, p: [0, 0, s * 0.017], noAnchor: na });
    A('frenos_del', cylZ(0.036, 0.022, 24), 'steel', { parent: rot, p: [0, 0, s * 0.036], noAnchor: na });
    for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + STUD0; A('frenos_del', cylZ(0.0060, 0.0340, 14), 'machined', { parent: rot, p: [Math.cos(a) * PCD, Math.sin(a) * PCD, s * 0.0545], noAnchor: na }); }   // espárragos M12
    A('frenos_del', cylZ(0.0770, 0.0055, 48), 'steel', { parent: rot, p: [0, 0, s * 0.04025], noAnchor: na });                             // brida de la maza, de Ø154: contra ella se aprieta la llanta
    // caliper (marco local: x radial, y hacia arriba por la orilla del disco, z axial: + hacia afuera)
    const cal = group('frenos_del', root, C.toArray(), ex); cal.rotation.z = TH_CAL;
    const hous = new THREE.Group(); cal.add(hous);
    const F = (geo, kind, p, o = {}) => A('frenos_del', geo, kind, { parent: cal, noAnchor: na, ...o, p: p ? [p[0], p[1], s * p[2]] : undefined });
    const H = (geo, kind, p, o = {}) => F(geo, kind, p, { parent: hous, cut: 'xray', double: true, ...o });
    const ear = (c, z0, z1, holes) => flank(hull(c), s * z0, s * z1, holes);
    // soporte: un brazo arriba y otro abajo, apernados a la mangueta; pasan sobre la orilla del disco, guían las pastillas y reciben los pasadores
    for (const q of [1, -1]) {
      F(ear([[0.0660, q * 0.0490, 0.0118], [0.1120, q * 0.0600, 0.0118]], -0.0220, -0.0095), 'iron');
      F(rbox(0.0235, 0.0225, 0.0440, 0.004), 'iron', [0.1118, q * 0.0600, 0]);
      F(ear([[0.0890, q * 0.0550, 0.0085], [0.1120, q * 0.0600, 0.0118]], 0.0095, 0.0220), 'iron');
      F(cylZ(0.0116, 0.0140, 24), 'iron', [0.1120, q * 0.0600, 0.0280]); F(new THREE.SphereGeometry(0.0116, 22, 12), 'iron', [0.1120, q * 0.0600, 0.0345], { s: [1, 1, 0.45] });
      F(cylZ(0.0128, 0.0018, 22), 'bar', [0.0660, q * 0.0490, -0.0440]); F(cylZ(0.0096, 0.0070, 6), 'chrome', [0.0660, q * 0.0490, -0.0483]);                          // pernos a la mangueta
      F(cylZ(0.0062, 0.0560, 14), 'machined', [0.1120, q * 0.0600, -0.0180]);                                                                              // pasador
      for (const z of [-0.0245, -0.0285, -0.0325]) F(new THREE.TorusGeometry(0.0082, 0.0024, 8, 24), 'rubber', [0.1120, q * 0.0600, z]);                       // su fuelle
    }
    // cuerpo: dedos por fuera, puente con su ventana sobre el disco, y por dentro el cilindro con las dos orejas de los pasadores
    H(flank(fillet([[0.1250, -0.0385], [0.1250, 0.0385], [0.0900, 0.0385], [0.0670, 0.0310], [0.0630, 0.0170], [0.0860, 0.0115], [0.0905, 0], [0.0860, -0.0115], [0.0630, -0.0170], [0.0670, -0.0310], [0.0900, -0.0385]], [0.006, 0.006, 0.010, 0.006, 0.005, 0.006, 0.004, 0.006, 0.005, 0.006, 0.010]), s * 0.0225, s * 0.0360), 'iron');
    for (const [a0, a1, z0, z1] of [[-0.335, 0.335, 0.0355, 0.0090], [-0.335, 0.335, -0.0150, -0.0460], [-0.335, -0.105, 0.0090, -0.0150], [0.105, 0.335, 0.0090, -0.0150]]) slab(H(sector(0.1118, 0.1258, a0, a1, 18), 'iron'), s * z0, s * z1);
    H(ear([[BK.rEff, 0, 0.0300], [0.1120, 0.0600, 0.0110], [0.1120, -0.0600, 0.0110]], -0.0460, -0.0360, [Array.from({ length: 32 }, (_, k) => [BK.rEff + 0.0262 * Math.cos(k / 16 * Math.PI), 0.0262 * Math.sin(k / 16 * Math.PI)])]), 'iron');
    for (const q of [1, -1]) H(cylZ(0.0088, 0.0070, 6), 'chrome', [0.1120, q * 0.0600, -0.0495]);
    H(latheZ([[0.0257, -0.0240], [0.0335, -0.0240], [0.0345, -0.0255], [0.0345, -0.0620], [0.0320, -0.0700], [0.0250, -0.0755], [0.0140, -0.0775], [0.0010, -0.0780], [0.0010, -0.0705], [0.0257, -0.0700], [0.0257, -0.0240]]).scale(1, 1, s), 'iron', [BK.rEff, 0, 0]);
    H(new THREE.TorusGeometry(0.0262, 0.0017, 6, 28), 'rubber', [BK.rEff, 0, -0.034], { cut: undefined }); H(new THREE.TorusGeometry(0.0282, 0.0022, 8, 32), 'rubber', [BK.rEff, 0, -0.0238], { cut: undefined });   // sello, que retrae el pistón, y guardapolvo
    { const a = 0.75, P = (r, l, o, k, n = 12) => H(cylX(r, l, n), k, [0.1010 + Math.cos(a) * o, 0.0260 + Math.sin(a) * o, -0.0560], { r: [0, 0, a], cut: undefined }); P(0.0075, 0.0140, 0.0040, 'iron', 18); P(0.0056, 0.0060, 0.0140, 'steel', 6); P(0.0036, 0.0120, 0.0210, 'steel'); P(0.0050, 0.0080, 0.0270, 'rubber', 16); }   // purgador, arriba
    const IN = [0.0880, 0.0130, -0.0825];                                                                   // entrada del flexible: ojo con su perno hueco, en lo alto del cilindro
    H(cylZ(0.0100, 0.0080, 20), 'steel', IN, { cut: undefined }); H(cylZ(0.0088, 0.0064, 6), 'chrome', [IN[0], IN[1], IN[2] - 0.0075], { cut: undefined }); H(cylX(0.0048, 0.0220, 14), 'steel', [IN[0] + 0.0060, IN[1] + 0.0140, IN[2]], { r: [0, 0, 1.17], cut: undefined });
    const fluid = dyn(A('frenos_del', cylZ(0.0254, 1, 28).translate(0, 0, 0.5), 'fluid', { parent: hous, press: 'f', op: 0.9, noAnchor: na }));
    const piston = dyn(A('frenos_del', cylZ(0.0255, 0.03, 32).translate(0, 0, -s * 0.015), 'machined', { parent: cal, noAnchor: na }));
    piston.position.x = fluid.position.x = BK.rEff;
    // protector contra el polvo: chapa por dentro del disco, abierta donde va el caliper
    slab(F(sector(0.0465, 0.1165, 0.70, Math.PI * 2 - 0.70, 40), 'bar', null, { double: true }), -s * 0.0232, -s * 0.0220); slab(F(sector(0.1153, 0.1165, 0.70, Math.PI * 2 - 0.70, 40), 'bar', null, { double: true }), -s * 0.0232, -s * 0.0100);
    // pastillas: respaldo de acero + material de fricción (forman parte de "pastillas")
    const pads = { side: s };
    for (const k of ['inB', 'inL', 'outB', 'outL']) {
      const lin = k.endsWith('L');
      pads[k] = dyn(A('pastillas', padGeo.clone(), lin ? 'pad' : 'steel', { parent: cal, noAnchor: na, ex: null }));
    }
    for (const k of ['inS', 'outS']) pads[k] = dyn(A('pastillas', sector(0.0680, 0.1022, -0.385, 0.385, 14), 'machined', { parent: cal, noAnchor: na, ex: null }));      // lainas entre cada pastilla y lo que la empuja
    for (const q of [1, -1]) { const w = q * 0.4325, at = r => [r * Math.cos(w), r * Math.sin(w)], cl = (l, h, d, r, z) => A('pastillas', rbox(l, h, d, 0.0003), 'machined', { parent: cal, p: [...at(r), s * z], r: [0, 0, w], noAnchor: na, ex: null });
      cl(0.0380, 0.0008, 0.0135, 0.0865, 0.0150); cl(0.0380, 0.0008, 0.0135, 0.0865, -0.0150); cl(0.0045, 0.0008, 0.0430, 0.1100, 0); }                                  // placas donde resbalan sus puntas
    R.cal.push({ s, cal, hous, piston, fluid, pads, disc, rot });
    cal.updateMatrixWorld(true);
    const inlet = cal.localToWorld(V(IN[0] + 0.0102, IN[1] + 0.0240, s * IN[2])), up = V(Math.cos(TH_CAL + 1.17), Math.sin(TH_CAL + 1.17), 0);
    // el flexible baja al soporte del puntal, pasa por detrás del tubo, lo rodea por fuera y de ahí sube y cae sobre el caliper; dos anillos de goma lo separan
    // del tubo (hojas 16-8 y 18-22). Del soporte en adelante se mueve con la rueda. P: punto en el eje del puntal [adelante, a lo largo, hacia afuera]
    const SA = V(STRUT.S[0], STRUT.S[1], s * STRUT.S[2]), SQ = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(STRUT.T[0], STRUT.T[1], s * STRUT.T[2]).sub(SA).normalize());
    const P = (x, t, o) => V(x, t, s * o).applyQuaternion(SQ).add(SA), hang = P(-0.0260, 0.0840, -0.0520), top = FB(s);
    flex(A('canerias', tube([top, V(top.x, top.y - 0.030, top.z), [0.0530, 0.3920, s * 0.3930], [0.0340, 0.3580, s * 0.3880], [0.0020, 0.3405, s * 0.3880], [-0.0270, 0.3400, s * 0.3980], P(-0.0260, 0.0825, -0.0720), hang, P(-0.0270, 0.0840, -0.0340), P(-0.0375, 0.0840, -0.0060), P(-0.0345, 0.0838, 0.0170), P(-0.0150, 0.0825, 0.0365), P(0.0130, 0.0825, 0.0370), P(0.0360, 0.0850, 0.0230), P(0.0560, 0.0970, 0.0150), P(0.0760, 0.1055, 0.0170), inlet.clone().addScaledVector(up, 0.0400), inlet.clone().addScaledVector(up, 0.0200), inlet], 0.0052, false, 130), 'hose', { press: 'f', ex: [0, 0, s * 0.3], noAnchor: true }), s,
      (p, t, path) => { path.th ??= Array.from({ length: 200 }, (_, k) => k / 200).reduce((a, k) => (path.getPointAt(k).distanceTo(hang) < path.getPointAt(a).distanceTo(hang) ? k : a), 0); return ease(t / path.th); });
    // lo rígido del flexible: terminal con su garganta y el anillo E en el soporte, anillos de goma y casquillo prensado del lado del caliper
    { const FX = R.flex[R.flex.length - 1].m.geometry.parameters.path, tau = c => { let b = 0, d = 9; for (let k = 0; k <= 600; k++) { const q = FX.getPointAt(k / 600).distanceTo(c); if (q < d) { d = q; b = k / 600; } } return b; };
      const RI = (geo, kind, c, dir) => { const m = dyn(A('canerias', geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize())).translate(c.x, c.y, c.z), kind, { ex: [0, 0, s * 0.3], noAnchor: true })); R.flex.push({ m, s, w: [1] }); };
      const zs = V(0, 0, s).applyQuaternion(SQ);
      RI(turned([[0.0010, -0.0180], [0.0064, -0.0180], [0.0070, -0.0170], [0.0070, -0.0034], [0.0051, -0.0034], [0.0051, 0.0024], [0.0070, 0.0024], [0.0070, 0.0170], [0.0064, 0.0180], [0.0010, 0.0180]], 20), 'machined', hang, zs);
      const e = sheet([[-0.0085, -0.0130], [0.0085, -0.0130], [0.0085, -0.0056], [-0.0010, -0.0056], [-0.0010, 0.0056], [0.0085, 0.0056], [0.0085, 0.0130], [-0.0085, 0.0130]], -0.0007, 0.0007); e.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(0, 0, s))).translate(-0.0290, 0.0840, -s * 0.0541).applyQuaternion(SQ).translate(SA.x, SA.y, SA.z); RI(e, 'steel', V(0, 0, 0), V(0, 1, 0));
      for (const c of [P(-0.0375, 0.0840, -0.0060), P(0.0360, 0.0850, 0.0230)]) { const u = tau(c); RI(turned([[0.0050, -0.0095], [0.0128, -0.0095], [0.0150, -0.0070], [0.0150, 0.0070], [0.0128, 0.0095], [0.0050, 0.0095]], 28), 'rubber', FX.getPointAt(u), FX.getTangentAt(u)); }
      const c0 = inlet.clone().addScaledVector(up, 0.0060), c1 = inlet.clone().addScaledVector(up, 0.0290); RI(cylY(0.0063, 0.0230, 18), 'machined', c0.clone().add(c1).multiplyScalar(0.5), up); }
    // corte: el cuerpo del caliper se vuelve transparente (el caliper está abierto por los lados y se ve mejor así)
  }

  // ════════ FRENOS TRASEROS: tambor con zapatas primaria y secundaria ════════
  const drumProfile = [[0.110, -0.027], [0.123, -0.027], [0.1245, -0.012], [0.123, 0.0], [0.1245, 0.012], [0.122, 0.022], [0.116, 0.029], [0.0735, 0.029], [0.0695, 0.036], [0.03, 0.036], [0.03, 0.023], [0.104, 0.023], [0.110, 0.017], [0.110, -0.027]];
  const shoeA = 1.15;                                         // media abertura de cada zapata
  const linGeo = (L) => sector(0.1005, 0.1005 + L, -shoeA + 0.07, shoeA - 0.07, 16);
  for (const s of [1, -1]) {
    const na = s > 0;
    const C = V(-WB, RW, s * RZ), ex = [-0.28, 0, s * 0.42];
    const plate = group('frenos_tras', root, C.toArray(), ex);
    A('frenos_tras', ringGeo(0.128, 0.0335, 0.004, 48), 'dark', { parent: plate, p: [0, 0, -s * 0.029], noAnchor: na });
    A('frenos_tras', new THREE.TorusGeometry(0.127, 0.004, 6, 48), 'steel', { parent: plate, p: [0, 0, -s * 0.027], noAnchor: na });
    A('frenos_tras', rbox(0.03, 0.02, 0.022, 0.004), 'iron', { parent: plate, p: [0, -0.080, -s * 0.012], noAnchor: na });   // anclaje
    // tambor (gira); el corte le saca la cara exterior
    const rot = group('frenos_tras', root, C.toArray(), ex); R.rotors.push(rot);
    const dg = new THREE.LatheGeometry(drumProfile.map(([r, a]) => new THREE.Vector2(r, a)), 56).rotateX(Math.PI / 2); dg.scale(1, 1, s);
    const drum = dyn(A('frenos_tras', dg, 'iron', { parent: rot, double: true, cut: 'drum' + s, noAnchor: na })); R.drum.push(drum);
    // por la cara asoman los espárragos del palier (axle3d.js); entre ellos, los dos agujeros con hilo donde entran los pernos de 8 mm que lo sacan (hoja 18-23)
    for (let k = 0; k < 2; k++) { const a = STUD0 + Math.PI / 4 + k * Math.PI; A('frenos_tras', cylZ(0.0040, 0.0006, 16), 'dark', { parent: rot, p: [Math.cos(a) * PCD, Math.sin(a) * PCD, s * 0.0362], cut: 'drum' + s, noAnchor: na }); }
    cutOn['drum' + s] = [V(0, 0, -s), RZ + 0.017];
    // zapatas (se abren contra el tambor; el autoajuste las deja más afuera a medida que se gasta la balata)
    const shoes = [];
    for (const [k, c] of [[0, 0], [1, Math.PI]]) {
      const g = new THREE.Group(); plate.add(g);
      const web = A('zapatas', sector(0.072, 0.0985, c - shoeA, c + shoeA, 16), 'bar', { parent: g, noAnchor: na }); slab(web, -s * 0.009, -s * 0.005);
      const table = A('zapatas', sector(0.0985, 0.1005, c - shoeA, c + shoeA, 16), 'bar', { parent: g, noAnchor: na }); slab(table, -s * 0.022, s * 0.008);
      const lining = dyn(A('zapatas', linGeo(0.005), 'pad', { parent: g, noAnchor: na })); lining.rotation.z = c; slab(lining, -s * 0.021, s * 0.007);
      shoes.push({ g, dir: V(Math.cos(c), Math.sin(c), 0), lining });
      // seguro que la sujeta al plato: un pasador que la atraviesa, con cabeza en T, y su resorte de pletina (lámina 83)
      const hx = Math.cos(c) * 0.0870, hy = -0.0100, hz = L => L.map(([a, y]) => [s * a, hy + y]);
      A('zapatas', cylZ(0.0017, 0.0330, 10), 'steel', { parent: g, p: [hx, hy, -s * 0.0120], noAnchor: na }); A('zapatas', cylY(0.0017, 0.0088, 8), 'steel', { parent: g, p: [hx, hy, s * 0.0042], noAnchor: na });
      A('zapatas', across(fold(hz([[-0.0030, 0.0105], [-0.0046, 0.0090], [-0.0046, -0.0090], [-0.0030, -0.0112], [0.0008, -0.0118], [0.0024, -0.0090], [0.0024, 0.0080], [0.0014, 0.0096]]), s * 0.0007), hx + 0.0042, hx - 0.0042), 'spring', { parent: g, double: true, noAnchor: na });
    }
    // palanca del freno de mano (sobre la zapata trasera) y puntal con trinquete de autoajuste
    const hbl = new THREE.Group(); hbl.position.set(-0.0610, 0.0600, -s * 0.013); shoes[1].g.add(hbl);
    A('freno_mano', flank(hull([[0, 0, 0.0085], [-0.0090, -0.1130, 0.0062]]), -0.0015, 0.0015), 'steel', { parent: hbl, noAnchor: true });
    A('zapatas', cylZ(0.0040, 0.0125, 16), 'machined', { parent: hbl, p: [0, 0, s * 0.0040], noAnchor: na }); A('zapatas', ringGeo(0.0072, 0.0041, 0.0010, 18), 'steel', { parent: hbl, p: [0, 0, s * 0.0089], noAnchor: na });     // su eje, con el seguro en E
    A('zapatas', rbox(0.13, 0.008, 0.003, 0.002), 'steel', { parent: plate, p: [0, 0.058, -s * 0.016], noAnchor: na });
    A('zapatas', sector(0.004, 0.022, -0.6, 0.6, 8), 'steel', { parent: plate, p: [0.038, 0.050, s > 0 ? -0.019 : 0.016], s: [1, 1, 0.003], noAnchor: na });
    A('zapatas', helixX(0.0027, 0.0200, 7, 0.0008), 'spring', { parent: plate, p: [0.0180, 0.0470, -s * 0.0215], r: [0, 0, 0.18], noAnchor: na });
    for (const P of [[[0.0090, 0.0454], [0.0060, 0.0470], [0.0052, 0.0560]], [[0.0270, 0.0486], [0.0330, 0.0497], [0.0420, 0.0500]]]) A('zapatas', tube(P.map(([x, y], k) => [x, y, -s * [0.0215, 0.0205, 0.0170][k]]), 0.0008, false, 10), 'spring', { parent: plate, noAnchor: na });          // resorte del trinquete
    A('frenos_tras', cylZ(0.0085, 0.0034, 20), 'rubber', { parent: plate, p: [0.0560, -0.0700, -s * 0.0318], s: [1, 0.62, 1], noAnchor: na });                 // tapón del plato
    for (const [y, h] of [[0.0618, 0.0660], [-0.0640, -0.0680]]) {                                                       // resortes de retorno: el de arriba, bajo el cilindro; el de abajo, sobre el anclaje
      A('zapatas', helixX(0.0040, 0.0580, 10, 0.0011), 'spring', { parent: plate, p: [-0.0290, y, -s * 0.0068], noAnchor: na });
      for (const d of [-1, 1]) A('zapatas', tube([[d * 0.0290, y, -s * 0.0068], [d * 0.0390, y, -s * 0.0068], [d * 0.0450, (y + h) / 2, -s * 0.0060], [d * 0.0470, h, -s * 0.0035]], 0.0011, false, 20), 'spring', { parent: plate, noAnchor: na });
    }
    // cilindro de rueda (arriba): cuerpo cortable, dos pistones, sus guardapolvos y el líquido entre ellos; se purga sólo el izquierdo (láminas 81 y 84)
    const wcY = 0.083, wr = BK.wcBore / 2;
    A('frenos_tras', alongX(ringGeo(0.0150, wr + 0.0002, 0.0580, 30)), 'iron', { parent: plate, p: [0, wcY, -s * 0.006], double: true, cut: 'wc' + s, noAnchor: na });
    for (const d of [-1, 1]) A('frenos_tras', latheX([[0.0155, 0], [0.0155, 0.0030], [0.0125, 0.0060], [0.0135, 0.0090], [0.0065, 0.0140]], 26).scale(d, 1, 1), 'rubber', { parent: plate, p: [d * 0.0275, wcY, -s * 0.006], double: true, cut: 'wc' + s, noAnchor: na });
    // por atrás, dos bocas una sobre otra: en el derecho, la de abajo recibe el tubo del flexible y de la de arriba sale el que va al otro lado; en el izquierdo, arriba va el purgador
    A('frenos_tras', rbox(0.0170, 0.0310, 0.0130, 0.005), 'iron', { parent: plate, p: [0, wcY, -s * 0.0250], noAnchor: na });
    for (const q of s > 0 ? [1, -1] : [-1]) A('frenos_tras', cylZ(0.0058, 0.0130, 6), 'steel', { parent: plate, p: [0, wcY + q * 0.0070, -s * 0.0375], noAnchor: na });
    for (const x of [-0.0200, 0.0200]) A('frenos_tras', cylZ(0.0065, 0.0050, 6), 'chrome', { parent: plate, p: [x, wcY, -s * 0.0335], noAnchor: na });
    if (s < 0) { A('frenos_tras', cylZ(0.0054, 0.0070, 6), 'steel', { parent: plate, p: [0, wcY + 0.0070, -s * 0.0345], noAnchor: na }); A('frenos_tras', cylZ(0.0034, 0.0160, 10), 'steel', { parent: plate, p: [0, wcY + 0.0070, -s * 0.0440], noAnchor: na }); A('frenos_tras', cylZ(0.0050, 0.0080, 14), 'rubber', { parent: plate, p: [0, wcY + 0.0070, -s * 0.0530], noAnchor: na }); }   // purgador
    const wp = [-1, 1].map(d => dyn(A('frenos_tras', cylX(wr, 0.014, 22), 'machined', { parent: plate, noAnchor: na })));
    const wl = [-1, 1].map(d => dyn(A('zapatas', cylX(0.0035, 0.024, 8), 'steel', { parent: plate, noAnchor: na })));          // bielitas a las zapatas
    const wf = dyn(A('frenos_tras', cylX(wr - 0.0001, 1, 20), 'fluid', { parent: plate, press: 'r', op: 0.9, noAnchor: na }));
    for (const m of [...wp, ...wl, wf]) { m.position.y = wcY; m.position.z = -s * 0.006; }
    cutOn['wc' + s] = [V(0, -1, 0), RW + wcY];
    R.shoes.push({ s, shoes, hbl, wp, wl, wf, wcY, rot, drum, linGeo, plate });
  }

  // ════════ FRENO DE MANO: palanca con trinquete, cable al ecualizador y a cada tambor ════════
  // La palanca va al lado de la de cambios, hacia el copiloto (dueño), tomada al frente de la caja de los asientos, y sale por la boca de la consola:
  // en reposo queda inclinada hacia adelante y se tira hacia atrás. Forma: lámina 93 del catálogo; largo, grueso, inclinación y lugar: seis fotos de un
  // furgón gemelo (±5 mm; el pivote, tapado por la consola, se deduce). Marco de la palanca: x a lo largo del tubo, y hacia atrás y arriba.
  const HBP = V(0.178, 0.646, MOUTH.z), HB0 = 0.663, HBN = 0.054, HBX = [0, 0.25, 0], HW = 0.1105;      // pivote, ángulo en reposo (38°), giro por muesca y cara del frente de la caja
  const H = (geo, kind, o = {}) => A('freno_mano', geo, kind, { ex: HBX, ...o });
  const lever = group('freno_mano', root, HBP.toArray(), HBX);
  { const P = (geo, kind, p = [0, 0, 0], o = {}) => A('freno_mano', geo, kind, { parent: lever, p, ...o });
    P(cylX(0.0106, 0.1420, 24), 'dark', [0.0780, 0.0285, 0]);                                                  // tubo
    P(smooth(loft([[0.1432, 0.0104], [0.1434, 0.0117], [0.1450, 0.0121], [0.1700, 0.0127], [0.1950, 0.0132], [0.2150, 0.0132], [0.2235, 0.0126], [0.2275, 0.0110], [0.2290, 0.0080]].map(([x, r]) => Array.from({ length: 28 }, (_, k) => { const t = k / 28 * Math.PI * 2; return [x, 0.0285 + r * Math.cos(t), r * Math.sin(t)]; }))), 0.8), 'rubber');   // empuñadura lisa, apenas más gruesa hacia la punta
    P(cylX(0.0060, 0.0090, 18), 'steel', [0.2320, 0.0285, 0]); P(new THREE.SphereGeometry(0.0060, 16, 10), 'steel', [0.2364, 0.0285, 0], { s: [0.35, 1, 1] });    // botón que suelta el trinquete
    const side = fillet([[0.1080, 0.0350], [-0.0190, 0.0350], [-0.0170, -0.0180], [-0.0235, -0.0500], [-0.0100, -0.0600], [0.0200, -0.0500], [0.0447, -0.0337], [0.0620, -0.0210], [0.0960, 0.0160]], [0.003, 0.010, 0.012, 0.007, 0.010, 0.010, 0.008, 0.008, 0.006]);
    const eye = (x, y, r) => Array.from({ length: 14 }, (_, k) => [x + r * Math.cos(k / 14 * Math.PI * 2), y + r * Math.sin(k / 14 * Math.PI * 2)]);
    for (const z of [-0.0105, 0.0085]) P(flank(side, z, z + 0.0020, [eye(0.0613, -0.0039, 0.0042), eye(0, 0, 0.0044), eye(-0.0147, -0.0505, 0.0040)]), 'dark');   // dos chapas que abrazan el tubo…
    { const e = [[0.0960, 0.0160], [0.0620, -0.0210], [0.0447, -0.0337], [0.0200, -0.0500]]; for (let k = 0; k < 3; k++) { const [a, b] = [e[k], e[k + 1]], d = [a[0] - b[0], a[1] - b[1]], l = Math.hypot(...d); P(rbox(l + 0.0010, 0.0020, 0.0200, 0.0006), 'dark', [(a[0] + b[0]) / 2 - d[1] / l * 0.0012, (a[1] + b[1]) / 2 + d[0] / l * 0.0012, 0], { r: [0, 0, Math.atan2(d[1], d[0])] }); } }   // …unidas por el borde de adelante
    P(cylZ(0.0040, 0.0230, 12), 'machined', [0.0613, -0.0039, 0]); for (const q of [-1, 1]) { const g = new THREE.SphereGeometry(0.0060, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2); g.rotateX(q * Math.PI / 2); P(g, 'chrome', [0.0613, -0.0039, q * 0.0106], { s: [1, 1, 0.5] }); }   // remache de la uña
    P(rbox(0.0300, 0.0085, 0.0040, 0.0015), 'machined', [0.0480, -0.0060, 0], { r: [0, 0, 0.12] });   // uña del trinquete
    P(cylZ(0.0038, 0.0270, 12), 'machined', [-0.0147, -0.0505, 0]); }
  H(cylZ(0.0042, 0.0320, 14), 'machined', { p: HBP.toArray() });                                               // eje
  for (const s of [-1, 1]) H(cylZ(0.0072, 0.0026, 6), 'chrome', { p: [HBP.x, HBP.y, HBP.z + s * 0.0152] });
  // soporte: dos orejas al eje y base al frente de la caja, con un perno arriba a la derecha y otro abajo a la izquierda (lámina 93)
  for (const z of [-0.0135, 0.0115]) H(flank(fillet([[HW + 0.001, HBP.y - 0.030], [HW + 0.001, HBP.y + 0.022], [HBP.x - 0.030, HBP.y + 0.016], [HBP.x + 0.008, HBP.y + 0.009], [HBP.x + 0.009, HBP.y - 0.010], [HBP.x - 0.020, HBP.y - 0.020]], [0, 0, 0.014, 0.008, 0.008, 0.012]), HBP.z + z, HBP.z + z + 0.0020), 'steel');
  { const Z = HBP.z, Y = HBP.y - 0.004; H(across(fillet([[Z - 0.0400, Y - 0.0340], [Z - 0.0400, Y - 0.0060], [Z - 0.0135, Y + 0.0040], [Z - 0.0135, Y + 0.0240], [Z + 0.0135, Y + 0.0260], [Z + 0.0400, Y + 0.0260], [Z + 0.0400, Y + 0.0030], [Z + 0.0135, Y - 0.0060], [Z + 0.0135, Y - 0.0290], [Z - 0.0135, Y - 0.0340]], 0.007), HW + 0.0030, HW + 0.0004), 'steel');
    for (const [z, y] of [[0.0270, 0.0130], [-0.0270, -0.0210]]) { H(cylX(0.0092, 0.0016, 18), 'bar', { p: [HW + 0.0040, Y + y, Z + z] }); H(cylX(0.0066, 0.0052, 6), 'chrome', { p: [HW + 0.0074, Y + y, Z + z] }); } }
  H(sector(0.0300, 0.0440, -0.25, 1.37, 16), 'machined', { p: [HBP.x, HBP.y, HBP.z - 0.0016], s: [1, 1, 0.0032] });                                              // sector dentado, fijo al soporte
  for (let k = 0; k < 13; k++) { const t = -0.19 + k * 0.118; H(rbox(0.0034, 0.0036, 0.0032, 0.0006), 'machined', { p: [HBP.x + 0.0446 * Math.cos(t), HBP.y + 0.0446 * Math.sin(t), HBP.z], r: [0, 0, t + 0.5] }); }
  // comienzo del cable: ojo en la punta de abajo de las chapas, vástago con tuerca de regulación y goma que cruza el frente de la caja
  const HBG = V(HW + 0.0300, 0.5985, HBP.z), hbG = group('freno_mano', root, [0, 0, 0], HBX), hbM = (geo, kind) => dyn(A('freno_mano', geo, kind, { parent: hbG }));
  const hbEye = hbM(cylZ(0.0070, 0.0062, 18), 'dark'), hbRod = hbM(cylY(0.0026, 1, 10), 'machined'), hbNut = hbM(cylX(0.0062, 0.0080, 6), 'brass');
  for (let k = 0; k < 6; k++) H(new THREE.TorusGeometry(0.0056 + k * 0.0006, 0.0021, 8, 20).rotateY(Math.PI / 2), 'rubber', { p: [HW + 0.0285 - k * 0.0038, HBG.y, HBG.z] });
  for (const x of [HW + 0.0062, HW - 0.0020]) H(cylX(0.0125, 0.0042, 20), 'rubber', { p: [x, HBG.y, HBG.z] });                                                   // pasamuros
  const hbV = new THREE.Vector3(), hbU = new THREE.Vector3(), hbQ = V(0, 1, 0);
  function poseHand(n) {                                                                                         // n: muescas
    const t = HB0 + n * HBN, c = Math.cos(t), q = Math.sin(t); lever.rotation.z = t;
    hbV.set(HBP.x - 0.0147 * c + 0.0505 * q, HBP.y - 0.0147 * q - 0.0505 * c, HBP.z); hbEye.position.copy(hbV);
    hbU.copy(HBG).sub(hbV); const l = hbU.length(); hbRod.position.copy(hbV).addScaledVector(hbU, 0.5); hbRod.scale.y = l; hbU.normalize(); hbRod.quaternion.setFromUnitVectors(hbQ, hbU);
    hbNut.position.copy(hbV).addScaledVector(hbU, 0.0140); hbNut.rotation.z = Math.atan2(hbU.y, hbU.x);
  }
  // el cable cruza el frente de la caja, baja por delante del radiador y sigue por dentro del larguero derecho, tapado por él (en las fotos no se ve); vuelve al centro por sobre el estanque y llega al ecualizador, encima del cardán (planta 18-49 y 18-50 del manual; las alturas, supuestas)
  const EQ = V(-1.475, 0.470, 0);
  A('freno_mano', tube([[HW - 0.004, HBG.y, HBG.z], [0.0856, 0.5981, 0.0674], [0.0781, 0.5973, 0.0944], [0.0779, 0.5964, 0.1227], [0.0816, 0.5955, 0.1507], [0.0874, 0.5949, 0.1785], [0.0936, 0.5949, 0.2061], [0.0940, 0.5560, 0.2080], [0.0940, 0.5166, 0.2080], [0.0938, 0.4780, 0.2100], [0.0881, 0.4479, 0.2283], [0.0744, 0.4231, 0.2528], [0.0514, 0.4018, 0.2715], [0.0200, 0.3902, 0.2817], [-0.0165, 0.3850, 0.2842], [-0.0500, 0.3780, 0.2930], [-0.1000, 0.3780, 0.2985], [-0.1800, 0.3780, 0.3080], [-0.2500, 0.3780, 0.3260], [-0.3000, 0.3790, 0.3460], [-0.3500, 0.3800, 0.3660], [-0.4000, 0.3800, 0.3800], [-0.4360, 0.3790, 0.3850], [-0.5000, 0.3720, 0.3880], [-0.5450, 0.3665, 0.3870], [-0.5810, 0.3690, 0.3880], [-0.7570, 0.3640, 0.3890], [-0.8700, 0.3671, 0.3900], [-0.9550, 0.3722, 0.3915], [-1.0100, 0.3783, 0.3915], [-1.1000, 0.3775, 0.3915], [-1.1500, 0.3873, 0.3920], [-1.2000, 0.4245, 0.3930], [-1.2450, 0.4626, 0.3820], [-1.2850, 0.4815, 0.3370], [-1.3240, 0.4830, 0.2690], [-1.3880, 0.4830, 0.1470], [-1.4400, 0.4790, 0.0400], EQ.clone().add(V(0.013, 0, 0.004))], 0.0030, false, 230), 'steel', { ex: [0, 0.1, 0], noAnchor: true });
  const eq = group('freno_mano', root, EQ.toArray(), [0, -0.1, 0]);
  A('freno_mano', rbox(0.016, 0.012, 0.074, 0.004), 'dark', { parent: eq, noAnchor: true });
  // los dos cables de atrás pasan por los ganchos del travesaño 6 y de ahí bajan a cada rueda
  for (const [s, Q] of [[1, [[-1.508, 0.480, 0.060], [-1.538, 0.485, 0.079], [-1.607, 0.479, 0.098], [-1.690, 0.457, 0.114], [-1.744, 0.412, 0.172], [-1.770, 0.366, 0.254], [-1.784, 0.348, 0.325], [-1.791, 0.317, 0.390], [-1.791, 0.298, 0.436], [-1.785, 0.281, 0.477], [-1.796, 0.252, 0.509], [-1.838, 0.2295, 0.541]]], [-1, [[-1.508, 0.480, -0.110], [-1.538, 0.485, -0.162], [-1.597, 0.474, -0.200], [-1.655, 0.436, -0.240], [-1.710, 0.396, -0.282], [-1.755, 0.360, -0.329], [-1.779, 0.324, -0.382], [-1.787, 0.301, -0.432], [-1.784, 0.281, -0.477], [-1.796, 0.252, -0.509], [-1.838, 0.2295, -0.541]]]]) {
    const end = V(-WB - 0.07, RW - 0.05, s * (RZ - 0.031));
    flex(A('freno_mano', tube([EQ.clone().add(V(0, 0, s * 0.030)), ...Q, end], 0.0028, false, 100), 'steel', { ex: [0, -0.1, s * 0.2], noAnchor: true }), 0,
      p => Math.sin(Math.PI / 2 * Math.min(1, Math.max(0, (-1.65 - p.x) / 0.16))));
  }

  // ════════ VACÍO: del múltiple de admisión al servofreno, por tres mangueras y dos tubos de metal (lámina 78) ════════
  // Sale por el lado del copiloto, pasa sobre el servofreno y baja junto a la lata de adelante. El tubo n.º 1 sigue bajo el piso, cruza por delante del radiador y sube junto
  // a la esquina derecha de este; un codo de goma lo une al n.º 2, que cruza por detrás del radiador, sobre las mangueras, y de ahí otra manguera llega al múltiple
  // (de la esquina derecha hacia atrás, tres fotos de este furgón, ± 4 mm; bajo el piso, supuesto). A la oreja de la punta del n.º 2 le falta su perno
  const cv = MCW(VX[0] + 0.0105, VX[1] + 0.0240, VX[2]), mani = ELv(E.pts.vac);
  const VT = [[cv, MCW(VX[0] + 0.0060, VX[1] + 0.0400, VX[2]), [0.5623, 0.9419, -0.3567], [0.5938, 0.8864, -0.3573], [0.6011, 0.8209, -0.3592], [0.6031, 0.7551, -0.3597], [0.5930, 0.6900, -0.3600]],
    [[0.5920, 0.6270, -0.3530], [0.5850, 0.5500, -0.3500], [0.5680, 0.4800, -0.3500], [0.5630, 0.4585, -0.3500], [0.5406, 0.4432, -0.3514], [0.5111, 0.4400, -0.3530], [0.4814, 0.4394, -0.3517], [0.4527, 0.4358, -0.3450], [0.4267, 0.4280, -0.3328], [0.4049, 0.4162, -0.3164], [0.3860, 0.4026, -0.2979], [0.3677, 0.3885, -0.2791], [0.3484, 0.3750, -0.2608], [0.3269, 0.3631, -0.2442],[0.3023, 0.3540, -0.2301], [0.2881, 0.3575, -0.1950], [0.2614, 0.3640, -0.1671], [0.2539, 0.3681, -0.1255], [0.2390, 0.3829, -0.0903], [0.2263, 0.3840, -0.0498], [0.1948, 0.3841, -0.0168], [0.1629, 0.3872, 0.0151], [0.1305, 0.3880, 0.0475], [0.0995, 0.3880, 0.0808], [0.0901, 0.3880, 0.1229], [0.0900, 0.3880, 0.1690], [0.0872, 0.3888, 0.2137], [0.0647, 0.4053, 0.2452], [0.0348, 0.4259, 0.2683], [-0.0091, 0.4280, 0.2721], [-0.0500, 0.4330, 0.2800], [-0.0590, 0.4560, 0.2850], [-0.0680, 0.4830, 0.2912], [-0.0745, 0.5020, 0.2950], [-0.0795, 0.5200, 0.2970]],
    [[-0.0795, 0.5150, 0.2968], [-0.0800, 0.5330, 0.2980], [-0.0775, 0.5560, 0.3000], [-0.0730, 0.5810, 0.3020], [-0.0680, 0.6030, 0.3040], [-0.0635, 0.6220, 0.3045], [-0.0610, 0.6360, 0.3010], [-0.0602, 0.6450, 0.2930]],
    [[-0.0600, 0.6460, 0.2900], [-0.0630, 0.6520, 0.2820], [-0.0650, 0.6580, 0.2730], [-0.0670, 0.6630, 0.2650], [-0.0710, 0.6640, 0.2550], [-0.0770, 0.6630, 0.2440], [-0.0860, 0.6580, 0.2310], [-0.0960, 0.6550, 0.2160], [-0.1010, 0.6600, 0.1980], [-0.1020, 0.6680, 0.1860], [-0.1030, 0.6770, 0.1740], [-0.1060, 0.6820, 0.1600], [-0.1140, 0.6830, 0.1440], [-0.1260, 0.6810, 0.1230], [-0.1370, 0.6770, 0.1000], [-0.1410, 0.6760, 0.0700], [-0.1370, 0.6780, 0.0350], [-0.1260, 0.6810, 0.0000], [-0.1110, 0.6845, -0.0380], [-0.0970, 0.6860, -0.0720], [-0.0890, 0.6810, -0.0890], [-0.0880, 0.6680, -0.1020], [-0.0950, 0.6590, -0.1180], [-0.1090, 0.6640, -0.1330], [-0.1230, 0.6770, -0.1440], [-0.1340, 0.6840, -0.1470]],
    [[-0.1280, 0.6810, -0.1465], [-0.1500, 0.6850, -0.1440], [-0.1740, 0.6845, -0.1330], [-0.1990, 0.6810, -0.1220], [-0.2260, 0.6750, -0.1120], [-0.2570, 0.6655, -0.1000], [-0.2910, 0.6555, -0.0850], [-0.3200, 0.6490, -0.0725], [-0.3480, 0.6455, -0.0595], [-0.3750, 0.6460, -0.0461], [-0.4010, 0.6490, -0.0323], [-0.4280, 0.6490, -0.0183], mani]];
  { const VEX = [0.2, 0.2, -0.1], crv = P => new THREE.CatmullRomCurve3(P.map(p => (Array.isArray(p) ? V(...p) : p)), false, 'catmullrom', 0.35), vt = (P, r, kind) => { A('servofreno', tube(P, r, false, Math.max(24, P.length * 8), 16), kind, { press: 'v', ex: VEX, noAnchor: true }); return crv(P); };
    const h0 = vt([...VT[0], VT[1][0]], 0.0075, 'hose'), t1 = vt([[0.5938, 0.6480, -0.3550], ...VT[1]], 0.0060, 'plated'), h1 = vt(VT[2], 0.0085, 'hose'), t2 = vt(VT[3], 0.0060, 'plated'), h2 = vt(VT[4], 0.0085, 'hose'); const near = (c, ax, v) => { let t = 0, d = 9; for (let k = 0; k <= 300; k++) { const e = Math.abs(c.getPointAt(k / 300)[ax] - v); if (e < d) { d = e; t = k / 300; } } return t; };
    A('servofreno', cylX(0.0094, 0.0090, 18), 'rubber', { p: [0.4712, 0.4381, -0.3493], ex: VEX, noAnchor: true });                                   // goma donde cruza la pared de atrás del travesaño delantero
    const ring = (c, t, r, w) => { const m = A('servofreno', new THREE.TorusGeometry(r, w, 8, 26), 'plated', { p: c.getPointAt(t).toArray(), ex: VEX, noAnchor: true }); m.quaternion.setFromUnitVectors(V(0, 0, 1), c.getTangentAt(t)); };
    for (const [c, t, r] of [[h0, 0.03, 0.0080], [h0, 0.965, 0.0080], [h1, 0.075, 0.0090], [h1, 0.925, 0.0090], [h2, 0.03, 0.0090], [h2, 0.97, 0.0090]]) for (const d of [-0.0022, 0.0022]) ring(c, t + d / c.getLength(), r, 0.0009);          // abrazaderas de alambre doble
    // orejas soldadas a los tubos: la del n.º 1 se aperna al larguero; de las dos del n.º 2, la de la punta está sin perno
    const lug = (c, t, dir, len, w, bolt) => { const p = c.getPointAt(t), x = c.getTangentAt(t), y = V(...dir).addScaledVector(x, -V(...dir).dot(x)).normalize(), z = x.clone().cross(y), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)), G = (geo, kind, a = 0, b = 0) => A('servofreno', geo, kind, { p: p.clone().addScaledVector(y, a).addScaledVector(z, b).toArray(), ex: VEX, noAnchor: true }).quaternion.copy(q);
      const r = 0.0060, P = [[-w, 0.0030], [w, 0.0030], [w, len - r], [w - 0.0018, len - 0.0018], [w - r, len], [r - w, len], [0.0018 - w, len - 0.0018], [-w, len - r]], sh = new THREE.Shape(P.map(a => new THREE.Vector2(...a))), h = new THREE.Path(), c0 = len - 0.0105; h.absellipse(0, c0, 0.0046, 0.0036, 0, Math.PI * 2, true); sh.holes.push(h);
      G(new THREE.ExtrudeGeometry(sh, { depth: 0.0018, bevelEnabled: false, curveSegments: 18 }).translate(0, 0, -0.0009), 'plated'); G(new THREE.CylinderGeometry(0.0072, 0.0072, w * 2, 26, 1, true).rotateZ(Math.PI / 2), 'plated', 0);                       // plancha con su agujero, abrazada al tubo
      if (bolt) { G(cylZ(0.0080, 0.0014, 20), 'steel', c0, 0.0016); G(cylZ(0.0058, 0.0046, 6), 'plated', c0, 0.0046); G(cylZ(0.0030, 0.0160, 12), 'plated', c0, -0.0050); } };
    lug(t2, near(t2, 'z', 0.2450), [-0.35, -1, 0], 0.0300, 0.0140, false); lug(t2, near(t2, 'z', 0.1050), [-0.35, 1, 0], 0.0240, 0.0090, true); lug(t1, near(t1, 'x', -0.0200), [0, -0.5, 1], 0.0230, 0.0090, true); }

  // ════════ marcas de fallas (sólo se ven al simularlas) ════════
  const mark = (part, geo, kind, p) => { const m = dyn(A(part, geo, kind, { p: p.toArray(), pick: false, noAnchor: true })); m.visible = false; return m; };
  R.leaks.del = [mark('canerias', new THREE.SphereGeometry(0.012, 12, 10), 'fluid', V(0.002, 0.290, -0.388)), mark('canerias', new THREE.TorusGeometry(0.014, 0.003, 6, 20).rotateY(Math.PI / 2), 'red', V(0.0020, 0.3405, -0.3880))];
  R.leaks.tras = [mark('canerias', new THREE.SphereGeometry(0.012, 12, 10), 'fluid', TEE.clone().add(V(0, -0.1080, 0))), mark('canerias', new THREE.TorusGeometry(0.016, 0.003, 6, 20), 'red', TEE.clone().add(V(0, 0.03, 0)))]; R.axle.push(...R.leaks.tras);
  R.leaks.vacio = [mark('servofreno', new THREE.TorusGeometry(0.014, 0.003, 6, 20).rotateY(Math.PI / 2), 'red', cv.clone().add(V(0.012, 0.01, 0)))];
  for (const p of [V(0.4700, 0.4105, 0.0310), V(0.2500, 0.4430, -0.1360), V(0.1900, 0.4350, 0.1537), RL(-0.25), RL(-0.66), RL(-1.18), V(0.0410, 0.3690, -0.3900), V(0.0410, 0.3690, 0.3900)])
    R.bubbles.push(mark('canerias', new THREE.SphereGeometry(0.0062, 10, 8), 'white', p));

  ctx.setLevel('van');

  // ════════ estado y animación ════════
  const st = { force: FORCE_NORMAL, on: false, fail: 'ok', wear: 0.25, hb: 0, stretched: false, cut: false,
    pedalF: 0, v: 0, aF: 0, aR: 0, heat: 0, seq: null, last: null, dist: 0 };
  let press = [];                                        // mallas pintadas por presión (después de juntar las estáticas)
  const BASE = new Map();
  function bind(meshes) {
    press = meshes;
    for (const m of meshes) if (!BASE.has(m.material)) BASE.set(m.material, { c: m.material.color.clone() });
  }
  function setCuts(on) {
    st.cut = on;
    for (const id in planes) { const c = cutOn[id]; if (on && c) planes[id].set(c[0].clone(), c[1]); else planes[id].set(V(0, 1, 0), 1e4); }
  }
  // cortes de la bomba con el servofreno y de la válvula: planos verticales por su eje
  { const n = V(0, 0, 1); cutOn.mc = [n, -n.dot(M)]; cutOn.dsp = [n.clone(), -n.dot(DSP)]; }          // se les saca la mitad que mira al que los ve: la de la puerta y la del centro
  for (const id of Object.keys(cutOn)) plane(id);

  let lastWear = -1;
  function applyWear(w) {
    if (Math.abs(w - lastWear) < 1e-4) return; lastWear = w;
    const ws = wearState(w);
    for (const sh of R.shoes) for (const o of sh.shoes) { o.lining.geometry.dispose(); o.lining.geometry = sh.linGeo(Math.max(0.0002, (ws.lining - 2) / 1000)); }
    const lv = Math.max(0.02, ws.level);
    const h = 0.012 + 0.04 * lv; fluidRes.scale.y = h; fluidRes.position.y = -0.033 + h / 2;
  }

  // el pedal gira en su eje; su ojo empuja la varilla, que se ladea apenas, y ésta la válvula y el diafragma. Devuelve lo que avanzó la varilla (m)
  const E0 = V(PED.eye[0], PED.eye[1], 0), E1 = V(0, 0, 0);
  function posePedal(t) {
    pedal.rotation.z = t; swPin.position.x = 0.0090 - Math.min(0.006, 0.056 * t);                              // el vástago sale apenas el brazo se aleja (0,5–1 mm de juego, manual)
    E1.copy(E0).applyAxisAngle(V(0, 0, 1), t).sub(E0); const d = E1.dot(ax), h = E1.dot(ay), k = Math.max(0, d - BK.freePlay / 1000 / BK.pedalRatio);
    rodG.position.x = d; rodG.rotation.z = -Math.asin(h / PED.rod);
    bst.hub.position.x = 0.0060 + k; bst.plate.position.x = 0.0205 + k; bst.prod.position.x = 0.0555 + k; bst.spring.position.x = 0.0270 + k; bst.spring.scale.x = 0.0800 - 0.0270 - k;
    const q = 0.0205 + k - 0.0375; bst.diaph.scale.x = Math.abs(q) < 4e-4 ? 4e-4 : q; return d;
  }
  function pose(r) {
    const ws = r.wear, d = ws.disc / 1000, Lp = Math.max(0, ws.pad - 5.5) / 1000, B = 0.0055;
    const kF = Math.min(1, r.pf / 4), kR = Math.min(1, Math.max(r.pr / 4, hbE));
    // pedal, varilla y servofreno
    const rod = posePedal((r.travel / 1000) / PED.R), rodT = Math.max(0, rod - BK.freePlay / 1000 / BK.pedalRatio);
    // pistones de la bomba: el primario avanza con la varilla; el secundario, empujado por el líquido. Con un circuito vacío, el pistón corre hasta su tope
    const gap0 = 0.0090, s1 = rodT, s2 = r.fail === 'del' ? Math.max(0, s1 - gap0) : r.fail === 'tras' ? Math.min(s1, gap0) : s1 * 0.45;
    mp.p1.position.x = 0.0750 + s1; mp.p2.position.x = 0.1615 + s2;
    const a1 = 0.1190 + s1, b1 = 0.1615 + s2, a2 = 0.1930 + s2, b2 = 0.2190;
    mp.s1.position.x = a1; mp.s1.scale.x = Math.max(0.002, b1 - a1); mp.s2.position.x = a2; mp.s2.scale.x = Math.max(0.002, b2 - a2);
    mp.f1.position.x = a1; mp.f1.scale.x = Math.max(0.0005, b1 - a1); mp.f2.position.x = a2; mp.f2.scale.x = Math.max(0.0005, b2 - a2);
    // discos y calipers
    const g = GAP_PAD * (1 - kF);
    for (const c of R.cal) {
      const s = c.s, P = c.pads;
      c.disc.scale.z = d;
      const f = d / 2 + g + Lp + B, f0 = 0.005 + GAP_PAD + 0.010 + B;
      c.hous.position.z = s * (f - f0);
      slab(P.outL, s * (d / 2 + g), s * (d / 2 + g + Lp)); slab(P.outB, s * (d / 2 + g + Lp), s * (f - 0.0008)); slab(P.outS, s * (f - 0.0008), s * f);
      slab(P.inL, -s * (d / 2 + g), -s * (d / 2 + g + Lp)); slab(P.inB, -s * (d / 2 + g + Lp), -s * (f - 0.0008)); slab(P.inS, -s * (f - 0.0008), -s * f);
      P.outL.visible = P.inL.visible = Lp > 0.0001;
      c.piston.position.z = -s * f;
      const back = -s * (f + 0.03), bottom = -s * 0.070 + c.hous.position.z;     // líquido detrás del pistón
      slab(c.fluid, back - c.hous.position.z, bottom - c.hous.position.z);
    }
    // tambores: zapatas abiertas por presión o por el freno de mano
    const Ll = Math.max(0, ws.lining - 2) / 1000, adj = 0.005 - Ll;
    for (const sh of R.shoes) {
      const open = GAP_SHOE * kR;
      sh.shoes.forEach(o => o.g.position.copy(o.dir).multiplyScalar(adj + open));
      sh.hbl.rotation.z = -0.25 * hbE;
      const ext = adj + open;
      sh.wp.forEach((m, i) => { m.position.x = (i ? 1 : -1) * (0.012 + ext); });
      sh.wl.forEach((m, i) => { m.position.x = (i ? 1 : -1) * (0.030 + ext); });
      const span = 2 * (0.005 + ext); sh.wf.scale.x = span;
    }
    // freno de mano
    poseHand(st.hb);
    eq.position.x = EQ.x + 0.012 * hbE;
    // válvula DSP: la bola rueda hacia adelante y cierra el paso al frenar fuerte
    ball.position.x = -0.0130 + (r.dsp ? 0.0270 : Math.min(0.0140, r.a / BK.dspG * 0.0140));
    // fallas visibles
    for (const k in R.leaks) R.leaks[k].forEach(m => (m.visible = st.fail === k));
    R.bubbles.forEach(m => (m.visible = st.fail === 'aire'));
  }

    function paint(mode, colorMode) {
    const r = st.last; if (!r || !press.length) return;
    const P = { f: r.pf, rm: r.fail === 'tras' ? 0 : r.p, r: r.pr, v: 0 };
    const on = mode === 'brk' && colorMode === 'real';
    if (!on) return;
    for (const m of press) {
      const mt = m.material, ud = mt.userData;
      if (ud.press === 'v') { mt.color.copy(ud.real); if (st.fail === 'vacio') mt.color.lerp(HOT, 0.45); continue; }
      const k = Math.min(1, (P[ud.press] || 0) / 60);
      mt.color.copy(ud.real);
      if (k > 0.003) { mt.color.lerp(HOT, 0.2 + 0.65 * k); mt.emissive.copy(HOTE); mt.emissiveIntensity = 0.1 + 0.5 * k; }
      else if (ud.kEm) { mt.emissive.copy(ud.kEm); mt.emissiveIntensity = ud.kEi; }
      else { mt.emissive.setRGB(0, 0, 0); mt.emissiveIntensity = 0; }
    }
    // discos y tambores calientes después de frenar
    const hk = Math.min(1, st.heat);
    for (const m of [...R.disc, ...R.drum]) {
      if (hk > 0.02) { m.material.emissive.copy(GLOW); m.material.emissiveIntensity = 0.9 * hk; }
      else if (!m.userData.sel) { m.material.emissive.setRGB(0, 0, 0); m.material.emissiveIntensity = 0; }
    }
  }

  let hbE = 0;
  function recompute() {
    applyWear(st.wear);
    const hb = handbrake(st.hb, st.stretched); hbE = hb.e;
    const r = solve({ force: st.pedalF, fail: st.fail, wear: st.wear });
    r.hb = { notches: st.hb, ...hb, stretched: st.stretched };
    r.v = st.v; r.seq = st.seq ? st.seq.phase : null; r.on = st.on; r.target = st.force; r.heat = st.heat; r.stopDist = st.seq ? st.seq.dist : st.dist;
    if (st.seq && st.seq.done) r.result = st.seq.result;
    st.last = r; pose(r); return r;
  }

  // frenada desde 50 km/h: rueda, pisa, se detiene, espera y suelta
  function startStop() {
    st.seq = { phase: 'roll', t: 0, dist: 0, result: null };
    st.v = 50 / 3.6; st.on = false; st.pedalF = 0; st.dist = 0; st.lastResult = null;
  }
  function tick(dt, wheelSpin) {
    let active = false;
    const q = st.seq;
    if (q) {
      q.t += dt; active = true;
      if (q.phase === 'roll' && q.t > 0.9) { q.phase = 'brake'; q.t = 0; }
      if (q.phase === 'brake') {
        st.pedalF = Math.min(st.force, st.pedalF + st.force * dt / 0.3);
        const a = (st.last ? st.last.a : 0) * 9.81;
        const dv = Math.min(st.v, a * dt); q.dist += (st.v - dv / 2) * dt; st.v -= dv;
        st.heat = Math.min(1.2, st.heat + (st.last ? st.last.pf : 0) * st.v * dt * 0.0016);
        if (st.v <= 0.01 || q.t > 9) { q.result = st.v <= 0.01 ? { stopped: true, dist: q.dist } : { stopped: false, dist: q.dist, v: st.v }; st.v = st.v <= 0.01 ? 0 : st.v; q.phase = 'hold'; q.t = 0; }
      } else if (q.phase === 'hold' && q.t > 1.4) { q.phase = 'release'; q.t = 0; }
      else if (q.phase === 'release') {
        st.pedalF = Math.max(0, st.pedalF - st.force * dt / 0.3);
        if (st.v > 0) { st.v = Math.max(0, st.v - 2 * dt); }
        if (st.pedalF <= 0 && st.v <= 0) { st.dist = q.dist; q.done = true; st.seq = null; st.pedalF = st.on ? st.force : 0; st.lastResult = q.result; }
      }
    } else {
      const tgt = st.on ? st.force : 0;
      if (Math.abs(st.pedalF - tgt) > 0.5) { st.pedalF += Math.sign(tgt - st.pedalF) * Math.min(Math.abs(tgt - st.pedalF), 600 * dt); active = true; }
      else st.pedalF = tgt;
    }
    if (st.heat > 0.01) { st.heat *= Math.exp(-dt / 5); active = true; } else st.heat = 0;
    const r = recompute();
    // giro de ruedas, discos y tambores (las bloqueadas no giran)
    if (st.v > 0) {
      const dA = -st.v / BK.tireR * dt;
      if (!(r.lockF && st.pedalF > 0)) st.aF += dA;
      if (!(r.lockR && st.pedalF > 0)) st.aR += dA;
      wheelSpin(st.aF, st.aR);
    }
    return active;
  }
  function spinRotors(aF, aR, aRL = aR) { R.rotors.forEach((g, i) => { g.rotation.z = i < 2 ? aF : i === 2 ? aR : aRL; }); }

  recompute();
  return {
    planes, bind, setCuts, tick, paint, recompute, startStop, spinRotors,
    demoPedal(k) { posePedal(0.26 * k); },   // fuera de la vista Frenos: el pedal con su varilla y el interruptor
    stopSeq() { st.lastResult = null; if (st.seq) { st.seq = null; st.v = 0; st.pedalF = st.on ? st.force : 0; recompute(); } },
    set(o) { Object.assign(st, o); return recompute(); },
    get state() { return st; },
    get result() { return st.last; },
    groups: { fl: [R.cal[1].cal, R.cal[1].rot], rl: [R.shoes[1].rot, R.shoes[1].plate], pedal: [pedal, mc], dsp: dspG, lever },
    corners: { f: R.cal.map(c => ({ s: c.s, rot: c.rot, cal: c.cal })), r: R.shoes.map(c => ({ s: c.s, rot: c.rot, plate: c.plate })) }, flex: R.flex, axle: R.axle,   // la vista Suspensión los cuelga de la mangueta y del puente
  };
}
