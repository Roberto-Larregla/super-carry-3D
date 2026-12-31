// Culata, sacada de las fotos del desarme en el manual (3-16 a 3-18, 3-41 y 3-42) y de sus dibujos con la culata dada vuelta (PDF 69 y 70), ± 3 mm. Por el lado
// de la admisión los conductos van de a dos, unidos por un marco con una ventana al medio; por el del escape, cada uno tiene su cara, con una oreja arriba y
// otra abajo, y entre ellos asoman los huecos de las bujías. Las alturas siguen los cortes a escala, bajados a donde la correa pone el árbol de levas
import * as THREE from 'three';
import { CYL_X } from './geom.js';
import { loft, smooth } from './frame3d.js';

const X1 = mm => (mm - 51) / 1000;
export const PUERTO = { adm: CYL_X.map(cx => cx - 0.0060), esc: CYL_X.map(cx => cx + 0.0170) };        // por dónde salen los conductos, del cilindro 1 al 4
// donde se aprietan los múltiples, [x, y]: la oreja de arriba y la de abajo de cada conducto
export const TOMA = { adm: PUERTO.adm.map(x => [[x + 0.0016, 0.2400], [x + 0.0185, 0.1980]]), esc: [[12.5, 49], [-66, -31], [-130, -164], [-208.6, -245]].map(([u, l]) => [[X1(u), 0.2362], [X1(l), 0.1990]]) };
const HUECO = CYL_X.map(cx => cx - 0.0170), RW = 0.0155, RC = 0.0325;                             // huecos de las bujías

export function buildHead({ P, sect, mix, holes, poly, hull, discX, lathe, cylX, cylY, cylZ, rbox, tube, MAINS, HEAD_TOP, CAM_Y, RK_Z, VX, VTILT, SH }) {
  const T = 'culata', C = { casing: true }, XA = X1(59), XZ = X1(-290), XI = X1(48), XF = X1(-281), pa = PUERTO.adm, pe = PUERTO.esc;
  const cerca = (x, L, h) => L.some(c => Math.abs(x - c) < h), entre = (x, h) => [[1, 0], [3, 2]].some(([a, b]) => x > pa[a] + h && x < pa[b] - h), wk = x => { let k = 0; for (const c of HUECO) { const d = Math.abs(x - c) / RW; if (d < 1) k = Math.max(k, Math.sqrt(1 - d * d)); } return k; };

  // ——— cuerpo ——— de adelante hacia atrás; contorno [z, y] en cada estación: costado de la admisión hacia abajo, costado del escape hacia arriba y cavidad
  const WELL = [[-0.0715, 0.1890], [-0.0725, 0.1945], [-0.0740, 0.1990], [-0.0755, 0.2040], [-0.0775, 0.2140], [-0.0790, 0.2240], [-0.0803, 0.2325], [-0.0560, 0.2125], [-0.0360, 0.2025], [-0.0270, 0.2145], [-0.0295, 0.2275], [-0.0540, 0.2495], [-0.0690, 0.2610], [-0.0795, 0.2668], [-0.0800, HEAD_TOP]];
  const corte = x => {
    const w = entre(x, 0.0170), u = w ? 0.0580 : 0.0735, m = w ? 0.0580 : cerca(x, pa, 0.0130) ? 0.0260 : 0.0735, q = entre(x, 0.0045) ? 0.0744 : 0.0768, b = cerca(x, pe, 0.0130) ? -0.0400 : -0.0690;
    const IN = [[0.0805, HEAD_TOP], [0.0805, 0.2668], [0.0782, 0.2645], [q, 0.2630], [q, 0.2502], [0.0740, 0.2465], [0.0735, 0.2330], [u, 0.2325], [u, 0.2267], [m, 0.2264], [m, 0.2008], [u, 0.2005], [u, 0.1995], [0.0735, 0.1990], [0.0715, 0.1890], [0.0460, 0.1890]], dc = Math.min(...CYL_X.map(c => Math.abs(x - c))), wc = Math.sqrt(Math.max(0, RC * RC - dc * dc));
    const CAM = Array.from({ length: 11 }, (_, k) => { const z = wc * Math.cos(k / 10 * Math.PI); return [z, 0.1890 + 0.0115 * Math.sqrt(Math.max(0, 1 - (dc * dc + z * z) / (RC * RC)))]; });      // cámara de combustión: con la empaquetadura, los 31 cm³ que pide la compresión de 8,8
    const OUT = mix([[-0.0715, 0.1890], [-0.0715, 0.1950], [-0.0690, 0.1985], [b, 0.1990], [b, 0.2240], [-0.0690, 0.2245], [-0.0690, 0.2330], [-0.0695, 0.2420], [-0.0720, 0.2470], [-0.0745, 0.2490], [-0.0755, 0.2510], [-0.0758, 0.2570], [-0.0760, 0.2645], [-0.0800, 0.2668], [-0.0800, HEAD_TOP]], WELL, wk(x));
    const e = Math.min(XA - x, x - XZ), dz = e < 0.010 ? 0.010 - Math.sqrt(Math.max(0, 0.0001 - (0.010 - e) ** 2)) : 0, y0 = e < 0.009 ? 0.1890 + 0.011 * (1 - Math.sqrt(Math.max(0, 1 - ((0.009 - e) / 0.009) ** 2))) : 0.1890;      // las puntas van redondeadas: en planta y abajo
    const abierta = x < XI && x > XF, atras = x < X1(-282.5);                                 // atrás, la esquina de abajo queda libre para la caja del distribuidor
    const R = [...IN, ...CAM, ...OUT].map(([z, y]) => { const s = Math.sign(z); z = Math.abs(z) > 0.05 ? z - s * dz : z; return [z, Math.max(y, y0, atras ? 0.206 : 0, atras && z > 0.046 ? 0.206 + (z - 0.046) * 1.15 : 0)]; });
    const cav = [[-0.069, HEAD_TOP], [-0.069, 0.251], [-0.056, 0.238], [-0.0190, 0.238], [-0.0120, 0.2350], [0.0120, 0.2350], [0.0190, 0.238], [0.056, 0.238], [0.069, 0.251], [0.069, HEAD_TOP]];       // al medio, una canal por donde pasan las puntas de las levas
    return [...R, ...cav.map(([z, y]) => [z * (abierta ? 1 : 0.9), abierta ? y : HEAD_TOP])];
  };
  const borde = [...pa.flatMap(c => [c - 0.013, c + 0.013]), ...pe.flatMap(c => [c - 0.013, c + 0.013]), ...[0.0170, 0.0045].flatMap(h => [pa[1] + h, pa[0] - h, pa[3] + h, pa[2] - h]), XI, XF, X1(-282.5)];
  const hx = [...new Set([...[0, 0.0004, 0.0015, 0.0033, 0.0060, 0.0090, 0.0100].flatMap(e => [XA - e, XZ + e]), ...CYL_X.flatMap(c => [0.0325, 0.0321, 0.0307, 0.0281, 0.0242, 0.0190, 0.0128, 0.0064, 0].flatMap(d => [c - d, c + d])), ...HUECO.flatMap(c => [0.0156, 0.0150, 0.0125, 0.008, 0].flatMap(d => [c - d, c + d])), ...borde.flatMap(x => [x - 0.00004, x + 0.00004])].map(x => +x.toFixed(6)))].sort((a, b) => b - a);
  P(T, sect(hx, corte), 'alu', SH);

  // ——— caras de los múltiples ———
  const cara = (S, z0, z1, k = 'alu') => P(T, new THREE.ExtrudeGeometry(S, { depth: z1 - z0, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, z0), k, C), caja = (x0, x1, y0, y1) => poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  const ZA = 0.0810, ZE = -0.0806, hoyo = (x, y, z) => P(T, cylZ(0.0041, 0.0006, 18), 'dark', { p: [x, y, z], ...C });
  pa.forEach((x, i) => {
    const s = new THREE.Shape(); s.absarc(x, 0.2135, 0.0203, 0, Math.PI * 2); cara(holes(s, [x, 0.2135, 0.0145]), 0.0690, ZA);
    const [[xu, yu], [xl, yl]] = TOMA.adm[i]; cara(poly(hull([[xu, yu - 0.0015, 0.0095], [xu, yu, 0.0095]])), 0.0690, ZA); cara(poly(hull([[xl, yl, 0.0085], [x + 0.0170, 0.2050, 0.0040]])), 0.0690, ZA);
    P(T, rbox(0.0048, 0.0200, 0.0060, 0.0010), 'alu', { p: [xu, 0.2565, 0.0765], ...C }); hoyo(xu, yu, ZA); hoyo(xl, yl, ZA);                                          // nervio que sube a la orilla de la tapa
  });
  for (const [a, b] of [[1, 0], [3, 2]]) {
    cara(caja(pa[a] + 0.0120, pa[b] - 0.0120, 0.2310, 0.2390), 0.0690, ZA); cara(caja(pa[a] + 0.0146, pa[b] - 0.0146, 0.1900, 0.1995), 0.0690, ZA);
    P(T, cylY(0.0080, 0.0340, 24), 'alu', { p: [(pa[a] + pa[b]) / 2, 0.2160, 0.0640], ...C });                                                       // en la ventana, el cañón del perno de culata
  }
  const rect = (x, y, a, b) => { const h = new THREE.Path(); [[-a, -b], [-a, b], [a, b], [a, -b]].forEach(([u, v], k) => (k ? h.lineTo(x + u, y + v) : h.moveTo(x + u, y + v))); h.closePath(); return h; };
  pe.forEach((x, i) => {
    const [[xu, yu], [xl, yl]] = TOMA.esc[i], l = Math.sign(xl - x), s = poly(hull([[x - 0.0125, 0.2030, 0.0055], [x + 0.0125, 0.2030, 0.0055], [x - 0.0125, 0.2200, 0.0055], [x + 0.0125, 0.2200, 0.0055], [xu, yu, 0.0105]]));
    s.holes.push(rect(x, 0.2115, 0.0130, 0.0120)); cara(s, ZE, -0.0680); cara(poly(hull([[xl, yl, 0.0095], [x + l * 0.0162, 0.2030, 0.0026], [x + l * 0.0162, 0.2160, 0.0026]])), ZE, -0.0680);
    P(T, rbox(0.0045, 0.0190, 0.0060, 0.0010), 'alu', { p: [xu, 0.2560, -0.0775], ...C }); hoyo(xu, yu, ZE); hoyo(xl, yl, ZE);
  });

  // ——— conductos ——— del asiento de cada válvula a su múltiple; el de escape termina cuadrado
  const boca = (x, z, k) => Array.from({ length: 36 }, (_, j) => { const t = j / 36 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), g = 2 / (2 + 6 * k); return [x + Math.sign(c) * Math.abs(c) ** g * (0.0128 + 0.0002 * k), 0.2115 + Math.sign(s) * Math.abs(s) ** g * (0.0128 - 0.0008 * k), z]; });
  CYL_X.forEach((cx, i) => {
    const a = cx + VX(1), e = cx + VX(-1), D = { ...C, double: true };
    P(T, tube([[a, 0.2000, 0.0205], [a, 0.2070, 0.0228], [a, 0.2135, 0.0345], [a, 0.2145, 0.0540], [pa[i], 0.2135, 0.0805]], 0.0138, false, 28), 'cast', D);
    P(T, tube([[e, 0.2000, -0.0205], [e, 0.2070, -0.0228], [e + 0.0015, 0.2130, -0.0345], [e + 0.0060, 0.2130, -0.0500], [pe[i], 0.2115, -0.0640]], 0.0128, false, 24), 'cast', D);
    P(T, smooth(loft([-0.0630, -0.0670, -0.0710, -0.0750, -0.0800].map((z, k) => boca(pe[i], z, k / 4)), false), 0.7), 'cast', D);
  });

  // asientos de las válvulas, metidos en la cámara
  CYL_X.forEach(cx => { for (const s of [1, -1]) { const q = P(T, lathe([[0.0158, 0.0010], [0.0178, 0.0006], [0.0178, 0.0052], [0.0142, 0.0052]].map(([r, h]) => [r * (s > 0 ? 1 : 0.95), h]), 36).rotateZ(Math.PI / 2), 'machined', { p: [cx + VX(s), 0.1953, s * 0.0168], ...C }); q.rotation.x = s * VTILT; } });

  // ——— frente y cara de atrás ———
  const XP = XA + 0.0022, orilla = (z, y, r) => [[z - r, -y], [z, -y + r], [z, y], [-z, y], [-z, -y + r], [-z + r, -y]].map(([a, b]) => [a, b + 0.2180]);
  P(T, discX(poly(orilla(0.0630, 0.0190, 0.0100)), 0.0034).translate(XP - 0.0017, 0, 0), 'alu', C);                                                        // cara trabajada de abajo, un poco más afuera
  for (let k = -5; k <= 5; k++) if (Math.abs(k) > 1) P(T, rbox(0.0020, 0.026, 0.003, 0.0009), 'alu', { p: [XP + 0.0006, 0.215, k * 0.0115], ...C });        // nervios finos, adelante (foto 3-14)
  // sellos de agua de Ø20 en su resalte: uno al frente, bajo el árbol, y otro al costado de la admisión, cerca de la punta. El catálogo da cinco; los demás no se ven en las fotos
  const sello = (R, h, giro, p) => { const m = (pf, k) => { const q = P(T, lathe(pf.map(([r, x]) => [r, x]), 32), k, { p, ...C }); q.rotation.y = giro; }; m([[R + 0.0012, -0.0020], [R, h], [0.0101, h], [0.0101, -0.0020]], 'alu'); m([[0.0100, h - 0.0024], [0.0100, h - 0.0006], [0.0092, h - 0.0002], [0.0082, h - 0.0010], [0.0076, h - 0.0024], [0.0003, h - 0.0024]], 'zinc'); };
  sello(0.0165, 0.0012, 0, [XP, 0.2130, 0]); sello(0.0140, 0.0030, -Math.PI / 2, [X1(32), 0.2110, 0.0735]);
  P(T, lathe([[0.0262, XA - 0.0010], [0.0256, XA + 0.0016], [0.0222, XA + 0.0016], [0.0222, XA - 0.0010]], 40).translate(0, CAM_Y, 0), 'alu', C);                    // boca del árbol, con su retén
  P(T, lathe([[0.0221, XA - 0.0008], [0.0221, XA + 0.0008], [0.0180, XA + 0.0010], [0.0150, XA + 0.0002], [0.0136, XA + 0.0010], [0.0136, XA - 0.0008]], 40).translate(0, CAM_Y, 0), 'rubber', C);
  for (const s of [1, -1]) { P(T, cylX(0.0072, 0.0014, 22), 'alu', { p: [XA + 0.0006, 0.2485, s * 0.0435], ...C }); P(T, cylX(0.0031, 0.0018, 16), 'dark', { p: [XA + 0.0006, 0.2485, s * 0.0435], ...C }); }        // donde se toma la tapa de adentro de la correa

  // ——— por dentro ——— apoyos del árbol: cinco torres con el agujero de Ø44, que también llevan los ejes de los balancines
  const tw = holes(poly([[-0.030, 0.2330], [0.030, 0.2330], [0.037, 0.2380], [0.034, 0.262], [0.0245, 0.296], [0.019, 0.306], [0.0115, 0.306], [0.006, 0.290], [-0.006, 0.290], [-0.0115, 0.306], [-0.019, 0.306], [-0.0245, 0.296], [-0.034, 0.262], [-0.037, 0.2380]]), [0, CAM_Y, 0.0222]);
  MAINS.forEach(([x]) => { P(T, discX(tw, 0.016, 16).translate(x, 0, 0), 'alu', SH);
    for (const s of [1, -1]) { P(T, cylY(0.0055, 0.006, 6), 'chrome', { p: [x, 0.3085, s * RK_Z] }); P(T, cylY(0.0085, 0.009, 6), 'chrome', { p: [x, 0.2425, s * 0.043], ...C }); } });      // pernos de los ejes y de la culata
}
