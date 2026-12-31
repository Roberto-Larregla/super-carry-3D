// Tapa de válvulas del F10A, de chapa negra: panel plano al medio, dos escalones hacia la admisión y uno hacia el escape; la orilla de arriba va en ondas,
// una por cilindro, y la de abajo se mete frente a cada bujía. Cuatro pernos hundidos con su goma, tapa de aceite redonda, codo de goma del respiradero,
// grapa de los cables de bujía y gancho para levantar el motor. Medidas sacadas de fotos de un furgón gemelo (± 1 cm) y de las láminas 2, 10, 13 y 42 del
// catálogo; la forma de atrás, que no se ve, es supuesta. Ejes del motor: u, mm desde el cilindro 1 hacia adelante; n, hacia la admisión; a, desde el cigüeñal
import * as THREE from 'three';

export const COVER = 0.3556;                                                     // alto del panel, desde el cigüeñal
const PERNOS = [[24, 0.0490, 0.0195, 0.3447], [-12, -0.0280, 0.0170, 0.3448], [-194, 0.0520, 0.0195, 0.3447], [-230, -0.0280, 0.0170, 0.3448]];      // u, n, radio de la cazoleta y alto de su fondo, que es plano

export function buildCover({ P, X1, sect, cylY, cylZ, rbox, SH }) {
  const T = 'tapa_valvulas', LEN = 336, U0 = 53, W = 77.3, cos = Math.cos, mm = x => (x - X1(0)) * 1000;
  const hoyo = (u, z, y) => { for (const [bu, bn, r, a] of PERNOS) { const d = Math.hypot((u - bu) / 1000, z - bn); if (d < r && y > a) { const t = Math.min(1, (r - d) / 0.0045); y += (a - y) * t * t * (3 - 2 * t); } } return y; };
  // perfil atravesado, de la orilla del escape a la de la admisión: [n, a, cuánto se mete frente a la bujía, cuánto se mete entre cilindros]
  const E = [[-0.0815, 0.2735], [-0.0815, 0.2790], [-0.0768, 0.2806], [-0.0764, 0.2900, 0.0070], [-0.0748, 0.3030, 0.0120], [-0.0715, 0.3150, 0.0145], [-0.0655, 0.3262, 0.0135], [-0.0570, 0.3355, 0.0090], [-0.0460, 0.3432, 0.0035], [-0.0345, 0.3490], [-0.0245, 0.3522], [-0.0222, 0.3530]];
  const M = Array.from({ length: 21 }, (_, k) => [-0.0216 + 0.0432 * k / 20, COVER]), B = Array.from({ length: 6 }, (_, k) => [0.0221 + 0.0182 * k / 5, COVER - 0.0012]);
  const A = [[0.0409, 0.3530], [0.0450, 0.3527], [0.0495, 0.3520], [0.0540, 0.3506, 0, 0.0020], [0.0590, 0.3480, 0, 0.0055], [0.0640, 0.3440, 0, 0.0095], [0.0690, 0.3380, 0, 0.0125], [0.0730, 0.3300, 0, 0.0130], [0.0762, 0.3190, 0, 0.0110], [0.0780, 0.3050, 0, 0.0075], [0.0788, 0.2920, 0, 0.0050], [0.0790, 0.2806, 0, 0.0035], [0.0820, 0.2790, 0, 0.0035], [0.0820, 0.2735, 0, 0.0035]];
  const fino = L => L.flatMap((p, i) => { const q = L[i + 1]; if (!q) return [p]; const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.0021)); return Array.from({ length: n }, (_, k) => [0, 1, 2, 3].map(j => (p[j] || 0) + ((q[j] || 0) - (p[j] || 0)) * k / n)); });      // un punto cada 2 mm, para que las cazoletas salgan redondas
  const Q = [...E.slice(0, 3), ...fino(E.slice(3)), ...M, ...B, ...fino(A.slice(0, 12)), ...A.slice(12)], xs = [0, 0.6, 1.8, 3.6, 6, 9]; for (let d = 9; d < LEN - 11.5;) { d += PERNOS.some(b => Math.abs(U0 - d - b[0]) < 21) ? 1.9 : 4; xs.push(d); } xs.push(...[9, 6, 3.6, 1.8, 0.6, 0].map(d => LEN - d));
  P(T, sect(xs.map(d => X1(U0 - d)), x => {
    const u = mm(x), punta = Math.max(0, 1 - Math.min(U0 - u, u - (U0 - LEN)) / 9), fin = 0.0090 * (1 - Math.sqrt(Math.max(0, 1 - punta * punta)));
    const buj = Math.max(...[0, 1, 2, 3].map(k => { const d = Math.abs(u + 17 + k * W) / 21; return d < 1 ? cos(d * Math.PI / 2) ** 2 : 0; })), valle = 0.5 - 0.5 * cos(u / W * Math.PI * 2);
    return Q.map(([z, y, b = 0, v = 0]) => { const s = Math.sign(z), k = Math.min(1, Math.max(0, (y - 0.2790) / 0.0600)), lado = Math.min(1, Math.max(0, (Math.abs(z) - 0.0400) / 0.0300)); return [z - s * (b * buj + v * valle) - s * fin * lado, hoyo(u, z, y) - fin * k]; });
  }, 1.25, true), 'tapaN', SH);                                                   // abierta por abajo
  // marcas de molde: medias lunas pegadas a los escalones, y una suelta
  for (const [u, n, y] of [[-47, 0.0425, COVER - 0.0016], [17, 0.0245, COVER - 0.0006], [-80, -0.0228, COVER - 0.0006], [-107, -0.0228, COVER - 0.0006], [-153, -0.0228, COVER - 0.0006], [-6, -0.0080, COVER + 0.0001]]) P(T, cylY(0.0044, 0.0014, 22), 'tapaN', { p: [X1(u), y, n], ...SH });
  // pernos M6 × 65 hundidos, con su goma y su golilla
  for (const [u, n, , y] of PERNOS) { P(T, cylY(0.0122, 0.0040, 28), 'rubber', { p: [X1(u), y + 0.0018, n], casing: true }); P(T, cylY(0.0098, 0.0016, 28), 'bar', { p: [X1(u), y + 0.0045, n], casing: true }); P(T, cylY(0.0056, 0.0060, 6), 'plated', { p: [X1(u), y + 0.0080, n], casing: true }); }
  // tapa de llenado: lisa y redonda
  P(T, cylY(0.0245, 0.0100, 30), 'tapaN', { p: [X1(-103), COVER + 0.0010, 0.0450], ...SH }); P(T, new THREE.LatheGeometry([[0.0243, 0.0008], [0.0296, 0.0000], [0.0302, 0.0020], [0.0302, 0.0092], [0.0290, 0.0118], [0.0262, 0.0131], [0.0002, 0.0134]].map(q => new THREE.Vector2(...q)), 44), 'tapaC', { p: [X1(-103), COVER + 0.0040, 0.0450], ...SH });
  // grapa de los cables: escuadra zincada con su tornillo y una pinza de plástico más atrás
  { const x = X1(-168), y = COVER - 0.0010, z = 0.0430; P(T, rbox(0.0170, 0.0014, 0.0250, 0.0005), 'plated', { p: [x, y + 0.0012, z] }); P(T, cylY(0.0048, 0.0034, 18), 'plated', { p: [x, y + 0.0032, z + 0.0050] });
    P(T, rbox(0.0170, 0.0125, 0.0014, 0.0005), 'plated', { p: [x, y + 0.0070, z - 0.0130] }); P(T, rbox(0.0520, 0.0070, 0.0014, 0.0005), 'plated', { p: [x - 0.0180, y + 0.0118, z - 0.0144] });
    P(T, rbox(0.0360, 0.0016, 0.0090, 0.0007), 'dark', { p: [X1(-196), 0.3793, 0.0286] }); for (const d of [-178.8, -213.2]) P(T, rbox(0.0016, 0.0130, 0.0090, 0.0007), 'dark', { p: [X1(d), 0.3732, 0.0286] }); }
  // gancho para levantar el motor (10.8): pletina parada, tomada a la tuerca de arriba del primer conducto y con la punta de atrás doblada hacia la tapa
  { const z = 0.0930, y = 0.2735; for (const [w, h, d, q] of [[0.0200, 0.0400, 0.0028, [X1(-4), 0.2490, 0.0904]], [0.0690, 0.0230, 0.0028, [X1(14.5), y, z]], [0.0028, 0.0230, 0.0110, [X1(-19.5), y, 0.0889]]]) P('mult_adm', rbox(w, h, d, 0.0008), 'plated', { p: q });
    P('mult_adm', cylZ(0.0062, 0.0034, 22), 'dark', { p: [X1(38), y, z] }); }
}
