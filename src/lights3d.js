// Luces interiores y de patente. Adelante, una luz negra de dos brazos que abrazan la base del espejo; atrás, otra gris y rectangular,
// atravesada en el techo; y dos luces chicas bajo la moldura de la patente. Formas: láminas 50 y 52 del catálogo. El tamaño sale de sus
// ampolletas y de fotos de un furgón gemelo: ahí también se leyó el lugar de la de atrás (±12 cm) y la separación de las de patente (±1 cm).
import * as THREE from 'three';
import { RECESS, xRear } from './body3d.js';
import { hull } from './engine3d.js';
import { loft, outward, plate, smooth } from './frame3d.js';
import { inset } from './inner3d.js';
import { fillet } from './shift3d.js';

export const PLATE_Z = 0.105, LAMP2 = { x: -1.380, y: 1.7580 };                       // luces de patente (|z|) y luz de atrás del techo
const V = (...a) => new THREE.Vector3(...a);

export function buildLights(ctx, BD) {
  const { rbox, cylX, cylY, cylZ } = ctx, O = [0, 0, 0], out = [];
  const L = (geo, kind, p = O, o = {}) => ctx.add('luces', geo, kind, { parent: BD.body, p, body: 'lamp', ex: null, ...o });
  const lit = (m, id) => { m.userData.dyn = true; m.userData.lamp = id; out.push(m); return m; };
  const cap = (rings, k = 0.7) => smooth(outward(loft(rings)), k);

  // ════════ adelante: base negra y lente, en U, inclinadas como el frente del techo ════════
  { const P0 = [0.2220, 1.6398], e = [-0.8640, 0.5035], n = [-0.5035, -0.8640], H = u => 0.0115 + 0.0185 * Math.max(0, u) / 0.092;                      // u: hacia atrás por el techo; n: hacia la cabina
    const at = (u, z, h) => [P0[0] + e[0] * u + n[0] * h, P0[1] + e[1] * u + n[1] * h, z];
    const U = fillet([[-0.0030, 0.0345], [-0.0030, 0.0540], [0.0300, 0.0555], [0.0920, 0.0530], [0.0920, -0.0530], [0.0300, -0.0555], [-0.0030, -0.0540], [-0.0030, -0.0345], [0.0385, -0.0345], [0.0385, 0.0345]], [0.006, 0.008, 0.02, 0.012, 0.012, 0.02, 0.008, 0.006, 0.007, 0.007], 5);
    const ring = (d, k, a = 0) => inset(U, d).map(([u, z]) => at(u, z, a + H(u) * k));
    L(cap([ring(0.0012, 0, 0.0003), ring(0, 0, 0.0016), ring(0, 0.44)]), 'dark'); lit(L(cap([ring(0.0009, 0.44), ring(0.0009, 0.78), ring(0.0021, 0.92), ring(0.0052, 1)]), 'lamp'), 'inner');
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...n, 0)), z = 0;                                                               // interruptor corredizo, al medio del borde de atrás
    L(rbox(0.0060, 0.0050, 0.0140, 0.0012), 'dark', at(0.0935, z, H(0.0920) * 0.26)).quaternion.copy(q); }

  // ════════ atrás: base gris con su lente; el interruptor queda en la punta del lado del conductor ════════
  { const { x, y } = LAMP2, R = (z0, z1, w, r) => fillet([[x - w, z0], [x + w, z0], [x + w, z1], [x - w, z1]], r, 5), B = R(-0.0625, 0.0625, 0.0275, 0.010), C = R(-0.0290, 0.0575, 0.0225, 0.0115), ring = (P, d, h) => inset(P, d).map(([a, z]) => [a, y - h - 0.0021 * (z / 0.0625) ** 2, z]);
    L(cap([ring(B, 0.0006, 0), ring(B, 0, 0.0050), ring(B, 0.0008, 0.0072), ring(B, 0.0030, 0.0084)]), 'lining2'); lit(L(cap([ring(C, 0, 0.0082), ring(C, 0.0006, 0.0150), ring(C, 0.0030, 0.0192), ring(C, 0.0080, 0.0212)]), 'lamp'), 'inner');
    L(rbox(0.0300, 0.0016, 0.0190, 0.0006), 'handle', [x, y - 0.0106, -0.0455]); L(rbox(0.0060, 0.0040, 0.0100, 0.0012), 'dark', [x + 0.0060, y - 0.0125, -0.0455]); for (const [a, z] of [[-0.0180, -0.0550], [0.0180, -0.0550]]) L(cylY(0.0022, 0.0012, 12), 'chrome', [x + a, y - 0.0106, z]); }

  // ════════ patente: dos luces iguales que cuelgan del techo del hueco, cada una con sus dos orejas y sus tornillos ════════
  for (const s of [1, -1]) {
    const c = [xRear(RECESS.y1) + 0.0090, 0.9970, s * PLATE_Z], ear = [[0, 0, 0.0146], [-0.0035, 0.0215, 0.0050], [0.0035, -0.0215, 0.0050]], pt = k => hull(ear.map(([a, b, r]) => [a, b, r - k]), 24), at = (P, y) => P.map(([a, b]) => [c[0] + a, y, c[2] + b]);
    L(plate(pt(0), -0.0018, 0).translate(...c), 'rubber'); L(plate(pt(0.0006), -0.0034, -0.0018).translate(...c), 'lens');
    const dome = k => hull([[-0.0015, 0, 0.0132 * k], [0.0075 * k, 0.0070 * k, 0.0050 * k], [0.0075 * k, -0.0070 * k, 0.0050 * k]], 24);
    lit(L(cap([at(dome(1), c[1] - 0.0033), at(dome(0.99), c[1] - 0.0080), at(dome(0.93), c[1] - 0.0106), at(dome(0.76), c[1] - 0.0121), at(dome(0.45), c[1] - 0.0127)]), 'lamp'), 'plate');
    for (const [a, b] of [[-0.0035, 0.0215], [0.0035, -0.0215]]) { L(cylY(0.0030, 0.0014, 14), 'chrome', [c[0] + a, c[1] - 0.0041, c[2] + b]); L(cylY(0.0034, 0.0030, 6), 'zinc', [c[0] + a, c[1] + 0.0030, c[2] + b]); }
    L(cylY(0.0092, 0.0120, 18), 'dark', [c[0], c[1] + 0.0060, c[2]]);                                                                                          // portalámparas, por dentro
  }
  void cylX; void cylZ;
  return out;
}
