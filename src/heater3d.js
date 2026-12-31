// Calefacción y ventilación del SK410 (manual secc. 7, láminas 108 y 109 del catálogo, fotos del furgón y de uno gemelo).
// La caja, con su ventilador, su radiador, las compuertas y la palanca que las mueve, está en heatbox3d.js; los ductos y la caja de admisión, en
// heatduct3d.js. Aquí van la llave del agua, los mandos del tablero con sus tres piolas, las mangueras, el recorrido del aire y del agua, y el
// movimiento: cada perilla gira una palanca de plancha detrás del tablero, que tira o empuja el alma de una piola; en la otra punta, el alma mueve la
// palanca de las compuertas, la compuerta de la admisión o la llave. Nada de eso es eléctrico.
// El agua, los mandos y las fallas son los del único motor del modelo (los guarda la simulación de refrigeración).
import * as THREE from 'three';
import { heatSolve, MODES, tempColor } from './heatersim.js';
import { coolColor } from './coolsim.js';
import { cabinOf } from './motor.js';
import { VENT, HEAT, BAND, DEFROST } from './dash3d.js';
import { BX, LEVA, STUD, spiral, buildBox } from './heatbox3d.js';
import { PATH, NECK, INTAKE, AIRV, buildDucts, buildIntake } from './heatduct3d.js';

const G = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), XP = BX.xp, [PIN, POUT] = BX.pipe;                // tubos del radiador: el de la izquierda, con la llave, es la entrada
// puntos de paso de las mangueras y de las fundas de las piolas, tendidas sin tocar otras piezas
const HOSE = { ida: [[-0.2551, 0.6290, -0.0750], [-0.2411, 0.6419, -0.0958], [-0.2285, 0.6537, -0.1180], [-0.2178, 0.6618, -0.1427], [-0.2094, 0.6642, -0.1693], [-0.2053, 0.6561, -0.1957], [-0.2061, 0.6381, -0.2172], [-0.2089, 0.6157, -0.2339], [-0.2118, 0.5912, -0.2473], [-0.2135, 0.5649, -0.2573], [-0.2120, 0.5376, -0.2639], [-0.2044, 0.5098, -0.2671], [-0.1936, 0.4823, -0.2681], [-0.1857, 0.4488, -0.2693], [-0.1746, 0.4165, -0.2715], [-0.1558, 0.3933, -0.2762], [-0.1255, 0.3833, -0.2795], [-0.0870, 0.3807, -0.2805], [-0.0466, 0.3824, -0.2802], [-0.0039, 0.3895, -0.2771], [0.0407, 0.3989, -0.2723], [0.0842, 0.4065, -0.2665], [0.1269, 0.4149, -0.2566], [0.1673, 0.4243, -0.2435], [0.2054, 0.4319, -0.2279], [0.2396, 0.4382, -0.2098], [0.2690, 0.4420, -0.1841], [0.2958, 0.4410, -0.1540], [0.3189, 0.4356, -0.1228], [0.3389, 0.4250, -0.0906], [0.3595, 0.4088, -0.0600], [0.3843, 0.3910, -0.0361], [0.4118, 0.3789, -0.0190], [0.4417, 0.3715, -0.0058], [0.4735, 0.3698, 0.0002], [0.5067, 0.3763, 0.0036], [0.5367, 0.3919, 0.0050], [0.5641, 0.4147, 0.0084]],
  vuelta: [[0.5581, 0.4116, 0.0769], [0.5262, 0.4034, 0.0677], [0.4925, 0.3964, 0.0639], [0.4580, 0.3929, 0.0602], [0.4234, 0.3935, 0.0535], [0.3918, 0.3991, 0.0397], [0.3663, 0.4066, 0.0161], [0.3456, 0.4124, -0.0145], [0.3288, 0.4162, -0.0509], [0.3151, 0.4154, -0.0899], [0.3019, 0.4103, -0.1276], [0.2835, 0.4018, -0.1608], [0.2610, 0.3924, -0.1894], [0.2353, 0.3849, -0.2123], [0.2050, 0.3790, -0.2279], [0.1709, 0.3768, -0.2400], [0.1311, 0.3814, -0.2438], [0.0890, 0.3931, -0.2451], [0.0455, 0.4066, -0.2491], [0.0019, 0.4157, -0.2657], [-0.0440, 0.4210, -0.2763], [-0.0897, 0.4267, -0.2800], [-0.1293, 0.4409, -0.2756], [-0.1589, 0.4647, -0.2673], [-0.1731, 0.4944, -0.2634], [-0.1734, 0.5261, -0.2640], [-0.1638, 0.5484, -0.2604], [-0.1509, 0.5441, -0.2474], [-0.1450, 0.5190, -0.2340], [-0.1420, 0.5020, -0.2265], [-0.1420, 0.4800, -0.2260], [-0.1420, 0.4660, -0.2260]],
  tubo: [[-0.1420, 0.4400, -0.2260], [-0.1386, 0.4155, -0.2188], [-0.1332, 0.3935, -0.2036], [-0.1259, 0.3749, -0.1817], [-0.1173, 0.3603, -0.1520], [-0.1102, 0.3500, -0.1146], [-0.1061, 0.3450, -0.0703], [-0.1020, 0.3425, -0.0260], [-0.1020, 0.3440, 0.0213], [-0.1015, 0.3440, 0.0700], [-0.1085, 0.3440, 0.1050], [-0.1220, 0.3470, 0.1370], [-0.1400, 0.3540, 0.1640]], corta: [[-0.1575, 0.3645, 0.1890], [-0.1765, 0.3770, 0.1985], [-0.1970, 0.3930, 0.1965], [-0.2076, 0.4015, 0.1948], [-0.2239, 0.4160, 0.1935], [-0.2416, 0.4276, 0.1909], [-0.2560, 0.4365, 0.1885], [-0.2690, 0.4451, 0.1861], [-0.2833, 0.4533, 0.1822], [-0.2950, 0.4578, 0.1750], [-0.3020, 0.4620, 0.1580], [-0.3040, 0.4680, 0.1330], [-0.3045, 0.4750, 0.1070]] };
const FUNDA = { mode: [[0.5400, 1.0130, -0.0330], [0.5545, 0.9780, -0.0390], [0.5600, 0.9280, -0.0470], [0.5635, 0.8750, -0.0500], [0.5605, 0.8270, -0.0460], [0.5520, 0.7880, -0.0375]],
  air: [[0.5290, 1.0120, -0.0140], [0.5335, 0.9970, 0.0060], [0.5300, 0.9835, 0.0270], [0.5258, 0.9750, 0.0510], [0.5230, 0.9620, 0.0760], [0.5190, 0.9440, 0.0960], [0.5145, 0.9270, 0.1090]],
  temp: [[0.5533, 0.9835, 0.0321], [0.5768, 0.9367, 0.0229], [0.5970, 0.8880, 0.0163], [0.6062, 0.8360, 0.0125], [0.6051, 0.7832, 0.0077], [0.6017, 0.7309, -0.0009], [0.5990, 0.6785, -0.0095], [0.5950, 0.6480, -0.0125]] };
const PINZA = { mode: [0.5440, 0.7560, -0.0326], air: [0.5060, 0.9130, 0.1165], temp: [0.5930, 0.6150, -0.0125] };          // donde se afirma la punta de cada funda


// ════════ de la perilla a la palanca de la caja ════════
// eje de las tres palancas del tablero, radio hasta la perilla, y altura y largo del brazo corto de cada una, de donde tira la piola (−: hacia la izquierda)
export const MANDO = { z: -0.0220, d: 0.0850, r: 0.1000, arm: { mode: [0.0106, -0.0336], air: [0.0048, -0.0312], temp: [0.0006, 0.0318] } };
// dónde queda cada perilla en su corredera (0 a 1). Las del modo salen del mecanismo: son las que dejan la palanca de las compuertas en cada posición
export const KPOS = { mode: { cara: 0.05, bi: 0.35, pies: 0.654, vidrio: 0.90 }, air: k => (k ? 0.04 : 0.92), temp: t => 0.04 + 0.90 * t, fan: [-1.1, -0.35, 0.3, 0.95] };
export const seno = k => (-0.0600 + k * 0.0800 - MANDO.z) / MANDO.r;                // giro de la palanca del tablero (su seno), según la perilla
const stud = Math.hypot(...STUD), stA = Math.atan2(STUD[1], STUD[0]) / G;
// modo: el pasador de la palanca de la caja sube lo que se tira de la piola, y la palanca gira; con la falla, la piola suelta no alcanza a llevarla hasta el final
export function modo(k, fail) {
  const pull = -MANDO.arm.mode[1] * (seno(k) - seno(0.05)), s = clamp(Math.asin(clamp((stud * Math.sin(stA * G) + pull) / stud, -1, 1)) / G - stA, 0, LEVA.vidrio);
  return { pull, s: fail === 'desempanador' ? Math.min(s, 39) : s };
}

export function buildHeater(ctx, { hOut, wpIn }) {
  const { V, rbox, cylX, cylY, cylZ, tube, add, group } = ctx;
  const root = ctx.world.root;
  ctx.setLevel('cal');
  const EXV = {
    izq: [0.35, 0.30, -0.16], der: [0.35, 0.30, 0.17], arriba: [0.35, 0.38, 0.005], abajo: [0.35, 0.20, 0.005], calef_radiador: [0.35, 0.30, 0.005], calef_ventilador: [0.35, 0.33, -0.42], calef_resistencia: [0.35, 0.30, -0.29],
    calef_varillaje: [0.35, 0.29, -0.29], calef_llave: [0.35, 0.08, 0.005], calef_mando: [-0.15, 0.12, 0], calef_piolas: [0.05, 0.20, 0], calef_ductos: [0.05, 0.28, 0], calef_admision: [0.38, 0.32, 0.42], calef_mangueras: [0, -0.06, 0], calef_tubo: [0.05, 0.28, -0.12],
  };
  const A = (part, geo, kind, o = {}) => add(part, geo, kind, { ex: 'ex' in o ? o.ex : EXV[part], ...o });
  const dyn = m => { m.userData.dyn = true; return m; };
  const P3 = p => (p.isVector3 ? p : V(...p));
  const planes = { case: new THREE.Plane(V(0, 1, 0), 1e4) };
  const H = buildBox(ctx, EXV); buildDucts(ctx, EXV); const IT = buildIntake(ctx, EXV);

  // ════════ LLAVE DEL AGUA: en el tubo de entrada, entre dos trozos de manguera; la gira una palanca corta ════════
  const VP = V(XP, 0.5560, PIN), VR = 0.0200, vlever = new THREE.Group();
  { const E = 'calef_llave', X = { cut: 'xray' };
    A(E, rbox(0.0230, 0.0460, 0.0280, 0.0030), 'cast', { p: [VP.x, VP.y, VP.z + 0.0020], ...X }); A(E, rbox(0.0024, 0.0470, 0.0450, 0.0060), 'plated', { p: [VP.x - 0.0122, VP.y, VP.z + 0.0110], ...X }); A(E, rbox(0.0024, 0.0150, 0.0160, 0.0060), 'plated', { p: [VP.x - 0.0122, VP.y - 0.0150, VP.z + 0.0380] }); A(E, cylX(0.0036, 0.0060, 12), 'steel', { p: [VP.x - 0.0150, VP.y - 0.0150, VP.z + 0.0400] });
    for (const [y, z] of [[0.0190, -0.0070], [0.0190, 0.0270], [-0.0190, -0.0070], [-0.0190, 0.0180]]) A(E, cylX(0.0018, 0.0020, 8), 'steel', { p: [VP.x - 0.0138, VP.y + y, VP.z + z] }); A(E, rbox(0.0020, 0.0280, 0.0070, 0.0010), 'plated', { p: [VP.x - 0.0138, VP.y, VP.z + 0.0130], ...X });
    for (const s of [1, -1]) { A(E, cylY(0.0072, 0.0250, 18), 'brass', { p: [VP.x, VP.y + s * 0.0330, VP.z] }); A(E, new THREE.TorusGeometry(0.0072, 0.0010, 6, 20).rotateX(Math.PI / 2), 'brass', { p: [VP.x, VP.y + s * 0.0435, VP.z] }); }
    for (const [y0, y1] of [[0.5900, 0.6240], [0.4900, 0.5220]]) A('calef_mangueras', cylY(0.0105, y1 - y0, 22), 'hose', { p: [VP.x, (y0 + y1) / 2, VP.z], press: 'hin' });
    A('calef_mangueras', tube([[VP.x, 0.5080, VP.z], [VP.x, 0.4400, VP.z]], 0.0070, false, 4, 14), 'steel', { press: 'hin' }); for (const y of [0.5060, 0.4425]) A('calef_mangueras', new THREE.TorusGeometry(0.0070, 0.0011, 6, 20).rotateX(Math.PI / 2), 'steel', { p: [VP.x, y, VP.z] });
    A('calef_radiador', cylY(0.0145, 0.0060, 22), 'rubber', { p: [VP.x, 0.4680, VP.z] }); A('calef_radiador', cylY(0.0115, 0.0200, 22), 'rubber', { p: [VP.x, 0.4570, VP.z] });                                                 // pasada por el piso
    for (const y of [0.6140, 0.4990]) { A('calef_mangueras', new THREE.CylinderGeometry(0.0113, 0.0113, 0.0085, 24, 1, true), 'plated', { p: [VP.x, y, VP.z], double: true }); A('calef_mangueras', rbox(0.0080, 0.0085, 0.0050, 0.0010), 'plated', { p: [VP.x + 0.0130, y, VP.z + 0.0040] }); A('calef_mangueras', cylZ(0.0020, 0.0160, 10), 'steel', { p: [VP.x + 0.0140, y, VP.z + 0.0040] }); }
    const plug = dyn(A(E, new THREE.CylinderGeometry(0.0085, 0.0085, 0.0280, 24, 1, false, 0.55, 2.05).rotateX(Math.PI / 2), 'brass', { p: [VP.x, VP.y, VP.z + 0.0010], ex: null })); H.plug = plug; const plug2 = dyn(A(E, new THREE.CylinderGeometry(0.0085, 0.0085, 0.0280, 24, 1, false, 0.55 + Math.PI, 2.05).rotateX(Math.PI / 2), 'brass', { p: [VP.x, VP.y, VP.z + 0.0010], ex: null })); H.plug2 = plug2;   // macho con su paso al medio
    A(E, cylZ(0.0075, 0.0050, 20), 'cast', { p: [VP.x + 0.0020, VP.y, VP.z - 0.0140] }); const vg = group(E, root, [VP.x + 0.0020, VP.y, VP.z - 0.0185], EXV[E]); vg.add(vlever);
    const O = (geo, kind, o = {}) => A(E, geo, kind, { parent: vlever, ex: null, ...o }); O(rbox(0.0250, 0.0080, 0.0022, 0.0030), 'plated', { p: [0.0095, 0, 0] }); O(cylZ(0.0050, 0.0034, 16), 'steel', { p: [0, 0, -0.0020] }); O(cylZ(0.0018, 0.0070, 10), 'steel', { p: [VR, 0, -0.0035] }); H.vlever = vlever; }

  // ════════ MANDOS: placa con los dibujos y, detrás, la plancha de acero con sus tres palancas ════════
  // placa negra al fondo de su hueco, inclinada como la cara; m: metros desde su centro (hacia atrás, arriba, a la derecha)
  const TA = Math.atan2(BAND.v[0], BAND.v[1]), CM = V(BAND.at(HEAT.y) - BAND.n[0] * 0.0255, HEAT.y - BAND.n[1] * 0.0255, HEAT.z), mg = group('calef_mando', root, CM.toArray(), EXV.calef_mando); mg.rotation.z = -TA;
  const Mm = (geo, kind, p, o = {}) => A('calef_mando', geo, kind, { parent: mg, ex: null, p, ...o }), onM = (d, h, z) => mg.localToWorld(V(d, h, z));
  Mm(rbox(0.0060, 0.0690, 0.1460, 0.0050), 'dark', [0.0020, 0, 0]);
  { // dibujos de la placa: salida del aire, recirculación o exterior, COOL a HOT y las velocidades
    const c = document.createElement('canvas'), K = 5; c.width = 144 * K; c.height = 67 * K; const x = c.getContext('2d'), X = u => (u + 72) * K, Y = v => (33.5 - v) * K, w = '#d8dbd8'; x.fillStyle = '#141617'; x.fillRect(0, 0, c.width, c.height);
    const at = (u, v, f) => { x.save(); x.translate(X(u), Y(v)); x.scale(K, K); x.lineWidth = 0.6; x.strokeStyle = w; x.fillStyle = w; x.lineCap = 'round'; f(); x.restore(); }, ln = (...P) => { x.beginPath(); P.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.stroke(); };
    const seat = () => { x.beginPath(); x.arc(-0.4, -3.4, 1.0, 0, 7); x.fill(); x.lineWidth = 1.1; ln([-0.9, -1.8], [-0.4, 1.4], [2.2, 1.6], [2.8, 4.2]); x.lineWidth = 0.6; }, tip = (a, b, d, e) => { ln([a, b], [d, e]); const t = Math.atan2(e - b, d - a); ln([d - Math.cos(t - 0.6) * 1.3, e - Math.sin(t - 0.6) * 1.3], [d, e], [d - Math.cos(t + 0.6) * 1.3, e - Math.sin(t + 0.6) * 1.3]); };
    at(-55, 26, () => { seat(); tip(6.0, -2.6, 1.8, -2.6); }); at(-34, 26, () => { seat(); tip(6.0, -2.6, 1.8, -2.6); tip(7.4, 0.2, 4.0, 3.4); }); at(-9, 26, () => { seat(); tip(7.4, 0.2, 4.0, 3.4); });
    at(10, 26, () => { x.beginPath(); x.moveTo(-4, 2.6); x.quadraticCurveTo(0, -4.2, 4, 2.6); x.closePath(); x.stroke(); for (const k of [-2, 0, 2]) tip(k, 4.4, k, -0.4); });
    at(-54, 5.5, () => { x.beginPath(); x.moveTo(-5, 1.6); x.quadraticCurveTo(-4, -2.6, 0.4, -2.6); x.quadraticCurveTo(3.4, -2.4, 4.2, 0); x.lineTo(5.4, 0.6); x.lineTo(5.4, 1.6); x.closePath(); x.stroke(); x.beginPath(); x.arc(0, 0, 1.5, 0.6, 5.2); x.stroke(); }); at(10, 5.5, () => { x.beginPath(); x.moveTo(-5, 1.6); x.quadraticCurveTo(-4, -2.6, 0.4, -2.6); x.quadraticCurveTo(3.4, -2.4, 4.2, 0); x.lineTo(5.4, 0.6); x.lineTo(5.4, 1.6); x.closePath(); x.stroke(); tip(9.5, -0.4, 1.6, -0.4); });
    x.fillStyle = '#2f79c4'; x.beginPath(); x.moveTo(X(-60), Y(-10.5)); x.lineTo(X(-22), Y(-10.5)); x.lineTo(X(-22), Y(-15.4)); x.lineTo(X(-60), Y(-17.5)); x.closePath(); x.fill(); x.fillStyle = '#e2705c'; x.beginPath(); x.moveTo(X(-22), Y(-15.4)); x.lineTo(X(-22), Y(-12.5)); x.lineTo(X(18), Y(-10.5)); x.lineTo(X(18), Y(-17.5)); x.closePath(); x.fill();
    x.font = `bold ${3.4 * K}px Arial, sans-serif`; x.textBaseline = 'middle'; x.fillStyle = '#10212f'; x.textAlign = 'left'; x.fillText('COOL', X(-58.6), Y(-13.6)); x.fillStyle = '#3a100a'; x.textAlign = 'right'; x.fillText('HOT', X(16.6), Y(-14.0));
    x.fillStyle = w; x.textAlign = 'center'; for (const [t, a] of [['OFF', 1.10], ['1', 0.35], ['2', -0.30], ['3', -0.95]]) x.fillText(t, X(49 + Math.sin(-a) * 20.6 * (t === 'OFF' ? 1.04 : 1)), Y(-4 + Math.cos(a) * 20.6)); at(49, 27.5, () => { for (let k = 0; k < 3; k++) { x.save(); x.rotate(k * 2.094); x.beginPath(); x.ellipse(0, -1.9, 1.1, 1.9, 0.5, 0, 7); x.fill(); x.restore(); } });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.1440, 0.0670), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, metalness: 0, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.12 })); m.position.set(-0.0012, 0, 0); m.rotation.y = -Math.PI / 2; ctx.regMesh(m, 'calef_mando', mg); m.userData.face = true; m.userData.dyn = true;
  }
  const SL = { mode: 0.0155, air: -0.0045, temp: -0.0245 }, ZK = MANDO.z, DK = MANDO.d, RK = MANDO.r, ARM = MANDO.arm, LV = {}, knobs = {};       // altura de cada corredera
  for (const dy of Object.values(SL)) Mm(rbox(0.0024, 0.0046, 0.0900, 0.0010), 'rubber', [-0.0014, dy, -0.0200]);
  // plancha: larga hacia adelante, con las orejas que la afirman al tablero y sus nervios
  { const s = new THREE.Shape([[0.0070, -0.0430], [0.0230, -0.0430], [0.0270, -0.0360], [0.1130, -0.0360], [0.1200, -0.0300], [0.1200, 0.0300], [0.1130, 0.0360], [0.0270, 0.0360], [0.0230, 0.0430], [0.0070, 0.0430]].map(p => new THREE.Vector2(p[0], -p[1]))), g = new THREE.ExtrudeGeometry(s, { depth: 0.0012, bevelEnabled: false }); g.rotateX(-Math.PI / 2); Mm(g, 'plated', [0, 0.0072, ZK]);
    for (const k of [-1, 1]) { Mm(rbox(0.0014, 0.0120, 0.0110, 0.0012), 'plated', [0.0076, 0.0020, ZK + k * 0.0390]); Mm(cylX(0.0026, 0.0040, 10), 'steel', [0.0060, 0.0010, ZK + k * 0.0390]); } for (let k = 0; k < 6; k++) Mm(rbox(0.0050, 0.0009, 0.0016, 0.0004), 'plated', [0.1080, 0.0087, ZK + 0.0020 + k * 0.0050]); Mm(cylY(0.0062, 0.0036, 20), 'plated', [DK, 0.0135, ZK]); Mm(cylY(0.0036, 0.0200, 14), 'steel', [DK, 0.0050, ZK]); Mm(cylY(0.0062, 0.0024, 20), 'plated', [DK, -0.0036, ZK]); }
  // cada palanca: brazo largo hasta la perilla, con su quiebre junto a la placa, y brazo corto de donde tira la piola
  for (const k in SL) { const g = new THREE.Group(), [h, a] = ARM[k], y = SL[k]; g.position.set(DK, 0, ZK); mg.add(g); LV[k] = g; const O = (geo, kind, p, o = {}) => Mm(geo, kind, p, { parent: g, ...o }), xb = -0.0640;
    O(rbox(0.0580, 0.0014, 0.0110, 0.0006), 'plated', [-0.0290, h, 0]); O(rbox(0.0120, 0.0014, 0.0110, 0.0006), 'plated', [xb + 0.0040, h, 0]); O(rbox(0.0014, Math.abs(y - h) + 0.0014, 0.0100, 0.0006), 'plated', [xb - 0.0016, (y + h) / 2, 0]); O(rbox(0.0360, 0.0014, 0.0064, 0.0006), 'plated', [xb - 0.0186, y, 0]); O(cylY(0.0075, 0.0015, 20), 'plated', [0, h, 0]);
    O(rbox(0.0090, 0.0014, Math.abs(a) + 0.0040, 0.0006), 'plated', [0, h, a / 2]); O(cylY(0.0014, 0.0060, 8), 'steel', [0, h + (k === 'mode' ? 0.0026 : -0.0026), a]);
    const q = new THREE.Group(); q.position.set(-RK, y, 0); g.add(q); knobs[k] = q; O(rbox(0.0180, 0.0130, 0.0090, 0.0030), 'dark', [0, 0, 0], { parent: q }); O(rbox(0.0010, 0.0090, 0.0012, 0.0003), 'white', [-0.0091, 0, 0], { parent: q }); }
  const fanKnob = new THREE.Group(); fanKnob.position.set(-0.0100, -0.0040, 0.0490); mg.add(fanKnob);
  for (const [geo, kind, p] of [[cylX(0.0165, 0.0160, 30), 'dark', [0, 0, 0]], [rbox(0.0100, 0.0320, 0.0090, 0.0030), 'dark', [-0.0110, 0, 0]], [rbox(0.0012, 0.0090, 0.0016, 0.0004), 'white', [-0.0162, 0.0100, 0]]]) Mm(geo, kind, p, { parent: fanKnob }).userData.dyn = true;
  Mm(cylX(0.0140, 0.0220, 24), 'plastic', [0.0160, -0.0040, 0.0490]); Mm(rbox(0.0140, 0.0180, 0.0240, 0.0020), 'plastic', [0.0320, -0.0040, 0.0490]);   // interruptor del ventilador
  mg.updateMatrixWorld(true);

  // ════════ PIOLAS: un alma de alambre dentro de una funda fija por sus dos puntas ════════
  // modo → palanca de las compuertas (tira hacia arriba) · aire → compuerta de la admisión · temperatura → llave del agua (empuja hacia abajo)
  const pio = group('calef_piolas', root, [0, 0, 0], EXV.calef_piolas), Q = (geo, kind, o = {}) => A('calef_piolas', geo, kind, { parent: pio, ex: null, ...o }), CL = { mode: [0.1160, 0.0106, -0.0550], air: [0.1160, 0.0024, -0.0530], temp: [0.1160, -0.0020, 0.0100] }, SHZ = new THREE.Vector3(0, 0, 1);
  const alma = (parent, r = 0.0011) => { const m = dyn(A('calef_piolas', cylZ(r, 1, 8).translate(0, 0, 0.5), 'steel', { parent, ex: null })); return (a, b) => { a = P3(a); b = P3(b); const d = b.clone().sub(a), l = d.length(); m.position.copy(a); m.quaternion.setFromUnitVectors(SHZ, d.divideScalar(l)); m.scale.set(1, 1, l); }; };
  const abrazo = (p, d, w = 0.0100) => { const g = new THREE.Group(); g.position.copy(P3(p)); g.quaternion.setFromUnitVectors(SHZ, P3(d).normalize()); pio.add(g); Q(cylZ(0.0042, 0.0160, 16), 'dark', { parent: g }); Q(new THREE.CylinderGeometry(0.0050, 0.0050, w, 18, 1, true).rotateX(Math.PI / 2), 'plated', { parent: g, double: true }); };   // punta de la funda, con su grapa
  const almas = {}, anillo = () => { const g = new THREE.Group(); pio.add(g); Q(new THREE.TorusGeometry(0.0034, 0.0010, 6, 16), 'steel', { parent: g }); return g; }, ojo = { mode: anillo(), air: anillo(), temp: anillo() }; ojo.air.children[0].rotation.y = Math.PI / 2;
  for (const k in SL) {
    const c = onM(...CL[k]), d = onM(CL[k][0] + 1, CL[k][1], CL[k][2]).sub(c).normalize(), e = P3(PINZA[k]), F = FUNDA[k].map(P3), last = F[F.length - 1], de = e.clone().sub(last).normalize();
    Q(tube([c.clone().addScaledVector(d, 0.0040), c.clone().addScaledVector(d, 0.0150), ...F, e.clone().addScaledVector(de, -0.0050)], 0.0027, false, 110, 10), 'dark'); abrazo(c, d.toArray()); abrazo(e, de.toArray());
    almas[k] = [alma(mg), alma(pio, k === 'air' ? 0.0010 : 0.0011)];
  }
  Mm(rbox(0.0100, 0.0012, 0.0220, 0.0004), 'plated', [0.1140, 0.0078, ZK - 0.0290]); Mm(rbox(0.0100, 0.0012, 0.0160, 0.0004), 'plated', [0.1140, 0.0062, ZK + 0.0320]);      // lengüetas de la plancha donde van las grapas
  Q(rbox(0.0085, 0.0100, 0.0160, 0.0012), 'plated', { p: [PINZA.mode[0] + 0.0008, PINZA.mode[1], -0.0235] });                                                              // y soportes en la caja y junto a la llave
  Q(rbox(0.0014, 0.0520, 0.0120, 0.0006), 'plated', { p: [0.5862, 0.5950, -0.0010] }); Q(rbox(0.0070, 0.0100, 0.0014, 0.0005), 'plated', { p: [0.5895, 0.6150, -0.0073] });
  // en la admisión, el alambre sigue por fuera de la caja hasta la guía de la cara de atrás
  Q(tube([PINZA.air, [0.4930, 0.9050, 0.1235], [0.4830, 0.8880, 0.1420], [0.4830, 0.8480, 0.1690], IT.guide], 0.0010, false, 40, 8), 'steel');

  const hin = V(XP, 0.44, PIN), hrt = V(XP, 0.44, POUT);
  // ════════ MANGUERAS: agua caliente del múltiple de admisión → llave → radiador → vuelve a la bomba ════════
  // Dos mangueras de goma enteras, al largo del catálogo (lámina 26): la de ida, de 1.370 mm, sale de la caja del termostato, pasa por delante de la correa y baja por el lado
  // del conductor; la de vuelta, de 1.150, sube por ese mismo lado, da la vuelta y baja a la punta de un tubo de acero, que cruza bajo el motor al lado del copiloto. De ahí
  // sigue una manguera corta hasta la toma de agua: en este furgón se ve más larga que los 110 mm del catálogo (tres fotos, ± 5 mm). Bajo el piso, el recorrido es supuesto
  const HIN = [hOut, ...HOSE.ida, hin].map(P3), HRTa = [hrt, ...HOSE.vuelta].map(P3), HRTc = [HOSE.vuelta[HOSE.vuelta.length - 1], ...HOSE.tubo].map(P3), HRTd = [HOSE.tubo[HOSE.tubo.length - 1], ...HOSE.corta, wpIn].map(P3), HRT = [...HRTa, ...HRTc.slice(1), ...HRTd.slice(1)];
  const ext = (Q, a = 0.010, b = 0.010) => { const n = Q.length, d0 = Q[0].clone().sub(Q[1]).normalize(), d1 = Q[n - 1].clone().sub(Q[n - 2]).normalize(); return [Q[0].clone().addScaledVector(d0, a), ...Q, Q[n - 1].clone().addScaledVector(d1, b)]; };   // la manguera abraza la punta del tubo
  A('calef_mangueras', tube(ext(HIN), 0.0105, false, 190, 12), 'hose', { press: 'hin' });
  A('calef_mangueras', tube(ext(HRTa), 0.0105, false, 170, 12), 'hose', { press: 'hout' }); A('calef_mangueras', tube(HRTc, 0.0068, false, 70, 14), 'steel', { press: 'hout' }); for (const [a, b] of [[0, 1], [HRTc.length - 1, HRTc.length - 2]]) { const q = HRTc[b].clone().sub(HRTc[a]).normalize(), m = A('calef_mangueras', new THREE.TorusGeometry(0.0092, 0.0014, 8, 22), 'hose', { p: HRTc[a].clone().addScaledVector(q, 0.0090).toArray() }); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), q); } A('calef_mangueras', tube(ext(HRTd), 0.0095, false, 60, 14), 'hose', { press: 'hout' });
  for (const [Q, e, r] of [[HIN, 0, 0.0112], [HIN, 1, 0.0112], [HRTa, 0, 0.0112], [HRTa, 1, 0.0112], [HRTd, 0, 0.0100], [HRTd, 1, 0.0100]]) { const n = Q.length, p = e ? Q[n - 1] : Q[0], q = e ? Q[n - 2] : Q[1], m = A('calef_mangueras', new THREE.TorusGeometry(r, 0.0014, 6, 24), 'plated', { p: p.toArray() }); m.lookAt(p.clone().add(p.clone().sub(q))); }

  // presilla de alambre doble que toma la manguera de ida, por delante de la tapa de la correa (26.22)
  { const c = new THREE.CatmullRomCurve3(HIN, false, 'catmullrom', 0.35); let t = 0, d = 9; for (let k = 0; k <= 400; k++) { const p = c.getPoint(k / 400), e = Math.abs(p.z + 0.1850) + (p.y < 0.6 ? 1 : 0); if (e < d) { d = e; t = k / 400; } }
    const p = c.getPoint(t), q = c.getTangent(t); for (const o of [-0.0042, 0.0042]) { const m = A('calef_mangueras', new THREE.TorusGeometry(0.0121, 0.0013, 8, 26), 'plated', { p: p.clone().addScaledVector(q, o).toArray() }); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), q); }
    A('calef_mangueras', tube([[p.x - 0.0100, p.y - 0.0070, p.z + 0.0030], [p.x - 0.0150, p.y - 0.0110, p.z + 0.0060], [p.x - 0.0170, p.y - 0.0200, p.z + 0.0080]], 0.0016, false, 12), 'plated'); }

  // ════════ FLUJOS ANIMADOS (aire y agua): partículas sobre recorridos ════════
  const curve = pts => new THREE.CatmullRomCurve3(pts.map(P3), false, 'catmullrom', 0.3), Z = BX.z, [FX, FY] = BX.F, XV = BAND.at(VENT.y) + 0.0235;
  const sp = (a, r, dz = 0) => [FX + r * Math.cos(a * G), FY + r * Math.sin(a * G), Z + dz], IX = (INTAKE.x[0] + INTAKE.x[1]) / 2, IZ = (INTAKE.z[0] + INTAKE.z[1]) / 2, SALA = [0.5030, 0.7480, Z], LCC = [0.4580, 0.6340, Z];   // sala: donde el caracol deja el aire, sobre la compuerta de arriba
  const face = z => [[XV - 0.0260, VENT.y + 0.0010, z], [0.2500, 1.1150, z]], tail = (P, n) => P.slice(n), glass = (N, z, s) => [[N[0], 1.0600, (N[2] * 2 + z) / 3], [0.5370, 1.1180, z], [0.5330, 1.1640, z], [0.4700, 1.2700, z + s * 0.0250]];
  const cara = (P, s) => curve([SALA, [0.4780, 0.7440, Z + s * 0.010], [0.4450, 0.7540, Z + s * 0.018], [0.4230, 0.7720, Z + s * 0.028], ...P.slice(0, -1), ...face(P[P.length - 1][2])]);
  const punta = (P, Q, s) => curve([SALA, [0.4780, 0.7420, Z + s * 0.018], [0.4450, 0.7520, Z + s * 0.024], [0.4230, 0.7720, Z + s * 0.030], ...P.slice(0, 5), ...Q.slice(0, -1), ...face(Q[Q.length - 1][2])]);
  const desemp = (P, N, s, z) => curve([LCC, [0.4600, 0.6340, Z + s * 0.035], [0.4620, 0.6370, Z + s * 0.066], ...P, ...glass(N, z, s)]);
  const AIR = {
    exterior: curve([[0.7300, 0.5900, 0.1600], [0.6500, 0.5930, 0.1600], [0.6050, 0.6100, 0.1590], [0.5650, 0.6450, 0.1580], [0.5430, 0.6900, 0.1570], [IX, 0.7300, IZ]]),
    recirc: curve([[0.2600, 0.7200, 0.4300], [0.3900, 0.7350, 0.3300], [0.5000, 0.7500, 0.2450], [IX, 0.7540, INTAKE.z[1]], [IX, 0.7560, IZ + 0.010]]),
    ducto: curve([[IX, 0.7450, IZ], [0.5300, 0.7950, 0.1500], [0.5120, 0.8270, 0.1240], [FX, FY, 0.0950], sp(150, 0.030, 0.012), sp(120, 0.058, 0.004), sp(85, 0.065), sp(40, 0.067), sp(0, 0.069), sp(-32, 0.063), [0.5140, 0.7680, Z], SALA]),
    nucleo: curve([SALA, [0.5080, 0.7290, Z], [0.4930, 0.7050, Z], [0.4720, 0.6860, Z], [0.4650, 0.6560, Z], LCC]),
    cara0: cara(PATH.cl, -1), cara1: cara(PATH.cr, 1), cara2: punta(PATH.cl, PATH.l, -1), cara3: punta(PATH.cr, PATH.r, 1),
    piesI: curve([LCC, [0.4800, 0.6280, Z - 0.012], [0.4870, 0.6080, Z - 0.022], [0.4790, 0.5830, Z - 0.034], [0.4940, 0.5500, Z - 0.048], [0.4970, 0.5380, Z - 0.068], [0.4700, 0.5180, -0.090], [0.4000, 0.4980, -0.190], [0.3300, 0.4900, -0.300]]),
    piesD: curve([LCC, [0.4800, 0.6280, Z + 0.012], [0.4870, 0.6080, Z + 0.022], [0.4790, 0.5830, Z + 0.034], [0.4940, 0.5500, Z + 0.048], [0.4970, 0.5380, Z + 0.068], [0.4700, 0.5180, 0.175], [0.4000, 0.4980, 0.270], [0.3300, 0.4900, 0.370]]),
    piesC: curve([LCC, [0.4800, 0.6280, Z - 0.016], [0.4860, 0.6080, Z - 0.022], [0.4640, 0.5970, Z - 0.028], [0.4300, 0.5830, Z - 0.032], [0.3600, 0.5600, -0.010], [0.2700, 0.5300, -0.030]]), piesC2: curve([LCC, [0.4800, 0.6280, Z + 0.016], [0.4860, 0.6080, Z + 0.022], [0.4640, 0.5970, Z + 0.028], [0.4300, 0.5830, Z + 0.032], [0.3600, 0.5600, 0.095], [0.2700, 0.5300, 0.120]]),
    vidrioI: desemp(PATH.dl, NECK.l, -1, -0.2700), vidrioD: desemp(PATH.dr, NECK.r, 1, 0.2800), vidrioI2: curve([NECK.l, ...glass(NECK.l, -0.1500, 0.6)]), vidrioD2: curve([NECK.r, ...glass(NECK.r, 0.1500, -0.6)]),
    ladoI: curve([NECK.l, [0.5320, 1.0550, -0.1900], ...PATH.sl, [0.4100, 1.1900, -0.5650], [0.3800, 1.2600, -0.5850]]), ladoD: curve([NECK.r, [0.5320, 1.0550, 0.2050], ...PATH.sr, [0.4100, 1.1900, 0.5650], [0.3800, 1.2600, 0.5850]]),
  };
  const xt = [H.core.position.x + 0.0430, H.core.position.x - 0.0430], yt = H.core.position.y;
  const WATER = { ida: curve(HIN), rad: curve([hin, [XP, 0.5000, PIN], VP, [XP, 0.6100, PIN], [XP, yt - 0.0140, PIN], [XP - 0.0140, yt, PIN], [xt[0], yt, PIN + 0.006], [xt[1], yt, PIN + 0.010], [xt[1], yt, POUT - 0.010], [xt[0], yt, POUT - 0.006], [XP - 0.0140, yt, POUT], [XP, yt - 0.0140, POUT], [XP, 0.5600, POUT], hrt]), vuelta: curve(HRT) };   // el radiador lleva los dos tubos adelante: el agua va y vuelve

  const PATHS = [];   // { key, cv, len, n, kind, j0 }
  const addPath = (key, cv, kind, spacing) => { const len = cv.getLength(), n = Math.max(3, Math.round(len / spacing)); PATHS.push({ key, cv, len, n, kind }); };
  for (const k in AIR) addPath(k, AIR[k], 'air', 0.034);
  for (const k in WATER) addPath(k, WATER[k], 'water', 0.03);
  // puntos de tamaño fijo en pantalla (se ven igual de cerca y de lejos) y por encima de cajas y ductos
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.beginPath(); x.arc(32, 32, 26, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 6; x.strokeStyle = 'rgba(42,36,32,0.55)'; x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const pr = Math.min(window.devicePixelRatio || 1, 2);
  const mkPoints = (n, size) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-1000), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ size: size * pr, sizeAttenuation: false, vertexColors: true, map: dot, transparent: true, alphaTest: 0.2, depthTest: false, depthWrite: false }));
    m.frustumCulled = false; m.renderOrder = 3; m.userData.noBox = true; m.visible = false; root.add(m); return m;
  };
  let nAir = 0, nWat = 0;
  for (const p of PATHS) { if (p.kind === 'air') { p.j0 = nAir; nAir += p.n; } else { p.j0 = nWat; nWat += p.n; } }
  const small = window.innerWidth < 900;
  const ptsAir = mkPoints(nAir, small ? 4.5 : 6.5), ptsWat = mkPoints(nWat, small ? 3.6 : 5);
  const col = new THREE.Color(), pos = new THREE.Vector3();

  ctx.setLevel('van');


  // ════════ estado, pose y animación ════════
  const st = { mode: 'pies', recirc: true, temp: 1, fan: 2, fail: 'ok', on: false, cut: false, showAir: true, showWater: true, t: 0, fanA: 0, last: null, active: false, k: null, mech: null };
  // el motor (agua, caudal, temperatura de afuera, fallas) y los mandos compartidos: los entrega van3d al armar la refrigeración
  let thermal = () => null; const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;   // quien pide menos movimiento ve el cambio de una vez
  const HEATKEYS = ['mode', 'recirc', 'temp', 'fan'];
  const target = () => ({ mode: KPOS.mode[st.mode], air: KPOS.air(st.recirc), temp: KPOS.temp(st.temp), fan: KPOS.fan[st.fan] });
  // del tablero a la compuerta: cuánto gira cada perilla su palanca, cuánto corre el alma de la piola y qué mueve en la otra punta
  function pose() {
    const k = st.k, sn = { mode: seno(k.mode), air: seno(k.air), temp: seno(k.temp) }, s0 = { air: seno(0.04), temp: seno(0.04) };
    for (const q in LV) { const t = Math.asin(clamp(sn[q], -0.6, 0.6)), [h, a] = ARM[q]; LV[q].rotation.y = t; almas[q][0]([CL[q][0], CL[q][1], CL[q][2]], [DK + a * Math.sin(t), h + (q === 'mode' ? 0.0030 : -0.0030), ZK + a * Math.cos(t)]); }
    fanKnob.rotation.x = k.fan;
    const { s, pull } = modo(k.mode, st.fail), q = H.set(s); almas.mode[1](PINZA.mode, H.eye); ojo.mode.position.set(...H.eye);
    // aire: el alambre tira de la manivela y para la compuerta
    const pa = -ARM.air[1] * (sn.air - s0.air), g = clamp(44 + Math.asin(clamp((pa - 0.0110) / 0.01584, -1, 1)) / G, AIRV.rec, AIRV.ext); IT.set(g); almas.air[1](IT.guide, IT.eye); ojo.air.position.set(...IT.eye);
    // temperatura: el alma empuja la palanca de la llave hacia abajo y el macho se abre; con la falla, no se mueve
    const pt = st.fail === 'llave' ? 0 : ARM.temp[1] * (sn.temp - s0.temp), ph = Math.asin(clamp((0.01147 - pt) / VR, -1, 1)), op = clamp(pt / 0.0229, 0, 1); vlever.rotation.z = ph; for (const p of [H.plug, H.plug2]) p.rotation.z = Math.PI / 2 * (1 - op);
    const ev = [XP + 0.0020 + VR * Math.cos(ph), VP.y + VR * Math.sin(ph), PIN - 0.0220]; almas.temp[1](PINZA.temp, ev); ojo.temp.position.set(...ev);
    // cuánto aire deja pasar cada compuerta, según cómo está en este momento
    const core = clamp(Math.sin(q.up * G) / Math.sin(65.7 * G), 0, 1), def = q.open < 35.8 ? 0.75 - 0.60 * q.open / 35.8 : Math.max(0, 0.15 * (53 - q.open) / 17.2);
    st.mech = { s, pull, up: q.up, open: q.open, flap: g, valve: op, core, def, k: { ...k } };
  }
  // mueve las perillas hacia donde las pide el mando; devuelve si todavía falta
  function glide(dt) {
    const T = target(); let mov = false; if (!st.k || calm) { st.k = T; pose(); return false; }
    for (const q in T) { const d = T[q] - st.k[q]; if (Math.abs(d) < 1e-4) { st.k[q] = T[q]; continue; } mov = true; st.k[q] += Math.sign(d) * Math.min(Math.abs(d), dt * (0.22 + 2.2 * Math.abs(d))); }
    pose(); return mov;
  }
  const PATHW = r => {
    const Q = r.on || r.ign ? r.Q : 0, m = st.mech, w = {}, c = Q * m.core, f = Q - c, ex = m.flap / AIRV.ext;
    w.exterior = Q * ex; w.recirc = Q * (1 - ex); w.ducto = Q; w.nucleo = c; for (let i = 0; i < 4; i++) w['cara' + i] = f / 2;
    w.piesI = w.piesD = c * (1 - m.def) * 0.45; w.piesC = w.piesC2 = c * (1 - m.def) * 0.3; w.vidrioI = w.vidrioD = c * m.def * 0.6; w.vidrioI2 = w.vidrioD2 = c * m.def * 0.5; w.ladoI = w.ladoD = c * m.def * 0.3;
    for (const k in w) if (w[k] < 0.02) w[k] = 0;
    w.ida = w.rad = w.vuelta = r.waterFlow;
    return w;
  };
  function tempAt(key, u, r) {
    if (key === 'ida') return r.Tw;
    if (key === 'vuelta') return r.Tret;
    if (key === 'rad') return u < 0.42 ? r.Tw : r.Tw + (r.Tret - r.Tw) * Math.min(1, (u - 0.42) / 0.26);
    if (key === 'exterior') return r.amb;
    if (key === 'recirc') return cabinOf(r.amb);
    if (key === 'ducto' || key.startsWith('cara')) return r.Tin;
    if (key === 'nucleo') return u < 0.45 ? r.Tin : r.Tin + (r.Thot - r.Tin) * Math.min(1, (u - 0.45) / 0.35);
    return r.Thot;
  }
  function animate(dt) {
    const r = st.last; if (!r) return;
    st.t += Math.max(0, dt);
    const w = PATHW(r);
    for (const p of PATHS) {
      const on = p.kind === 'air' ? st.showAir : st.showWater;
      const weight = on ? w[p.key] || 0 : 0;
      const speed = p.kind === 'air' ? 0.08 + 0.32 * r.Q : 0.05 + 0.14 * r.waterFlow;
      const show = Math.round(p.n * Math.min(1, weight * 1.4 + (weight > 0 ? 0.25 : 0)));
      const B = (p.kind === 'air' ? ptsAir : ptsWat).geometry, PA = B.attributes.position.array, CA = B.attributes.color.array;
      for (let j = 0; j < p.n; j++) {
        const k = (p.j0 + j) * 3;
        if (j >= show || weight <= 0) { PA[k] = PA[k + 2] = 0; PA[k + 1] = -1000; continue; }
        const u = (((j / p.n) + st.t * speed / p.len) % 1 + 1) % 1;
        p.cv.getPointAt(u, pos); PA[k] = pos.x; PA[k + 1] = pos.y; PA[k + 2] = pos.z;
        const c = (p.kind === 'air' ? tempColor : coolColor)(tempAt(p.key, u, r)); col.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
        CA[k] = col.r; CA[k + 1] = col.g; CA[k + 2] = col.b;
      }
    }
    for (const o of [ptsAir, ptsWat]) { o.geometry.attributes.position.needsUpdate = true; o.geometry.attributes.color.needsUpdate = true; }
    // ventilador: gira según la velocidad que realmente le llega
    st.fanA -= dt * [0, 9, 16, 26][r.fanEff];
    H.fan.rotation.z = st.fanA;
  }
  function recompute() {
    const T = thermal();
    if (T) { for (const k of HEATKEYS) st[k] = T.st.heat[k]; st.fail = T.st.fail; st.on = T.st.on; st.ign = T.st.ign ?? T.st.on; }
    const r = heatSolve({ ...st, Tw: T ? T.st.Te : 20, flowW: T && T.r ? T.r.Qh : 0, amb: T ? T.st.amb : 18 });
    st.last = r; if (!st.active || !st.k) { st.k = target(); pose(); } return r;            // fuera de esta vista los mandos quedan altiro donde corresponde
  }
  function setCuts(on) {
    st.cut = on;
    if (on) planes.case.set(V(0, 0, 1), -(BX.z - 0.0002)); else planes.case.set(V(0, 1, 0), 1e4);   // abre la mitad izquierda
  }
  const pressMats = [];
  function bind(meshes) { pressMats.length = 0; meshes.forEach(m => pressMats.push(m)); }
  function paint(mode, colorMode) {
    const r = st.last; if (!r || mode !== 'cal' || colorMode !== 'real') return;
    for (const m of pressMats) {
      const ud = m.material.userData; if (ud.press !== 'hin' && ud.press !== 'hout') continue;
      const t = ud.press === 'hin' ? r.Tw : r.Tret, k = Math.max(0, Math.min(1, (t - 25) / 70)) * (r.waterFlow > 0.01 || !r.on ? 1 : 0.6);
      const c = coolColor(t);
      m.material.color.copy(ud.real).lerp(col.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace), 0.25 + 0.55 * k);
    }
    // la resistencia se entibia en las velocidades 1 y 2
    const rc = H.coil.material;
    if (r.resistorOn) { rc.emissive.set('#ff5a1a'); rc.emissiveIntensity = r.fanEff === 1 ? 0.7 : 0.45; }
    else if (!H.coil.userData.sel) { rc.emissive.setRGB(0, 0, 0); rc.emissiveIntensity = 0; }
  }
  function setActive(on) { ptsAir.visible = ptsWat.visible = on; st.active = false; recompute(); st.active = on; }

  recompute();
  return {
    planes, fan: H.fan, bind, paint, setCuts, setActive, recompute, water: WATER,
    tick(dt) { recompute(); const mov = glide(dt), run = st.on || (st.ign && st.fan > 0); if (run) animate(dt); return mov || run; },   // con contacto el ventilador sopla aunque el motor esté detenido
    // mandos de la calefacción: van al estado compartido del motor; el resto (lo que se muestra) queda aquí
    set(o) {
      const T = thermal();
      for (const k of HEATKEYS) if (k in o) { if (T) T.st.heat[k] = o[k]; else st[k] = o[k]; }
      for (const k of ['showAir', 'showWater']) if (k in o) st[k] = o[k];
      const r = recompute(); animate(0); return r;
    },
    link(fn) { thermal = fn; recompute(); },
    // para las pruebas y el dibujo del panel: deja los mandos donde van, sin esperar el movimiento
    settle() { recompute(); st.k = target(); pose(); animate(0); return st.mech; },
    get state() { return st; },
    get result() { return st.last; },
    groups: { caja: [H.core, H.fan, H.up, H.dn, H.link], palanca: [H.link], mandos: [fanKnob, knobs.mode, knobs.temp], admision: [IT.flap] },
  };
}
