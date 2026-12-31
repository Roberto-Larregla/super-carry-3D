// Caja de fusibles, según las fotos de la de este furgón sin su tapa y con la tapa en la mano: base negra de 44 × 95 mm con 14 fusibles de pala en dos
// columnas de siete, cada 11,9 mm, y tapa café de 91 × 52 mm con los nombres en relieve y tres ventanitas por donde se ven los fusibles de repuesto.
// Medidas sacadas de las fotos, con un fusible de pala como regla (19,1 × 5,1 mm). El fondo de la base y el de la tapa son estimados.
import * as THREE from 'three';
import { FUSES } from './elecsim.js';

const PASO = 0.0119, COL = 0.0108, KIND = { 5: 'fuseO', 10: 'fuseR', 15: 'fuseB', 20: 'fuseY' };
export const fusePos = i => [-0.0048, 0.0340 - (i % 7) * PASO, (i < 7 ? -1 : 1) * COL];      // los siete primeros de FUSES van a la izquierda, de arriba hacia abajo
// lo escrito en la tapa, que se lee de lado: su fila de arriba es la columna izquierda. [ancho en casillas, amperes, nombres]
const ARRIBA = [['10A', ''], ['10A', ''], ['10A', 'STOP'], ['10A', 'DOME', 'HORN'], ['5A', 'LICENSE'], ['5A', 'TAIL', 'R'], ['5A', 'TAIL', 'L']];
const ABAJO = [['15A', 'IG·COIL', 'METER'], ['15A', 'HEATER'], ['15A', 'REAR', 'DEFG'], ['15A', 'WIPER', 'WASHER'], ['10A', 'TURN', 'BACK'], ['10A', 'HAZARD'], ['15A', 'RADIO', 'CIGAR']];

export function buildFuses(ctx, A, fg) {
  const { rbox } = ctx, K = (geo, kind, p, o = {}) => A('fusibles', geo, kind, { parent: fg, ex: null, p, ...o });
  // ——— base: orejas arriba y abajo, agujero en cruz, ranuras entre fusible y fusible, ganchos que toman la tapa y lengüeta
  K(rbox(0.0200, 0.0960, 0.0440, 0.0014), 'dark', [0.0100, 0.0003, 0]); K(rbox(0.0024, 0.0840, 0.0017, 0.0006), 'dark', [-0.0009, -0.0015, 0]);
  K(rbox(0.0090, 0.0052, 0.0518, 0.0011), 'dark', [0.0050, 0.0452, 0]); K(rbox(0.0110, 0.0086, 0.0518, 0.0012), 'dark', [0.0040, -0.0436, 0]); K(rbox(0.0030, 0.0130, 0.0096, 0.0008), 'dark', [0.0060, -0.0520, -0.0093]);
  for (const [h, w, y] of [[0.0083, 0.0030, 0.0428], [0.0042, 0.0115, 0.0434]]) K(rbox(0.0010, h, w, 0.0002), 'seam', [0.0002, y, 0]);
  K(rbox(0.0010, 0.0040, 0.0167, 0.0004), 'seam', [-0.0012, -0.0424, 0.0008]);
  for (const s of [-1, 1]) {
    K(rbox(0.0024, 0.0028, 0.0028, 0.0004), 'dark', [-0.0009, 0.0424, s * 0.0188]);
    for (const y of [0.0330, 0.0255, -0.0290, -0.0350]) K(rbox(0.0040, 0.0024, 0.0040, 0.0005), 'dark', [0.0130, y, s * 0.0232]);
    for (const [y, d] of [[0.0200, 1], [-0.0185, -1]]) { K(rbox(0.0060, 0.0020, 0.0052, 0.0006), 'dark', [0.0070, y - d * 0.0030, s * 0.0238]); K(rbox(0.0060, 0.0076, 0.0018, 0.0006), 'dark', [0.0070, y, s * 0.0260]); }
    for (let k = 0; k < 6; k++) K(rbox(0.0010, 0.0030, 0.0186, 0.0003), 'seam', [0.0003, 0.0340 - (k + 0.5) * PASO, s * COL]);
  }
  // ——— fusibles de pala: cuerpo de color, los dos contactos donde se prueba y el número
  FUSES.forEach((F, i) => { const [x, y, z] = fusePos(i); K(rbox(0.0106, 0.0051, 0.0191, 0.0011), KIND[F.A], [x, y, z], { press: 'e_fu' + i });
    for (const d of [-0.0058, 0.0058]) K(rbox(0.0008, 0.0013, 0.0028, 0.0003), 'chrome', [x - 0.0052, y, z + d]); });
  { const c = document.createElement('canvas'); c.width = 192; c.height = 64; const x = c.getContext('2d'), N = [5, 10, 15]; x.font = 'bold 50px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff6ec'; N.forEach((n, k) => x.fillText(n, 32 + k * 64, 34));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const P = [], U = [], I = [], w = 0.0024, X = -0.01015;
    FUSES.forEach((F, i) => { const [, y, z] = fusePos(i), k = N.indexOf(F.A); [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([a, b]) => { P.push(X, y + b * w, z + a * w); U.push((k + (a + 1) / 2) / 3, (b + 1) / 2); }); I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })); ctx.regMesh(m, 'fusibles', fg); m.userData.face = true; m.userData.dyn = true; }
  // conectores de atrás: el verde asoma por la izquierda (foto); de los otros dos salen los mazos hacia arriba y hacia abajo
  K(rbox(0.0180, 0.0165, 0.0200, 0.0015), 'plugG', [0.0290, 0.0085, -0.0200]); for (const y of [0.0340, -0.0365]) K(rbox(0.0110, 0.0150, 0.0280, 0.0015), 'plastic', [0.0250, y, 0]);

  // ——— tapa, en sus propios ejes: a, hacia donde se lee (arriba); b, hacia la fila de arriba de lo escrito (izquierda); c, hacia el que mira
  const tapa = new THREE.Group(); fg.add(tapa);
  const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0)), W = 0.0910, H = 0.0517, FW = 0.0830, FH = 0.0425;
  const rr = (P, w, h, r, x = 0, y = 0) => { const a = w / 2, b = h / 2; P.moveTo(x - a + r, y - b); P.lineTo(x + a - r, y - b); P.quadraticCurveTo(x + a, y - b, x + a, y - b + r); P.lineTo(x + a, y + b - r); P.quadraticCurveTo(x + a, y + b, x + a - r, y + b); P.lineTo(x - a + r, y + b); P.quadraticCurveTo(x - a, y + b, x - a, y + b - r); P.lineTo(x - a, y - b + r); P.quadraticCurveTo(x - a, y - b, x - a + r, y - b); return P; };
  const T = (sh, c, depth, bev = 0, kind = 'fusebox') => A('fusibles', new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: !!bev, bevelSize: bev, bevelThickness: bev, bevelSegments: 4, curveSegments: 8 }).translate(0, 0, c).applyMatrix4(M), kind, { parent: tapa, ex: null });
  const muro = rr(new THREE.Shape(), W, H, 0.0045); muro.holes.push(rr(new THREE.Path(), W - 0.0032, H - 0.0032, 0.0032)); T(muro, 0.0005, 0.0175);
  const B = 0.0016, borde = rr(new THREE.Shape(), W - 2 * B, H - 2 * B, 0.0034); borde.holes.push(rr(new THREE.Path(), FW + 0.0004 + 2 * B, FH + 0.0004 + 2 * B, 0.0016)); T(borde, 0.0180, 0.0010, B);
  const VENT = [-0.0248, 0.0003, 0.0248], placa = rr(new THREE.Shape(), FW + 0.0020, FH + 0.0020, 0.0010); for (const a of VENT) placa.holes.push(rr(new THREE.Path(), 0.0087, 0.0030, 0.0003, a, 0.0003)); T(placa, 0.0188, 0.0012);
  for (const [k, a] of [[20, VENT[1]], [15, VENT[2]]]) { const g = rbox(0.0191, 0.0122, 0.0048, 0.0012).translate(a, 0.0003, 0.0160).applyMatrix4(M); A('fusibles', g, KIND[k], { parent: tapa, ex: null }); }              // repuestos: uno amarillo y uno azul
  { // lo que dice la tapa, a 16 puntos por milímetro, sin la marca
    const c = document.createElement('canvas'); c.width = 1328; c.height = 680; const x = c.getContext('2d'), X = [0, 198, 392, 582, 768, 954, 1138, 1328], Y = [0, 86, 304, 362, 592, 680];
    x.fillStyle = '#6b4034'; x.fillRect(0, 0, c.width, c.height);
    const raya = (a, b, d, e) => { for (const [o, k] of [[2.5, '#3a2019'], [0, '#a0766a']]) { x.strokeStyle = k; x.lineWidth = 3; x.beginPath(); x.moveTo(a + o, b + o); x.lineTo(d + o, e + o); x.stroke(); } };
    const txt = (t, u, v, h, max) => { x.font = `600 ${h * 1.36}px Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; for (const [o, k] of [[3, '#301a14'], [0, '#e2cabf']]) { x.fillStyle = k; x.fillText(t, u + o, v + h / 2 + o, max); } };
    raya(2, 2, 1324, 2); raya(2, 2, 2, 676); raya(1324, 2, 1324, 676); raya(2, 676, 1324, 676); for (const v of Y.slice(1, 5)) raya(0, v, 1328, v);
    for (let k = 1; k < 7; k++) { raya(X[k], Y[1], X[k], k === 1 ? 180 : Y[2]); raya(X[k], Y[3], X[k], Y[4]); } raya(0, 180, X[2], 180);
    txt('USE THE DESIGNATED FUSES ONLY', 664, 45, 56, 1180); txt('HEAD   R - L', X[2] / 2, 246, 46, 330);
    [[ARRIBA, 132, 236], [ABAJO, 414, 500]].forEach(([Q, v0, v1]) => Q.forEach(([a, ...n], k) => { const u = (X[k] + X[k + 1]) / 2, m = X[k + 1] - X[k] - 18; txt(a, u, v0, 58, m); n = n.filter(Boolean); n.forEach((t, j) => txt(t, u, n.length === 1 ? v1 : v1 - 30 + j * 62, 42, m)); }));
    for (const a of VENT) x.clearRect((a + FW / 2) * 16000 - 70, 340 - 0.0003 * 16000 - 24, 140, 48);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH).translate(0, 0, 0.0202).applyMatrix4(M), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, metalness: 0, alphaTest: 0.5 })); ctx.regMesh(m, 'fusibles', tapa); m.userData.face = true; m.userData.dyn = true; }
  return { tapa, FUSEPOS: FUSES.map((_, i) => fusePos(i)), abrir: on => tapa.position.set(...(on ? [-0.0340, -0.1080, 0] : [0, 0, 0])) };      // abierta, la tapa queda más abajo, mirando igual que los fusibles
}
