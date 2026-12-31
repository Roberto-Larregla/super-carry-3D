// Furgón SK410 (Chile): volante a la izquierda (−z), furgón ciego (sin vidrios en los costados de carga; portalón con vidrio).
// Un solo modelo: el motor F10A completo va montado bajo los asientos.
import * as THREE from 'three';
import { WB, TF, TR, RW, TILT, PITCH, ENG, COLUMN, sideRun, SIDE_GROM, boxRun, TRUNK, trunkRun, tailRun } from './geom.js';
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
import { railAt, TOP, plate, across, flank, fold, loft, outward, smooth, vaultY } from './frame3d.js';
import { lathe } from './engine3d.js';
import { DECK, fillet } from './shift3d.js';
import { boxFront, buildConsole, buildSeatBox, deckCap } from './seatbox3d.js';
import { buildFloor, STEP } from './floor3d.js';
import { buildMounts, LEG } from './mounts3d.js';
import { buildSpare } from './spare3d.js';
import { FRAME, SLIDE_D, buildInner, inset, onSideIn, roll, sheet } from './inner3d.js';
import { buildDoors } from './doors3d.js';
import { buildCabin } from './cabin3d.js';
import { buildExhaust } from './exhaust3d.js';
import { buildDash, onFace, FACE } from './dash3d.js';
import { columnCover, jointCover } from './steer3d.js';

const EXV = {
  carroceria: [0, 1.25, 0], asientos: [0, 0.9, 0], interior: [0, 0.55, 0], radiador: [0.32, 0.05, 0], deposito: [0.32, 0.15, 0.12], calefactor: [0.35, 0.35, 0],
  controlador: [0.3, 0.45, 0.1], bateria: [0, -0.2, -0.3], bobina: [0, 0.3, 0.2], tablero: [0.3, 0.35, 0], panel: [0.1, 0.5, 0],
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
  buildSeatBox(ctx, I);                                                                     // plataforma y frente de la caja de los asientos: en seatbox3d.js
  for (const [geo, kind, p, o] of deckCap(ctx)) I(geo, kind, p, o || {});
  buildConsole(ctx, I);
  const round = (x, z, r, n = 18) => Array.from({ length: n }, (_, k) => [x + r * Math.cos(k / n * 2 * Math.PI), z + r * Math.sin(k / n * 2 * Math.PI)]);   // agujero por donde baja el eje de la dirección
  // pasadas del piso, con su goma: agua de la calefacción (2; sus gomas van con los tubos), piola del embrague, piola del ahogador, cañerías de freno, velocímetro y vacío
  const FHOLE = [[0.5725, 0.0775, 0.0117], [0.5725, 0.0095, 0.0117], [0.5960, -0.4960, 0.0110], [0.5920, -0.5250, 0.0085], [0.6000, -0.0392, 0.0112], [0.571, -0.3000, 0.0105], [0.566, -0.3500, 0.0112]], SH = [0.4440, -0.2890];
  for (const [x, z, r] of FHOLE.slice(2)) I(new THREE.TorusGeometry(r, 0.0032, 8, 24).rotateX(Math.PI / 2), 'rubber', [x, 0.4604, z]);
  I(plate(mirror([[0.61, 0.63], [0.280, 0.63], [0.290, 0.398], [0.122, 0.398]]), TOP + 0.0002, 0.458, [round(...SH, 0.0435, 30), ...FHOLE.map(h => round(...h))]), 'floorp', [0, 0, 0]);         // piso de la cabina: se angosta entre las ruedas
  for (const s of [1, -1]) {
    I(plate([[0.532, 0.08], [0.532, 0.548], [0.374, 0.548], [0.374, 0.360], [0.142, 0.360], [0.142, 0.08]].map(([x, z]) => [x, s * z]), 0.458, 0.465, s < 0 ? [round(...SH, 0.0495, 30)] : []), 'mat', [0, 0, 0]);   // pisos de goma
    I(flank([[0.114, TOP + 0.0002], [0.114, 0.640], [0.136, 0.628], [0.156, 0.6135], [0.216, 0.588], [0.260, 0.549], [0.291, 0.500], [0.312, TOP + 0.0002]], s * 0.392, s * 0.398), 'floorp', [0, 0, 0]);   // costado del paso de rueda, hacia los pies
  }
  { const s = -1; I(rbox(0.0090, 0.0350, 0.0480, 0.0044), 'rubber', [SIDE_GROM[0] - 0.0010, SIDE_GROM[1], s * SIDE_GROM[2]]); }    // goma por donde entra el mazo de cables a la caja de los asientos
  buildDash(ctx, EXV.panel);                                                                 // tablero, marco de los relojes, rejillas de aire y encendedor: en dash3d.js
  columnCover(ctx, [-0.05, 0.25, 0]);                                                      // cubierta de la columna: en steer3d.js

  // (bastidor, suspensión y dirección: en sus3d.js, vista Suspensión)

  // ════════ RUEDAS ════════
  for (const [x, z, s] of [[0, TF / 2, 1], [0, -TF / 2, -1], [-WB, TR / 2, 1], [-WB, -TR / 2, -1]]) {
    const w = group('ruedas', root, [x, RW, z], [0, 0, s * 0.5]);
    out.wheels.push(buildWheel(ctx, w, s));
  }

  buildSpare(ctx, EXV.rueda_repuesto);                                                      // la de repuesto, bajo la cola del piso: en spare3d.js

  // (los pedales van más abajo: el de freno en brakes3d.js, el de embrague tras montar el motor y el acelerador en fuel3d.js)

  // ════════ MOTOR F10A COMPLETO (el mismo de la vista Motor) ════════
  const eng = new THREE.Group(); eng.position.set(...ENG); eng.rotation.set(TILT, 0, PITCH, 'ZYX'); root.add(eng); eng.updateMatrixWorld(true);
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
  // La funda termina en la pata del soporte derecho del motor: ahí van la regulación y un fuelle de goma, y de ahí sigue el alma sola (fotos de este furgón).
  // El eje de la horquilla cruza la campana 52 mm sobre el eje de entrada y sale por el lado del copiloto; su palanca de 141 mm
  // cuelga abriéndose hacia afuera y la piola la tira hacia adelante (hojas 11-3 y 13-1-35, marco de la caja, que va derecha). Con el
  // volante a la izquierda la piola tiene que cruzar de un lado al otro: el recorrido es supuesto (el manual dibuja el de volante a
  // la derecha, por dentro del larguero derecho, sobre el marco de la suspensión y bajo el radiador).
  const relS = [RELEASE.x, RELEASE.y, RELEASE.z], relL = RELEASE.len, relT = RELEASE.tip;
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
  // punta de la palanca y dirección del alma entre ella y la pata
  const relP = V(...LEG), tip0 = GB.localToWorld(V(relS[0], relS[1] - relL, relT)), pull = relP.clone().sub(tip0).normalize(), onP = d => relP.clone().addScaledVector(pull, d);
  { A('pedal_embrague', tube([[REG[0], REG[1] - 0.0260, REG[2]], [REG[0] + 0.0020, 0.6180, REG[2] - 0.0020], [0.6180, 0.5860, -0.4800], [0.6270, 0.5500, -0.4900], [0.6140, 0.5000, -0.4955], [0.5975, 0.4683, -0.4962], [0.5945, 0.4450, -0.4940], [0.5860, 0.4140, -0.4870], [0.5550, 0.3970, -0.4700], [0.5095, 0.3920, -0.4400], [0.4593, 0.3800, -0.3988], [0.4132, 0.3720, -0.3378], [0.3860, 0.3658, -0.2698], [0.3535, 0.3635, -0.2048], [0.3070, 0.3740, -0.1483], [0.2594, 0.3914, -0.0949], [0.2433, 0.3943, -0.0717], [0.2275, 0.3957, -0.0481], [0.2115, 0.3959, -0.0247], [0.1950, 0.3950, -0.0016], [0.1776, 0.3928, 0.0208], [0.1594, 0.3893, 0.0423], [0.1401, 0.3845, 0.0626], [0.1198, 0.3786, 0.0816], [0.0986, 0.3718, 0.0993], [0.0767, 0.3642, 0.1157], [0.0472, 0.3537, 0.1365], [0.0137, 0.3481, 0.1511], [-0.0269, 0.3480, 0.1527], [-0.0617, 0.3480, 0.1683], [-0.0911, 0.3481, 0.1971], [-0.1200, 0.3524, 0.2237], [-0.1500, 0.3550, 0.2480], [-0.2050, 0.3600, 0.2570], onP(0.0560), onP(0.0400)], 0.0050, false, 190), 'rubber');
    A('pedal_embrague', cylY(0.0110, 0.0080, 18), 'rubber', { p: [0.5960, 0.4565, -0.4960] }); }                                    // pasa-piso
  // en la campana: soporte de la funda, alma, palanca de desembrague y eje de la horquilla
  const CE = (geo, kind, o = {}) => add('pedal_embrague', geo, kind, { parent: GB, ex: null, ...o });
  // punta de la funda, sobre la pata: por delante el casquillo con su tuerca y su oreja; por detrás, el tornillo de regulación y el fuelle
  { const q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), pull), on = (geo, kind, d) => { const m = A('pedal_embrague', geo, kind, { p: onP(d).toArray() }); m.quaternion.copy(q); return m; };
    on(lathe([[0.0010, 0.0440], [0.0060, 0.0440], [0.0060, 0.0140], [0.0010, 0.0140]], 20), 'plated', 0); on(cylX(0.0088, 0.0100, 6), 'plated', 0.0082); on(cylX(0.0108, 0.0030, 20), 'plated', 0.0036); on(rbox(0.0034, 0.0090, 0.0190, 0.0016).translate(0, -0.0020, 0.0085), 'plated', 0.0036);
    on(cylX(0.0052, 0.0300, 16), 'plated', -0.0130); on(cylX(0.0088, 0.0060, 6), 'plated', -0.0068);
    on(lathe([[0.0056, -0.0180], [0.0084, -0.0180], [0.0088, -0.0240], [0.0100, -0.0275], [0.0128, -0.0310], [0.0092, -0.0360], [0.0128, -0.0410], [0.0092, -0.0460], [0.0124, -0.0510], [0.0088, -0.0560], [0.0112, -0.0605], [0.0072, -0.0660], [0.0060, -0.0760], [0.0024, -0.0760]], 28), 'rubber', 0); }
  CE(cylZ(0.0085, 0.026, 14), 'machined', { p: [relS[0], relS[1], relS[2] + 0.004] });                                              // punta del eje de la horquilla
  const rel = new THREE.Group(); rel.position.set(...relS); GB.add(rel);
  { const dz = relT - relS[2], rl = (geo, kind, o = {}) => add('pedal_embrague', geo, kind, { parent: rel, ...o });                    // palanca: baja 141 mm y se abre 67 hacia afuera
    rl(rbox(0.026, 0.030, 0.018, 0.004), 'steel', { p: [0, 0.002, 0.004] }); rl(cylX(0.0045, 0.040, 6), 'chrome', { p: [0, 0.012, 0.010] });   // abrazadera con su perno
    const arm = (y0, z0, y1, z1, w) => { const len = Math.hypot(y1 - y0, z1 - z0), m = rl(rbox(w, len, 0.0075, 0.003), 'steel', { p: [0, (y0 + y1) / 2, (z0 + z1) / 2] }); m.rotation.x = Math.atan2(z1 - z0, y1 - y0); };
    arm(-0.006, 0.006, -0.070, 0.030, 0.022); arm(-0.066, 0.028, -0.118, dz - 0.004, 0.019); arm(-0.112, dz, -relL - 0.012, dz, 0.018);
    rl(cylZ(0.0070, 0.014, 14), 'machined', { p: [0, -relL, dz] }); }
  const rwire = add('pedal_embrague', cylX(0.0016, 1, 6), 'machined', { parent: GB, ex: null }); rwire.userData.dyn = true;
  const rnut = add('pedal_embrague', cylX(0.0058, 0.010, 6), 'brass', { parent: GB, ex: null }); rnut.userData.dyn = true;             // tuerca de la punta de la piola
  const rsp = add('pedal_embrague', ctx.helix(0.0068, 1, 6, 0.0010).rotateZ(Math.PI / 2), 'steel', { parent: GB, ex: null }); rsp.userData.dyn = true;   // resorte de la punta, contra la palanca (17.9)
  const rfer = add('pedal_embrague', cylX(0.0042, 0.0160, 14), 'machined', { parent: GB, ex: null }); rfer.userData.dyn = true;                               // casquillo del alma, donde apoya el resorte
  GB.updateMatrixWorld(true); const relP0 = GB.worldToLocal(relP.clone());
  function poseClutch(k) {
    const a = PSW * k, c = Math.cos(a), sn = Math.sin(a);
    cpedal.rotation.z = a;
    const px = JP[0] * c - JP[1] * sn, py = JP[0] * sn + JP[1] * c;
    const dx = px - BRK[0], dy = py - BRK[1], l = Math.hypot(dx, dy), t = Math.atan2(-dx, dy);          // la unión y el alma, alineadas entre el gancho y la regulación
    cjoint.position.set(px, py, JZ); cjoint.rotation.z = t;
    cwire.position.set(BRK[0] + dx / 2, BRK[1] + dy / 2, JZ); cwire.scale.y = l; cwire.rotation.z = t;
    rel.rotation.z = DR.clutchPose(k);                                                    // mismo eje que la horquilla: el giro lo fija el recorrido del collarín
    const t0 = V(relS[0] + Math.sin(rel.rotation.z) * relL, relS[1] - Math.cos(rel.rotation.z) * relL, relT), d = relP0.clone().sub(t0), w = d.length(); d.divideScalar(w); const q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), d);
    for (const [m, u, s] of [[rwire, (w - 0.060) / 2 - 0.011, w - 0.060 + 0.022], [rnut, -0.0130, 1], [rsp, 0.0220, 0.0240], [rfer, 0.0420, 1]]) { m.position.copy(t0).addScaledVector(d, u); m.quaternion.copy(q); m.scale.x = s; }
  }
  poseClutch(0); DR.bindClutch(poseClutch);
  ctx.setLevel('van');

  // ════════ FRENOS (detalle en brakes3d.js; vista Frenos) ════════
  const BR = buildBrakes(ctx, { ELv, E });

  // ════════ REFRIGERACIÓN: en cool3d.js (vista Refrigeración), después de la calefacción, con la que comparte el agua ════════
  // depósito del limpiaparabrisas: detrás del anterior, también por dentro de la torre (misma foto)
  // alargado, atravesado hacia atrás y afuera, con tapa negra y su tirita; la bomba, abajo por atrás (forma y lugar: fotos de un furgón gemelo, ±1 cm)
  { const L = fillet([[-0.2070, -0.3930], [-0.2480, -0.3500], [-0.2720, -0.3560], [-0.3600, -0.4720], [-0.3600, -0.4920], [-0.3380, -0.5110], [-0.2780, -0.5110], [-0.2320, -0.4620]], [0.016, 0.016, 0.018, 0.014, 0.014, 0.016, 0.018, 0.030], 6), at = (d, y) => inset(L, d).map(([x, z]) => [x, y(x, z), z]), yT = (x, z) => 0.6560 + (z + 0.42) * 0.045, yB = (y, h) => (x, z) => Math.max(y, Math.min(yT(x, z) - 0.0180, vaultY(-1, x, -z + 0.0070) + h));      // yB: el fondo, que por fuera descansa en la lata del paso de rueda
    A('deposito_limpia', smooth(outward(loft([at(0.0140, yB(0.5480, 0.0090)), at(0.0040, yB(0.5510, 0.0110)), at(0, yB(0.5600, 0.0160)), at(0, (x, z) => yT(x, z) - 0.0140), at(0.0030, (x, z) => yT(x, z) - 0.0050), at(0.0110, (x, z) => yT(x, z) - 0.0004), at(0.0200, (x, z) => yT(x, z))])), 0.8), 'ceramic', { op: 0.8, double: true });
    const c = [-0.2580, yT(0, -0.425), -0.4250]; A('deposito_limpia', cylY(0.0175, 0.0060, 24), 'ceramic', { p: [c[0], c[1] + 0.0020, c[2]] }); A('deposito_limpia', cylY(0.0205, 0.0070, 28), 'dark', { p: [c[0], c[1] + 0.0078, c[2]] }); A('deposito_limpia', cylY(0.0150, 0.0030, 24), 'dark', { p: [c[0], c[1] + 0.0120, c[2]] });
    A('deposito_limpia', rbox(0.0090, 0.0026, 0.0220, 0.0010), 'dark', { p: [c[0] + 0.0130, c[1] + 0.0060, c[2] + 0.0270], r: [0, 0.45, 0] });
    A('deposito_limpia', flank([[-0.3480, 0.4990], [-0.3120, 0.5345], [-0.3120, 0.5510], [-0.3480, 0.5510]], -0.4792, -0.4768), 'floorp');      // plancha que lo sostiene, soldada a la lata (supuesta)
    A('deposito_limpia', cylY(0.0135, 0.0440, 18), 'dark', { p: [-0.3750, 0.5760, -0.4860] }); A('deposito_limpia', cylZ(0.0046, 0.0200, 14), 'dark', { p: [-0.3750, 0.5640, -0.4660] }); }
  const LAVH = [[-0.3750, 0.5640, -0.4580], [-0.3577, 0.5503, -0.3874], [-0.3192, 0.5193, -0.3345], [-0.2675, 0.4880, -0.3283], [-0.2250, 0.4785, -0.3325], [-0.1944, 0.4760, -0.3344], [-0.1199, 0.4746, -0.3290], [-0.0487, 0.4815, -0.3181], [0.0244, 0.4922, -0.3062], [0.0900, 0.4975, -0.3060], [0.1050, 0.4970, -0.3090], [0.1170, 0.4943, -0.3137], [0.1370, 0.4850, -0.3235], [0.1650, 0.4730, -0.3440], [0.2300, 0.4692, -0.3505], [0.2700, 0.4750, -0.3505], [0.2900, 0.4885, -0.3560], [0.3030, 0.4965, -0.3740], [0.3100, 0.4940, -0.3980], [0.3115, 0.4800, -0.4190], [0.3120, 0.4660, -0.4400], ...sideRun(-0.6040, 0.0045).slice(0, 9).reverse(), [0.594, 0.760, -0.6000], [0.580, 0.880, -0.6060], [0.560, 1.010, -0.605], [0.5725, 1.058, -0.562], [0.565, 1.088, -0.520], [0.556, 1.106, -0.460], [0.560, 1.116, -0.400], [0.569, 1.124, -0.330], [0.567, 1.134, -0.180], [0.561, 1.142, 0.0]];
  A('deposito_limpia', tube(LAVH, 0.0026, false, 150), 'hose');                                             // manguerita, por el costado de la cabina hasta los rociadores
  const CAN = V(-0.3585, 0.6000, 0.5110);   // cánister: sobre la repisa, detrás del paso de rueda derecho y hacia la puerta (tres fotos bajo el asiento del copiloto, ± 5 mm)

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
  const COIL = [-0.7873, 0.3960, 0.2050], st = ELv(E.pts.startB), BATP = [[BAT.x + 0.08, BAT.y + 0.124, BAT.z + 0.035], [-1.1160, 0.5395, -0.0800], [-1.1070, 0.5450, -0.0600], [-1.0960, 0.5470, -0.0440], [-1.0750, 0.5480, -0.0400], [-1.0300, 0.5480, -0.0420], [-0.9850, 0.5475, -0.0500], [-0.9550, 0.5390, -0.0660], [-0.9000, 0.5290, -0.1000], [-0.859, 0.5250, -0.122], [-0.780, 0.5270, -0.132], [st.x - 0.027, st.y + 0.002, st.z - 0.012], st.toArray()];   // cable positivo al motor de partida: sale del cajón por el costado, sobre el travesaño 4 y bajo el 3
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
  A('bobina', tube([[COIL[0], COIL[1] + 0.0960, COIL[2]], [COIL[0], COIL[1] + 0.1100, COIL[2]], [COIL[0] + 0.0040, COIL[1] + 0.1150, COIL[2] - 0.0120], [-0.7640, 0.5085, 0.1760], [-0.7360, 0.5090, 0.1580], [-0.7000, 0.5230, 0.1310], [-0.6680, 0.5400, 0.1110], [-0.6380, 0.5560, 0.0890], [dc1.x - 0.014, dc1.y - 0.002, dc1.z + 0.011], dc.toArray(), dc.clone().addScaledVector(dAx, -0.008).toArray()], 0.0042, false, 60), 'lead');
  // chapa, fusibles, radio, parlantes, antena, arneses, tablero y ampolletas (vista Eléctrico)
  const ELC = buildElectric(ctx, { eng, E, BD, BAT, BATP, COIL });

  // ════════ ESCAPE: todo por la izquierda del cardán (fotos del manual y catálogo de repuestos) ════════
  buildExhaust(ctx, A, E);                                                                  // tubo, brida, catalizador, silenciador, gomas y protectores de calor: en exhaust3d.js

  // ════════ SENSORES DEL CHASIS Y CABLEADO (esquemático) ════════
  // cable del velocímetro (mecánico): caja → tablero. Con el interruptor de retroceso, también se ve en la vista Transmisión
  ctx.setLevel('tra');
  { const s0 = V(...PARTS.s_veloc.sensor.at.w), d = V(0, 0.51, -0.86);                              // sale por la izquierda, hacia arriba (hoja 13-1-35)
    A('s_veloc', cylY(0.0125, 0.034, 18), 'alu', { p: s0.clone().addScaledVector(d, -0.020).toArray() }).quaternion.setFromUnitVectors(V(0, 1, 0), d); A('s_veloc', cylY(0.0090, 0.014, 8), 'brass', { p: s0.clone().addScaledVector(d, 0.004).toArray() }).quaternion.setFromUnitVectors(V(0, 1, 0), d);
    A('s_veloc', tube([s0.toArray(), s0.clone().addScaledVector(d, 0.030).toArray(), [-0.9890, 0.4202, -0.1780], [-0.8892, 0.4223, -0.2920], [-0.7450, 0.4090, -0.3660], [-0.5700, 0.3980, -0.3850], [-0.4230, 0.3890, -0.3700], [-0.2690, 0.3790, -0.3250], [-0.2413, 0.3770, -0.3184], [-0.2138, 0.3740, -0.3106], [-0.1864, 0.3708, -0.3028], [-0.1589, 0.3677, -0.2953], [-0.1312, 0.3648, -0.2885], [-0.1032, 0.3625, -0.2825], [-0.0751, 0.3611, -0.2772], [-0.0469, 0.3607, -0.2721], [-0.0187, 0.3615, -0.2668], [0.0092, 0.3640, -0.2605], [0.0364, 0.3681, -0.2525], [0.0628, 0.3733, -0.2428], [0.0887, 0.3790, -0.2318], [0.1143, 0.3843, -0.2200], [0.1400, 0.3880, -0.2080], [0.2050, 0.3870, -0.1770], [0.2750, 0.3770, -0.1710], [0.3360, 0.3700, -0.2050], [0.3880, 0.3990, -0.2440], [0.4320, 0.4220, -0.2460], [0.4700, 0.4340, -0.2500], [0.5120, 0.4380, -0.2670], [0.5450, 0.4390, -0.2860], [0.5670, 0.4450, -0.2975], [0.5710, 0.4580, -0.3000], [0.5722, 0.4750, -0.3003], [0.5880, 0.5600, -0.3010], [0.5920, 0.6610, -0.3000], [0.6027, 0.7229, -0.2985], [0.6026, 0.7855, -0.2953], [0.5930, 0.8474, -0.2910], [0.5815, 0.9091, -0.2871], [0.5678, 0.9702, -0.2906], [0.5379, 1.0210, -0.3090], onFace(-0.0479, -0.0075, -0.0620)], 0.0045, false, 150), 'dark', { ex: null }); }
  A('s_veloc', cylY(0.0082, 0.0090, 18), 'rubber', { p: [0.5709, 0.4560, -0.2998], ex: null }); A('s_veloc', cylX(0.0085, 0.0100, 6), 'brass', { p: onFace(-0.0479, -0.0075, -0.0610), r: [0, 0, -FACE.t], ex: null });   // goma donde sube por el piso, y su tuerca en el tablero
  { const r0 = V(...PARTS.s_retro.sensor.at.w), q = (r, h, z, k, n) => A('s_retro', cylZ(r, h, n), k, { p: [r0.x, r0.y, r0.z + z] });   // interruptor de retroceso, atornillado al costado derecho de la caja
    q(0.0070, 0.012, -0.030, 'brass', 14); q(0.0122, 0.008, -0.021, 'brass', 6); q(0.0092, 0.016, -0.009, 'dark', 16); q(0.0030, 0.008, 0.002, 'steel', 8); }
  ctx.setLevel('van');
  // mazo esquemático: sólo visible al elegir "Sensores" o un sensor. Sigue a los arneses: por encima del motor y detrás del radiador, y
  // hacia atrás por el lado del conductor; recorridos supuestos, tendidos sin atravesar piezas
  // van al lado de los arneses, por el larguero izquierdo y el costado de la cabina: d corre cada cable de lado y v lo levanta
  const caja = (d, v, x0 = -9) => boxRun(d, v).filter(p => p[0] > x0).reverse(), side = (z, h) => sideRun(z, h).reverse(), up = z => [[0.5940, 0.7220, z + 0.0155], [0.5660, 0.7520, z + 0.0375], [0.5450, 0.8000, -0.5350]];
  const reloj = [[0.5480, 0.8831, -0.5170], [0.5618, 0.9604, -0.4858], [0.5699, 1.0097, -0.4176], [0.5383, 1.0446, -0.3483], [0.4759, 1.0486, -0.2915]], mando = [[0.5712, 0.7974, -0.5022], [0.5934, 0.8013, -0.4667], [0.5995, 0.8086, -0.4265], [0.5865, 0.8198, -0.3882], [0.5676, 0.8299, -0.3520], [0.5519, 0.8432, -0.3152], [0.5271, 0.8663, -0.2910], [0.4997, 0.8949, -0.2766], [0.4818, 0.9201, -0.2530], [0.4658, 0.9095, -0.2161], [0.4555, 0.9046, -0.1757], [0.4574, 0.9057, -0.1340], [0.4780, 0.9085, -0.0976], [0.5013, 0.9153, -0.0631], [0.5222, 0.9260, -0.0281], [0.5385, 0.9312, 0.0102], [0.5476, 0.9316, 0.0514], [0.5540, 0.9303, 0.0930], [0.5744, 0.9319, 0.1289], [0.5975, 0.9133, 0.1552], [0.5991, 0.8825, 0.1838], [0.5992, 0.8536, 0.2145], [0.5986, 0.8258, 0.2461], [0.5952, 0.7982, 0.2777], [0.6063, 0.7717, 0.3074]];   // de la esquina a los relojes y al controlador, a la derecha
  const wire = (id, pts) => { const at = PARTS[id].sensor.at; A(id, tube([at.w || EL(...at.eng).toArray(), ...pts], 0.0035, false, 150), 'sensor', { wire: true, pick: false, ex: null }); };
  wire('s_temp', [[-0.2902, 0.6414, -0.0545], [-0.2660, 0.6595, -0.0794], [-0.2434, 0.6662, -0.1106], [-0.2180, 0.6636, -0.1404], [-0.1910, 0.6569, -0.1681], [-0.1653, 0.6451, -0.1953], [-0.1415, 0.6274, -0.2211], [-0.1207, 0.6019, -0.2422], [-0.1057, 0.5684, -0.2557], [-0.1001, 0.5302, -0.2623], [-0.1057, 0.4919, -0.2679], [-0.1200, 0.4600, -0.2850], ...caja(0.0245, 0.0105, -0.115), ...side(-0.5917, 0.0165), ...up(-0.5917), ...reloj]);
  wire('s_aceite', [[-0.2320, 0.3265, -0.1321], [-0.2286, 0.3244, -0.1687], [-0.2205, 0.3270, -0.2046], [-0.2154, 0.3398, -0.2385], [-0.2171, 0.3649, -0.2649], [-0.2241, 0.3983, -0.2782], [-0.2315, 0.4342, -0.2829], [-0.2300, 0.4570, -0.3080], ...caja(0.0095, 0.0105, -0.225), ...side(-0.5767, 0.0165), ...up(-0.5767), ...reloj]);
  wire('s_bencina', [[-1.480, 0.480, 0.170], [-1.452, 0.489, 0.110], [-1.447, 0.490, 0.050], [-1.447, 0.490, -0.050], [-1.447, 0.488, -0.150], [-1.446, 0.485, -0.250], [-1.440, 0.484, -0.340], [-1.420, 0.482, -0.378], [-1.380, 0.480, -0.3865], ...trunkRun(0.0220).slice(0, 7).reverse(), ...caja(0.0020, 0.0105), ...side(-0.5692, 0.0165), ...up(-0.5692), ...reloj]);
  wire('s_termo', [[-0.2801, 0.6547, -0.0369], [-0.2269, 0.6549, -0.0523], [-0.1764, 0.6454, -0.0731], [-0.1321, 0.6336, -0.1044], [-0.0959, 0.6173, -0.1431], [-0.0760, 0.5852, -0.1836], [-0.0699, 0.5434, -0.2195], [-0.0753, 0.4987, -0.2518], [-0.1000, 0.4600, -0.2830], ...caja(0.0135, 0.0180, -0.095), ...side(-0.5807, 0.0240), ...up(-0.5807), ...mando, [0.6268, 0.7380, 0.3350]]);
  wire('sonda', [[-0.5288, 0.4153, -0.2888], [-0.5172, 0.4392, -0.3104], [-0.4924, 0.4533, -0.3335], [-0.4700, 0.4570, -0.3620], ...caja(0.0060, 0.0180, -0.465), ...side(-0.5732, 0.0240), ...up(-0.5732), ...mando, [0.6268, 0.7380, 0.3090]]);
  const LAMP = s => [[-2.4120, 0.8000, s * 0.6200], [-2.4140, 0.8450, s * 0.6160]];
  wire('s_freno', [[0.4070, 0.8080, -0.4200], [0.4200, 0.7850, -0.4600], [0.4550, 0.7600, -0.5050], [0.5050, 0.7450, -0.5350], [0.5660, 0.7460, -0.5520], [0.5940, 0.7220, -0.5687], ...sideRun(-0.5842, 0.0165), ...boxRun(0.0170, 0.0105).slice(1, -1), ...trunkRun(0.0112), ...tailRun(-1, -0.0090), ...LAMP(-1)]);
  A('s_freno', tube([trunkRun(0.0112)[TRUNK.length - 1], ...tailRun(1, -0.0090), ...LAMP(1)], 0.0035), 'sensor', { wire: true, pick: false, ex: null });
  wire('s_retro', [[-0.908, 0.411, 0.176], [-0.922, 0.451, 0.184], [-0.931, 0.496, 0.144], [-0.934, 0.525, 0.056], [-0.934, 0.526, -0.059], [-0.935, 0.498, -0.175], [-0.942, 0.476, -0.284], [-0.970, 0.476, -0.345], ...trunkRun(0.0205).slice(3), ...tailRun(1, -0.0180), ...LAMP(1).map(([x, y, z]) => [x, y - 0.0450, z])]);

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
  ctx.setLevel('van'); jointCover(ctx, [0.1, 0.2, 0], SUS.joint.U1, SUS.joint.dn);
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
