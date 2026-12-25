// Neumáticos: cuatro surcos a lo largo y los hombros cortados en tacos, corridos medio paso de un lado al otro. Sirve para los 175/70 R13 y para la rueda de repuesto.
import { loft, smooth, outward } from './frame3d.js';

// R: radio de la banda · hw: medio ancho del flanco · tw: medio ancho de la banda · rb, zb: radio y medio ancho en el talón · d: hondura de los surcos · P: tacos por lado
export function tireGeo({ R, hw, tw, rb, zb, d = 0.0062, P = 40 }) {
  const k = tw / 0.062, H = R - rb, half = [[R, 0.0120 * k], [R - d, 0.0135 * k], [R - d, 0.0185 * k], [R - 0.0002, 0.0200 * k], [R - 0.0007, 0.0375 * k], [R - d, 0.0390 * k], [R - d, 0.0440 * k], [R - 0.0012, 0.0455 * k, 1], [R - 0.0022, 0.0540 * k, 1], [R - 0.0045, tw, 1],
    [R - 0.0100, tw + (hw - tw) * 0.36, 0.8], [R - 0.0190, tw + (hw - tw) * 0.62, 0.3], [rb + H * 0.72, hw * 0.955], [rb + H * 0.52, hw], [rb + H * 0.33, hw * 0.985], [rb + H * 0.17, zb + (hw - zb) * 0.62], [rb + H * 0.06, zb + (hw - zb) * 0.2], [rb, zb]];
  const pf = [...half.slice().reverse().map(([r, z, q = 0]) => [r, -z, q, 0]), ...half.map(([r, z, q = 0]) => [r, z, q, 0.5])], rings = [];
  for (let i = 0; i < P; i++) for (const [f, low] of [[0, 0], [0.09, 1], [0.25, 1], [0.34, 0]]) rings.push(pf.map(([r, z, q, o]) => { const a = (i + f + o) / P * Math.PI * 2, rr = r - low * q * (d - 0.0004); return [rr * Math.cos(a), rr * Math.sin(a), z]; }));
  rings.push(rings[0]);
  return smooth(outward(loft(rings, false, true)), 0.55);
}
