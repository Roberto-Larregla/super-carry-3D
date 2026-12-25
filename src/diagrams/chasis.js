import { s, svg, t, callout, lerp, h, range, readout } from '../svgkit.js';
import { STEER, linkage, rackOf, turnGeo } from '../sussim.js';
import { railAt, PLANTA } from '../frame3d.js';

// Dirección vista desde arriba con la geometría del manual (la misma del modelo 3D) y suspensiones de frente y de lado.
// Con el modelo abierto, el volante del esquema y el del 3D son el mismo.
export function chasis(root, link) {
  const st = { sw: 0, bump: 0, key: '' };
  const R2D = 180 / Math.PI;
  // ═══ Dirección (planta; adelante arriba, volante a la izquierda) ═══
  const W = 400, H = 262, S = 255, X0 = 200, Y0 = 158;
  const P = (x, z) => [X0 + z * S, Y0 - x * S];
  const f = svg(W, H, 'Dirección vista desde arriba: caja al lado del conductor, varilla, palanca central y barras detrás del eje');
  t(f, 200, 12, '↑ adelante', 'lbl lbl-xs', 'middle');
  // bastidor en planta, el mismo del modelo 3D: largueros, travesaño delantero y marco de la suspensión
  const poly = (pts, cls) => s('path', { d: pts.map((p, i) => (i ? 'L' : 'M') + P(...p).map(v => v.toFixed(1)).join(',')).join(' ') + 'Z', class: cls }, f);
  for (const sd of [-1, 1]) { const xs = Array.from({ length: 22 }, (_, k) => 0.437 - k * 0.0403); poly([...xs.map(x => [x, sd * railAt(x).zi]), ...xs.slice().reverse().map(x => [x, sd * railAt(x).zo])], 'frame-p'); }
  poly(PLANTA.delantero, 'frame-p'); poly(PLANTA.marco, 'frame-p marco');
  { const [x1, y1] = P(0, -0.605), [x2] = P(0, 0.605); s('path', { d: `M${x1},${y1} L${x2},${y1}`, class: 'axisline' }, f); }
  const E = STEER, dir = E.dir, Ein = E.Ein, Eo = E.Eout;
  const at = (q, a = 0) => [Ein[0] - dir[0] * q + dir[1] * a, Ein[1] - dir[1] * q - dir[0] * a];   // a lo largo de la cremallera, desde la horquilla hacia afuera; a: hacia adelante
  const Hin = at(0.164), Hout = at(0.325), Pn = at(0.2835, -0.0155);       // la caja entre sus dos fuelles, y el piñón
  { const [a, b] = P(...Hout), [c, d] = P(...at(0.431)); s('path', { d: `M${a},${b} L${c},${d}`, class: 'boot-l' }, f); }
  { const [a, b] = P(...Hout), [c, d] = P(...Hin); s('path', { d: `M${a},${b} L${c},${d}`, class: 'rackhouse-l' }, f); }
  const rack = s('path', { class: 'rack-l' }, f), boot = s('path', { class: 'boot-l' }, f);
  const pinG = s('g', {}, f); { const [a, b] = P(...Pn); s('circle', { cx: a, cy: b, r: 7, class: 'pinion-g' }, pinG); s('line', { x1: a, y1: b - 6, x2: a, y2: b + 6, class: 'spoke' }, pinG); pinG.dataset.c = `${a} ${b}`; }
  const drag = s('path', { class: 'tierod' }, f), lever = s('path', { class: 'lever' }, f);
  { const [a, b] = P(...E.PV); s('circle', { cx: a, cy: b, r: 5, class: 'axle' }, f); }
  const ties = [s('path', { class: 'tierod' }, f), s('path', { class: 'tierod' }, f)], arms = [s('path', { class: 'link' }, f), s('path', { class: 'link' }, f)];
  const wheels = [-1, 1].map(sd => { const g = s('g', {}, f), [cx, cy] = P(0, sd * 0.605); s('rect', { x: cx - 0.0875 * S, y: cy - 0.2875 * S, width: 0.175 * S, height: 0.575 * S, rx: 9, class: 'tire' }, g); s('line', { x1: cx, y1: cy - 0.25 * S, x2: cx, y2: cy + 0.25 * S, class: 'stripe' }, g); g.dataset.c = `${cx} ${cy}`; return g; });
  for (const sd of [-1, 1]) { const [a, b] = P(...E.side[sd].K); s('circle', { cx: a, cy: b, r: 3.5, class: 'axle' }, f); }
  { const [a, b] = P(...Pn); callout(f, a - 6, b + 4, 34, 68, 'Piñón (viene\ndel volante)', 'start', 'lbl lbl-xs'); }
  { const [a, b] = P(...at(0.20)); callout(f, a + 2, b - 5, 170, 26, 'Caja de dirección', 'start', 'lbl lbl-xs'); }
  { const [a, b] = P(E.PV[0] + 0.07, 0.02); callout(f, a + 2, b, 214, 58, 'Varilla y palanca central', 'start', 'lbl lbl-xs'); }
  { const [a, b] = P(-0.09, 0.3); callout(f, a, b, 298, 218, 'Barras (detrás del eje)', 'end', 'lbl lbl-xs'); }
  { const [a, b] = P(-0.1, -0.54); callout(f, a, b, 96, 232, 'Brazo de la mangueta', 'start', 'lbl lbl-xs'); }
  const angT = t(f, 200, H - 6, '', 'lbl lbl-xs', 'middle');

  // ═══ Suspensión ═══
  const g = svg(400, 232, 'Suspensión delantera McPherson y trasera de paquetes de resortes bajo el puente');
  t(g, 100, 14, 'Delantera McPherson (de frente)', 'lbl lbl-xs strong', 'middle');
  t(g, 306, 14, 'Trasera (de lado)', 'lbl lbl-xs strong', 'middle');
  s('line', { x1: 200, y1: 22, x2: 200, y2: 226, class: 'divider' }, g);
  s('rect', { x: 92, y: 24, width: 50, height: 8, rx: 2, class: 'bodymount' }, g);
  const tireF = s('rect', { x: 26, width: 26, height: 96, rx: 8, class: 'tire' }, g);
  const hubF = s('line', { x1: 52, x2: 64, class: 'shaft thin' }, g);
  const knuck = s('rect', { width: 14, height: 46, rx: 3, class: 'knuckle' }, g);
  const strut = s('path', { class: 'strut' }, g), rodF = s('path', { class: 'shaft thin' }, g), coil = s('path', { class: 'coilspring' }, g), arm = s('path', { class: 'larm' }, g);
  s('circle', { cx: 170, cy: 196, r: 4, class: 'axle' }, g);
  const sway = s('path', { class: 'link' }, g), roadF = s('path', { class: 'ground' }, g);
  callout(g, 114, 28, 146, 46, 'Apoyo (bajo\nel asiento)', 'start', 'lbl lbl-xs');
  callout(g, 104, 92, 146, 90, 'Espiral', 'start', 'lbl lbl-xs');
  callout(g, 92, 120, 140, 132, 'Amortiguador', 'start', 'lbl lbl-xs');
  callout(g, 130, 190, 146, 176, 'Bandeja', 'start', 'lbl lbl-xs');
  // trasera: el puente va encima del paquete; el paquete cuelga de un ojo fijo adelante y de un gemelo atrás
  const tireR = s('circle', { r: 44, class: 'tire ghost' }, g);
  s('line', { x1: 214, y1: 40, x2: 398, y2: 40, class: 'frame' }, g);
  s('rect', { x: 234, y: 40, width: 12, height: 40, rx: 2, class: 'hanger' }, g);
  s('rect', { x: 296, y: 40, width: 20, height: 9, rx: 2, class: 'bodymount' }, g);   // tope de goma
  const leafs = [0, 1, 2, 3].map(i => s('path', { class: i === 3 ? 'leaf gruesa' : 'leaf' }, g));
  const axle = s('circle', { r: 10, class: 'axletube' }, g), ubolt = s('path', { class: 'ubolt' }, g), shackle = s('path', { class: 'shackle' }, g), shock = s('path', { class: 'shock' }, g);
  const roadR = s('path', { class: 'ground' }, g);
  callout(g, 240, 84, 214, 30, 'Ojo fijo', 'start', 'lbl lbl-xs');
  callout(g, 388, 62, 396, 30, 'Gemelo', 'end', 'lbl lbl-xs');
  callout(g, 306, 46, 322, 30, 'Tope', 'start', 'lbl lbl-xs');
  t(g, 306, 226, 'El puente va sobre los paquetes de resortes', 'lbl lbl-xs', 'middle');

  const rdS = readout(), rdQ = readout();
  const swOfV = v => (v <= 0 ? -v / 100 * STEER.swMax : v / 100 * STEER.swMin), vOfSw = sw => (sw >= 0 ? -sw / STEER.swMax * 100 : sw / STEER.swMin * 100);
  const swFmt = v => { const sw = swOfV(v); return Math.abs(sw) < 2 ? 'al centro' : `${Math.round(Math.abs(sw))}° ${sw > 0 ? 'a la izquierda' : 'a la derecha'}`; };
  const sC = range({ label: 'Volante', min: -100, max: 100, step: 1, value: 0, fmt: swFmt, oninput: v => { st.sw = swOfV(v); if (link) link.set({ steer: st.sw }); } });
  const bC = range({ label: 'Bache', min: -100, max: 100, step: 1, value: 0, fmt: v => v === 0 ? 'reposo' : v > 0 ? 'la rueda sube ' + Math.round(v) + ' %' : 'la rueda baja ' + Math.round(-v) + ' %', oninput: v => st.bump = v / 100 });
  root.append(
    h('h4', { class: 'subh' }, 'Dirección'), h('figure', { class: 'fig' }, f, h('figcaption', {}, 'Según el manual (dibujado allí para volante a la derecha): la caja va al lado del conductor y una palanca central mueve las dos barras, así las dos ruedas giran por igual. Izquierda en el aro = izquierda en las ruedas.')), rdS, h('div', { class: 'controls' }, sC),
    h('h4', { class: 'subh' }, 'Suspensión'), h('figure', { class: 'fig' }, g, h('figcaption', {}, 'Adelante, McPherson con espiral, bandeja, tirante y barra estabilizadora. Atrás, el puente rígido apoyado encima de los paquetes de resortes, que cuelgan de un ojo fijo y de un gemelo; los resortes también ubican el puente. La hoja de abajo, más gruesa, trabaja con carga, y el amortiguador va delante del puente.')), rdQ, h('div', { class: 'controls' }, bC),
  );

  function drawSteer(l, sw) {
    const u = l.u, R = [Ein[0] + dir[0] * u, Ein[1] + dir[1] * u];
    const rot = ([x, z], a) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
    const about = (p, c, a) => { const r = rot([p[0] - c[0], p[1] - c[1]], a); return [c[0] + r[0], c[1] + r[1]]; };
    const D = (...pts) => pts.map((p, i) => (i ? 'L' : 'M') + P(...p).map(v => v.toFixed(1)).join(',')).join(' ');
    rack.setAttribute('d', D([Ein[0] + dir[0] * (u - 0.35), Ein[1] + dir[1] * (u - 0.35)], R));
    boot.setAttribute('d', D(Hin, R));
    const [pcx, pcy] = pinG.dataset.c.split(' ').map(Number);
    pinG.setAttribute('transform', `rotate(${(-u / STEER.rPin * R2D).toFixed(1)} ${pcx} ${pcy})`);
    const F = about(E.F0, E.PV, l.phi), T = about(E.T0, E.PV, l.phi);
    drag.setAttribute('d', D(R, F)); lever.setAttribute('d', D(F, E.PV, T));
    [-1, 1].forEach((sd, i) => {
      const sdd = E.side[sd], J = about(sdd.J0, E.PV, l.phi), d = sd < 0 ? l.dL : l.dR, A = about(sdd.A0, sdd.K, d);
      ties[i].setAttribute('d', D(J, A)); arms[i].setAttribute('d', D(sdd.K, A));
      const [cx, cy] = wheels[i].dataset.c.split(' ');
      wheels[i].setAttribute('transform', `rotate(${(-d * R2D).toFixed(1)} ${cx} ${cy})`);
    });
    const tg = turnGeo(l.dL, l.dR), dl = Math.abs(l.dL * R2D), dr = Math.abs(l.dR * R2D);
    angT.textContent = tg.straight ? '' : `Izquierda ${dl.toFixed(1).replace('.', ',')}° · derecha ${dr.toFixed(1).replace('.', ',')}° · radio ${tg.R.toFixed(1).replace('.', ',')} m`;
    rdS.innerHTML = tg.straight ? '<b>Volante al centro.</b> La palanca central queda recta y las dos barras tiran parejo.'
      : `<b>El piñón corre la cremallera ${Math.round(Math.abs(u * 1000))} mm; la varilla gira la palanca central ${Math.abs(l.phi * R2D).toFixed(0)}° y las barras giran las ruedas a la ${sw > 0 ? 'izquierda' : 'derecha'}.</b><span class="sub">La de adentro gira más que la de afuera: las cuatro ruedas giran alrededor de un mismo punto. A tope son 34° y 28°, y la rueda de afuera traza un círculo de 4,1 m de radio (manual).</span>`;
  }
  function drawSusp() {
    const u = st.bump * 22;
    const ky = 128 - u;
    knuck.setAttribute('x', 64); knuck.setAttribute('y', ky);
    tireF.setAttribute('y', ky - 22); hubF.setAttribute('y1', ky + 26); hubF.setAttribute('y2', ky + 26);
    roadF.setAttribute('d', `M0,${ky + 74} L196,${ky + 74}`);
    const topX = 116, topY = 32, botX = 76, botY = ky + 4;
    const len = Math.hypot(topX - botX, topY - botY), ux = (topX - botX) / len, uy = (topY - botY) / len;
    const tubeTop = [botX + ux * 52, botY + uy * 52];
    strut.setAttribute('d', `M${botX},${botY} L${tubeTop[0]},${tubeTop[1]}`);
    rodF.setAttribute('d', `M${tubeTop[0]},${tubeTop[1]} L${topX},${topY}`);
    const sp0 = [botX + ux * 46, botY + uy * 46], sp1 = [topX - ux * 6, topY - uy * 6], n = 9, nx = -uy, ny = ux;
    let d = `M${sp0[0]},${sp0[1]}`;
    for (let i = 1; i <= n * 2; i++) { const k = i / (n * 2); const x = lerp(sp0[0], sp1[0], k), y = lerp(sp0[1], sp1[1], k); const w = (i % 2 ? 9 : -9); d += ` L${x + nx * w},${y + ny * w}`; }
    coil.setAttribute('d', d);
    arm.setAttribute('d', `M72,${ky + 42} L170,196`);
    sway.setAttribute('d', `M140,${lerp(ky + 42, 196, 0.7) + 2} L140,212`);
    // trasera: el puente sube con la rueda, el paquete se aplana y se alarga, y el gemelo bascula
    const eyeY = 84, camber = 20 - u * 0.75, yC = eyeY + camber, axY = yC - 13;
    tireR.setAttribute('cx', 306); tireR.setAttribute('cy', axY); axle.setAttribute('cx', 306); axle.setAttribute('cy', axY);
    roadR.setAttribute('d', `M204,${axY + 44} L398,${axY + 44}`);
    const rearX = 380 + (20 - camber) * 0.35, rearY = eyeY + 4;
    const P0 = [240, eyeY], P2 = [rearX, rearY], P1 = [306, 2 * yC - (P0[1] + P2[1]) / 2];
    const bez = k => [(1 - k) * (1 - k) * P0[0] + 2 * (1 - k) * k * P1[0] + k * k * P2[0], (1 - k) * (1 - k) * P0[1] + 2 * (1 - k) * k * P1[1] + k * k * P2[1]];
    leafs.forEach((lf, i) => { const half = 0.5 - i * 0.1; let dd = ''; for (let j = 0; j <= 16; j++) { const k = 0.5 - half + (2 * half) * j / 16; const [x, y] = bez(k); dd += (j ? 'L' : 'M') + x.toFixed(1) + ',' + (y + i * 3.6 + (i === 3 ? 1.2 : 0)).toFixed(1); } lf.setAttribute('d', dd); });
    ubolt.setAttribute('d', `M298,${axY - 10} L298,${yC + 16} M314,${axY - 10} L314,${yC + 16} M294,${yC + 16} L318,${yC + 16}`);
    shackle.setAttribute('d', `M388,64 L${rearX},${rearY}`);
    shock.setAttribute('d', `M284,${yC + 15} L268,40`);
    rdQ.innerHTML = st.bump === 0 ? '<b>Reposo.</b> El peso comprime el espiral delantero y curva los paquetes traseros.' :
      st.bump > 0 ? '<b>La rueda sube:</b> adelante se comprime el espiral y la bandeja gira en su pivote; atrás el paquete se aplana, se alarga y el gemelo bascula para absorber ese largo extra. Si sube mucho, el puente toca el tope de goma.' :
      '<b>La rueda baja:</b> el espiral se extiende y el paquete trasero recupera su curva. Los amortiguadores frenan estos movimientos para que el furgón no rebote.';
  }
  function frame() {
    let sw = st.sw;
    if (link) { const r = link.read().r; if (r) { sw = r.sw; st.sw = sw; } }
    const l = link && link.read().r ? link.read().r.l : linkage(rackOf(sw));
    const key = `${l.u.toFixed(5)}|${st.bump}`;
    if (key !== st.key) {
      st.key = key; drawSteer(l, sw); drawSusp();
      if (document.activeElement !== sC.input) sC.set(Math.round(vOfSw(sw)));
    }
  }
  frame();
  return { tick() { frame(); } };
}
