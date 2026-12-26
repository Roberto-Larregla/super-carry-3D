// Esquema de la calefacción: de la palanca del tablero a las compuertas. Las formas y los giros salen del mismo mecanismo del modelo en 3D
// (heatbox3d.js y heater3d.js): si cambia allá, cambia acá.
import { s, svg, t, h, seg, readout, clamp } from '../svgkit.js';
import { BX, LEVA, PALANCA, PERFIL, STUD, buje, leva, spiral } from '../heatbox3d.js';
import { KPOS, MANDO, modo, seno } from '../heater3d.js';
import { tempColor } from '../heatersim.js';

const nf = (n, d = 0) => n.toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d });
const G = Math.PI / 180, K = 930, X = x => 46 + (0.5925 - x) * K, Y = y => 38 + (0.9180 - y) * K, xy = ([x, y]) => [X(x), Y(y)];        // la caja, vista desde el lado del conductor: adelante queda a la izquierda
const KP = 900, PX = 318, PY = 58, plan = (d, z) => [PX + z * KP, PY - (d - MANDO.d) * KP];                                              // el mando, visto por arriba: adelante queda arriba
const line = (P, close) => 'M' + P.map(p => p.map(v => v.toFixed(1)).join(',')).join('L') + (close ? 'Z' : '');
// curva suave que pasa por todos los puntos
const suave = P => { let d = `M${P[0].map(v => v.toFixed(1))}`; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], e = P[Math.min(P.length - 1, i + 2)]; d += `C${[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(v => v.toFixed(1))}`; } return d; };
const girar = ([x, y], a, [cx, cy]) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)];
const NOMBRE = { cara: 'Cara', bi: 'Cara y pies', pies: 'Pies', vidrio: 'Parabrisas' };
const RESUMEN = { cara: 'todo el aire sube a las rejillas, sin calentarse', bi: 'aire fresco a la cara y tibio a los pies', pies: 'todo el aire pasa por el radiador y baja a los pies; un poco llega al parabrisas', vidrio: 'el aire caliente sube al parabrisas por los dos costados de la caja; un poco se cuela a los pies' };

// eng: los mandos y el motor del modelo. read() → { mode, fail, r } con la última lectura; set(o) cambia lo mismo que los mandos de la vista.
// Sin modelo en 3D, el esquema anda solo.
export function calefaccion(root, eng) {
  if (!eng || !eng.heat) { const own = { mode: 'pies', fail: 'ok', r: null }; eng = { heat: { read: () => own, set: o => Object.assign(own, o) } }; }
  const f = svg(400, 456, 'Corte de la caja de la calefacción con la palanca del tablero, la piola, la palanca de tres brazos y las dos compuertas');
  const L = (cls, o = {}, p = f) => s('path', { class: cls, d: '', ...o }, p);

  // ——— caja en corte ———
  s('path', { class: 'hc-box', d: line(PERFIL.map(xy), true) }, f);
  const inner = []; for (let a = 173; a <= 238.6; a += 5.4) inner.push(xy(spiral(a))); s('path', { class: 'hc-wall', d: line(inner) }, f);              // pared del caracol, por dentro
  for (const P of [[[0.4985, 0.7072], [0.5420, 0.7072]], [[0.4300, 0.6190], [0.4765, 0.6190]]]) s('path', { class: 'hc-wall', d: line(P.map(xy)) }, f);      // repisas donde asientan las compuertas
  const [cx, cy] = xy(BX.F); s('circle', { cx, cy, r: 46, class: 'hc-fan' }, f); const rotor = s('circle', { cx, cy, r: 41, class: 'hc-blades' }, f);
  { const [x0, y0] = xy([0.5225, 0.6855]), [x1, y1] = xy([0.4200, 0.6545]); s('rect', { x: x0, y: y0, width: x1 - x0, height: y1 - y0, rx: 3, class: 'hc-core' }, f); for (let x = x0 + 9; x < x1 - 6; x += 5) s('line', { x1: x, y1: y0 + 2, x2: x, y2: y1 - 2, class: 'hc-fin' }, f); }
  const out = s('g', { class: 'hc-out' }, f);
  s('path', { d: line([[0.4065, 0.7880], [0.4405, 0.7880], [0.4240, 0.8240], [0.4035, 0.8240]].map(xy), true) }, out); s('path', { d: line([[0.4330, 0.6440], [0.4910, 0.6440], [0.4910, 0.6690], [0.4330, 0.6690]].map(xy), true) }, out);   // bocas de los hombros y de los costados
  s('path', { d: line([[0.4760, 0.5530], [0.5160, 0.5530], [0.4980, 0.5185], [0.4825, 0.5185]].map(xy), true) }, out);

  // ——— aire: una banda por camino, con su raya que avanza ———
  const fl = {}; for (const k of ['fan', 'core', 'face', 'feet', 'feet2', 'def']) { const g = s('g', { class: 'hc-air' }, f); fl[k] = { g, band: L('hc-band', {}, g), dash: L('hc-dash', { 'stroke-dasharray': '4 9' }, g), tip: k === 'fan' || k === 'core' ? null : s('path', { class: 'hc-tip' }, g), off: 0 }; }
  const SALA = [0.5030, 0.7500], CAM = [0.4645, 0.6490], sp = (a, r) => [BX.F[0] + r * Math.cos(a * G), BX.F[1] + r * Math.sin(a * G)];
  // por dónde baja el aire a los pies: entre la punta de la repisa y la compuerta de abajo
  const bajada = open => { const u = [-Math.cos(open * G), -Math.sin(open * G)], [dx, dy] = BX.D5, L0 = [0.4765, 0.6190], k = Math.min(0.057, (L0[0] - dx) * u[0] + (L0[1] - dy) * u[1]), p = [dx + u[0] * k, dy + u[1] * k]; return { paso: [(L0[0] + p[0]) / 2, (L0[1] + p[1]) / 2], tip: [dx + u[0] * 0.057, dy + u[1] * 0.057] }; };
  const RUTA = {
    fan: [sp(150, 0.050), sp(120, 0.060), sp(85, 0.065), sp(40, 0.067), sp(0, 0.069), sp(-32, 0.063), [0.5140, 0.7680], SALA].map(xy),
    face: [...[SALA, [0.4780, 0.7465], [0.4460, 0.7570], [0.4260, 0.7780], [0.4160, 0.8040]].map(xy), [236, 112], [243, 84], [243, 66]],
    core: [SALA, [0.5080, 0.7290], [0.4930, 0.7050], [0.4730, 0.6860], [0.4650, 0.6660], CAM].map(xy),
    feet: open => { const { paso, tip } = bajada(open); return [...[CAM, [0.4690, 0.6370], [0.4800, 0.6270], paso, [tip[0] - 0.0110, Math.min(tip[1] - 0.0040, 0.5850)], [0.4925, 0.5450]].map(xy), [137, 410], [132, 430]]; },
    feet2: open => { const { paso } = bajada(open); return [...[CAM, [0.4690, 0.6370], [0.4800, 0.6270], paso, [0.4660, 0.5980], [0.4440, 0.5920]].map(xy), [214, 350], [240, 366]]; },
    def: [...[CAM, [0.4600, 0.6420], [0.4480, 0.6420]].map(xy), [200, 291], [224, 287], [240, 273], [244, 252]],
  };
  const flecha = P => { const [a, b] = [P[P.length - 2], P[P.length - 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return line([[b[0] + u[0] * 9, b[1] + u[1] * 9], [b[0] - u[1] * 6, b[1] + u[0] * 6], [b[0] + u[1] * 6, b[1] - u[0] * 6]], true); };

  // ——— compuertas, y por fuera del costado: ranuras, palanca, varilla y alambre ———
  const door = c => { const g = s('g', {}, f); s('line', { class: 'hc-door', x1: 0, y1: 0, x2: c, y2: 0 }, g); s('line', { class: 'hc-doorin', x1: 5, y1: 0, x2: c - 2, y2: 0 }, g); return g; }, up = door(-0.070 * K), dn = door(0.057 * K);      // dibujadas desde su eje; giran con la palanca
  const run = (T, a, b) => { const P = []; for (let q = a; q <= b; q += 2) P.push(xy(T(q))); return line(P); }; for (const [T, b] of [[buje.a, 56], [buje.b, 55]]) { L('hc-slot', { d: run(T, -2, b) }); L('hc-slotin', { d: run(T, -2, b) }); }
  const c4 = s('line', { class: 'hc-crank' }, f), c5 = s('line', { class: 'hc-crank' }, f), lev = L('hc-lever'), eyes = PALANCA.ojos.map(() => L('hc-lever', { 'fill-rule': 'evenodd' })), rod = s('line', { class: 'hc-rod' }, f), wire = s('line', { class: 'hc-rod fino' }, f);
  const bu = [0, 1].map(() => s('circle', { r: 4, class: 'hc-bush' }, f)), dots = [BX.P, BX.D4, BX.D5].map(p => { const [x, y] = xy(p); return s('circle', { cx: x, cy: y, r: 3, class: 'hc-pin' }, f); });

  // ——— piola: funda fija por las dos puntas y alma que corre adentro ———
  const PZ = xy([0.5440, 0.7560]), PM = plan(0.1160, -0.0330), alma = L('hc-alma'), alma2 = L('hc-alma');
  { const F = [[PM[0], PM[1]], [PM[0] - 1, 21], [270, 10], [228, 8], [150, 9], [96, 14], [74, 40], [70, 90], [76, 140], [87, 172], PZ]; L('hc-funda', { d: suave(F) }); for (const [x, y, a] of [[...PM, 0], [...PZ, -10]]) s('rect', { x: x - 5, y: y - 6, width: 10, height: 12, rx: 2, class: 'hc-clip', transform: `rotate(${a} ${x} ${y})` }, f); }
  const ojo = s('circle', { r: 3, class: 'hc-eye' }, f), ojo2 = s('circle', { r: 3, class: 'hc-eye' }, f);

  // ——— mando del tablero, visto por arriba ———
  const yf = PY + 0.0880 * KP; s('rect', { x: 258, y: yf, width: 122, height: 5, rx: 1.5, class: 'hc-face' }, f); { const a = plan(0, 0.0960 * seno(0.0) + 0)[0], b = plan(0, 0.0960 * seno(0.96))[0]; s('rect', { x: a - 5, y: yf - 0.6, width: b - a + 10, height: 6.2, class: 'hc-gap' }, f); }
  const mano = s('g', {}, f); s('path', { class: 'hc-lever', d: `M-5,${(-0.0375 * 0 - 6).toFixed(1)} L5,-6 L5,${0.098 * KP} L-5,${0.098 * KP} L-5,5 L${-0.0375 * KP},5 L${-0.0375 * KP},-5 Z` }, mano); s('rect', { x: -5.5, y: 0.0930 * KP, width: 11, height: 15, rx: 3, class: 'hc-knob' }, mano); s('circle', { r: 4.2, class: 'hc-pin' }, f).setAttribute('transform', `translate(${PX} ${PY})`);
  const ic = {}; for (const m in KPOS.mode) { const x = PX + 0.1000 * seno(KPOS.mode[m]) * KP, g = s('g', { class: 'hc-ic', transform: `translate(${x.toFixed(1)} 164)` }, f); ic[m] = g; const p = d => s('path', { d }, g);
    if (m === 'vidrio') { p('M-7.5,1 L-5,-7 Q0,-8.6 5,-7 L7.5,1 Q0,-1.4 -7.5,1 Z'); for (const k of [-3, 3]) p(`M${k},8.5 L${k},-3.4 M${k - 1.7},-1.4 L${k},-3.4 L${k + 1.7},-1.4`); }
    else { s('circle', { cx: -3, cy: -6, r: 1.8, class: 'lleno' }, g); p('M-4,-3 L-3,3 L2,3.4 L3,8'); if (m !== 'pies') p('M7,-5 L1.5,-5 M3.4,-6.8 L1.5,-5 L3.4,-3.2'); if (m !== 'cara') p('M9,1 L5,6 M7.4,5.6 L5,6 L5.2,3.6'); } }

  // ——— letreros ———
  // cada número con su guía; las de la varilla, el alambre y la compuerta de abajo siguen a su pieza
  const num = (n, x, y) => { const l = s('line', { x1: x, y1: y, x2: x, y2: y, class: 'leader' }, f); s('circle', { cx: x, cy: y, r: 7.5, class: 'hc-num' }, f); t(f, x, y + 3.6, String(n), 'hc-n', 'middle'); return p => { l.setAttribute('x2', p[0].toFixed(1)); l.setAttribute('y2', p[1].toFixed(1)); }; };
  num(1, 344, 46)([PX + 4, PY - 3]); num(2, 186, 8.6); num(3, 62, 236)(xy([BX.P[0] + 0.0040, BX.P[1] + 0.0010])); const guia = { rod: num(4, 226, 202), wire: num(6, 62, 286), door: num(7, 62, 326) }; num(5, 226, 230)(xy([BX.D4[0] - 0.0020, BX.D4[1]]));
  t(f, cx, cy + 3.5, 'Ventilador', 'lbl lbl-xs halo', 'middle'); t(f, 184, 270, 'Radiador', 'lbl lbl-xs strong halo', 'middle');
  t(f, 398, 14, 'Mando del tablero,', 'lbl lbl-xs', 'end'); t(f, 398, 25, 'visto por arriba', 'lbl lbl-xs', 'end');
  const tag = { face: [t(f, 243, 43, 'Rejillas', 'lbl strong halo', 'middle')], def: [t(f, 254, 250, 'Parabrisas', 'lbl strong'), t(f, 254, 262, 'por los ductos de los costados', 'lbl lbl-xs')], feet: [t(f, 254, 370, 'Pies', 'lbl strong'), t(f, 254, 382, 'por abajo de la caja', 'lbl lbl-xs')] };
  t(f, 40, 452, '← adelante', 'lbl lbl-xs'); t(f, 398, 452, 'Caja cortada, vista desde el lado del conductor', 'lbl lbl-xs', 'end');

  const rd = readout(), pasos = h('ol', { class: 'hc-pasos' });
  const mCtl = seg({ label: 'Salida del aire', options: Object.entries(NOMBRE).map(([v, n]) => ({ v, t: n })), value: 'pies', onchange: v => { eng.heat.set({ mode: v }); frame(0); } });
  const pCtl = seg({ label: 'Piola del modo', options: [{ v: 'ok', t: 'Firme' }, { v: 'desempanador', t: 'Suelta' }], value: 'ok', onchange: v => { eng.heat.set({ fail: v }); frame(0); } });
  root.append(h('figure', { class: 'fig' }, f, h('figcaption', {}, 'El cambio de modo es mecánico: la palanca del tablero tira de una piola de acero, y la piola gira una sola palanca que mueve las dos compuertas. Lo único eléctrico es el ventilador. Azul: aire sin calentar; rojo: aire que pasó por el radiador.')), rd, h('div', { class: 'controls' }, mCtl, pCtl), pasos);

  let k = null, key = '', rk = 0; const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function draw(m, fail) {
    const { s: g, pull } = modo(k, fail), q = leva(g), a = g * G, P = BX.P;
    lev.setAttribute('d', line(PALANCA.star.map(p => xy(girar(p, a, P))), true)); PALANCA.ojos.forEach((o, i) => eyes[i].setAttribute('d', line(o.borde.map(p => xy(girar(p, a, P))), true) + line(o.hoyo.map(p => xy(girar(p, a, P))), true)));
    const seg2 = (e, u, v) => { const [x1, y1] = xy(u), [x2, y2] = xy(v); for (const [n, w] of [['x1', x1], ['y1', y1], ['x2', x2], ['y2', y2]]) e.setAttribute(n, w.toFixed(1)); };
    seg2(rod, q.a, q.q4); seg2(wire, q.b, q.q5); seg2(c4, BX.D4, q.q4); seg2(c5, BX.D5, q.q5); [q.a, q.b].forEach((p, i) => { const [x, y] = xy(p); bu[i].setAttribute('cx', x.toFixed(1)); bu[i].setAttribute('cy', y.toFixed(1)); });
    up.setAttribute('transform', `translate(${xy(BX.D4)}) rotate(${q.up.toFixed(1)})`); dn.setAttribute('transform', `translate(${xy(BX.D5)}) rotate(${q.open.toFixed(1)})`);
    const mix = (u, v, z) => xy([u[0] + (v[0] - u[0]) * z, u[1] + (v[1] - u[1]) * z]); guia.rod(mix(q.a, q.q4, 0.86)); guia.wire(mix(q.b, q.q5, 0.5)); guia.door(xy([BX.D5[0] - 0.0110 * Math.cos(q.open * G), BX.D5[1] - 0.0110 * Math.sin(q.open * G)]));
    const e = xy(girar(STUD, a, P)); alma.setAttribute('d', line([PZ, e])); ojo.setAttribute('cx', e[0]); ojo.setAttribute('cy', e[1]);
    const th = Math.asin(seno(k)), e2 = [PX - 0.0336 * Math.cos(th) * KP, PY + 0.0336 * Math.sin(th) * KP]; mano.setAttribute('transform', `translate(${PX} ${PY}) rotate(${(-th / G).toFixed(1)})`); alma2.setAttribute('d', line([PM, e2])); ojo2.setAttribute('cx', e2[0]); ojo2.setAttribute('cy', e2[1]);
    return { g, pull, q };
  }
  function frame(dt) {
    const { mode: m, fail, r } = eng.heat.read(), T = KPOS.mode[m]; if (k == null || calm) k = T; const d = T - k; k += Math.sign(d) * Math.min(Math.abs(d), dt * (0.22 + 2.2 * Math.abs(d)));
    const { g, pull, q } = draw(m, fail), core = clamp(Math.sin(q.up * G) / Math.sin(65.7 * G), 0, 1), def = q.open < 35.8 ? 0.75 - 0.60 * q.open / 35.8 : Math.max(0, 0.15 * (53 - q.open) / 17.2);
    // con el motor y el ventilador andando, el rojo es el de la temperatura real (y si el radiador no calienta, sigue azul); si no, muestra el camino
    const anda = !!r && r.on && r.Q > 0.01, tibio = !anda || r.Thot > r.Tin + 6, frio = '#4d9bd6', cal = !tibio ? frio : anda ? `rgb(${tempColor(Math.max(38, r.Thot))})` : 'rgb(217,96,60)', vel = !r ? 26 : r.Q > 0.01 && (r.on || r.ign) ? 14 + 34 * r.Q : 0;
    const W = { fan: 1, core, face: 1 - core, feet: core * (1 - def) * 0.62, feet2: core * (1 - def) * 0.38, def: core * def }, R = { ...RUTA, feet: RUTA.feet(q.open), feet2: RUTA.feet2(q.open) };
    for (const n in fl) { const F = fl[n], w = W[n]; F.g.style.display = w > 0.02 ? '' : 'none'; if (w <= 0.02) continue; const D = suave(R[n]), c = n === 'fan' || n === 'face' ? frio : n === 'core' ? 'url(#hc-grad)' : cal; F.band.setAttribute('d', D); F.dash.setAttribute('d', D); F.band.style.strokeWidth = (4 + 9 * w).toFixed(1); F.band.style.stroke = c; if (F.tip) { F.tip.setAttribute('d', flecha(R[n])); F.tip.style.fill = c; F.tip.style.opacity = 0.45 + 0.55 * clamp(w * 1.6, 0, 1); } F.off = (F.off - vel * dt) % 130; F.dash.setAttribute('stroke-dashoffset', calm ? 0 : F.off.toFixed(1)); }
    stop0.setAttribute('stop-color', frio); stop1.setAttribute('stop-color', cal);
    rk = (rk - vel * dt * 6) % 360; if (!calm) rotor.setAttribute('transform', `rotate(${rk.toFixed(0)} ${cx} ${cy})`);
    for (const [n, w] of [['face', W.face], ['def', W.def], ['feet', W.feet]]) for (const e of tag[n]) e.style.opacity = w > 0.02 ? 1 : 0.35; for (const n in ic) ic[n].classList.toggle('on', n === m);
    mCtl.set(m); pCtl.set(fail === 'desempanador' ? 'desempanador' : 'ok');
    const helado = core > 0.05 && !tibio, kk = [m, fail, Math.round(g), Math.round(pull * 1000), vel > 0, anda, helado, helado && r.valve < 0.05].join('|'); if (kk === key) return; key = kk;
    const corta = fail === 'desempanador' && m === 'vidrio';
    rd.innerHTML = `<b>${NOMBRE[m]}: ${corta ? 'casi todo el aire sigue bajando a los pies' : RESUMEN[m]}.</b><span class="sub">${corta ? 'La piola suelta no alcanza a llevar la palanca hasta el final.' : ''} ${helado ? `El aire pasa por el radiador, pero sale frío: ${r.valve < 0.05 ? 'la llave del agua está cerrada' : 'el agua todavía no calienta'}.` : anda ? '' : `${vel ? 'Motor' : 'Ventilador'} detenido: los colores muestran el camino del aire.`}</span>`;
    pasos.innerHTML = [
      ['1', 'Palanca del tablero', `Gira sobre un perno detrás de la placa de los dibujos, y su brazo corto tira de la piola: ${nf(pull * 1000)} mm desde «Cara».`],
      ['2', 'Piola', fail === 'desempanador' ? 'Es un alambre dentro de una funda. Si la funda se corre en su grapa o el alambre está estirado, parte del tirón se pierde y abajo se mueve menos.' : 'Es un alambre dentro de una funda fija por sus dos puntas: lo que se tira arriba, se mueve abajo.'],
      ['3', 'Palanca de tres brazos', `Va por fuera de la caja, al lado del conductor, y está girada ${nf(g)}° de los ${LEVA.vidrio}° que recorre. Dos de sus brazos llevan un buje metido en una ranura de la caja: la forma de la ranura decide cuándo se mueve cada compuerta.`],
      ['4', 'Varilla', 'Une el brazo de arriba con la compuerta 5. Tiene hilo en la punta para regularla.'],
      ['5', 'Compuerta de arriba', q.up < 6 ? 'Está acostada: tapa el paso al radiador y el aire sube a las rejillas.' : q.up < 50 ? 'Está a medio camino: una parte del aire sube fresca y la otra baja por el radiador.' : 'Está parada: cierra la subida y todo el aire baja por el radiador.'],
      ['6', 'Alambre', 'Une el brazo de abajo con la compuerta 7.'],
      ['7', 'Compuerta de abajo', core < 0.05 ? 'Da lo mismo dónde quede: en este modo no le llega aire.' : q.open < 12 ? 'Está acostada: cierra la bajada a los pies y el aire sale por los dos costados, hacia el parabrisas.' : q.open < 45 ? `Está levantada a medias: ${corta ? 'le falta para cerrar la bajada a los pies' : 'casi todo baja a los pies y algo sube al parabrisas'}.` : 'Cuelga: deja libre la bajada a los pies.'],
    ].map(([n, b, x]) => `<li><i>${n}</i><span><b>${b}.</b> ${x}</span></li>`).join('');
  }
  const gr = s('linearGradient', { id: 'hc-grad', gradientUnits: 'userSpaceOnUse', x1: 0, y1: Y(0.6900), x2: 0, y2: Y(0.6520) }, s('defs', {}, f)), stop0 = s('stop', { offset: 0 }, gr), stop1 = s('stop', { offset: 1 }, gr); void dots;
  frame(0.016);
  return { tick: frame };
}
