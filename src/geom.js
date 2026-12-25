// Geometría común del modelo (metros). Ejes del furgón: x hacia adelante, y hacia arriba,
// z hacia la DERECHA (+z = lado acompañante; −z = lado izquierdo = conductor en Chile).
// Marco del motor: x = eje del cigüeñal (+x = polea, adelante), y = eje de los cilindros,
// +z = lado admisión (carburador), −z = lado escape (bujías). El cigüeñal está en (0, 0, 0) y x = 0 es la cara de adelante del block.
export const WB = 1.84, TF = 1.21, TR = 1.20, RW = 0.28;   // RW: radio bajo carga del 175/70 R13 (Ø libre 575 mm)
export const PCD = 0.05715, STUD0 = 0.2;   // tuercas de rueda: cuatro en un círculo de 114,3 mm (lo mide el corte 16-19 del manual), y el ángulo de la primera
export const TILT = -0.87;                 // ≈ 50°: culata hacia la izquierda, admisión arriba (corte del manual: 49,3°)
// El cilindro 1 queda en x −0,24 (±0,04) y el cigüeñal a 37 cm del suelo (±2): lo acotan la inclinación del cardán, el escalón
// del piso de carga, el soporte izquierdo, que llega a media altura del larguero, y las fotos del manual bajo los asientos.
export const ENG = [-0.189, 0.37, 0.03];
export const CYL_X = [-0.051, -0.1283, -0.2056, -0.283];   // cilindros 1..4 (1 = lado polea), cada 77,3 mm
export const FIRE_OFF = [0, 540, 180, 360];           // desfase del ciclo (°) → orden 1-3-4-2
export const DIR = -1;                     // giro horario visto desde la polea

// Cinemática (m): radio de codo = carrera/2; biela entre centros, altura de compresión y altura del block, medidas en el manual
export const R = 0.036, L = 0.120, CH = 0.0312, DECK = 0.1874, BORE_R = 0.03275;

// puntal delantero: eje del tubo, de su punta de abajo (S) al apoyo bajo el asiento (T); z hacia afuera
export const STRUT = { S: [-0.0114, 0.277, 0.491], T: [-0.049, 0.654, 0.456] };

// columna de dirección: centro del volante y dirección hacia el conductor. Va 26,5 cm a la izquierda del centro del furgón (vista de frente a escala y lámina 106 del catálogo)
export const COLUMN = { c: [0.29, 1.110, -0.265], n: [-0.42 / Math.hypot(0.42, 0.9), 0.9 / Math.hypot(0.42, 0.9), 0] };

export function engToWorld([x, y, z]) {
  const c = Math.cos(TILT), s = Math.sin(TILT);
  return [ENG[0] + x, ENG[1] + y * c - z * s, ENG[2] + y * s + z * c];
}
export function worldToEng([x, y, z]) {
  const c = Math.cos(TILT), s = Math.sin(TILT), Y = y - ENG[1], Z = z - ENG[2];
  return [x - ENG[0], Y * c + Z * s, -Y * s + Z * c];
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
export const CAM_Y = 0.258, PUMP = [0.123, 0.043], ALT = [0.075, 0.200], TENS = [0.166, 0.019];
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

// estanque de bencina: centro y medidas (m). Largo y ancho, de la planta de la hoja 4-17 del manual; alto, el que da los 37 litros; su altura bajo el piso, la que
// deja pasar los travesaños (supuesta). PLAN: contorno en planta, [x, z]
export const TANK = { p: [-1.360, 0.3085, 0.2415], s: [0.680, 0.207, 0.287],
  plan: [[-1.020, 0.122], [-1.020, 0.374], [-1.046, 0.385], [-1.440, 0.385], [-1.686, 0.338], [-1.700, 0.322], [-1.700, 0.148], [-1.680, 0.128], [-1.450, 0.100], [-1.120, 0.098], [-1.062, 0.111]] };

// Mazo de cables del costado de la cabina (recorrido supuesto, sin cruzar el espacio de las piernas): baja por el rincón de adelante, sigue
// por el borde del piso, sube pegado al tapabarro y entra a la base de los asientos por una goma. z: distancia al centro, con signo;
// h: radio del cable más lo que lo separa de la lata. Da los puntos de adelante hacia atrás; las puntas las pone cada cable.
const ARCH = [[0.2800, 0.4855, 0.91, 0.41], [0.2600, 0.5235, 0.85, 0.52], [0.2300, 0.5625, 0.73, 0.68], [0.1950, 0.5905, 0.52, 0.85], [0.1620, 0.6060, 0.40, 0.92]];   // superficie del tapabarro y su normal
export const SIDE_GROM = [0.1355, 0.6405];
const corner = z => Math.min(0.606, 0.545 + Math.sqrt(Math.max(0, 0.059 ** 2 - Math.max(0, Math.abs(z) - 0.577) ** 2)));      // cara de adentro del rincón del pilar
export const sideRun = (z, h = 0.0072) => [[corner(z) - h, 0.690, z], [corner(z) - h, 0.590, z], [corner(z) - h, 0.510, z], [0.597 - h, 0.4680 + h, z], [0.572 - h, 0.4590 + h, z], [0.480, 0.4590 + h, z], [0.350, 0.4590 + h, z], [0.306, 0.4650 + h, z],
  ...ARCH.map(([x, y, nx, ny]) => [x + nx * h, y + ny * h, z]), [SIDE_GROM[0], 0.6335 + h * 0.5, z], [0.116, 0.6550, z], [0.101, 0.6900, z]];

// Arnés n.º 5, el que va a los focos de atrás (lámina 54 del catálogo): de la base de los asientos baja al piso, sigue por debajo, apoyado en el larguero
// izquierdo; pasa bajo los dos últimos travesaños y, delante del portalón, se reparte a las dos esquinas. Medidas supuestas, dentro de ese recorrido
export const TRUNK = [[-0.345, 0.7220, -0.6165], [-0.420, 0.7000, -0.6160], [-0.500, 0.6580, -0.6110], [-0.565, 0.6260, -0.6010], [-0.620, 0.6055, -0.5820], [-0.680, 0.5940, -0.5490], [-0.740, 0.5800, -0.5050], [-0.800, 0.5500, -0.4520], [-0.860, 0.4980, -0.4140],
  [-0.920, 0.4640, -0.4040], [-0.990, 0.4768, -0.4040], [-1.060, 0.4838, -0.4040], [-1.190, 0.5076, -0.4040], [-1.320, 0.5405, -0.4040], [-1.440, 0.5575, -0.4040], [-1.550, 0.5768, -0.4030], [-1.592, 0.5840, -0.3960], [-1.625, 0.5860, -0.3880], [-1.680, 0.5830, -0.3850], [-1.760, 0.5720, -0.3850], [-1.830, 0.5660, -0.3850], [-1.980, 0.5640, -0.3850], [-2.130, 0.5620, -0.3850], [-2.195, 0.5680, -0.3850], [-2.235, 0.5920, -0.3840], [-2.258, 0.6080, -0.3760]];
export const trunkRun = d => TRUNK.map(([x, y, z]) => (x > -0.86 ? [x, y + d, z] : [x, y, z + d]));   // otro cable, a la distancia d
const TAIL = [[-2.262, 0.6137, 0.3920], [-2.264, 0.6138, 0.4550], [-2.268, 0.6128, 0.5100], [-2.288, 0.6080, 0.5800], [-2.304, 0.6105, 0.6380], [-2.308, 0.6300, 0.6530], [-2.320, 0.6900, 0.6545], [-2.360, 0.7330, 0.6535], [-2.397, 0.7700, 0.6420]];
export const tailRun = (s, dx = 0) => [...(s > 0 ? [[-2.264, 0.6105, -0.300], [-2.264, 0.6110, 0], [-2.264, 0.6124, 0.300]] : []), ...TAIL.map(([x, y, z]) => [x, y, s * z])].map(([x, y, z]) => [x + dx, y, z]);   // de la bifurcación al foco del costado s
