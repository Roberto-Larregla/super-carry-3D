// Furgón SK410 (Chile): volante a la izquierda (−z), furgón ciego (sin vidrios en los costados de carga; portalón con vidrio).
// Un solo modelo: el motor F10A completo va montado bajo los asientos.
import * as THREE from 'three';
import { WB, TF, TR, RW, TILT, ENG, COLUMN, sideRun, SIDE_GROM, TRUNK, trunkRun, tailRun } from './geom.js';
import { buildEngine } from './engine3d.js';
import { buildBody, buildWheel, halfW, onSide } from './body3d.js';
import { PARTS } from './data.js';
import { buildBrakes } from './brakes3d.js';
import { PED, REG, clutchArm, buildPedalBracket } from './pedals3d.js';
import { buildHeater } from './heater3d.js';
import { buildCooling, HEATW } from './cool3d.js';
import { buildFuel } from './fuel3d.js';
import { buildDrive, RELEASE } from './drive3d.js';
import { buildElectric } from './ele3d.js';
import { buildSuspension } from './sus3d.js';
import { railAt, plate, across, flank, fold, loft, smooth } from './frame3d.js';
import { lathe } from './engine3d.js';
import { DECK, deckCap, consoleParts, fillet } from './shift3d.js';
import { buildFloor, STEP } from './floor3d.js';
import { buildMounts } from './mounts3d.js';
import { buildSpare } from './spare3d.js';
import { FRAME, SLIDE_D, buildInner, inset, onSideIn, roll, sheet } from './inner3d.js';
import { buildDoors } from './doors3d.js';
import { buildCabin } from './cabin3d.js';
import { buildExhaust } from './exhaust3d.js';

const EXV = {
  carroceria: [0, 1.25, 0], asientos: [0, 0.9, 0], interior: [0, 0.55, 0], radiador: [0.32, 0.05, 0], deposito: [0.32, 0.15, 0.12], calefactor: [0.35, 0.35, 0],
  controlador: [0.3, 0.45, 0.1], bateria: [0, -0.2, -0.3], bobina: [0, 0.3, 0.2], tablero: [0.3, 0.35, 0],
  estanque: [0, -0.12, -0.42], bomba_comb: [0, -0.1, 0.4], filtro_comb: [0, -0.08, 0.38], catalizador: [0, -0.24, 0.05], silenciador: [0, -0.24, 0.05], gomas_escape: [0, -0.12, 0.05], protectores_calor: [0, -0.06, -0.10],
  cardan: [0, -0.16, 0], diferencial: [-0.28, 0, 0], susp_tras: [-0.28, 0, 0], frenos_tras: [-0.28, 0, 0], bomba_freno: [0.3, 0.25, 0],
  direccion: [0.32, 0, 0], palanca: [0.25, 0.3, 0], canerias: [0, -0.08, 0], bastidor: [0, -0.22, 0], mangueras: [0, 0, 0],
  rueda_repuesto: [-0.40, -0.16, 0.06], s_bencina: [0, 0.06, -0.42], s_freno: [0.3, 0.25, 0],
  calef_ventilador: [0.12, 0.1, -0.2], calef_llave: [0.15, -0.1, 0.12], calef_mando: [-0.12, 0.12, 0], calef_ductos: [0.05, 0.25, 0], calef_mangueras: [0, -0.06, 0],
  calef_tubo: [-0.1, 0.05, -0.1], deposito_limpia: [0.1, 0.18, -0.12], canister: [0, 0.18, 0.15],
  puertas_del: [0.10, 0.35, 0.50], correderas: [-0.10, 0.35, 0.50], portalon: [-0.45, 0.35, 0], cinturones: [0, 0.9, 0], parasoles: [0, 1.02, 0],   // el lado lo pone cada puerta
  // marco del motor
  volante_c: [-0.06, 0, 0], embrague: [-0.16, 0, 0], caja: [-0.3, 0, 0], s_retro: [-0.3, 0, 0.06], s_veloc: [-0.3, 0, 0],
};

export function buildVan(ctx) {
  const { V, rbox, cylX, cylY, cylZ, tube, add, group, reg } = ctx;
  const root = ctx.world.root;
  const A = (part, geo, kind, o = {}) => add(part, geo, kind, { ...o, ex: 'ex' in o ? o.ex : EXV[part] });
  const out = { wheels: [], prop: null, fans: [] };
  const lerp3 = (a, b, t) => a + (b - a) * t;

  // ════════ CARROCERÍA (según las fotos) ════════
  const BD = buildBody(ctx);

  // tablero de instrumentos frente al conductor (izquierda)
  A('tablero', rbox(0.0840, 0.0980, 0.2280, 0.014), 'dark', { p: [0.4185, 1.0655, COLUMN.c[2]] });   // la cara con los indicadores va en ele3d.js
  { const Z = COLUMN.c[2], R = (w, h, r) => fillet([[Z - w, 1.0655 - h], [Z + w, 1.0655 - h], [Z + w, 1.0655 + h], [Z - w, 1.0655 + h]], r, 6).map(p => new THREE.Vector2(...p)), sh = new THREE.Shape(R(0.1150, 0.0450, 0.014)); sh.holes.push(new THREE.Path(R(0.1078, 0.0358, 0.008)));
    A('tablero', new THREE.ExtrudeGeometry(sh, { depth: 0.0140, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.3780, 0, 0), 'dark'); }   // marco

  // ════════ INTERIOR: asientos, piso de carga, cajas de rueda, forros y tablero ════════
  const I = (geo, kind, p, o = {}) => A(o.part || 'interior', geo, kind, { p, body: o.part === 'asientos' ? 'seat' : 'int', ex: 'ex' in o ? o.ex : EXV[o.part || 'interior'], ...o });
  for (const s of [1, -1]) {
    // forro azul de la carga (foto): un paño en la corredera y otro en el costado, sobre la chapa interior, con sus broches
    for (const [P, d, C] of [[fillet([[-0.596, 0.672], [-0.596, 1.580], [-1.396, 1.580], [-1.392, 0.672]], 0.030), SLIDE_D, [[-0.64, 0.72], [-1.00, 0.72], [-1.35, 0.72], [-0.64, 1.14], [-1.35, 1.14], [-0.64, 1.54], [-1.00, 1.54], [-1.35, 1.54]]],
      [fillet([[-1.538, 0.892], [-1.538, 1.603], [-2.186, 1.590], [-2.241, 1.549], [-2.295, 1.372], [-2.313, 1.000], [-2.313, 0.892]], 0.030), FRAME, [[-1.58, 0.93], [-1.92, 0.93], [-2.27, 0.93], [-1.58, 1.25], [-2.26, 1.22], [-1.58, 1.56], [-1.86, 1.56], [-2.15, 1.55]]]]) {
      I(sheet(inset(P, 0.0026), [], onSideIn(s), d + 0.0036, 0.09), 'felt', [0, 0, 0]); I(roll(P, [[0, d - 0.0006], [0.0003, d + 0.0018], [0.0012, d + 0.0031], [0.0026, d + 0.0036]], onSideIn(s)), 'felt', [0, 0, 0]);
      for (const [x, y] of C) I(new THREE.SphereGeometry(0.0085, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.38, 1), 'dark', onSideIn(s)(x, y, d + 0.0034)).quaternion.setFromUnitVectors(V(0, 1, 0), V(0, (halfW(x, y + 0.01) - halfW(x, y - 0.01)) / 0.02, -s).normalize());
    }
  }
  const mirror = P => [...P, ...P.slice().reverse().map(([a, b]) => [a, -b])], mirrorX = P => [...P, ...P.slice().reverse().map(([a, b]) => [-a, b])];
  buildInner(ctx, I, BD);                                                                   // pilares, contrapuertas, marco del portalón y tapiz del techo: en inner3d.js
  buildCabin(ctx, EXV);                                                                     // asientos, cinturones, parasoles, espejo y agarraderas: en cabin3d.js
  buildDoors(ctx, BD, { del: EXV.puertas_del, cor: EXV.correderas, por: EXV.portalon });    // forros, mecanismos, rieles y bisagras: en doors3d.js
  buildFloor(ctx, I);                                                                       // escalón, piso de carga, cajas de rueda y tapa de la batería: en floor3d.js
  // plataforma de los asientos: chapa con una abertura grande sobre el motor, que se tapa con los dos asientos y, al medio, con la tapa apernada
  // donde van la palanca y su consola (láminas 97 y 121 del catálogo; abertura y borde de adelante, de las fotos 12-3 del manual)
  I(plate([[0.100, -0.6286], [0.100, 0.6286], [STEP.x, 0.6286], [STEP.x, -0.6286]], DECK - 0.003, DECK, [fillet([[0.034, -0.535], [0.034, 0.535], [-0.410, 0.535], [-0.410, -0.535]], 0.022)]), 'floorp', [0, 0, 0]);
  for (const [z0, z1, y] of [[-0.392, 0.392, 0.458], [0.392, 0.6286, 0.624], [-0.6286, -0.392, 0.624]])      // la misma chapa dobla hacia abajo y hace el frente de la caja: unos 10 cm delante de las torres (foto)
    I(flank(fold([[0.136, y], [0.136, DECK - 0.020], [0.1345, DECK - 0.0115], [0.1300, DECK - 0.0055], [0.1235, DECK - 0.0015], [0.116, DECK], [0.098, DECK]], 0.003), z0, z1), 'floorp', [0, 0, 0]);
  for (const [geo, kind, p, o] of [...deckCap(ctx), ...consoleParts(ctx)]) I(geo, kind, p, o || {});
  I(flank(fold([[-0.450, DECK - 0.003], [-0.456, 0.7705], [-0.520, 0.7705], [-0.526, DECK - 0.003]], 0.0025), -0.500, 0.500), 'floorp', [0, 0, 0]);   // canal con que se apoya en el travesaño
  const round = (x, z, r, n = 18) => Array.from({ length: n }, (_, k) => [x + r * Math.cos(k / n * 2 * Math.PI), z + r * Math.sin(k / n * 2 * Math.PI)]);   // agujero por donde baja el eje de la dirección
  // pasadas del piso, con su goma: agua de la calefacción (2), piola del embrague, piola del ahogador, cañerías de freno, velocímetro y vacío
  const FHOLE = [[0.5925, 0.0745, 0.0150], [0.5905, 0.0250, 0.0150], [0.5960, -0.4960, 0.0110], [0.5920, -0.5250, 0.0085], [0.6000, -0.0392, 0.0112], [0.571, -0.3000, 0.0105], [0.566, -0.3500, 0.0112]], SH = [0.4440, -0.2890];
  for (const [x, z, r] of FHOLE) I(new THREE.TorusGeometry(r, 0.0032, 8, 24).rotateX(Math.PI / 2), 'rubber', [x, 0.4585, z]);
  I(plate(mirror([[0.61, 0.63], [0.280, 0.63], [0.290, 0.398], [0.122, 0.398]]), 0.446, 0.458, [round(...SH, 0.0435, 30), ...FHOLE.map(h => round(...h))]), 'floorp', [0, 0, 0]);         // piso de la cabina: se angosta entre las ruedas
  for (const s of [1, -1]) {
    I(plate([[0.532, 0.08], [0.532, 0.545], [0.334, 0.545], [0.334, 0.378], [0.142, 0.378], [0.142, 0.08]].map(([x, z]) => [x, s * z]), 0.458, 0.465, s < 0 ? [round(...SH, 0.0495, 30)] : []), 'mat', [0, 0, 0]);   // pisos de goma
    I(flank([[0.114, 0.446], [0.114, 0.640], [0.136, 0.628], [0.156, 0.6135], [0.216, 0.588], [0.260, 0.549], [0.291, 0.500], [0.312, 0.446]], s * 0.392, s * 0.398), 'floorp', [0, 0, 0]);   // costado del paso de rueda, hacia los pies
  }
  for (const [z, w] of [[-0.578, 0.062], [0.5785, 0.034]]) I(rbox(0.009, 0.031, w, 0.0044), 'rubber', [SIDE_GROM[0] - 0.001, SIDE_GROM[1], z]);    // goma por donde entra el mazo de cables a la base de los asientos
  // tablero (fotos): plástico gris oscuro; al centro, salidas de aire, mandos, radio 1-DIN y cenicero
  const ZC = -0.03;
  // el tablero es hueco: una cáscara abierta hacia adelante y por abajo, donde van los ductos, los arneses, la radio y las piolas. Frente al conductor
  // tiene el paso de la columna, y la punta izquierda es más honda y más alta, porque adentro van la bomba de freno y su depósito (lámina 106 del
  // catálogo y foto de la hoja 18-29 del manual; medidas aproximadas)
  { const D = [[0.5480, 1.1190], [0.5280, 1.1228], [0.5000, 1.1250], [0.4400, 1.1245], [0.4080, 1.1212], [0.3900, 1.1140], [0.3795, 1.1020], [0.3755, 1.0850], [0.3750, 0.9680], [0.3768, 0.9510], [0.3830, 0.9405], [0.3900, 0.9360]];
    const Z0 = -0.3835, OP = [COLUMN.c[2] - 0.0720, COLUMN.c[2] + 0.0720], T = 0.0032, SHELL = (P, z0, z1) => I(smooth(flank(fold(P, T), z0, z1), 0.5), 'dash', [0, 0, 0]);
    SHELL(D, OP[1], 0.6205); SHELL(D, Z0, OP[0]); SHELL([...D.slice(0, 8), [0.3750, 1.0060], [0.3772, 0.9990], [0.3830, 0.9965]], OP[0], OP[1]);                    // al medio, la abertura por donde pasa la columna
    for (const [z, d] of [[OP[0], -T], [OP[1], T]]) I(flank([[0.3750, 1.0060], [0.3750, 0.9680], [0.3768, 0.9510], [0.3830, 0.9405], [0.3900, 0.9360], [0.4060, 0.9360], [0.4060, 1.0060]], z, z + d), 'dash', [0, 0, 0]);
    const cap = [...D, [0.4600, 0.9430], [0.5400, 1.0100], [0.5480, 1.0500]]; I(flank(cap, 0.6205, 0.6245), 'dash', [0, 0, 0]);
    // punta izquierda: el hombro baja hacia el conductor y el borde de abajo sube hacia la columna
    const yb = z => 0.8000 + 0.0720 * Math.min(1, (z + 0.6205) / 0.2435), L = z => { const y = yb(z); return [[0.5480, 1.1190], [0.5280, 1.1228], [0.5000, 1.1250], [0.4550, 1.1235], [0.4120, 1.1125], [0.3700, 1.0915], [0.3330, 1.0650], [0.3060, 1.0390], [0.2915, 1.0110], [0.2855, 0.9760], [0.2855, (0.9760 + y) / 2], [0.2880, y + 0.0240], [0.2935, y + 0.0090], [0.3030, y + 0.0015], [0.3180, y]]; };
    I(smooth(loft(Array.from({ length: 9 }, (_, k) => { const z = -0.6205 + k / 8 * (Z0 + 0.6205); return fold(L(z), T).map(([x, y]) => [x, y, z]); })), 0.5), 'dash', [0, 0, 0], { double: true });
    const win = fillet([[0.3920, 0.9660], [0.4740, 0.9660], [0.4740, 1.1040], [0.3920, 1.0960]], 0.028, 7);                                          // ventana del costado: ahí se ve y se llena el depósito, con la puerta abierta
    I(flank([...L(-0.6205), [0.5000, 0.8000], [0.5220, 0.8120], [0.5360, 0.9000], [0.5440, 1.0500]], -0.6245, -0.6205, [win]), 'dash', [0, 0, 0]);
    I(flank([...L(Z0).slice(2, 12), [0.2935, yb(Z0) + 0.0090], [0.3030, yb(Z0) + 0.0015], [0.3450, yb(Z0)], [0.3780, 0.8960], [0.3780, 1.0980], [0.3890, 1.1115], [0.4080, 1.1190], [0.4400, 1.1222], [0.5000, 1.1225]], Z0 - 0.0030, Z0), 'dash', [0, 0, 0]);   // costado, hacia el tablero de instrumentos
    // rejillas de la cara (foto del manual): una sobre otra, a la izquierda de la perilla del ahogador
    for (const [y, h] of [[0.9820, 0.0480], [0.9080, 0.0520]]) { I(rbox(0.0030, h, 0.0860, 0.003), 'dark', [0.2850, y, -0.5560]); for (let k = 0; k < 9; k++) I(rbox(0.0050, h - 0.0030, 0.0040, 0.0012), 'dash', [0.2838, y, -0.5560 + (k - 4) * 0.0095]); } }
  I(rbox(0.012, 0.07, 0.44, 0.006), 'dash', [0.372, 0.90, ZC + 0.02]);                      // repisa baja del centro
  I(rbox(0.006, 0.080, 0.144, 0.006), 'dark', [0.373, 1.0475, -0.042]);                      // nicho de los mandos, entre las dos salidas de aire
  I(rbox(0.006, 0.072, 0.205, 0.008), 'dark', [0.373, 0.9705, ZC]);                          // nicho de la radio
  // (la radio Sony 1 DIN de este furgón va en ele3d.js)
  I(rbox(0.008, 0.045, 0.12, 0.006), 'dash', [0.368, 0.915, ZC + 0.035]);                   // cenicero
  I(cylX(0.013, 0.012, 16), 'chrome', [0.366, 0.915, ZC - 0.07]);                           // encendedor
  I(rbox(0.006, 0.032, 0.035, 0.004), 'dark', [0.368, 0.915, ZC - 0.125]);
  for (const z of [0.24, 0.44]) I(rbox(0.006, 0.045, 0.19, 0.006), 'dark', [0.373, 0.962, z]);  // bandejas abiertas
  I(rbox(0.008, 0.10, 0.40, 0.012), 'dash', [0.372, 1.050, 0.34]);                           // tapa de la guantera
  // cubierta de la columna, en dos mitades (hoja 17-4 del manual): del volante hasta que entra al tablero. Secciones [a lo largo, medio ancho, atrás, adelante]
  { const { c, n } = COLUMN, f = [n[1], -n[0]], P = [[0.0330, 0.0300, 0.0260, 0.0240], [0.0400, 0.0385, 0.0340, 0.0310], [0.0620, 0.0470, 0.0420, 0.0340], [0.0950, 0.0500, 0.0455, 0.0290], [0.1350, 0.0500, 0.0460, 0.0280], [0.1650, 0.0470, 0.0430, 0.0270], [0.1880, 0.0420, 0.0380, 0.0200], [0.1920, 0.0380, 0.0340, 0.0190]];
    I(smooth(loft(P.map(([L, w, a, b]) => fillet([[-w, -a], [w, -a], [w, b], [-w, b]], Math.min(a, b) * 0.55, 6).map(([z, h]) => [c[0] - n[0] * L + f[0] * h, c[1] - n[1] * L + f[1] * h, c[2] + z]))), 0.9), 'dash', [0, 0, 0], { double: true }); }

  // (bastidor, suspensión y dirección: en sus3d.js, vista Suspensión)

  // ════════ RUEDAS ════════
  for (const [x, z, s] of [[0, TF / 2, 1], [0, -TF / 2, -1], [-WB, TR / 2, 1], [-WB, -TR / 2, -1]]) {
    const w = group('ruedas', root, [x, RW, z], [0, 0, s * 0.5]);
    out.wheels.push(buildWheel(ctx, w, s));
  }

  buildSpare(ctx, EXV.rueda_repuesto);                                                      // la de repuesto, bajo la cola del piso: en spare3d.js

  // (los pedales van más abajo: el de freno en brakes3d.js, el de embrague tras montar el motor y el acelerador en fuel3d.js)

  // ════════ MOTOR F10A COMPLETO (el mismo de la vista Motor) ════════
  const eng = new THREE.Group(); eng.position.set(...ENG); eng.rotation.x = TILT; root.add(eng); eng.updateMatrixWorld(true);
  ctx.setLevel && ctx.setLevel('eng');
  const E = buildEngine(ctx, eng);
  ctx.setLevel && ctx.setLevel('van');
  const EL = (x, y, z) => eng.localToWorld(V(x, y, z));
  const ELv = v => eng.localToWorld(v.clone());
  out.engine = E;

  // embrague, caja, cardán y puente: en drive3d.js (vista Transmisión)
  ctx.setLevel('tra');
  // interruptor de retroceso y toma del velocímetro (en la caja)
  eng.updateMatrixWorld(true);

  // ════════ PEDAL Y PIOLA DEL EMBRAGUE (fotos de los pedales; manual secc. 11) ════════
  // Pedal colgante a la izquierda del de freno, en el mismo soporte (pedals3d.js). Su brazo termina adelante en un gancho: al pisar, sube y tira de la
  // piola, que baja por la escuadra con la tuerca de regulación, cruza el piso y va por el bastidor hasta la palanca de
  // desembrague, en la campana. La palanca gira la horquilla, que empuja el collarín.
  // El eje de la horquilla cruza la campana 52 mm sobre el eje de entrada y sale por el lado del copiloto; su palanca de 141 mm
  // cuelga abriéndose hacia afuera y la piola la tira hacia adelante (hojas 11-3 y 13-1-35, marco de la caja, que va derecha). Con el
  // volante a la izquierda la piola tiene que cruzar de un lado al otro: el recorrido es supuesto (el manual dibuja el de volante a
  // la derecha, por dentro del larguero derecho, sobre el marco de la suspensión y bajo el radiador).
  const relS = [RELEASE.x, RELEASE.y, RELEASE.z], relL = RELEASE.len, relT = RELEASE.tip, relB = V(relS[0] + 0.100, relS[1] - relL, relT);
  const DR = buildDrive(ctx, { eng, E, relS }), GB = DR.gb;
  ctx.setLevel('tra');
  const CEX = [0.3, 0.25, 0], PSW = 0.60, JP = PED.hook, JZ = REG[2] - PED.zc;   // PSW: giro del pedal a fondo (135 mm en la pisadera); con el gancho donde va, tira 23 mm de piola, lo que recorre la punta de la palanca
  buildPedalBracket(ctx, CEX); ctx.setLevel('tra');
  const cg = group('pedal_embrague', root, [...PED.p, PED.zc], CEX), cpedal = new THREE.Group(); cg.add(cpedal);
  const C = (geo, kind, o = {}) => add('pedal_embrague', geo, kind, { parent: cg, ...o });
  clutchArm(ctx, cpedal);
  const cjoint = new THREE.Group(); cg.add(cjoint);                                                                                   // unión de la piola: cuelga del gancho
  add('pedal_embrague', cylZ(0.0074, 0.0080, 18), 'steel', { parent: cjoint }); add('pedal_embrague', rbox(0.0090, 0.0200, 0.0078, 0.002), 'steel', { parent: cjoint, p: [0, -0.0120, 0] });
  add('pedal_embrague', cylY(0.0030, 0.0160, 12), 'machined', { parent: cjoint, p: [0, -0.0280, 0] });
  const BRK = [REG[0] - PED.p[0], REG[1] - PED.p[1], JZ];                                                                             // regulación, en su escuadra (foto: tuerca de bronce)
  C(cylY(0.0050, 0.0480, 16), 'steel', { p: [BRK[0], BRK[1] - 0.0040, BRK[2]] });
  C(cylY(0.0086, 0.0080, 6), 'brass', { p: [BRK[0], BRK[1] + 0.0060, BRK[2]] });
  C(cylY(0.0086, 0.0065, 6), 'steel', { p: [BRK[0], BRK[1] - 0.0052, BRK[2]] });
  const cwire = add('pedal_embrague', cylY(0.0016, 1, 6), 'machined', { parent: cg }); cwire.userData.dyn = true;                    // alma de la piola, a la vista
  // funda: del soporte al piso, pasa entre el larguero izquierdo y el travesaño, cruza sobre el marco de la suspensión y sigue por la derecha,
  // bajo el radiador, hasta la campana; así mide lo mismo que las que se venden para volante a la izquierda (1,84 a 1,88 m)
  { const e = GB.localToWorld(relB.clone());
    A('pedal_embrague', tube([[REG[0], REG[1] - 0.0260, REG[2]], [REG[0] + 0.0020, 0.6480, REG[2] - 0.0010], [0.5960, 0.6200, -0.4760], [0.6220, 0.5900, -0.4870], [0.6280, 0.5500, -0.4930], [0.6140, 0.5000, -0.4955], [0.5975, 0.4620, -0.4962], [0.5945, 0.4260, -0.4940], [0.5860, 0.3950, -0.4870], [0.5550, 0.3780, -0.4700], [0.5095, 0.3730, -0.4400], [0.4593, 0.361, -0.3988], [0.4132, 0.353, -0.3378], [0.386, 0.3468, -0.2698], [0.3535, 0.3445, -0.2048], [0.307, 0.355, -0.1483], [0.2594, 0.3724, -0.0949], [0.2211, 0.3829, -0.0342], [0.1859, 0.3845, 0.0295], [0.1403, 0.3809, 0.0891], [0.0902, 0.3707, 0.1413], [0.041, 0.3524, 0.1777], [-0.0111, 0.3319, 0.190], [-0.0577, 0.3161, 0.1944], [-0.1013, 0.2979, 0.2077], [-0.1458, 0.2773, 0.230], [-0.1956, 0.2669, 0.2428], [-0.2475, 0.264, 0.2439], [-0.3008, 0.2653, 0.2385], [-0.354, 0.2696, 0.2364], [-0.4072, 0.2737, 0.2417], [e.x + 0.06, e.y, e.z + 0.004], e], 0.0052, false, 190), 'rubber');
    A('pedal_embrague', cylY(0.0110, 0.0080, 18), 'rubber', { p: [0.5960, 0.4565, -0.4960] }); }                                    // pasa-piso
  // en la campana: soporte de la funda, alma, palanca de desembrague y eje de la horquilla
  const CE = (geo, kind, o = {}) => add('pedal_embrague', geo, kind, { parent: GB, ex: null, ...o });
  // el soporte va apernado al borde de abajo de la campana
  CE(rbox(0.005, 0.030, 0.030, 0.002), 'steel', { p: [relB.x, relB.y + 0.004, relB.z] });
  CE(rbox(0.006, 0.026, 0.108, 0.002), 'steel', { p: [relB.x, relB.y + 0.012, (relB.z + 0.113) / 2 + 0.004] });   // del canto de la campana hacia afuera
  CE(cylX(0.0062, 0.010, 6), 'chrome', { p: [relB.x + 0.006, relB.y + 0.012, 0.121] });
  CE(cylX(0.0082, 0.018, 14), 'rubber', { p: [relB.x + 0.012, relB.y, relB.z] });
  CE(cylZ(0.0085, 0.026, 14), 'machined', { p: [relS[0], relS[1], relS[2] + 0.004] });                                              // punta del eje de la horquilla
  const rel = new THREE.Group(); rel.position.set(...relS); GB.add(rel);
  { const dz = relT - relS[2], rl = (geo, kind, o = {}) => add('pedal_embrague', geo, kind, { parent: rel, ...o });                    // palanca: baja 141 mm y se abre 67 hacia afuera
    rl(rbox(0.026, 0.030, 0.018, 0.004), 'steel', { p: [0, 0.002, 0.004] }); rl(cylX(0.0045, 0.040, 6), 'chrome', { p: [0, 0.012, 0.010] });   // abrazadera con su perno
    const arm = (y0, z0, y1, z1, w) => { const len = Math.hypot(y1 - y0, z1 - z0), m = rl(rbox(w, len, 0.0075, 0.003), 'steel', { p: [0, (y0 + y1) / 2, (z0 + z1) / 2] }); m.rotation.x = Math.atan2(z1 - z0, y1 - y0); };
    arm(-0.006, 0.006, -0.070, 0.030, 0.022); arm(-0.066, 0.028, -0.118, dz - 0.004, 0.019); arm(-0.112, dz, -relL - 0.012, dz, 0.018);
    rl(cylZ(0.0070, 0.014, 14), 'machined', { p: [0, -relL, dz] }); }
  const rwire = add('pedal_embrague', cylX(0.0016, 1, 6), 'machined', { parent: GB, ex: null }); rwire.userData.dyn = true;
  const rnut = add('pedal_embrague', cylX(0.0058, 0.010, 6), 'brass', { parent: GB, ex: null }); rnut.userData.dyn = true;             // tuerca de la punta de la piola
  const rsp = add('pedal_embrague', ctx.helix(0.0068, 1, 9, 0.0010).rotateZ(Math.PI / 2), 'steel', { parent: GB, ex: null }); rsp.userData.dyn = true;   // resorte que devuelve la palanca
  function poseClutch(k) {
    const a = PSW * k, c = Math.cos(a), sn = Math.sin(a);
    cpedal.rotation.z = a;
    const px = JP[0] * c - JP[1] * sn, py = JP[0] * sn + JP[1] * c;
    const dx = px - BRK[0], dy = py - BRK[1], l = Math.hypot(dx, dy), t = Math.atan2(-dx, dy);          // la unión y el alma, alineadas entre el gancho y la regulación
    cjoint.position.set(px, py, JZ); cjoint.rotation.z = t;
    cwire.position.set(BRK[0] + dx / 2, BRK[1] + dy / 2, JZ); cwire.scale.y = l; cwire.rotation.z = t;
    rel.rotation.z = DR.clutchPose(k);                                                    // mismo eje que la horquilla: el giro lo fija el recorrido del collarín
    const tx = relS[0] + Math.sin(rel.rotation.z) * relL, ty = relS[1] - Math.cos(rel.rotation.z) * relL, x0 = relB.x - 0.003, w = Math.hypot(x0 - tx + 0.022, relB.y - ty);
    rwire.position.set((tx - 0.022 + x0) / 2, (ty + relB.y) / 2, relT); rwire.scale.x = Math.max(0.002, w); rwire.rotation.z = Math.atan2(relB.y - ty, x0 - tx + 0.022);
    rnut.position.set(tx - 0.013, ty, relT); rsp.position.set((tx + 0.009 + x0 - 0.034) / 2, (ty + relB.y) / 2, relT); rsp.scale.x = Math.max(0.004, x0 - 0.034 - tx - 0.009);
  }
  poseClutch(0); DR.bindClutch(poseClutch);
  ctx.setLevel('van');

  // ════════ FRENOS (detalle en brakes3d.js; vista Frenos) ════════
  const BR = buildBrakes(ctx, { ELv, E });

  // ════════ REFRIGERACIÓN: en cool3d.js (vista Refrigeración), después de la calefacción, con la que comparte el agua ════════
  // depósito del limpiaparabrisas: detrás del anterior, también por dentro de la torre (misma foto)
  const LAV = V(-0.275, 0.60, -0.34);
  A('deposito_limpia', rbox(0.21, 0.13, 0.115, 0.03), 'ceramic', { p: LAV.toArray(), op: 0.8 });
  A('deposito_limpia', cylY(0.03, 0.014, 18), 'ceramic', { p: [LAV.x + 0.03, LAV.y + 0.07, LAV.z - 0.012] });
  for (const x of [0.1395, 0.1300]) A('deposito_limpia', cylX(0.0085, 0.0040, 16), 'rubber', { p: [x, 0.7630, -0.5858] });                                // goma en el frente de la caja de los asientos
  A('deposito_limpia', cylY(0.016, 0.05, 12), 'dark', { p: [LAV.x - 0.075, LAV.y - 0.08, LAV.z - 0.01] });
  A('deposito_limpia', tube([[LAV.x - 0.075, LAV.y - 0.1, LAV.z - 0.01], [LAV.x - 0.105, LAV.y - 0.09, LAV.z + 0.02], [LAV.x - 0.115, LAV.y + 0.02, LAV.z + 0.02], [LAV.x - 0.07, 0.730, LAV.z - 0.02], [-0.18, 0.755, -0.44], [0.06, 0.762, -0.575], [0.30, 0.775, -0.590], [0.485, 0.900, -0.610], [0.560, 1.010, -0.605], [0.5725, 1.058, -0.562], [0.565, 1.088, -0.520], [0.556, 1.106, -0.460], [0.560, 1.116, -0.400], [0.569, 1.124, -0.330], [0.567, 1.134, -0.180], [0.561, 1.142, 0.0]], 0.003, false, 110), 'hose');
  const CAN = V(-0.206, 0.646, 0.404);   // cánister: tras la torre derecha, sobre el borde del paso de rueda (foto bajo el asiento del copiloto)

  // ════════ CALEFACCIÓN (detalle en heater3d.js; vista Calefacción) ════════
  const HT = buildHeater(ctx, { hOut: V(...HEATW.out), wpIn: V(...HEATW.ret) });
  out.fans.push(HT.fan);
  const CO = buildCooling(ctx, { eng, E, HT });

  // ════════ ALIMENTACIÓN (detalle en fuel3d.js; vista Alimentación) ════════
  const FU = buildFuel(ctx, { E, eng, CAN });
  // controlador del carburador: caja plana contra la lata de adelante, bajo el tablero, con el fleje perforado que la aprieta (55.24). El lugar es supuesto
  { const g = ctx.group('controlador', null, [0.6268, 0.785, 0.322], EXV.controlador), C = (geo, kind, p = [0, 0, 0]) => A('controlador', geo, kind, { parent: g, p, ex: null });
    { const F = y => BD.facePt(y, 0.352, -0.0014), a = F(0.7320).p, b = F(0.8380).p, m = F(0.7850), Y = b.clone().sub(a).normalize(), X = m.n.clone().addScaledVector(Y, -m.n.dot(Y)).normalize(), Z = X.clone().cross(Y);      // sigue la lata, que ahí va algo inclinada
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); g.position.copy(a).add(b).multiplyScalar(0.5).addScaledVector(X, -0.0156).addScaledVector(Z, -0.0300); }
    C(rbox(0.0290, 0.0840, 0.1120, 0.0045), 'dark'); C(rbox(0.0270, 0.0800, 0.0030, 0.001), 'plastic', [0, 0, -0.0556]); C(rbox(0.0180, 0.0120, 0.0560, 0.002), 'plastic', [0, -0.0455, 0]);
    const F = [[0.0166, 0.0600], [0.0166, 0.0450], [0.0140, 0.0432], [-0.0130, 0.0432], [-0.0152, 0.0410], [-0.0152, -0.0410], [-0.0130, -0.0432], [0.0140, -0.0432], [0.0166, -0.0450], [0.0166, -0.0600]], hole = (y, r = 0.0026) => [...Array(12)].map((_, k) => [y + r * Math.cos(k / 6 * Math.PI), r * Math.sin(k / 6 * Math.PI)]);
    C(flank(fold(F, -0.0014), 0.0230, 0.0370), 'zinc'); for (const y of [-0.0320, -0.0190, -0.0060, 0.0070, 0.0200, 0.0330]) C(cylX(0.0026, 0.0004, 12), 'dark', [-0.0168, y, 0.0300]); void hole;
    for (const y of [-0.0530, 0.0530]) { C(cylX(0.0052, 0.0036, 6), 'chrome', [0.0134, y, 0.0300]); C(cylX(0.0080, 0.0012, 18), 'steel', [0.0154, y, 0.0300]); } }

  // ════════ ELÉCTRICO ════════
  // batería: bajo el piso de carga, a mitad del furgón y un poco hacia el lado del conductor (dato del dueño), en un cajón que
  // cuelga del piso entre dos travesaños (catálogo); la que se vende para el modelo mide 238 × 129 × 225 mm
  const BAT = V(-1.206, 0.408, -0.145), BB = [0.238, 0.200, 0.129];   // bajo la tapa que se ve abierta en la foto del piso de carga
  A('bateria', rbox(...BB, 0.010), 'plastic', { p: BAT.toArray() });
  A('bateria', rbox(BB[0] + 0.004, 0.016, BB[2] + 0.004, 0.004), 'dark', { p: [BAT.x, BAT.y + 0.098, BAT.z] });
  A('bateria', cylY(0.010, 0.020, 14), 'red', { p: [BAT.x + 0.08, BAT.y + 0.115, BAT.z + 0.035] });
  A('bateria', cylY(0.009, 0.020, 14), 'dark', { p: [BAT.x - 0.08, BAT.y + 0.115, BAT.z + 0.035] });
  for (const [p, d] of [[[-1.0985, 0.5440, -0.0475], V(0.55, 0.05, 0.83)], [[-1.2490, 0.5440, -0.2425], V(0.35, -0.05, -0.93)]]) A('bateria', new THREE.TorusGeometry(0.0082, 0.0028, 8, 22), 'rubber', { p }).quaternion.setFromUnitVectors(V(0, 0, 1), d.normalize());   // gomas por donde salen sus cables
  // sujeción (lámina 95): una varilla enganchada en la pared del cajón que cruza sobre la batería y termina en un ojo, con su tornillo
  const YV = BAT.y + 0.1095;                                                                                            // altura de la varilla
  A('bateria', tube([[BAT.x, YV - 0.0255, BAT.z - 0.0850], [BAT.x, YV - 0.0205, BAT.z - 0.0790], [BAT.x, YV - 0.0015, BAT.z - 0.0720], [BAT.x, YV, BAT.z - 0.0600], [BAT.x, YV, BAT.z + 0.0560], [BAT.x, YV, BAT.z + 0.0670]], 0.003, false, 40), 'steel');
  A('bateria', new THREE.TorusGeometry(0.0062, 0.0030, 8, 20).rotateX(Math.PI / 2), 'steel', { p: [BAT.x, YV, BAT.z + 0.0755] }); A('bateria', cylY(0.0090, 0.0016, 20), 'steel', { p: [BAT.x, YV + 0.0038, BAT.z + 0.0755] });
  A('bateria', cylY(0.0055, 0.0044, 6), 'chrome', { p: [BAT.x, YV + 0.0068, BAT.z + 0.0755] }); A('bateria', cylY(0.0030, 0.0200, 10), 'steel', { p: [BAT.x, YV - 0.0055, BAT.z + 0.0755] }); A('interior', rbox(0.0280, 0.0020, 0.0280, 0.0008), 'floorp', { p: [BAT.x, YV - 0.0042, BAT.z + 0.0800], body: 'int' });
  const COIL = [-0.7873, 0.3960, 0.2050], st = ELv(E.pts.startB), BATP = [[BAT.x + 0.08, BAT.y + 0.124, BAT.z + 0.035], [-1.1160, 0.5375, -0.0800], [-1.1070, 0.5420, -0.0600], [-1.0960, 0.5440, -0.0440], [-1.0750, 0.5465, -0.0400], [-1.0300, 0.5470, -0.0420], [-0.9850, 0.5460, -0.0500], [-0.9550, 0.5390, -0.0660], [-0.9000, 0.5290, -0.1000], [-0.859, 0.5250, -0.122], [-0.780, 0.5270, -0.132], [st.x - 0.027, st.y + 0.002, st.z - 0.012], st.toArray()];   // cable positivo al motor de partida: sale del cajón por el costado, sobre el travesaño 4 y bajo el 3
  A('bateria', tube(BATP, 0.006, false, 70), 'red');
  A('bateria', tube([[BAT.x - 0.08, BAT.y + 0.124, BAT.z + 0.035], [-1.2800, 0.5390, -0.1900], [-1.2620, 0.5435, -0.2250], [-1.2490, 0.5440, -0.2425], [-1.2360, 0.5420, -0.2620], [-1.2200, 0.5380, -0.3100], [-1.2080, 0.5310, -0.3600], [BAT.x + 0.01, railAt(BAT.x).yt + 0.0055, -(railAt(BAT.x).zi - 0.006)]], 0.005, false, 60), 'dark');                             // masa al larguero
  // bobina: medidas del corte del manual (hoja 8-2); abrazadera de dos orejas (42.12) apernada a una plancha que cuelga del travesaño 3. El lugar es supuesto
  { const g = ctx.group('bobina', null, COIL, EXV.bobina), C = (geo, kind, p = [0, 0, 0], o = {}) => A('bobina', geo, kind, { parent: g, p, ex: null, ...o }), R = 0.0270, r1 = R + 0.0003, arc = Array.from({ length: 25 }, (_, k) => { const a = (40 + 280 * k / 24) * Math.PI / 180; return [r1 * Math.cos(a), r1 * Math.sin(a)]; }), xe = 0.0276;
    C(lathe([[0, 0], [0.0240, 0], [0.0262, 0.0010], [R, 0.0030], [R, 0.0680], [0.0282, 0.0692], [0.0314, 0.0692], [0.0318, 0.0700], [0.0318, 0.0744], [0.0312, 0.0756], [0.0282, 0.0758], [0.0260, 0.0762]], 44).rotateZ(Math.PI / 2), 'steel');
    C(lathe([[0.0278, 0.0757], [0.0262, 0.0772], [0.0170, 0.0790], [0.0118, 0.0835], [0.0098, 0.0900], [0.0080, 0.1068], [0.0072, 0.1078], [0.0046, 0.1078], [0.0046, 0.0800]], 36).rotateZ(Math.PI / 2), 'dark');
    for (const s of [1, -1]) { C(cylY(0.0066, 0.0075, 6), 'dark', [0, 0.0795, s * 0.0205]); C(cylY(0.0024, 0.0135, 12), 'brass', [0, 0.0885, s * 0.0205]); C(cylY(0.0044, 0.0032, 6), 'zinc', [0, 0.0850, s * 0.0205]); }
    C(plate(fold([[xe, 0.0440], [xe, 0.0240], ...arc, [xe, -0.0240], [xe, -0.0440]], -0.0014), 0.0210, 0.0480), 'zinc'); for (const s of [1, -1]) { C(cylX(0.0052, 0.0042, 6), 'chrome', [xe - 0.0036, 0.0345, s * 0.0345]); C(cylX(0.0076, 0.0012, 18), 'steel', [xe - 0.0010, 0.0345, s * 0.0345]); }
    C(flank(fillet([[-0.0470, 0.0130], [0.0470, 0.0130], [0.0470, 0.0560], [0.0300, 0.0760], [0.0300, 0.1590], [-0.0300, 0.1590], [-0.0300, 0.0760], [-0.0470, 0.0560]], 0.007), 0, 0.0022).rotateY(Math.PI / 2), 'zinc', [xe + 0.0003, 0, 0]); for (const s of [1, -1]) C(cylX(0.0056, 0.0044, 6), 'chrome', [xe - 0.0020, 0.1515, s * 0.0180]);
    C(tube([[0, 0.0905, 0.0205], [-0.0090, 0.0935, 0.0250], [-0.0220, 0.0850, 0.0290], [-0.0290, 0.0600, 0.0280], [-0.0305, 0.0300, 0.0240], [-0.0300, 0.0080, 0.0200]], 0.0017, false, 40), 'wire'); C(rbox(0.0110, 0.0200, 0.0150, 0.002), 'plastic', [-0.0300, 0.0000, 0.0190]); }
  const dc = ELv(E.pts.distCenter), dAx = E.pts.distAxis.clone().applyQuaternion(eng.quaternion), dc1 = dc.clone().addScaledVector(dAx, 0.030);
  A('bobina', tube([[COIL[0], COIL[1] + 0.0960, COIL[2]], [COIL[0], COIL[1] + 0.1100, COIL[2]], [COIL[0] + 0.0040, COIL[1] + 0.1150, COIL[2] - 0.0120], [-0.7640, 0.5085, 0.1760], [-0.7360, 0.5090, 0.1580], [-0.7000, 0.5190, 0.1310], [-0.6650, 0.5310, 0.1110], [-0.625, 0.5430, 0.088], [dc1.x - 0.014, dc1.y - 0.002, dc1.z + 0.011], dc.toArray(), dc.clone().addScaledVector(dAx, -0.008).toArray()], 0.0042, false, 60), 'lead');
  // chapa, fusibles, radio, parlantes, antena, arneses, tablero y ampolletas (vista Eléctrico)
  const ELC = buildElectric(ctx, { eng, E, BD, BAT, BATP, COIL });

  // ════════ ESCAPE: todo por la izquierda del cardán (fotos del manual y catálogo de repuestos) ════════
  buildExhaust(ctx, A, E);                                                                  // tubo, brida, catalizador, silenciador, gomas y protectores de calor: en exhaust3d.js

  // ════════ SENSORES DEL CHASIS Y CABLEADO (esquemático) ════════
  // cable del velocímetro (mecánico): caja → tablero. Con el interruptor de retroceso, también se ve en la vista Transmisión
  ctx.setLevel('tra');
  { const s0 = V(...PARTS.s_veloc.sensor.at.w), d = V(0, 0.51, -0.86);                              // sale por la izquierda, hacia arriba (hoja 13-1-35)
    A('s_veloc', cylY(0.0125, 0.034, 18), 'alu', { p: s0.clone().addScaledVector(d, -0.020).toArray() }).quaternion.setFromUnitVectors(V(0, 1, 0), d); A('s_veloc', cylY(0.0090, 0.014, 8), 'brass', { p: s0.clone().addScaledVector(d, 0.004).toArray() }).quaternion.setFromUnitVectors(V(0, 1, 0), d);
    A('s_veloc', tube([s0.toArray(), s0.clone().addScaledVector(d, 0.030).toArray(), [-0.966, 0.411, -0.178], [-0.878, 0.405, -0.292], [-0.745, 0.390, -0.366], [-0.570, 0.379, -0.385], [-0.423, 0.370, -0.370], [-0.269, 0.360, -0.325], [-0.062, 0.360, -0.276], [0.008, 0.356, -0.263], [0.074, 0.364, -0.236], [0.140, 0.369, -0.208], [0.205, 0.368, -0.177], [0.275, 0.358, -0.171], [0.336, 0.351, -0.205], [0.388, 0.380, -0.244], [0.432, 0.403, -0.246], [0.470, 0.415, -0.250], [0.512, 0.419, -0.267], [0.545, 0.422, -0.286], [0.566, 0.436, -0.297], [0.571, 0.470, -0.300], [0.588, 0.560, -0.301], [0.592, 0.661, -0.300], [0.590, 0.731, -0.283], [0.583, 0.800, -0.267], [0.566, 0.867, -0.268], [0.540, 0.930, -0.270], [0.523, 0.985, -0.263], [0.517, 1.036, -0.264], [0.503, 1.070, -0.286], [0.484, 1.083, -0.318], [0.463, 1.084, -0.331]], 0.0045, false, 150), 'dark', { ex: null }); }
  A('s_veloc', cylX(0.0082, 0.0090, 18), 'rubber', { p: [0.4890, 0.4170, -0.2577], ex: null }); A('s_veloc', cylX(0.0085, 0.0100, 6), 'brass', { p: [0.4660, 1.0840, -0.3305], ex: null });   // goma en el travesaño delantero, y su tuerca en el tablero
  { const r0 = V(...PARTS.s_retro.sensor.at.w), q = (r, h, z, k, n) => A('s_retro', cylZ(r, h, n), k, { p: [r0.x, r0.y, r0.z + z] });   // interruptor de retroceso, atornillado al costado derecho de la caja
    q(0.0070, 0.012, -0.030, 'brass', 14); q(0.0122, 0.008, -0.021, 'brass', 6); q(0.0092, 0.016, -0.009, 'dark', 16); q(0.0030, 0.008, 0.002, 'steel', 8); }
  ctx.setLevel('van');
  // mazo esquemático: sólo visible al elegir "Sensores" o un sensor. Sigue a los arneses: por encima del motor y detrás del radiador, y
  // hacia atrás por el lado del conductor; recorridos supuestos, tendidos sin atravesar piezas
  const side = z => sideRun(z, 0.0165).reverse();                    // por el costado de la cabina, de atrás hacia adelante
  const wire = (id, pts) => { const at = PARTS[id].sensor.at; A(id, tube([at.w || EL(...at.eng).toArray(), ...pts], 0.0035, false, 110), 'sensor', { wire: true, pick: false, ex: null }); };
  wire('s_temp', [[-0.296, 0.669, -0.041], [-0.262, 0.717, -0.069], [-0.169, 0.745, -0.131], [-0.164, 0.744, -0.200], [-0.146, 0.744, -0.267], [-0.124, 0.744, -0.332], [-0.083, 0.744, -0.388], [-0.036, 0.740, -0.438], [0.010, 0.726, -0.488], [0.057, 0.709, -0.535], ...side(-0.5825), [0.594, 0.722, -0.5670], [0.566, 0.752, -0.5450], [0.545, 0.800, -0.535], [0.532, 0.900, -0.520], [0.522, 0.985, -0.500], [0.503, 1.050, -0.450], [0.486, 1.066, -0.390], [0.476, 1.068, -0.350], [0.463, 1.062, -0.300]]);
  wire('s_aceite', [[-0.231, 0.325, -0.157], [-0.220, 0.336, -0.216], [-0.196, 0.392, -0.249], [-0.185, 0.450, -0.285], [-0.175, 0.560, -0.320], [-0.150, 0.680, -0.335], [-0.110, 0.734, -0.348], [-0.083, 0.735, -0.388], [-0.036, 0.731, -0.438], [0.010, 0.717, -0.488], [0.057, 0.700, -0.532], ...side(-0.5745), [0.594, 0.722, -0.5595], [0.566, 0.752, -0.5375], [0.545, 0.800, -0.535], [0.532, 0.900, -0.520], [0.522, 0.985, -0.500], [0.503, 1.050, -0.450], [0.486, 1.066, -0.390], [0.476, 1.068, -0.350], [0.463, 1.062, -0.300]]);
  wire('s_bencina', [[-1.480, 0.480, 0.170], [-1.452, 0.489, 0.110], [-1.447, 0.490, 0.050], [-1.447, 0.490, -0.050], [-1.447, 0.488, -0.150], [-1.446, 0.485, -0.250], [-1.440, 0.484, -0.340], [-1.420, 0.482, -0.378], [-1.380, 0.480, -0.3865], ...trunkRun(0.0220).slice(8, 15).reverse(), [-0.816, 0.486, -0.440], [-0.768, 0.503, -0.485], [-0.724, 0.519, -0.522], [-0.680, 0.530, -0.548], [-0.630, 0.547, -0.576], [-0.590, 0.575, -0.590], [-0.545, 0.608, -0.598], [-0.470, 0.645, -0.610], [-0.400, 0.682, -0.604], [-0.345, 0.700, -0.594], [0.017, 0.700, -0.592], [0.066, 0.697, -0.568], ...side(-0.5665), [0.594, 0.722, -0.5520], [0.566, 0.752, -0.5300], [0.545, 0.800, -0.535], [0.532, 0.900, -0.520], [0.522, 0.985, -0.500], [0.503, 1.050, -0.450], [0.486, 1.066, -0.390], [0.476, 1.068, -0.350], [0.463, 1.062, -0.300]]);
  wire('s_termo', [[-0.292, 0.697, 0.014], [-0.241, 0.739, 0.083], [-0.096, 0.765, 0.160], [0.018, 0.764, 0.225], [0.062, 0.741, 0.271], [0.096, 0.723, 0.327], [0.116, 0.721, 0.392], [0.118, 0.720, 0.460], [0.113, 0.704, 0.530], ...side(0.5825), [0.592, 0.722, 0.586], [0.604, 0.715, 0.540], [0.616, 0.712, 0.450], [0.625, 0.716, 0.360], [0.6268, 0.7380, 0.335]]);
  wire('sonda', [[-0.5380, 0.4130, -0.2760], [-0.5330, 0.4240, -0.2880], [-0.5100, 0.4270, -0.3120], [-0.4600, 0.4300, -0.3350], [-0.379, 0.532, -0.334], [-0.304, 0.647, -0.303], [-0.183, 0.719, -0.225], [-0.106, 0.734, -0.195], [-0.018, 0.776, -0.155], [0.051, 0.756, -0.072], [0.067, 0.754, 0.061], [0.100, 0.718, 0.105], [0.120, 0.695, 0.164], [0.121, 0.689, 0.233], [0.121, 0.686, 0.302], [0.121, 0.686, 0.371], [0.120, 0.682, 0.440], [0.112, 0.680, 0.520], ...side(0.5745), [0.592, 0.722, 0.582], [0.602, 0.706, 0.540], [0.613, 0.703, 0.450], [0.623, 0.707, 0.330], [0.6268, 0.7380, 0.309]]);
  const LAMP = s => [[-2.4120, 0.8000, s * 0.6200], [-2.4140, 0.8450, s * 0.6160]];
  wire('s_freno', [[0.4070, 0.8080, -0.4200], [0.4200, 0.7850, -0.4600], [0.4550, 0.7600, -0.5050], [0.5050, 0.7450, -0.5350], [0.566, 0.746, -0.5570], [0.594, 0.722, -0.5745], ...side(-0.5905).reverse(), [0.060, 0.7165, -0.594], [0.040, 0.7170, -0.606], [0.017, 0.7135, -0.6160], [-0.300, 0.7130, -0.6165], ...trunkRun(0.0112).slice(1), ...tailRun(-1, -0.0090), ...LAMP(-1)]);
  A('s_freno', tube([trunkRun(0.0112)[TRUNK.length - 1], ...tailRun(1, -0.0090), ...LAMP(1)], 0.0035), 'sensor', { wire: true, pick: false, ex: null });
  wire('s_retro', [[-0.908, 0.411, 0.176], [-0.922, 0.451, 0.184], [-0.931, 0.496, 0.144], [-0.934, 0.525, 0.056], [-0.934, 0.526, -0.059], [-0.935, 0.498, -0.175], [-0.942, 0.476, -0.284], [-0.970, 0.476, -0.345], ...trunkRun(0.0205).slice(11), ...tailRun(1, -0.0180), ...LAMP(1).map(([x, y, z]) => [x, y - 0.0450, z])]);

  // orientación en el piso
  out.ground = groundMarks(ctx);
  { // sombra de contacto suave bajo el furgón
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
    const gr = x.createRadialGradient(128, 64, 8, 128, 64, 124); gr.addColorStop(0, 'rgba(0,0,0,0.62)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.38)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 256, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 2.05), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(-0.88, 0.003, 0); m.renderOrder = 1; m.userData.shadow = 1; out.ground.add(m);
    for (const [x0, z0] of [[0, 0.605], [0, -0.605], [-WB, 0.6], [-WB, -0.6]]) {   // bajo cada neumático
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.26), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.9 }));
      w.rotation.x = -Math.PI / 2; w.position.set(x0, 0.004, z0); w.renderOrder = 1; w.userData.shadow = 0.9; out.ground.add(w);
    }
  }
  root.add(out.ground);
  const SUS = buildSuspension(ctx, { wheels: out.wheels, BR, DR, ground: out.ground });
  buildMounts(ctx);                                        // cuna del motor y soportes de goma
  ctx.setLevel('van');

  function update(theta, adv) {
    E.update(theta, adv);
    out.fans.forEach(f => { f.rotation.z = theta * 0.8; });
    if (!DR.active) DR.kin(theta, setWheels);
  }
  // líneas de la carrocería: contorno (rayos X) y juntas de puertas (sólida)
  function setLines(mode, focusBody) {
    const solid = mode === 'solid', hidden = mode === 'hidden';
    BD.outline.visible = !hidden && !solid; BD.outline.material.opacity = focusBody ? 0.75 : 0.42;
    BD.seams.visible = !hidden; BD.seams.material.color.set(solid ? '#5c6468' : '#2f6f7b'); BD.seams.material.opacity = solid ? 0.7 : (focusBody ? 0.6 : 0.4);
  }
  // al elegir un pedal en el modelo, se pisa solo y muestra qué mueve (ciclo: pisar, sostener, soltar, pausa)
  const cyc = t => { const u = t % 3.2; return u < 0.8 ? u / 0.8 : u < 1.5 ? 1 : u < 2.3 ? 1 - (u - 1.5) / 0.8 : 0; };
  const ease = k => k * k * (3 - 2 * k);
  const demos = [
    { ids: ['pedal_embrague', 'embrague', 'emb_collarin', 'emb_disco'], k: 0, t: 0, pose: poseClutch, skip: m => m === 'tra' },
    { ids: ['pedal_freno', 's_freno'], k: 0, t: 0, pose: k => BR.demoPedal(k), skip: m => m === 'brk' },
    { ids: ['pedal_acel'], k: 0, t: 0, pose: k => FU.demo('pedal', k), skip: m => m === 'ali' },
    { ids: ['ahogador'], k: 0, t: 0, pose: k => FU.demo('choke', k), skip: m => m === 'ali' },
  ];
  function tick(dt, sel, mode) {
    let active = false;
    for (const d of demos) {
      if (d.skip && d.skip(mode)) { d.t = 0; d.k = 0; continue; }
      if (d.ids.includes(sel)) { d.t += dt; d.k = ease(cyc(d.t)); d.pose(d.k); active = true; }
      else if (d.k > 0 || d.t > 0) { d.t = 0; d.k = Math.max(0, d.k - dt * 3); d.pose(d.k); active = d.k > 0; }
    }
    return active;
  }
  // ruedas con sus discos y tambores; adelante y atrás por separado (una rueda bloqueada no gira)
  function setWheels(aF, aR, aRL = aR) { out.wheels.forEach((w, i) => { w.rotation.z = i < 2 ? aF : i === 2 ? aR : aRL; }); BR.spinRotors(aF, aR, aRL); DR.spinAxles(aR, aRL); }   // traseras por separado: derecha, izquierda
  return { update, tick, demos, eng, engine: E, setLines, ground: out.ground, brakes: BR, heater: HT, fuel: FU, drive: DR, cool: CO, elec: ELC, sus: SUS, setWheels, body: BD };
}

// Flecha "adelante" y lados (conductor a la izquierda) dibujados en el piso
function groundMarks(ctx) {
  const g = new THREE.Group();
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const paint = () => { x.clearRect(0, 0, w, h); draw(x); t.needsUpdate = true; }; paint(); document.fonts && document.fonts.ready.then(paint); return t; };
  const plane = (t, w, h, p, rz = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.9 })); m.rotation.x = -Math.PI / 2; m.rotation.z = rz; m.position.set(...p); m.renderOrder = 2; g.add(m); return m; };
  const font = (px, wt = 600) => `${wt} ${px}px "Archivo", system-ui, sans-serif`;
  // flecha hacia +x; el texto se lee desde el lado del conductor (vista 3/4 por defecto)
  const arrow = tex(512, 160, x => {
    x.fillStyle = 'rgba(255,181,46,0.9)'; x.beginPath(); x.moveTo(12, 80); x.lineTo(92, 20); x.lineTo(92, 56); x.lineTo(240, 56); x.lineTo(240, 104); x.lineTo(92, 104); x.lineTo(92, 140); x.closePath(); x.fill();
    x.fillStyle = '#dfe4ee'; x.font = font(52, 700); x.textBaseline = 'middle'; x.fillText('Adelante', 252, 84);
  });
  const ar = plane(arrow, 1.0, 0.31, [1.3, 0.004, 0], Math.PI); ar.userData.noBox = true;
  const side = (txt, sub) => tex(1024, 128, x => {
    x.fillStyle = '#dfe4ee'; x.font = font(60, 700); x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(txt, 512, sub ? 46 : 64);
    if (sub) { x.fillStyle = '#9aa6be'; x.font = font(40, 500); x.fillText(sub, 512, 102); }
  });
  plane(side('Lado izquierdo', 'conductor, con el volante'), 1.7, 0.22, [-0.6, 0.004, -1.0], Math.PI);
  plane(side('Lado derecho', 'acompañante'), 1.7, 0.22, [-0.6, 0.004, 1.0], 0);
  g.traverse(o => { o.userData.noBox = true; });
  return g;
}
