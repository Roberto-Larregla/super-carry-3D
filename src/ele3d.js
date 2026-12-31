// Sistema eléctrico del SK410 en el furgón (manual secc. 8, 9, 10 y 20, fotos del dueño):
// caja de 14 fusibles bajo el tablero, a la izquierda de la columna, con su tapa café (fotos); chapa de contacto en la
// cubierta de la columna; radio Sony MEX-N4150BT de 1 DIN en la consola (foto); un parlante JBL abajo y adelante en cada
// puerta (foto con la puerta abierta); antena de mástil en el pilar del parabrisas del lado conductor (foto). Las luces
// interiores y de patente están en lights3d.js y el limpiaparabrisas, en wiper3d.js. Destellador, bocina, fusible principal y
// recorrido de los arneses: ubicaciones estimadas (falta confirmarlas con fotos). La cara de los relojes sigue la de un furgón gemelo, en km/h; las cifras y el lugar de cada testigo faltan confirmar (F8).
// Las ampolletas son las de la carrocería (body3d.js): las enciende esta vista según la simulación (elecsim.js), que
// corre siempre: lo que se deja encendido aquí sigue encendido en las demás vistas y descarga la batería.
import * as THREE from 'three';
import { halfW, xRear } from './body3d.js';
import { lathe } from './engine3d.js';
import { BODY } from './body3d.js';
import { LAMP2, PLATE_Z, buildLights } from './lights3d.js';
import { buildWiper } from './wiper3d.js';
import { sideRun, boxRun, trunkRun, tailRun, TRUNK, PISO } from './geom.js';
import { railAt } from './frame3d.js';
import { columnSwitches, onColumn } from './steer3d.js';
import { FACE, RAD, onFace } from './dash3d.js';
import { elecInit, elecStep, elecSolve, crankAt, startCheck, FUSES } from './elecsim.js';
import { buildFuses } from './fuse3d.js';

const FB = new THREE.Vector3(0.400, 0.806, -0.526);        // caja de fusibles (foto)
const KEYD = new THREE.Vector3(-0.560, 0.300, 0.772).normalize();             // la chapa va al costado derecho de la columna (láminas 56 y 68) y mira hacia el que maneja
const KEYP = new THREE.Vector3(...onColumn(0.1685, 0.0234, 0.0880)).addScaledVector(KEYD, 0.0170);
const FLASH = new THREE.Vector3(0.4450, 0.800, -0.5180);    // destellador (est.): enganchado detrás de la caja de fusibles
const HORN = new THREE.Vector3(0.615, 0.525, 0.27);        // bocina, tras el parachoques (est.)
const RADIO = new THREE.Vector3(RAD.x, RAD.y, RAD.z);        // frente de la radio, en su hueco del tablero (dash3d.js)
const onRadio = (d, h = 0, z = 0) => new THREE.Vector3(RAD.x + Math.cos(RAD.tilt) * d + Math.sin(RAD.tilt) * h, RAD.y - Math.sin(RAD.tilt) * d + Math.cos(RAD.tilt) * h, RAD.z + z);   // d: hacia adelante
const SPK = [new THREE.Vector3(0.40, 0.60, -0.632), new THREE.Vector3(0.40, 0.60, 0.632)];   // parlantes, abajo y adelante en las puertas (foto), donde la puerta baja delante de la rueda
const ANT0 = new THREE.Vector3(0.556, 1.21, -0.668), ANT1 = new THREE.Vector3(0.07, 2.03, -0.725);   // antena (foto)
// medidas de la cara (m, desde su centro): velocímetro, y los dos indicadores de la ventana; ángulos desde la derecha, contra el reloj
const DIAL = { c: [-0.0479, -0.0075], R: 0.0375, a0: 221.6, k: 1.535, vmax: 140, f: [0.0239, -0.0086], t: [0.0689, -0.0086], r: 0.0268, lo: 119.5, hi: 60.3, off: 129.5 };
const KEYANG = { lock: 0, acc: 0.55, on: 1.05, start: 1.55 };

export function buildElectric(ctx, { eng, E, BD, BAT, BATP, COIL }) {
  const { V, rbox, cylX, cylY, cylZ, tube, add, group } = ctx;
  const root = ctx.world.root;
  const EL = (x, y, z) => eng.localToWorld(V(x, y, z));
  const P3 = p => (p.isVector3 ? p : V(...p));
  const dyn = m => { m.userData.dyn = true; return m; };
  const EXV = { fusibles: [0.06, 0.02, -0.12], chapa: [-0.05, 0.03, 0.06], destellador: [0.04, 0.04, -0.06], bocina: [0.15, 0, 0.05], limpiaparabrisas: [0.05, 0.1, 0],
    radio: [-0.12, 0, 0], parlantes: [0, 0, 0], antena: [0.04, 0.06, -0.06], fusible_principal: [0, 0.1, -0.06], arnes: [0, 0, 0], interruptor_combinado: [-0.05, 0.05, 0] };
  const A = (part, geo, kind, o = {}) => add(part, geo, kind, { ex: 'ex' in o ? o.ex : EXV[part], ...o });
  const press = [];
  const st = elecInit();
  const planes = {};

  ctx.setLevel('ele');
  // ════════ CAJA DE FUSIBLES (en fuse3d.js): bajo el tablero, a la izquierda de la columna, con 14 fusibles y su tapa ════════
  const fg = group('fusibles', root, FB.toArray(), EXV.fusibles), FUB = buildFuses(ctx, A, fg);
  // ════════ CHAPA DE CONTACTO: LOCK, ACC, ON y START ════════
  const kg = group('chapa', root, KEYP.toArray(), EXV.chapa); kg.quaternion.setFromUnitVectors(V(0, 0, 1), KEYD);
  A('chapa', cylZ(0.0215, 0.0240, 32), 'plastic', { parent: kg, ex: null, p: [0, 0, -0.0090] }); A('chapa', new THREE.TorusGeometry(0.0190, 0.0030, 10, 36), 'dark', { parent: kg, ex: null, p: [0, 0, 0.0028] });   // su bulto en la cubierta
  A('chapa', cylZ(0.016, 0.012, 20), 'chrome', { parent: kg, ex: null });
  A('chapa', cylZ(0.011, 0.014, 18), 'dark', { parent: kg, ex: null, p: [0, 0, 0.002] });
  const keyG = new THREE.Group(); keyG.position.set(0, 0, 0.012); kg.add(keyG);
  A('chapa', rbox(0.004, 0.012, 0.03, 0.001), 'steel', { parent: keyG, ex: null, p: [0, 0, 0.012] });
  A('chapa', rbox(0.006, 0.03, 0.024, 0.006), 'dark', { parent: keyG, ex: null, p: [0, 0, 0.036] });
  // ════════ INTERRUPTORES DE LA COLUMNA (luces e intermitentes a la izquierda, limpiaparabrisas a la derecha; est.) Y BALIZAS: en steer3d.js ════════
  columnSwitches(ctx, EXV.interruptor_combinado);
  // ════════ DESTELLADOR Y BOCINA (ubicaciones estimadas) Y LIMPIAPARABRISAS ════════
  { const d = (geo, kind, a, b, c) => A('destellador', geo, kind, { p: [FLASH.x + a, FLASH.y + b, FLASH.z + c] });          // cajita con sus tres patas abajo (55.18), en un gancho de lata
    d(rbox(0.0240, 0.0420, 0.0320, 0.0035), 'dark', 0, 0, 0); d(rbox(0.0250, 0.0050, 0.0330, 0.002), 'plastic', 0, -0.0190, 0); d(rbox(0.0190, 0.0150, 0.0270, 0.003), 'plastic', 0, -0.0285, 0); d(rbox(0.0016, 0.0300, 0.0180, 0.0005), 'zinc', -0.0128, 0.0010, 0); d(rbox(0.0122, 0.0100, 0.0180, 0.0005), 'zinc', -0.0190, 0.0080, 0); }
  const hg = group('bocina', root, HORN.toArray(), EXV.bocina);
  A('bocina', cylX(0.045, 0.028, 24), 'dark', { parent: hg, ex: null });
  A('bocina', cylX(0.03, 0.006, 20), 'steel', { parent: hg, ex: null, p: [0.016, 0, 0] });
  A('bocina', rbox(0.004, 0.05, 0.016, 0.002), 'steel', { parent: hg, ex: null, p: [-0.0155, 0.03, 0] }); A('bocina', rbox(0.052, 0.003, 0.016, 0.001), 'steel', { parent: hg, ex: null, p: [0.0085, 0.0535, 0] });   // su pletina, hasta la lata de adelante
  const WP = buildWiper(ctx, BD, EXV.limpiaparabrisas);                                    // motor, soporte, varillaje y ejes: en wiper3d.js
  // ════════ RADIO SONY MEX-N4150BT (1 DIN, foto) Y PARLANTES JBL EN LAS PUERTAS ════════
  const rg = group('radio', root, RADIO.toArray(), EXV.radio); rg.rotation.z = -RAD.tilt; const RP = (geo, kind, p) => A('radio', geo, kind, { parent: rg, ex: null, p });
  RP(rbox(0.1600, 0.0500, 0.1780, 0.0020), 'dark', [0.0808, 0, 0]);
  const knob = dyn(RP(cylX(0.0160, 0.0120, 24), 'chrome', [-0.0070, -0.0040, -0.0660]));      // perilla del volumen
  RP(cylX(0.0200, 0.0040, 24), 'dark', [-0.0020, -0.0040, -0.0660]);
  const spk = SPK.map((p, i) => {
    const s = i ? 1 : -1, g = group('parlantes', root, p.toArray(), [0, 0, 0]);
    A('parlantes', new THREE.TorusGeometry(0.062, 0.006, 8, 32), 'dark', { parent: g, ex: null });                                  // aro de la rejilla
    A('parlantes', cylZ(0.064, 0.004, 32), 'cone', { parent: g, ex: null, p: [0, 0, s * 0.004] });
    const cone = new THREE.Group(); g.add(cone);
    A('parlantes', new THREE.ConeGeometry(0.052, 0.03, 32, 1, true).rotateX(s * Math.PI / 2), 'cone', { parent: cone, ex: null, p: [0, 0, -s * 0.004], double: true });
    A('parlantes', new THREE.SphereGeometry(0.013, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-s * Math.PI / 2), 'steel', { parent: cone, ex: null, p: [0, 0, -s * 0.01] });   // tweeter coaxial
    A('parlantes', cylZ(0.004, 0.0335, 12), 'steel', { parent: cone, ex: null, p: [0, 0, -s * 0.0058] });                                      // su poste
    A('parlantes', cylZ(0.035, 0.035, 18), 'steel', { parent: g, ex: null, p: [0, 0, s * 0.026] });                                   // imán
    return { g, cone, s };
  });
  // antena de mástil (foto) y su cable a la radio
  A('antena', tube([ANT0, ANT1], 0.0026, false, 4), 'chrome');
  A('antena', cylY(0.012, 0.03, 12), 'dark', { p: [ANT0.x, ANT0.y - 0.005, ANT0.z], r: [0, 0, 0.55] }); A('antena', tube([[ANT0.x, ANT0.y - 0.008, ANT0.z], [ANT0.x - 0.025, ANT0.y - 0.019, ANT0.z + 0.024]], 0.0085, false, 4), 'dark');   // base con su pie
  A('antena', new THREE.SphereGeometry(0.005, 8, 6), 'chrome', { p: ANT1.toArray() });
  // fusible principal (eslabón fusible del manual) junto al borne positivo de la batería
  const MF = V(-0.9300, 0.5200, -0.0300);
  A('fusible_principal', rbox(0.05, 0.03, 0.035, 0.005), 'plastic', { p: MF.toArray() });
  A('fusible_principal', rbox(0.04, 0.008, 0.026, 0.003), 'fuseR', { p: [MF.x, MF.y + 0.018, MF.z] });

  // ════════ ARNESES (recorridos estimados) ════════
  root.updateMatrixWorld(true);
  const partBox = id => { const b = new THREE.Box3(); for (const m of ctx.world.meshes) if (m.userData.part === id) b.expandByObject(m); return b; };
  const altBx = partBox('alternador'), stBx = partBox('partida'), distBx = partBox('distribuidor');
  const lampPos = id => { const m = (BD.lamps || []).find(l => l.userData.lamp === id); return m ? m.getWorldPosition(V(0, 0, 0)) : null; };
  const headL = lampPos('headL') || V(0.62, 0.874, -0.476), headR = lampPos('headR') || V(0.62, 0.874, 0.476);
  const tailL = lampPos('tailL') || V(BODY.REAR, 0.87, -0.62), tailR = lampPos('tailR') || V(BODY.REAR, 0.87, 0.62);
  const turnFL = lampPos('turnFL') || V(0.68, 0.572, -0.472), turnFR = lampPos('turnFR') || V(0.68, 0.572, 0.472);
  const fbTop = V(FB.x + 0.0250, FB.y + 0.0400, FB.z), fbBot = V(FB.x + 0.0250, FB.y - 0.0420, FB.z);
  const starter = eng.localToWorld(E.pts.startB.clone()), coil = V(...COIL).add(V(0, 0.0930, -0.0205));                       // borne del solenoide: donde llega el cable de la batería
  const altB = eng.localToWorld(E.pts.altB.clone());                                             // borne B del alternador (atrás)
  // el mazo sale de la caja de fusibles hacia el rincón de adelante y sigue pegado a la lata (geom.js): d corre cada cable de lado
  const SR = (z, h) => sideRun(z, h).map(P3), BR = d => boxRun(d).map(P3), UPL = d => [V(0.432, 0.741, -0.530 + d * 0.4), V(0.490, 0.746, -0.550 + d), V(0.558, 0.740, -0.567 + d), V(0.588, 0.720, -0.578 + d)];
  // mazo del motor (tres fotos de este furgón, ± 4 mm): sale de debajo de la repisa de atrás, rodea la tapa del filtro de aire dentro de un tubo corrugado, pasa por la grapa
  // del soporte derecho del motor y se abre: una rama al alternador y otra, con huincha, al solenoide del carburador. De la repisa hacia la caja, supuesto
  const CORR = [[-0.4260, 0.7010, 0.2260], [-0.4285, 0.6965, 0.2820], [-0.4310, 0.6830, 0.3400], [-0.4180, 0.6600, 0.3980], [-0.3960, 0.6160, 0.4200], [-0.3680, 0.5760, 0.4180], [-0.3320, 0.5415, 0.4070], [-0.3065, 0.5265, 0.3860], [-0.2925, 0.5250, 0.3250], [-0.2980, 0.5320, 0.2700], [-0.2835, 0.5580, 0.2180], [-0.2820, 0.5830, 0.2030]], HUIN = [[-0.2820, 0.5830, 0.2030], [-0.2920, 0.6120, 0.2030], [-0.3000, 0.6370, 0.2000], [-0.3180, 0.6530, 0.1880], [-0.3290, 0.6640, 0.1760], [-0.3500, 0.6700, 0.1600], [-0.3680, 0.6680, 0.1530], [-0.3850, 0.6625, 0.1560], [-0.3980, 0.6560, 0.1690], [-0.4080, 0.6500, 0.1830]];
  const ROUTES = {
    feed: [MF, V(-0.9450, 0.5130, -0.0800), V(-0.9350, 0.5060, -0.1700), V(-0.9050, 0.5000, -0.2700), V(-0.8680, 0.4900, -0.3380), V(-0.8250, 0.4700, -0.3830), ...BR(0.0120).slice(1, 18).reverse(), ...SR(-0.5790).reverse(), ...UPL(0).reverse(), fbBot],   // sobre el larguero y por el costado de la cabina, hasta la caja de fusibles
    dashR: [fbTop, V(0.4062, 0.8988, -0.4841), V(0.4077, 0.8984, -0.4285), V(0.4161, 0.9070, -0.3752), V(0.4380, 0.9248, -0.3278), V(0.4630, 0.9208, -0.2794), V(0.5007, 0.9084, -0.2410), V(0.5416, 0.9066, -0.2035), V(0.5690, 0.9120, -0.1563), V(0.5820, 0.9237, -0.1035), V(0.5905, 0.9351, -0.0497), V(0.5966, 0.9429, 0.0051), V(0.5908, 0.9397, 0.0595), V(0.5802, 0.9281, 0.1129), V(0.5731, 0.9133, 0.1661), V(0.5670, 0.8964, 0.2188), V(0.5614, 0.8795, 0.2715), V(0.5556, 0.8652, 0.3250), V(0.5470, 0.8578, 0.3794), V(0.5542, 0.8591, 0.4340), headR.clone().add(V(-0.05, 0, 0))],   // entre la caja de la calefacción y la lata de adelante
    dashL: [fbTop, V(0.4164, 0.8896, -0.5267), V(0.4457, 0.8783, -0.5255), V(0.4743, 0.8660, -0.5215), V(0.5042, 0.8596, -0.5142), V(0.5324, 0.8569, -0.5007), V(0.5614, 0.8562, -0.4883), headL.clone().add(V(-0.05, 0, 0))],
    turnF: [V(0.5598, 0.8751, 0.2861), V(0.5720, 0.7820, 0.3035), V(0.5789, 0.6954, 0.3443), V(0.5950, 0.6280, 0.3950), V(0.6230, 0.5880, 0.4260), turnFR.clone().add(V(-0.03, 0, 0))],
    turnFL: [V(0.4881, 0.8622, -0.5189), V(0.5123, 0.8128, -0.5252), V(0.5456, 0.7670, -0.5236), V(0.5730, 0.7173, -0.5233), V(0.5976, 0.6663, -0.5266), V(0.6340, 0.6250, -0.5300), V(0.637, 0.590, -0.506), turnFL.clone().add(V(-0.03, 0, 0))],
    horn: [V(0.5653, 0.8912, 0.2347), V(0.5737, 0.8339, 0.2391), V(0.5807, 0.7766, 0.2470), V(0.5920, 0.7200, 0.2550), HORN.clone().add(V(-0.03, 0, 0))],
    wiper: [V(0.5540, 0.8624, 0.3383), V(0.5667, 0.9138, 0.3580), V(0.5702, 0.9659, 0.3810), WP.plug.clone().add(V(0.0050, -0.0110, 0))],
    // arnés del techo (54.22): sube por el pilar derecho del parabrisas; una rama va a la luz de adelante y la otra, por el larguero del techo, a la de atrás
    techo: [V(0.5460, 0.8571, 0.3915), V(0.5570, 0.9002, 0.4018), V(0.5625, 0.9387, 0.4281), V(0.5719, 0.9645, 0.4663), V(0.5730, 0.9820, 0.5100), V(0.580, 1.040, 0.553), V(0.577, 1.092, 0.574), V(0.569, 1.130, 0.596), V(0.497, 1.250, 0.609), V(0.387, 1.400, 0.577), V(0.281, 1.550, 0.530), V(0.230, 1.630, 0.496), V(0.214, 1.645, 0.440), V(0.196, 1.660, 0.340), V(0.186, 1.676, 0.200), V(0.177, 1.688, 0.090), V(0.168, 1.687, 0.030), V(0.1665, 1.6725, 0.012)],
    techo2: [V(0.230, 1.630, 0.496), V(0.180, 1.655, 0.505), V(0.110, 1.680, 0.514), V(0, 1.702, 0.527), V(-0.100, 1.712, 0.532), V(-0.340, 1.714, 0.540), V(-0.410, 1.722, 0.533), V(-0.436, 1.745, 0.480), V(-0.440, 1.7525, 0.400), V(-0.445, 1.7655, 0.200), V(-0.465, 1.7720, 0.060), V(-0.560, 1.7720, 0.020), V(-0.950, 1.7710, 0.018), V(-1.320, 1.7695, 0.018), V(LAMP2.x + 0.012, 1.7680, 0.012), V(LAMP2.x + 0.006, 1.7540, 0.008)],
    rear: [fbBot, ...UPL(0.0110), ...SR(-0.5672, 0.0076), ...BR(0).slice(1, -1), ...trunkRun(0).map(P3), ...tailRun(-1).map(P3), tailL.clone().add(V(0.028, -0.055, 0.004)), tailL.clone().add(V(0.028, -0.012, 0.004))],
    rearR: [P3(TRUNK[TRUNK.length - 1]), ...tailRun(1).map(P3), tailR.clone().add(V(0.028, -0.055, -0.004)), tailR.clone().add(V(0.028, -0.012, -0.004))],
    eng: [fbBot, ...UPL(-0.0125), ...SR(-0.5905, 0.0076), ...BR(0.0245).slice(1, 11), V(-0.4129, 0.4654, -0.3514), V(-0.4406, 0.4661, -0.3475), V(-0.4679, 0.4668, -0.3419), V(-0.4949, 0.4674, -0.3346), V(-0.5214, 0.4679, -0.3258), V(-0.5475, 0.4684, -0.3157), V(-0.5729, 0.4690, -0.3041), V(-0.5976, 0.4698, -0.2911), V(-0.6215, 0.4709, -0.2766), V(-0.6443, 0.4725, -0.2606), V(-0.6659, 0.4747, -0.2431), V(-0.6862, 0.4775, -0.2240), V(-0.7049, 0.4808, -0.2036), V(-0.7221, 0.4846, -0.1819), V(-0.7375, 0.4886, -0.1589), V(-0.7511, 0.4925, -0.1349), V(-0.7629, 0.4963, -0.1098), V(-0.7729, 0.4995, -0.0839), V(-0.7809, 0.5021, -0.0573), V(-0.7870, 0.5040, -0.0301), V(-0.7912, 0.5053, -0.0025), V(-0.7937, 0.5063, 0.0253), V(-0.7946, 0.5074, 0.0532), V(-0.7943, 0.5090, 0.0811), V(-0.7931, 0.5117, 0.1089), V(-0.7912, 0.5150, 0.1366), coil.clone().add(V(0, 0.010, -0.002)), coil],   // deja el larguero detrás del motor y cruza sobre la caja de cambios hasta la bobina
    alt: [V(-0.7655, 0.4797, -0.1324), V(-0.7640, 0.4920, -0.1080), V(-0.7590, 0.5085, -0.0760), V(-0.7422, 0.5241, -0.0455), V(-0.7269, 0.5322, -0.0241), V(-0.7096, 0.5399, -0.0041), V(-0.6897, 0.5464, 0.0139), V(-0.6672, 0.5507, 0.0291), V(-0.6426, 0.5450, 0.0395), V(-0.6167, 0.5425, 0.0490), V(-0.5844, 0.5714, 0.0597), V(-0.5488, 0.5966, 0.0569), V(-0.5129, 0.6271, 0.0560), V(-0.4765, 0.6573, 0.0562), V(-0.4401, 0.6805, 0.0656), V(-0.4053, 0.6950, 0.0766), V(-0.3999, 0.6980, 0.1096), V(-0.4114, 0.6980, 0.1483), V(-0.4123, 0.6981, 0.1913), ...CORR.map(P3), V(-0.2960, 0.5990, 0.1750), V(-0.3060, 0.6050, 0.1420), altB.clone().add(V(0, 0, -0.004))],   // rama que vuelve hacia adelante, junto al cable rojo, hasta el alternador
    altB: [altB, V(-0.3010, 0.6005, 0.1245), V(-0.3120, 0.5910, 0.1080), V(-0.3230, 0.5760, 0.0880), V(-0.3380, 0.5620, 0.0640), V(-0.3581, 0.5510, 0.0435), V(-0.3842, 0.5438, 0.0349), V(-0.4119, 0.5392, 0.0303), V(-0.4402, 0.5366, 0.0284), V(-0.4686, 0.5352, 0.0282), V(-0.4970, 0.5346, 0.0286), V(-0.5255, 0.5343, 0.0288), V(-0.5539, 0.5343, 0.0279), V(-0.5822, 0.5345, 0.0250), V(-0.6101, 0.5353, 0.0191), V(-0.6369, 0.5368, 0.0099), V(-0.6626, 0.5380, -0.0023), V(-0.6870, 0.5379, -0.0168), V(-0.7099, 0.5360, -0.0337), V(-0.7300, 0.5327, -0.0535), V(-0.7480, 0.5262, -0.0800), V(-0.7590, 0.5175, -0.1060), starter],
    spkL: [onRadio(0.1610, 0, -0.06), V(0.5394, 0.9437, -0.0955), V(0.5562, 0.9373, -0.1698), V(0.5391, 0.9433, -0.2438), V(0.5559, 0.9617, -0.3172), V(0.5718, 0.9692, -0.3915), V(0.5543, 0.9451, -0.4626), V(0.5304, 0.8998, -0.5195), V(0.5427, 0.8390, -0.5664), V(0.5600, 0.7800, -0.6140), V(0.542, 0.715, -0.6400), V(0.500, 0.662, -0.652), V(0.462, 0.622, -0.658), SPK[0].clone().add(V(0.037, 0.004, -0.026))],   // por detrás del tablero, el pilar y dentro de la puerta
    spkR: [onRadio(0.1610, 0, 0.06), V(0.5297, 0.9316, 0.1436), V(0.5343, 0.8846, 0.1991), V(0.5396, 0.8430, 0.2589), V(0.5455, 0.8135, 0.3254), V(0.5483, 0.7952, 0.3960), V(0.5507, 0.7861, 0.4684), V(0.5554, 0.7835, 0.5412), V(0.5600, 0.7800, 0.6140), V(0.542, 0.715, 0.6400), V(0.500, 0.662, 0.652), V(0.462, 0.622, 0.658), SPK[1].clone().add(V(0.037, 0.004, 0.026))],
    radio: [fbTop, V(0.4154, 0.9026, -0.5199), V(0.4491, 0.9224, -0.5070), V(0.4819, 0.9435, -0.4938), V(0.5117, 0.9602, -0.4706), V(0.5390, 0.9718, -0.4419), V(0.5616, 0.9799, -0.4083), V(0.5756, 0.9816, -0.3696), V(0.5846, 0.9814, -0.3293), V(0.5897, 0.9813, -0.2884), V(0.5853, 0.9783, -0.2474), V(0.5818, 0.9753, -0.2063), V(0.5792, 0.9730, -0.1652), V(0.5697, 0.9710, -0.1251), V(0.5519, 0.9704, -0.0878), V(0.5347, 0.9701, -0.0503), V(0.5258, 0.9727, -0.0100), onRadio(0.1680, 0.010, 0)],
    ant: [ANT0.clone().add(V(-0.01, -0.02, 0.01)), V(0.5570, 1.1180, -0.6570), V(0.5498, 1.0793, -0.5798), V(0.5561, 1.0518, -0.4985), V(0.5724, 1.0448, -0.4138), V(0.5737, 1.0394, -0.3273), V(0.5726, 1.0334, -0.2408), V(0.5719, 1.0258, -0.1545), V(0.5420, 1.0050, -0.0767), onRadio(0.1680, -0.010, -0.040)],   // baja por dentro del pilar y sigue por detrás del tablero
    bat: BATP.map(P3),   // el cable rojo de van3d.js
  };
  const WIREK = { feed: ['wireR', 0.005, 'e_feed'], dashR: ['wire', 0.006, 'e_dash'], dashL: ['wire', 0.005, 'e_dash'], turnF: ['wire', 0.003, 'e_dash'], turnFL: ['wire', 0.003, 'e_dash'], horn: ['wire', 0.003, 'e_horn'],
    wiper: ['wire', 0.003, 'e_wiper'], techo: ['wire', 0.0028, 'e_roof'], techo2: ['wire', 0.0024, 'e_roof'], rear: ['wire', 0.0048, 'e_rear'], rearR: ['wire', 0.004, 'e_rear'], eng: ['wire', 0.006, 'e_eng'], alt: ['wire', 0.003, 'e_eng'], altB: ['wireR', 0.004, 'e_altb'],
    spkL: ['wire', 0.0025, 'e_spk'], spkR: ['wire', 0.0025, 'e_spk'], radio: ['wire', 0.003, 'e_radio'], ant: ['dark', 0.0025, 'e_ant'] };
  { const c = new THREE.CatmullRomCurve3([...[[-0.4114, 0.6980, 0.1483], [-0.4123, 0.6981, 0.1913]], ...CORR].map(P3), false, 'catmullrom', 0.35), L = c.getLength(), n = Math.round(L / 0.0023), F = c.computeFrenetFrames(n, false), M = 12, P = [], I = [];            // tubo corrugado: anillos de 4 mm
    for (let k = 0; k <= n; k++) { const p = c.getPointAt(k / n), r = k % 2 ? 0.0064 : 0.0049; for (let m = 0; m < M; m++) { const t = m / M * Math.PI * 2, d = F.normals[k].clone().multiplyScalar(Math.cos(t)).addScaledVector(F.binormals[k], Math.sin(t)); P.push(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r); } }
    for (let k = 0; k < n; k++) for (let m = 0; m < M; m++) { const u = (m + 1) % M, b = k * M; I.push(b + m, b + u, b + M + m, b + u, b + M + u, b + M + m); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const fg = g.toNonIndexed(); fg.computeVertexNormals(); A('arnes', fg, 'conduit', { press: 'e_eng' });
    const band = (q, d, r, w, kind) => { const m = A('arnes', new THREE.CylinderGeometry(r, r, w, 28, 1, true), kind, { p: q, double: true }); m.quaternion.setFromUnitVectors(V(0, 1, 0), d); return m; };
    { let t = 0, d = 9; for (let k = 0; k <= 500; k++) { const e = c.getPointAt(k / 500).distanceTo(V(-0.2985, 0.5315, 0.2650)); if (e < d) { d = e; t = k / 500; } } const p = c.getPointAt(t), u = c.getTangentAt(t); band(p.toArray(), u, 0.0076, 0.0160, 'plastic'); A('arnes', rbox(0.0060, 0.0140, 0.0140, 0.0015), 'plastic', { p: [p.x + 0.0020, p.y - 0.0110, p.z] }); }      // grapa ancha sobre el soporte
    const h = new THREE.CatmullRomCurve3(HUIN.map(P3), false, 'catmullrom', 0.35); A('arnes', tube(HUIN, 0.0056, false, 60, 12), 'tape', { press: 'e_eng' }); for (let k = 0; k <= 26; k++) { const t = 0.02 + 0.95 * k / 26, m = A('arnes', new THREE.TorusGeometry(0.0056, 0.0007, 6, 18), 'tape', { p: h.getPointAt(t).toArray() }); m.quaternion.setFromUnitVectors(V(0, 0, 1), h.getTangentAt(t).addScaledVector(V(0.3, 0.5, 0.2), 0.5).normalize()); }                     // huincha enrollada
    A('arnes', tube([HUIN[0], [-0.2880, 0.5950, 0.1890], [-0.2960, 0.5990, 0.1760]], 0.0066, false, 20, 12), 'tape');
    // amarras blancas: en la repisa, y la que toma la piola del ahogador al larguero
    for (const [q, d, r] of [[[-0.4270, 0.6990, 0.2500], [0, 0, 1], 0.0076], [[-0.2030, 0.4805, 0.3260], [-0.83, 0.12, 0.55], 0.0044]]) { const D = V(...d).normalize(); band(q, D, r, 0.0034, 'white'); const e = V(0, 1, 0).addScaledVector(D, -D.y).normalize(); A('arnes', rbox(0.0040, 0.0050, 0.0050, 0.001), 'white', { p: V(...q).addScaledVector(e, r + 0.0018).toArray() }); A('arnes', tube([V(...q).addScaledVector(e, r + 0.002), V(...q).addScaledVector(e, r + 0.010).addScaledVector(D, 0.004), V(...q).addScaledVector(e, r + 0.013).addScaledVector(D, 0.012)], 0.0011, false, 10, 6), 'white'); } }
  for (const [k, [kind, r, pr]] of Object.entries(WIREK)) if (k !== 'rear') A('arnes', tube(ROUTES[k].map(P3), r, false, 60), kind, { press: pr });
  // el de atrás va entero hasta la bifurcación y de ahí sigue más delgado a cada foco; abrazaderas sobre el larguero y goma donde sube por el piso
  { const N = ROUTES.rear.length - tailRun(-1).length - 2, [kind, r, pr] = WIREK.rear, tail = [P3(TRUNK[TRUNK.length - 1]), ...ROUTES.rear.slice(N)];
    A('arnes', tube(ROUTES.rear.slice(0, N), r, false, 190), kind, { press: pr }); A('arnes', tube(tail, 0.0040, false, 60), kind, { press: pr });
    for (const [x, y, z] of [TRUNK[6], TRUNK[11], TRUNK[16]]) { A('arnes', rbox(0.0120, 0.0160, 0.0170, 0.004), 'dark', { p: [x, y - 0.0004, z] }); A('arnes', rbox(0.0080, 0.0030, 0.0260, 0.001), 'dark', { p: [x, y - 0.0066, z + 0.0020] }); }
    for (const [x, y, z, w] of [[-1.862, 0.5075, -0.4045, 0]]) A('arnes', rbox(0.0120, 0.0140, 0.0150, 0.004), 'dark', { p: [x, y - w, z] });
    for (const s of [1, -1]) { A('arnes', new THREE.TorusGeometry(0.0078, 0.0028, 8, 22).rotateX(Math.PI / 2), 'rubber', { p: [-2.3070, PISO, s * 0.6455] }); A('arnes', cylY(0.0072, 0.0030, 20), 'rubber', { p: [-2.3070, PISO, s * 0.6455] }); for (const z of [railAt(-2.309).zi - 0.001, railAt(-2.309).zo + 0.001]) A('arnes', new THREE.TorusGeometry(0.0150, 0.0072, 8, 26), 'rubber', { p: [-2.3090, 0.5087, s * z] }); }
    // cable de la luz de patente (54.31): sube por dentro del pilar derecho, cruza arriba al portalón y baja por su marco
    const q = (y, d) => [xRear(y) + d, y], pil = y => [xRear(y) + 0.062, y, halfW(xRear(y) + 0.062, y) - 0.0200], por = (y, z, d = 0.0190) => [q(y, d)[0], y, z];
    A('arnes', tube([ROUTES.rearR[ROUTES.rearR.length - 4], pil(0.81), pil(0.90), pil(1.10), pil(1.25), pil(1.40), pil(1.53), [-2.255, 1.6250, 0.4880], [-2.236, 1.6600, 0.4500], [-2.249, 1.6640, 0.4260], por(1.632, 0.4150), por(1.55, 0.4210), por(1.40, 0.4530), por(1.25, 0.4860), por(1.16, 0.4920), por(1.115, 0.4600), por(1.085, 0.3300), por(1.068, 0.2100), por(1.048, 0.1450), por(1.028, 0.1130, 0.0120), [xRear(1.0) + 0.0090, 1.0060, PLATE_Z]].map(P3), 0.0022, false, 190), kind, { press: pr });
    A('arnes', tube([por(1.068, 0.2100), por(1.060, 0.1500), por(1.052, 0.0600), por(1.052, -0.0300), por(1.044, -0.0850), por(1.028, -0.1030, 0.0120), [xRear(1.0) + 0.0090, 1.0060, -PLATE_Z]].map(P3), 0.0018, false, 60), kind, { press: pr }); }

  for (const s of [1, -1]) { const c = [0.5590, 0.7680, s * 0.6190], d = V(0.5420, 0.7150, s * 0.6400).sub(V(...c)), L = d.length(), g = lathe([[0.0040, L], [0.0074, L], [0.0074, L - 0.003], ...Array.from({ length: 13 }, (_, k) => [k % 2 ? 0.0088 : 0.0066, L - 0.006 - k * (L - 0.012) / 12]), [0.0100, 0.0030], [0.0100, 0], [0.0040, 0]], 18);
    A('arnes', g, 'rubber', { p: c }).quaternion.setFromUnitVectors(V(1, 0, 0), d.normalize()); }                                                                        // fuelle de goma del cable del parlante, entre el pilar y la puerta
  // ════════ LUCES INTERIORES, LUCES DE PATENTE Y TABLERO DE INSTRUMENTOS ════════
  ctx.setLevel('van');
  const LAMPS = [...(BD.lamps || []), ...buildLights(ctx, BD)];                              // las dos interiores y las dos de patente: en lights3d.js
  ctx.setLevel('ele');

  // caras con pantalla (tablero e iluminación, radio): textura dibujada en un canvas, sin luz de la escena
  const face = (part, w, h, cw, ch, pos, rotY, parent) => {
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
    m.position.copy(pos); m.rotation.y = rotY; ctx.regMesh(m, part, parent); m.userData.face = true; m.userData.dyn = true;
    return { c, x: c.getContext('2d'), t, m };
  };
  // relojes: cara dibujada, a 5 puntos por milímetro, y tres agujas de verdad que giran delante de ella
  const cg = group('tablero', root, FACE.c, [0.3, 0.35, 0]); cg.rotation.z = -FACE.t; const FH = FACE.v1 - FACE.v0;
  const CL = face('tablero', FACE.w, FH, Math.round(FACE.w * 5000), Math.round(FH * 5000), V(0, (FACE.v0 + FACE.v1) / 2, 0), -Math.PI / 2, cg);
  const needle = (u, v, r0, r1, w, d = 0.0030) => { const g = new THREE.Group(); g.position.set(-d, v, u); cg.add(g); const t = new THREE.Shape([[r0, -w], [r1, -w * 0.45], [r1, w * 0.45], [r0, w]].map(p => new THREE.Vector2(...p))), m = A('tablero', new THREE.ExtrudeGeometry(t, { depth: 0.0008, bevelEnabled: false }).rotateY(-Math.PI / 2), 'needle', { parent: g, ex: null }); m.userData.dyn = true; return g; };
  const NS = needle(DIAL.c[0], DIAL.c[1], -0.0080, 0.0372, 0.0013), NF = needle(DIAL.f[0], DIAL.f[1], 0.0105, 0.0278, 0.0010, 0.0010), NT = needle(DIAL.t[0], DIAL.t[1], 0.0105, 0.0278, 0.0010, 0.0010);
  A('tablero', cylX(0.0062, 0.0020, 28), 'dark', { parent: cg, ex: null, p: [-0.0014, DIAL.c[1], DIAL.c[0]] });
  const RF = face('radio', 0.176, 0.048, 528, 144, V(-0.0005, 0, 0), -Math.PI / 2, rg);
  ctx.setLevel('van');

  // ════════ RECORRIDO DE LA CORRIENTE (puntos animados) ════════
  const curve = Q => new THREE.CatmullRomCurve3(Q.map(P3), false, 'catmullrom', 0.3);
  const PATHS = [];
  for (const k of ['feed', 'dashR', 'dashL', 'turnF', 'turnFL', 'horn', 'wiper', 'techo', 'techo2', 'rear', 'rearR', 'eng', 'alt', 'altB', 'spkL', 'spkR', 'radio', 'bat']) {
    const cv = curve(ROUTES[k]), len = cv.getLength(); PATHS.push({ key: k, cv, len, n: Math.max(4, Math.round(len / 0.055)) });
  }
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const pr = Math.min(window.devicePixelRatio || 1, 2), small = window.innerWidth < 900;
  let cnt = 0; for (const p of PATHS) { p.j0 = cnt; cnt += p.n; }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cnt * 3).fill(-1000), 3).setUsage(THREE.DynamicDrawUsage));
  pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cnt * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage));
  // los puntos se achican con la distancia (de lejos no se juntan en una mancha), entre 2,5 y 8 píxeles
  const ptsMat = new THREE.PointsMaterial({ size: 0.05, sizeAttenuation: true, vertexColors: true, map: dot, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  ptsMat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>\n  gl_PointSize = clamp(gl_PointSize, ${(2.5 * pr).toFixed(1)}, ${((small ? 6.5 : 8) * pr).toFixed(1)});`); };
  const PTS = new THREE.Points(pg, ptsMat);
  PTS.frustumCulled = false; PTS.renderOrder = 4; PTS.userData.noBox = true; PTS.visible = false; root.add(PTS);
  // brillo de las ampolletas encendidas
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const LCOL = { head: '#fff4d6', pos: '#fff4d6', turnF: '#ffae3a', side: '#ffae3a', turnR: '#ffae3a', tail: '#ff3b2f', rev: '#f4f6ff', inner: '#fff1cf', plate: '#fff4d6' };
  const LSIZE = { head: 0.42, pos: 0.12, turnF: 0.2, side: 0.14, turnR: 0.24, tail: 0.26, rev: 0.2, inner: 0.22, plate: 0.1 };
  const LDIR = { head: [1, 0, 0], pos: [1, 0, 0], turnF: [1, 0, 0], turnR: [-1, 0, 0], tail: [-1, 0, 0], rev: [-1, 0, 0], plate: [-1, 0, 0], inner: [0, -1, 0] };
  const glows = [], glowGeo = new THREE.PlaneGeometry(1, 1);
  for (const m of LAMPS) {
    const id = m.userData.lamp; if (!id) continue;
    const type = id.replace(/[LR]$/, '');
    if (type === 'head' && m.geometry.type !== 'CylinderGeometry') continue;       // un brillo por faro (en la ampolleta)
    if (m.geometry.type === 'BufferGeometry' && (type === 'turnR' || type === 'tail' || type === 'rev')) continue;   // la vuelta de la esquina no lleva otro brillo
    const n = type === 'side' ? V(0, 0, id.endsWith('L') ? -1 : 1) : V(...(LDIR[type] || [1, 0, 0]));
    const sp = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ map: glowTex, color: LCOL[type] || '#ffffff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, toneMapped: false }));
    const p0 = m.getWorldPosition(V(0, 0, 0)).addScaledVector(n, 0.012);
    sp.position.copy(p0); sp.lookAt(p0.clone().add(n)); sp.scale.setScalar(LSIZE[type] || 0.15); sp.visible = false; sp.userData.noBox = true; sp.renderOrder = 5; root.add(sp);
    glows.push({ sp, id, type });
  }

  // ════════ dibujo del tablero y de la radio ════════
  const nfmt = (x, d = 0) => x.toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d });
  let clKey = '', rfKey = '';
  const rad = g => g * Math.PI / 180, gauge = v => rad(v >= 0 ? DIAL.lo + (DIAL.hi - DIAL.lo) * Math.min(1.05, v) : DIAL.lo + (DIAL.off - DIAL.lo) * Math.min(1, -v / 0.06));
  function drawCluster(r) {
    const g = r.gauges, L = r.lamps, lit = L.dash > 0, haz = st.hazard && L.pilotL;
    NS.rotation.x = -rad(DIAL.a0 - DIAL.k * Math.max(0, Math.min(DIAL.vmax + 4, g.speed))); NF.rotation.x = -gauge(g.fuel); NT.rotation.x = -gauge(g.temp);
    const key = [L.charge, L.oil, L.brake, L.pilotL, L.pilotR, L.pilotHi, haz, lit].join('|');
    if (key === clKey) return; clKey = key;
    // los dibujos van en milímetros, desde el centro de la cara: u a la derecha, v hacia arriba
    const x = CL.x, W = CL.c.width, H = CL.c.height, K = 5, X = u => W / 2 + u * K, Y = v => (FACE.v1 * 1000 - v) * K, ink = lit ? '#f1fff8' : '#d3d6d3', dim = lit ? '#c4d8cd' : '#9da2a1';
    const poly = P => { x.beginPath(); P.forEach(([u, v], i) => (i ? x.lineTo(X(u), Y(v)) : x.moveTo(X(u), Y(v)))); x.closePath(); }, rect = (u0, v1, u1, v0, c, q = 0) => { x.beginPath(); x.roundRect(X(u0), Y(v1), (u1 - u0) * K, (v1 - v0) * K, q * K); x.fillStyle = c; x.fill(); };
    const arc = (c, R, w, a, b, col) => { x.beginPath(); x.arc(X(c[0] * 1000), Y(c[1] * 1000), R * K, -rad(a), -rad(b)); x.lineWidth = w * K; x.lineCap = 'butt'; x.strokeStyle = col; x.stroke(); };
    const text = (t, u, v, size, col = ink, sx = 1.12, w = 'bold ') => { x.save(); x.translate(X(u), Y(v)); x.scale(sx, 1); x.font = `${w}${size * K}px "Helvetica Neue", Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col; x.fillText(t, 0, 0); x.restore(); };
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = lit ? '#1c2022' : '#202223'; x.fillRect(0, 0, W, H);
    // zona achurada: desde la aguja hacia abajo y a la derecha
    poly([[-28, -8.9], [110, -8.9], [110, -60], [-104.5, -60]]); x.save(); x.clip(); x.fillStyle = lit ? '#474b45' : '#53534d'; x.fillRect(0, 0, W, H); x.strokeStyle = '#26282a'; x.lineWidth = 0.55 * K; for (let u = -170; u < 170; u += 5.4) { x.beginPath(); x.moveTo(X(u), Y(-62)); x.lineTo(X(u + 60), Y(-2)); x.stroke(); } x.restore();
    // velocímetro: arco blanco cortado en cada cifra, odómetro adentro
    { const gap = 1.1 / DIAL.R / 1000 * 180 / Math.PI, ang = v => DIAL.a0 - DIAL.k * v, R = DIAL.R * 1000, cu = DIAL.c[0] * 1000, cv = DIAL.c[1] * 1000; let a = DIAL.a0;
      for (let v = 20; v <= DIAL.vmax; v += 20) { arc(DIAL.c, R, 4.0, a, ang(v) + gap / 2, ink); a = ang(v) - gap / 2; } arc(DIAL.c, R, 4.0, a, -0.6, ink);
      for (let v = 0; v <= DIAL.vmax; v += 20) { const t = rad(ang(v)), k = v === 0 ? 43.0 : 45.6 + (v >= 100 ? 1.6 : 0); text(String(v), cu + Math.cos(t) * k * (v >= 100 ? 1.04 : 1) - (v === 140 ? 1.2 : 0), cv + Math.sin(t) * k - (v === 140 ? 2.6 : 0), v === 140 ? 7.4 : 8.2); }
      for (let v = 10; v < DIAL.vmax; v += 20) { const t = rad(ang(v)); x.beginPath(); x.arc(X(cu + Math.cos(t) * 32.6), Y(cv + Math.sin(t) * 32.6), 0.55 * K, 0, 7); x.fillStyle = dim; x.fill(); }
      rect(-62.6, 10.2, -32.8, 3.2, '#0a0b0c', 0.5); for (let i = 0; i < 6; i++) { rect(-61.9 + i * 4.8, 9.6, -57.7 + i * 4.8, 3.8, i === 5 ? '#cfd1cd' : '#141516', 0.2); text('0', -59.8 + i * 4.8, 6.6, 5.4, i === 5 ? '#1a1b1c' : ink, 0.9); }
      text('km/h', -17.5, -16.2, 5.0, ink, 1.1); for (const u of [-64.9, -32.1]) { x.beginPath(); x.arc(X(u), Y(-8.4), 2.7 * K, 0, 7); x.fillStyle = '#141617'; x.fill(); x.lineWidth = 0.4 * K; x.strokeStyle = '#3a3d3f'; x.stroke(); x.beginPath(); x.moveTo(X(u - 1.4), Y(-9.4)); x.lineTo(X(u + 1.4), Y(-7.4)); x.strokeStyle = '#08090a'; x.stroke(); } }
    // ventana de bencina y temperatura
    rect(3.6, 22.6, 91.4, -0.4, '#36393b', 1.4); rect(4.2, 22.0, 90.8, 0.2, '#0f1011', 1.0);
    for (const [c, a, b, hot] of [[DIAL.f, 'E', 'F', false], [DIAL.t, 'C', 'H', true]]) { const u = c[0] * 1000, m = hot ? 69.5 : 90; arc(c, DIAL.r * 1000, 2.7, DIAL.lo, m + 1.1, ink); arc(c, DIAL.r * 1000, 2.7, m - 1.1, DIAL.hi, hot ? '#e2553f' : ink); text(a, u - 15.7, 18.9, 5.0, ink, 1.1); text(b, u + 15.7, 18.9, 5.0, ink, 1.1); }
    // surtidor y termómetro
    { x.save(); x.translate(X(24.6), Y(8.6)); x.scale(K, K); x.fillStyle = ink; x.strokeStyle = ink; x.fillRect(-2.6, -3.4, 4.0, 6.2); x.fillRect(-3.2, 2.9, 5.2, 0.8); x.fillStyle = '#0f1011'; x.fillRect(-1.8, -2.6, 2.4, 1.9); x.lineWidth = 0.6; x.beginPath(); x.moveTo(1.4, -0.4); x.lineTo(2.4, -0.4); x.lineTo(2.4, 1.6); x.quadraticCurveTo(3.2, 2.6, 3.7, 1.6); x.lineTo(3.7, -1.6); x.lineTo(2.4, -3.0); x.stroke(); x.restore();
      x.save(); x.translate(X(68.9), Y(8.2)); x.scale(K, K); x.fillStyle = ink; x.strokeStyle = ink; x.fillRect(-0.5, -3.6, 1.0, 4.6); x.fillRect(0.5, -3.4, 1.6, 0.6); x.fillRect(0.5, -2.0, 1.6, 0.6); x.beginPath(); x.arc(0, 1.2, 1.0, 0, 7); x.fill(); x.lineWidth = 0.55; for (const y of [2.6, 3.9]) { x.beginPath(); for (let i = 0; i <= 12; i++) { const u = -3.4 + i * 0.57; x[i ? 'lineTo' : 'moveTo'](u, y + Math.sin(i * 1.05) * 0.4); } x.stroke(); } x.restore(); }
    // testigos: tres arriba y dos franjas abajo
    rect(9.4, -21.7, 85, -32.6, '#17181a', 0.4); rect(9.4, -39.3, 85, -50.4, '#17181a', 0.4);
    const lamp = (u, v, on, col, draw) => { x.save(); x.translate(X(u), Y(v)); x.scale(K, K); const c = on ? col : '#3c4043'; x.fillStyle = c; x.strokeStyle = c; if (on) { x.shadowColor = col; x.shadowBlur = 22; } draw(c); x.restore(); };
    const arrow = s => () => { x.beginPath(); for (const [i, [a, b]] of [[-4.4, 0], [0, -3.7], [0, -1.8], [4.2, -1.8], [4.2, 1.8], [0, 1.8], [0, 3.7]].entries()) x[i ? 'lineTo' : 'moveTo'](s * a, b); x.closePath(); x.fill(); };
    lamp(20.5, 35.1, L.pilotL, '#41e07a', arrow(1)); lamp(75.4, 35.1, L.pilotR, '#41e07a', arrow(-1));
    lamp(49.3, 35.6, L.pilotHi, '#4f8cff', () => { x.beginPath(); x.arc(0.6, 0, 2.9, -Math.PI / 2, Math.PI / 2); x.closePath(); x.fill(); for (let k = -2; k <= 2; k++) x.fillRect(-4.4, k * 1.25 - 0.3, 3.6, 0.6); });
    lamp(20.1, -27.2, L.oil, '#ff4b3a', () => { x.beginPath(); x.moveTo(-3.6, -0.9); x.lineTo(2.6, -0.9); x.lineTo(5.4, -2.4); x.lineTo(5.7, -1.7); x.lineTo(2.9, 2.2); x.lineTo(-3.6, 2.2); x.closePath(); x.fill(); x.lineWidth = 0.7; x.beginPath(); x.moveTo(-3.4, 0.6); x.lineTo(-5.8, -0.9); x.stroke(); x.fillRect(-1.5, -2.2, 2.2, 0.8); x.fillRect(-0.7, -1.6, 0.6, 0.9); });
    lamp(46.8, -27.2, L.charge, '#ff4b3a', () => { x.lineWidth = 0.7; x.strokeRect(-4.4, -2.2, 8.8, 5.0); x.fillRect(-3.4, -3.3, 1.8, 0.9); x.fillRect(1.6, -3.3, 1.8, 0.9); x.fillRect(-3.0, 0.1, 1.9, 0.6); x.fillRect(1.2, 0.1, 1.9, 0.6); x.fillRect(1.85, -0.55, 0.6, 1.9); });
    lamp(73.5, -27.2, L.brake, '#ff4b3a', () => { x.lineWidth = 0.7; x.beginPath(); x.arc(0, 0, 3.1, 0, 7); x.stroke(); for (const s of [1, -1]) { x.beginPath(); x.arc(0, 0, 4.5, s > 0 ? -0.85 : Math.PI - 0.85, s > 0 ? 0.85 : Math.PI + 0.85); x.stroke(); } x.fillRect(-0.35, -1.8, 0.7, 2.3); x.fillRect(-0.35, 1.0, 0.7, 0.7); });
    lamp(20.1, -44.9, haz, '#ff4b3a', () => { x.lineWidth = 0.7; x.lineJoin = 'round'; for (const k of [1, 0.52]) { x.beginPath(); x.moveTo(0, -3.4 * k); x.lineTo(3.7 * k, 2.6 * k); x.lineTo(-3.7 * k, 2.6 * k); x.closePath(); x.stroke(); } });
    CL.t.needsUpdate = true;
  }
  function drawRadio(r) {
    const R = r.radio;
    const key = [R.on, Math.round(R.vol * 50)].join('|');
    if (key === rfKey) return; rfKey = key;
    const x = RF.x, W = 528, H = 144;
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#24282c'); g.addColorStop(0.5, '#0f1113'); g.addColorStop(1, '#1a1d20');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = '#050607'; x.fillRect(150, 10, 300, 6);                                         // ranura del CD
    x.fillStyle = R.on ? '#0b1a20' : '#08090a'; x.fillRect(160, 36, 250, 58);                        // pantalla
    if (R.on) {
      x.fillStyle = '#8fe3ff'; x.font = 'bold 30px monospace'; x.textAlign = 'left'; x.textBaseline = 'middle';
      x.shadowColor = '#4fd0ff'; x.shadowBlur = 10;
      x.fillText('BT AUDIO', 172, 58); x.font = '18px monospace'; x.fillText('VOL ' + String(Math.round(R.vol * 50)).padStart(2, ' '), 172, 84);
      x.shadowBlur = 0;
    }
    for (let i = 0; i < 6; i++) { x.fillStyle = R.on ? '#3a4a52' : '#22262a'; x.fillRect(160 + i * 42, 108, 34, 18); }   // botones
    x.fillStyle = '#2b3034'; x.fillRect(452, 52, 30, 14);                                              // USB
    RF.t.needsUpdate = true;
  }

  // caja invisible que encierra unos puntos: para encuadrar la cámara
  function boxOf(pts, pad = 0) {
    const b = new THREE.Box3(); pts.forEach(q => b.expandByPoint(q)); b.expandByScalar(pad);
    const m = new THREE.Mesh(new THREE.BoxGeometry(...b.getSize(V(0, 0, 0)).toArray().map(x => Math.max(x, 1e-3))));
    m.position.copy(b.getCenter(V(0, 0, 0))); m.visible = false; m.userData.noBox = true; root.add(m); return m;
  }
  // ════════ pintar: ampolletas, cables y recorrido ════════
  const tmpC = new THREE.Color(), hotC = new THREE.Color('#ffb52e'), redC = new THREE.Color('#ff4b3a');
  const LEMIS = { head: '#fff4d6', pos: '#fff1cf', turnF: '#ff9a1a', side: '#ff9a1a', turnR: '#ff9a1a', tail: '#ff2a2a', rev: '#f6f8ff', inner: '#fff1cf', plate: '#fff4d6' };
  function lampLevel(id, r) {
    const L = r.lamps, type = id.replace(/[LR]$/, ''), side = id.endsWith('L') ? 'L' : id.endsWith('R') ? 'R' : '';
    switch (type) {
      case 'head': return L.head * (L.high ? 1.15 : 1);
      case 'pos': return L.pos;
      case 'turnF': case 'side': return side === 'L' ? L.turnL : L.turnR;
      case 'turnR': return side === 'L' ? (L.rearLout ? 0 : L.turnL) : L.turnR;
      case 'tail': return Math.max(L.stop, L.pos * 0.35);
      case 'rev': return L.rev;
      case 'inner': return L.inner;
      case 'plate': return L.pos;
      default: return 0;
    }
  }
  let mode = 'van', bodyMode = 'solid';
  function paintLamps(base) {
    const r = st.last; if (!r) return;
    const showGlow = mode === 'ele' || (mode === 'van' && bodyMode !== 'hidden');
    for (const m of LAMPS) {
      const id = m.userData.lamp; if (!id) continue;
      const mat = m.material;
      if (base || !m.userData.e0) m.userData.e0 = { c: mat.emissive.clone(), i: mat.emissiveIntensity };
      const v = Math.min(1.4, lampLevel(id, r)), type = id.replace(/[LR]$/, '');
      if (v > 0.02 && m.visible) { mat.emissive.set(LEMIS[type] || '#ffffff'); mat.emissiveIntensity = 0.35 + 0.9 * Math.min(1.2, v); }
      else { mat.emissive.copy(m.userData.e0.c); mat.emissiveIntensity = m.userData.e0.i; }
    }
    for (const gl of glows) {
      const v = Math.min(1.3, lampLevel(gl.id, r));
      gl.sp.visible = showGlow && v > 0.02; gl.sp.material.opacity = Math.min(1, 0.25 + 0.6 * v);
      gl.sp.scale.setScalar((LSIZE[gl.type] || 0.15) * (0.7 + 0.35 * Math.min(1.3, v)));
    }
    CL.m.visible = RF.m.visible = mode === 'ele' || mode === 'van';
    drawCluster(r); drawRadio(r);
  }
  function bind(meshes) { press.length = 0; meshes.forEach(m => press.push(m)); }
  const ACT = r => {
    const has = id => r.items.find(i => i.id === id), I = id => (has(id) ? has(id).I : 0);
    const fuse = id => (r.fuses.find(f => f.id === id) || { I: 0 }).I;
    return {
      e_feed: r.iLoad, e_dash: fuse('faroI') + fuse('faroD') + (r.lamps.turnL || r.lamps.turnR ? 2 : 0) + fuse('radio') * 0.2 + fuse('colaI') + fuse('colaD'),
      e_rear: fuse('colaI') + fuse('colaD') + fuse('patente') + fuse('freno') + fuse('giro') + fuse('baliza') * 0.5, e_eng: fuse('ign'), e_altb: r.iAlt, e_spk: r.radio.sound ? 0.6 + 2 * r.radio.vol : 0, e_radio: fuse('radio'),
      e_horn: I('horn'), e_wiper: I('wiper'), e_roof: I('inner'), e_ant: r.radio.on ? 0.3 : 0,
      ...Object.fromEntries(FUSES.map((F, i) => ['e_fu' + i, fuse(F.id)])),   // cada fusible, según la corriente que pasa
    };
  }
  function paint(m0, colorMode) {
    const r = st.last; if (!r || m0 !== 'ele' || colorMode !== 'real') return;
    const act = ACT(r);
    for (const m of press) {
      const k = m.material.userData.press, a = act[k]; if (a === undefined) continue;
      const kk = Math.min(1, a / 12);
      m.material.color.copy(m.material.userData.real);
      if (a > 0.05) m.material.color.lerp(kk > 0.75 ? redC : hotC, 0.22 + 0.45 * kk);
    }
  }
  const col = new THREE.Color(), pos = new THREE.Vector3();
  let tFlow = 0;
  function animate(dt, r) {
    tFlow += dt;
    // corriente: velocidad y cantidad de puntos según los amperes; el sentido en el cable de la batería según cargue o descargue
    const I = {
      feed: r.iLoad, dashR: (r.items.find(i => i.id === 'faroD') || { I: 0 }).I + (r.lamps.turnR ? 2 : 0) + 0.3, dashL: (r.items.find(i => i.id === 'faroI') || { I: 0 }).I + (r.lamps.turnL ? 2 : 0),
      turnF: r.lamps.turnR ? 1.8 : 0, turnFL: r.lamps.turnL ? 1.8 : 0, horn: (r.items.find(i => i.id === 'horn') || { I: 0 }).I, wiper: (r.items.find(i => i.id === 'wiper') || { I: 0 }).I, techo: (r.items.find(i => i.id === 'inner') || { I: 0 }).I, techo2: (r.items.find(i => i.id === 'inner') || { I: 0 }).I / 2,
      rear: ['colaI', 'colaD', 'patente', 'freno'].reduce((a, k) => a + r.fuses.find(f => f.id === k).I, 0) + ['giro', 'baliza'].reduce((a, k) => a + r.fuses.find(f => f.id === k).I, 0) * 0.5, rearR: r.lamps.turnR || r.lamps.stop || r.lamps.pos ? 1.2 : 0,
      eng: (r.fuses.find(f => f.id === 'ign') || { I: 0 }).I, alt: r.on ? 0.3 : 0, altB: r.iAlt, spkL: r.radio.sound ? 1 + 2 * r.radio.vol : 0, spkR: r.radio.sound ? 1 + 2 * r.radio.vol : 0,
      radio: (r.fuses.find(f => f.id === 'radio') || { I: 0 }).I, bat: r.crank ? r.crank.I : -r.iBat,
    };
    const PA = pg.attributes.position.array, CA = pg.attributes.color.array;
    let any = false;
    for (const p of PATHS) {
      const a = I[p.key] || 0, mag = Math.abs(a);
      const show = mag < 0.04 ? 0 : Math.round(p.n * Math.min(1, 0.25 + Math.log10(1 + mag) / 2));
      if (show) any = true;
      const dir = p.key === 'bat' ? Math.sign(a) || 1 : 1, speed = dir * (0.05 + 0.035 * Math.sqrt(mag));
      col.set(mag > 60 ? '#ff5a3a' : mag > 8 ? '#ffb52e' : '#ffe08a');
      for (let j = 0; j < p.n; j++) {
        const k = (p.j0 + j) * 3;
        if (j >= show) { PA[k] = PA[k + 2] = 0; PA[k + 1] = -1000; continue; }
        const u = (((j / p.n) + tFlow * speed / p.len) % 1 + 1) % 1;
        p.cv.getPointAt(u, pos); PA[k] = pos.x; PA[k + 1] = pos.y; PA[k + 2] = pos.z;
        CA[k] = col.r; CA[k + 1] = col.g; CA[k + 2] = col.b;
      }
    }
    pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true;
    return any;
  }
  // limpiaparabrisas, llave, parlantes y perilla
  let spkT = 0;
  function pose(dt, r) {
    keyG.rotation.z = -(KEYANG[st.key] || 0);
    const ang = WP.pose(st.wipeT % 1);                                                  // el varillaje mueve las plumillas
    for (const w of BD.wipers || []) w.g.quaternion.setFromAxisAngle(w.n, ang);
    spkT += dt;
    for (const s of spk) { const k = r.radio.sound ? (0.0012 + 0.003 * r.radio.vol) * (0.5 + 0.5 * Math.sin(spkT * 37 + s.s) * Math.sin(spkT * 11.3)) : 0; s.cone.position.z = -s.s * k; }
    knob.rotation.x = -r.radio.vol * 4.5;
  }

  function setActive(on) { st.active = on; PTS.visible = on && st.showI !== false; }
  function setMode(m, bm) { mode = m; bodyMode = bm || bodyMode; if (m !== 'ele') PTS.visible = false; paintLamps(true); }
  function setCuts(on) { FUB.abrir(on); }                                // la caja de fusibles, con la tapa sacada
  // avanza la simulación (en todas las vistas, a tiempo real) y anima lo de esta vista
  function step(dt, inp) {
    const r = elecStep(st, Math.min(dt, 2), inp);
    if (dt > 2) { const rest = Math.min(dt - 2, 7200); const k = r.iBat > 0 ? 0.92 : 1; st.soc = Math.max(0, Math.min(1, st.soc + r.iBat * k * rest / 3600 / r.ah)); }   // tiempo fuera: sólo la carga de la batería
    return r;
  }
  // devuelve si sigue habiendo algo que se mueve: destellos, plumillas, encendedor, parlantes o corriente a la vista
  function tick(dt, r) {
    pose(dt, r);
    let act = r.flashing || st.wipeOn || st.lighter > 0 || st.horn;
    if (st.active) { if (r.radio.sound) act = true; if (PTS.visible && animate(dt, r)) act = true; }
    const res = act || st.prevAct; st.prevAct = act;                  // un cuadro más al terminar: que se vea cómo quedó
    return res;
  }
  function setTheFrame(r) { pose(0, r); }
  return {
    st, planes, bind, paint, paintLamps, setActive, setMode, setCuts, step, tick, pose: setTheFrame, solve: inp => (st.last = elecSolve(st, inp)), crankAt: inp => crankAt(st, inp),
    startCheck: inp => startCheck(st, inp),
    get result() { return st.last; }, showFlow(on) { st.showI = on; PTS.visible = on && st.active; },
    fusePos: FUB.FUSEPOS, groups: { fusibles: [fg], chapa: [kg], bocina: [hg], puerta: [spk[0].g], tablero: [CL.m], radio: [RF.m],
      antena: [boxOf([ANT0, ANT1], 0.03)], bateria: [boxOf([V(BAT.x - 0.12, BAT.y - 0.10, BAT.z - 0.08), V(BAT.x + 0.19, BAT.y + 0.13, BAT.z + 0.08)])],
      motor: [boxOf([altBx.min, altBx.max, stBx.isEmpty() ? starter : stBx.min, stBx.isEmpty() ? starter : stBx.max, coil, ...(distBx.isEmpty() ? [] : [distBx.min, distBx.max])])],
      delante: [boxOf([headL, headR, turnFL, turnFR, HORN], 0.06)], atras: [boxOf([tailL, tailR, V(BODY.REAR, 1.0, 0)], 0.08)] },
  };
}
