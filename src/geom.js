// Geometría común del modelo (metros). Ejes del furgón: x hacia adelante, y hacia arriba,
// z hacia la DERECHA (+z = lado acompañante; −z = lado izquierdo = conductor en Chile).
// Marco del motor: x = eje del cigüeñal (+x = polea, adelante), y = eje de los cilindros,
// +z = lado admisión (carburador), −z = lado escape (bujías). El cigüeñal está en (0, 0, 0) y x = 0 es la cara de adelante del block.
export const WB = 1.84, TF = 1.21, TR = 1.20, RW = 0.28;   // RW: radio bajo carga del 175/70 R13 (Ø libre 575 mm)
export const PCD = 0.05715, STUD0 = 0.2;   // tuercas de rueda: cuatro en un círculo de 114,3 mm (lo mide el corte 16-19 del manual), y el ángulo de la primera
export const SEAT = 0.712;                  // cara de arriba de la plataforma de los asientos: leída en ocho fotos de un furgón gemelo (±1 cm)
export const PISO = 0.5605;                 // cara de arriba del piso de carga, sin los nervios: leída en fotos de un furgón gemelo (±1 cm) y pasada a la altura de éste
export const LIFT = 0.019;                 // cuánto más arriba que en el dibujo del manual va el frente del bastidor: vacío, el furgón queda más alto respecto de las ruedas. Así los largueros tocan el piso de la cabina, y la cuna queda como en dos fotos de un furgón gemelo
export const TILT = -0.87;                 // ≈ 50°: culata hacia la izquierda, admisión arriba (corte del manual: 49,3°)
// Lugar del motor. A lo largo, tres fotos de este furgón bajo el asiento del copiloto: el cilindro 1 va en x −0,280 (±1 cm). Altura e inclinación, fotos de un
// furgón gemelo con los asientos levantados y por debajo: el cigüeñal, a 38,7 cm del suelo adelante (±0,5); el motor y la caja bajan 2,3° hacia atrás (±1°)
export const ENG = [-0.229, 0.387, 0.035], PITCH = 0.040;
export const CYL_X = [-0.051, -0.1283, -0.2056, -0.283];   // cilindros 1..4 (1 = lado polea), cada 77,3 mm
export const FIRE_OFF = [0, 540, 180, 360];           // desfase del ciclo (°) → orden 1-3-4-2
export const DIR = -1;                     // giro horario visto desde la polea

// Cinemática (m): radio de codo = carrera/2; biela entre centros, altura de compresión y altura del block, medidas en el manual
export const R = 0.036, L = 0.120, CH = 0.0312, DECK = 0.1874, BORE_R = 0.03275;

// puntal delantero: eje del tubo, de su punta de abajo (S) al apoyo bajo el asiento (T); z hacia afuera. La altura del apoyo sale de fotos de un furgón
// gemelo con los asientos levantados (±1 cm): vacío, va 26 mm más alto que en el dibujo del manual
export const STRUT = { S: [-0.0114, 0.277, 0.491], T: [-0.049, 0.680, 0.456] };

// columna de dirección: centro del volante y dirección hacia el conductor. Medida en seis fotos de un furgón gemelo: el volante va casi encima del
// borde del asiento, 29 cm a la izquierda del centro del furgón e inclinado 34°
export const COLUMN = { c: [0.1195, 1.1758, -0.2900], n: [-0.5650, 0.8251, 0] };

export function engToWorld([x, y, z]) {
  const c = Math.cos(TILT), s = Math.sin(TILT), C = Math.cos(PITCH), S = Math.sin(PITCH), Y = y * c - z * s;
  return [ENG[0] + x * C - Y * S, ENG[1] + x * S + Y * C, ENG[2] + y * s + z * c];
}
export function worldToEng([x, y, z]) {
  const c = Math.cos(TILT), s = Math.sin(TILT), C = Math.cos(PITCH), S = Math.sin(PITCH), X = x - ENG[0], H = y - ENG[1], Z = z - ENG[2], Y = -X * S + H * C;
  return [X * C + H * S, Y * c + Z * s, -Y * s + Z * c];
}

// Ciclo de 4 tiempos: φ = 0 inicio de admisión (PMS)
export const PHASES = [
  { id: 0, name: 'Admisión', color: '#3d8fd1' },
  { id: 1, name: 'Compresión', color: '#d49a1a' },
  { id: 2, name: 'Explosión', color: '#d9482b' },
  { id: 3, name: 'Escape', color: '#8c8a86' },
];
export const cyclePhi = (thetaDeg, i) => (((thetaDeg - FIRE_OFF[i]) % 720) + 720) % 720;
export const phaseOf = phi => Math.floor(phi / 180) % 4;

// frente del motor: [a lo largo del cilindro, hacia la admisión] desde el cigüeñal, y radios de trabajo de la correa dentada (m)
export const CAM_Y = 0.258, PUMP = [0.123, 0.043], ALT = [0.0414, 0.2044], TENS = [0.166, 0.019];
export const TBELT = { crank: 0.0296, cam: 0.0600, tens: 0.025, th: 0.0034 };
// correa cerrada en el plano (y, z): poleas en el orden en que las recorre; s = 1 la abraza por dentro del lazo, −1 la empuja por el lomo
export function beltPath(C, N = 260) {
  const J = C.map((c, i) => {
    const d = C[(i + 1) % C.length], dy = d.y - c.y, dz = d.z - c.z, al = Math.atan2(dz, dy) - Math.asin((d.s * d.r - c.s * c.r) / Math.hypot(dy, dz)), ny = -Math.sin(al), nz = Math.cos(al);
    return { a: [c.y - c.s * c.r * ny, c.z - c.s * c.r * nz], b: [d.y - d.s * d.r * ny, d.z - d.s * d.r * nz] };
  });
  const P = [];
  J.forEach((j, i) => {
    const c = C[(i + 1) % C.length], k = J[(i + 1) % J.length], t0 = Math.atan2(j.b[1] - c.z, j.b[0] - c.y); let t1 = Math.atan2(k.a[1] - c.z, k.a[0] - c.y);
    if (c.s > 0) while (t1 < t0) t1 += Math.PI * 2; else while (t1 > t0) t1 -= Math.PI * 2;
    P.push(j.a); const n = Math.max(2, Math.ceil(Math.abs(t1 - t0) / 0.05));
    for (let q = 0; q <= n; q++) { const t = t0 + (t1 - t0) * q / n; P.push([c.y + Math.cos(t) * c.r, c.z + Math.sin(t) * c.r]); }
  });
  const cum = [0]; for (let i = 1; i <= P.length; i++) { const a = P[i - 1], b = P[i % P.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const len = cum[cum.length - 1];
  const at = s => { s = ((s % len) + len) % len; let j = 1; while (cum[j] < s) j++; const a = P[j - 1], b = P[j % P.length], t = (s - cum[j - 1]) / (cum[j] - cum[j - 1] || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const frame = s => { const p = at(s), q = at(s + 0.002), m = at(s - 0.002); let ty = q[0] - m[0], tz = q[1] - m[1]; const l = Math.hypot(ty, tz) || 1; ty /= l; tz /= l; return { p, t: [ty, tz], o: [tz, -ty] }; };
  return { len, N, frame };
}
export const timingLoop = () => beltPath([{ y: 0, z: 0, r: TBELT.crank, s: 1 }, { y: CAM_Y, z: 0, r: TBELT.cam, s: 1 }, { y: TENS[0], z: TENS[1], r: TBELT.tens + TBELT.th, s: -1 }]);

// estanque de bencina: centro y medidas (m). Contorno en planta (plan: [x, z]), de la hoja 4-17 del manual; fondo, frente y orilla derecha, de dos fotos de un
// furgón gemelo, una por debajo y otra de costado (±1 cm); alto, el que da los 37 litros sin tocar los travesaños (supuesto): la punta de adelante es más baja. La esquina de
// adelante del lado de la caja va 1 cm más recogida que en la hoja, para librar sus pernos
export const TANK = { p: [-1.340, 0.35725, 0.2415], s: [0.720, 0.1975, 0.287], front: 0.4240,
  plan: [[-0.980, 0.173], [-0.980, 0.374], [-1.006, 0.385], [-1.440, 0.385], [-1.686, 0.338], [-1.700, 0.322], [-1.700, 0.148], [-1.680, 0.128], [-1.450, 0.100], [-1.130, 0.104], [-1.060, 0.137], [-1.006, 0.159]] };

// Mazo de cables del costado de la cabina (recorrido supuesto, sin cruzar el espacio de las piernas): baja por el rincón de adelante, sigue por el borde del
// piso, rodea el paso de rueda y entra a la caja de los asientos por una goma, abajo, entre el radiador y la torre del puntal. Sobre las torres no cabe: van
// casi a ras de la plataforma. z: distancia al centro en el rincón, con signo; h: radio del cable más lo que lo separa de la lata. De adelante hacia atrás;
// las puntas las pone cada cable.
export const SIDE_GROM = [0.1170, 0.4830, 0.3310];
const corner = z => Math.min(0.606, 0.545 + Math.sqrt(Math.max(0, 0.059 ** 2 - Math.max(0, Math.abs(z) - 0.577) ** 2)));      // cara de adentro del rincón del pilar
export const sideRun = (z, h = 0.0072) => { const s = Math.sign(z), d = Math.abs(z) - 0.5785; return [[corner(z) - h, 0.690, z], [corner(z) - h, 0.590, z], [corner(z) - h, 0.510, z], [0.597 - h, 0.4680 + h, z], [0.572 - h, 0.4590 + h, z], [0.480, 0.4590 + h, z],
  [0.4000, 0.4590 + h, s * (0.5745 + d)], [0.3620 - d * 0.6, 0.4590 + h, s * (0.5570 + d * 0.6)], [0.3440 - d, 0.4590 + h, s * 0.5180], [0.3400 - d, 0.4590 + h, s * 0.4500], [0.3330 - d * 0.7, 0.4592 + h, s * (0.4040 - d * 0.4)], [0.3080, 0.4595 + h, s * (0.3790 - d)],
  [0.2300, 0.4595 + h, s * (0.3765 - d)], [0.1650, 0.4610 + h, s * (0.3720 - d)], [0.1370, 0.4670 + h, s * (0.3480 - d)], [SIDE_GROM[0], 0.4710 + h, s * (SIDE_GROM[2] - d)], [0.0980, 0.4750 + h, s * (0.3240 - d)]]; };
// corre un recorrido u hacia la derecha del que avanza por él y v hacia arriba: así van juntos los cables de un mismo mazo
export const beside = (P, u, v) => P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...t), h = Math.hypot(t[0], t[2]) || 1e-6, n = [-t[2] / h, 0, t[0] / h], w = [-t[0] * t[1] / (h * L), h / L, -t[2] * t[1] / (h * L)]; return p.map((q, k) => q + n[k] * u + w[k] * v); });

// De la goma al larguero izquierdo: el mazo pasa entre el radiador y la torre, se tiende sobre la pestaña de adentro del larguero, bajo los dos depósitos, y
// sigue por ahí hasta detrás de los asientos (en un furgón gemelo los cables van por ese costado; medidas supuestas). d: cuánto se corre hacia adentro; v, hacia arriba
export const BOX = [[0.0980, 0.4826, -0.3353], [0.0660, 0.4772, -0.3280], [0.0300, 0.4712, -0.3165], [-0.0100, 0.4670, -0.3040], [-0.0600, 0.4645, -0.3035], [-0.1100, 0.4645, -0.3090], [-0.1600, 0.4645, -0.3145], [-0.2100, 0.4645, -0.3225], [-0.2600, 0.4645, -0.3405], [-0.3100, 0.4645, -0.3615], [-0.3600, 0.4645, -0.3770], [-0.4050, 0.4645, -0.3840], [-0.4600, 0.4645, -0.3845], [-0.5100, 0.4645, -0.3850], [-0.5550, 0.4645, -0.3970], [-0.6100, 0.4645, -0.4105], [-0.7000, 0.4680, -0.4150], [-0.7800, 0.4705, -0.4140], [-0.8200, 0.4775, -0.4110], [-0.8550, 0.4830, -0.4080]];
export const boxRun = (d, v = 0) => beside(BOX, -d, v);

// Arnés n.º 5, el que va a los focos de atrás (lámina 54 del catálogo): desde ahí sigue bajo el piso de carga, tomado a la pared de
// adentro del larguero izquierdo y bajo los travesaños; delante del portalón se reparte, y cada rama cruza su larguero por el agujero que éste trae ahí.
// Medidas supuestas, dentro de ese recorrido
export const TRUNK = [[-0.855, 0.4830, -0.4080],
  [-0.900, 0.4800, -0.3910], [-0.940, 0.4860, -0.3880], [-0.985, 0.4898, -0.3880], [-1.080, 0.4898, -0.3880], [-1.120, 0.4830, -0.3910], [-1.190, 0.4750, -0.4030], [-1.265, 0.4780, -0.3940], [-1.320, 0.4800, -0.3845], [-1.375, 0.4800, -0.3860], [-1.435, 0.4850, -0.3980], [-1.540, 0.4950, -0.4050], [-1.620, 0.4990, -0.4074], [-1.697, 0.5000, -0.4076], [-1.775, 0.4990, -0.4074], [-1.860, 0.4980, -0.4060], [-1.980, 0.4970, -0.4060], [-2.090, 0.4930, -0.4050], [-2.195, 0.4940, -0.4020], [-2.235, 0.5120, -0.3940], [-2.262, 0.5330, -0.3830]];
export const trunkRun = d => TRUNK.map(([x, y, z]) => (x < -1.60 && x > -1.80 ? [x, y - d, z] : [x, y - d * 0.70, z + d * 0.72]));   // otro cable, a la distancia d
const TAIL = [[-2.290, 0.5280, 0.3850], [-2.3060, 0.5110, 0.4010], [-2.3090, 0.5087, 0.4180], [-2.3090, 0.5087, 0.4780], [-2.3085, 0.5110, 0.4960], [-2.3060, 0.5240, 0.5300], [-2.3040, 0.5320, 0.5900], [-2.3050, 0.5420, 0.6360], [-2.308, 0.5700, 0.6500], [-2.312, 0.6300, 0.6545], [-2.324, 0.6900, 0.6545], [-2.360, 0.7330, 0.6535], [-2.397, 0.7700, 0.6420]];
export const tailRun = (s, dx = 0) => [...(s > 0 ? [[-2.274, 0.5420, -0.300], [-2.276, 0.5430, 0], [-2.276, 0.5420, 0.300]] : []), ...TAIL.map(([x, y, z]) => [x, y, s * z])].map(([x, y, z]) => [x + dx, y, z]);   // de la bifurcación al foco del costado s
