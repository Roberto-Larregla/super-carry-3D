import { ES92 } from '../modelo.js';
import { s, svg, t, callout, clamp, lerp, h, range, seg, readout, particles } from '../svgkit.js';

const ORDER = [0, 2, 3, 1]; // índices de cilindro 1,3,4,2
export function escape(root) {
  const st = { rpm: 900, hot: true, rich: false, ph: 0 };
  const f = svg(400, 232, 'Sistema de escape con múltiple, catalizador y silenciador');
  const runnerX = [26, 56, 86, 116];
  const DX = [71, 81, 81, 71];                                     // dos conductos separados: 1-4 y 2-3
  const runners = runnerX.map((x, i) => `M${x},14 C${x},60 ${lerp(x, DX[i], 0.6)},80 ${DX[i]},104`);
  runners.forEach((d, i) => { s('path', { d, class: 'exh-pipe' }, f); t(f, runnerX[i], 10, String(i + 1), 'lbl lbl-xs strong', 'middle'); });
  s('path', { d: 'M150,150 L398,150', class: 'exh-pipe' }, f);
  s('path', { d: 'M76,100 L76,136 Q76,150 90,150 L146,150', class: 'exh-pipe', style: 'stroke-width:19' }, f);
  s('path', { d: 'M76,92 L76,136 Q76,150 90,150 L146,150', class: 'stripe' }, f);
  for (const x of [122, 127]) s('rect', { x, y: 137, width: 3, height: 26, class: 'body' }, f);                    // brida
  s('path', { d: 'M130,140 l3,-3 l3,6 l3,-6 M130,160 l3,-3 l3,6 l3,-6', class: 'spring' }, f);
  // catalizador
  s('rect', { x: 146, y: 122, width: 92, height: 56, rx: 18, class: 'cat' }, f);
  const mono = s('g', { class: 'mono' }, f);
  for (let x = 160; !ES92 && x < 228; x += 8) for (let y = 132; y < 172; y += 8) s('rect', { x, y, width: 6, height: 6, class: 'cell' }, mono);
  // sensor O2
  if (!ES92) s('rect', { x: 104, y: 132, width: 8, height: 14, rx: 2, class: 'o2' }, f);
  // silenciador
  s('rect', { x: 268, y: 120, width: 100, height: 60, rx: 22, class: 'muffler' }, f);
  s('path', { d: 'M282,136 L360,136 M282,164 L360,164 M300,124 L300,176 M340,124 L340,176', class: 'baffle' }, f);
  for (let x = 286; x < 358; x += 8) { s('circle', { cx: x, cy: 136, r: 1.4, class: 'perf' }, f); s('circle', { cx: x + 4, cy: 164, r: 1.4, class: 'perf' }, f); }
  // lo que lo sostiene: el piso de carga, los protectores de calor atornillados debajo y las tres gomas de las que cuelga
  s('rect', { x: 150, y: 58, width: 248, height: 6, rx: 1, class: 'body' }, f);
  for (const [a, b] of [[152, 180], [186, 214], [220, 238], [298, 374]]) { s('path', { d: `M${a},76 L${a + 3},73 L${b - 3},73 L${b},76`, class: 'baffle' }, f); for (const x of [a + 6, b - 6]) s('path', { d: `M${x},64 L${x},73`, class: 'baffle', style: 'stroke-width:1.6' }, f); }
  for (const [x, y] of [[250, 144], [286, 121], [386, 144]]) {
    s('path', { d: `M${x},64 L${x},99 M${x},113 L${x},${y}`, class: 'baffle', style: 'stroke-width:2' }, f);
    s('circle', { cx: x, cy: 106, r: 7, style: 'fill:#313439' }, f); for (const c of [102.4, 109.6]) s('circle', { cx: x, cy: c, r: 1.7, style: 'fill:#f7f7f3' }, f);
  }
  // partículas de gases
  const mol = [];
  const paths = ['M71,104 L71,138 Q71,155 90,155 L144,155 L152,150 L398,150', 'M81,104 L81,134 Q81,145 92,145 L144,145 L152,150 L398,150'].map(d => s('path', { d, class: 'none' }, f));
  const runnerEls = runners.map(d => s('path', { d, class: 'none' }, f));
  for (let i = 0; i < 70; i++) mol.push({ alive: false, el: s('circle', { r: 2.3, class: 'm-co' }, f) });
  // etiquetas
  callout(f, 59, 40, 140, 26, 'Múltiple de escape: cilindros\n1-4 y 2-3 por separado', 'start');
  if (!ES92) callout(f, 108, 146, 58, 192, 'Sensor O₂ (original)', 'middle');
  callout(f, 126, 138, 134, 104, 'Brida con resortes', 'start');
  callout(f, 192, 178, 192, 204, ES92 ? 'Silenciador delantero' : 'Catalizador: monolito\ncerámico con metales nobles', 'middle');
  callout(f, 321, 180, 330, 204, 'Silenciador', 'middle');
  t(f, 398, 54, 'Piso de carga', 'lbl lbl-xs', 'end'); t(f, 150, 88, 'Protectores de calor', 'lbl lbl-xs'); callout(f, 293, 106, 318, 98, 'Gomas', 'start', 'lbl lbl-xs');
  t(f, 398, 170, 'cola →', 'lbl lbl-xs', 'end');

  const chem = svg(400, 80, 'Reacciones en el catalizador');
  const rows = [['2 CO + O₂', '2 CO₂', 'monóxido de carbono → dióxido de carbono'], ['HC + O₂', 'CO₂ + H₂O', 'hidrocarburos sin quemar → CO₂ y vapor de agua']];
  rows.forEach((r, i) => { const y = 24 + i * 32; t(chem, 14, y, r[0], 'chem'); t(chem, 110, y, '→', 'chem'); t(chem, 132, y, r[1], 'chem'); t(chem, 14, y + 13, r[2], 'lbl lbl-xs'); });
  const chemNote = t(chem, 386, 24, '', 'lbl lbl-xs strong', 'end');

  // ═══ Ventilación del cárter (circuito del manual, 5-2 y 5-3) ═══
  const pc = { idle: true, k: 0 };
  const fp = svg(400, 214, 'Ventilación del cárter: tapa de válvulas, unión de tres vías, válvula PCV, múltiple de admisión y filtro de aire');
  s('path', { d: 'M24,162 L30,204 L140,204 L146,162', class: 'metal-outline' }, fp);
  s('rect', { x: 24, y: 120, width: 122, height: 42, rx: 2, class: 'metal-iron' }, fp);
  s('rect', { x: 24, y: 74, width: 122, height: 46, rx: 3, class: 'metal-alu' }, fp);
  s('path', { d: 'M30,74 L30,58 Q30,50 38,50 L132,50 Q140,50 140,58 L140,74 Z', class: 'metal-alu' }, fp);
  for (const x of [36, 80]) { s('rect', { x, y: 120, width: 30, height: 42, class: 'bore' }, fp); s('rect', { x: x + 1, y: 130, width: 28, height: 14, rx: 2, class: 'piston' }, fp); }
  s('path', { d: 'M128,168 L128,62', class: 'pass' }, fp);                                             // paso de los gases por el block y la culata
  s('path', { d: 'M96,60 L122,60 M96,65 L122,65', class: 'baffle' }, fp);                                 // placa que separa el aceite
  s('path', { d: 'M108,50 L108,34 Q108,26 116,26 L196,26 M312,26 L212,26 M204,30 L204,56', class: 'thin-hose' }, fp);
  s('rect', { x: 146, y: 100, width: 202, height: 22, rx: 4, class: 'port' }, fp);                      // múltiple
  s('rect', { x: 346, y: 90, width: 40, height: 42, rx: 5, class: 'metal-alu' }, fp);                   // carburador
  s('rect', { x: 356, y: 40, width: 20, height: 52, class: 'port' }, fp);
  s('rect', { x: 312, y: 8, width: 80, height: 36, rx: 8, class: 'node' }, fp); t(fp, 352, 30, 'Filtro de aire', 'lbl lbl-xs', 'middle');
  s('circle', { cx: 204, cy: 26, r: 8, class: 'node' }, fp);
  s('path', { d: 'M190,54 L218,54 L218,100 L190,100 Z', class: 'bore' }, fp); s('path', { d: 'M190,92 L199,92 L199,102 L190,102 Z M209,92 L218,92 L218,102 L209,102 Z', class: 'body' }, fp);
  const spr = s('path', { class: 'spring' }, fp), plg = s('path', { d: 'M193,62 L215,62 L215,67 L208,70 L207,88 L201,88 L200,70 L193,67 Z', class: 'piston' }, fp);
  const gasP = s('path', { d: 'M51,150 C51,186 120,190 128,166 L128,62 L108,62 L108,34 Q108,26 116,26 L204,26', class: 'none' }, fp);
  const airP = s('path', { d: 'M318,26 L204,26', class: 'none' }, fp), mixP = s('path', { d: 'M204,26 L204,111 L150,111', class: 'none' }, fp), cbP = s('path', { d: 'M366,42 L366,111 L214,111', class: 'none' }, fp);
  const pg = particles(fp, gasP, 16, 'm-co', 2), pa = particles(fp, airP, 6, 'm-o2', 2), pm = particles(fp, mixP, 8, 'm-co', 2), pcb = particles(fp, cbP, 12, 'm-o2', 2);
  callout(fp, 60, 58, 8, 40, 'Tapa de válvulas', 'start', 'lbl lbl-xs');
  callout(fp, 204, 18, 204, 9, 'Unión de tres vías', 'middle', 'lbl lbl-xs');
  callout(fp, 216, 76, 236, 72, 'Válvula PCV', 'start', 'lbl lbl-xs');
  t(fp, 268, 136, 'Múltiple de admisión', 'lbl lbl-xs', 'middle');
  t(fp, 366, 146, 'Carburador', 'lbl lbl-xs', 'middle');
  callout(fp, 51, 156, 160, 166, 'Gases que se escapan\nentre los anillos', 'start', 'lbl lbl-xs');
  t(fp, 85, 199, 'Cárter', 'lbl lbl-xs', 'middle');
  const rdP = readout();
  const pcvC = seg({ label: 'Motor', options: [{ v: 'idle', t: 'En ralentí' }, { v: 'acel', t: 'Acelerando' }], value: 'idle', onchange: v => { pc.idle = v === 'idle'; pcvText(); } });
  const pcvText = () => { rdP.innerHTML = pc.idle ? '<b>En ralentí el múltiple tiene mucho vacío: tira del émbolo y la válvula queda casi cerrada.</b> Pasan pocos gases.' : '<b>Al acelerar baja el vacío y el resorte abre la válvula.</b> Pasan muchos más gases, que se queman junto con la mezcla.'; };
  pcvText();
  function pcvFrame(dt) {
    pc.k += ((pc.idle ? 1 : 0) - pc.k) * Math.min(1, dt * 5);
    const y = -5 + pc.k * 11;                                      // émbolo: abajo casi tapa el paso
    plg.setAttribute('transform', `translate(0 ${y.toFixed(1)})`);
    let d = `M194,${(67 + y).toFixed(1)}`; const n = 7, y0 = 67 + y, y1 = 92; for (let i = 1; i <= n; i++) d += ` L${i % 2 ? 214 : 194},${(y0 + (y1 - y0) * i / n).toFixed(1)}`;
    spr.setAttribute('d', d);
    const v = 60 - 38 * pc.k; pg.step(v, dt); pa.step(v * 0.6, dt); pm.step(v, dt); pcb.step(130 - 80 * pc.k, dt);
  }

  const legend = h('div', { class: 'legend' },
    h('span', { class: 'key' }, h('i', { class: 'sw co' }), 'CO / HC (contaminantes)'),
    h('span', { class: 'key' }, h('i', { class: 'sw co2' }), 'CO₂ / H₂O'),
    h('span', { class: 'key' }, h('i', { class: 'sw o2' }), 'O₂ sobrante'));
  const rd = readout();
  const rpmC = range({ label: 'Régimen', min: 800, max: 5000, step: 50, value: 900, fmt: v => Math.round(v) + ' rpm', oninput: v => st.rpm = v });
  const hotC = seg({ label: 'Catalizador', options: [{ v: 'hot', t: 'Caliente' }, { v: 'cold', t: 'Frío (recién partido)' }], value: 'hot', onchange: v => st.hot = v === 'hot' });
  const richC = seg({ label: 'Mezcla', options: [{ v: 'ok', t: 'Bien ajustada' }, { v: 'rich', t: 'Rica' }], value: 'ok', onchange: v => st.rich = v === 'rich' });
  root.append(
    h('figure', { class: 'fig' }, f, legend, h('figcaption', {}, `Los pulsos de gases salen de cada cilindro en orden 1-3-4-2. El múltiple y el tubo son de doble puerto (manual): los cilindros 1 y 4 por un conducto y el 2 y 3 por otro, para que el pulso de uno no frene la salida del siguiente. En el furgón la salida del múltiple mira hacia atrás; una brida con resortes deja moverse al motor, el ${ES92 ? 'silenciador delantero' : 'catalizador'} va al costado izquierdo del cardán y el silenciador, detrás del puente (manual y catálogo). Todo cuelga de tres gomas, y cuatro protectores de calor lo separan del piso.`)),
    rd, h('div', { class: 'controls' }, rpmC, ...(ES92 ? [] : [hotC, richC])),
    ES92 ? '' : h('figure', { class: 'fig slim' }, chem, h('figcaption', {}, 'Un catalizador de dos vías (como describe Wikipedia al Super Carry chileno) oxida CO y HC; necesita oxígeno sobrante y temperatura, que suele alcanzar unos 250–300 °C (valor general).')),
  );

  root.append(h('h4', { class: 'subh' }, 'Ventilación del cárter (PCV)'),
    h('figure', { class: 'fig' }, fp, h('div', { class: 'legend' }, h('span', { class: 'key' }, h('i', { class: 'sw co' }), 'Gases del cárter'), h('span', { class: 'key' }, h('i', { class: 'sw o2' }), 'Aire limpio')), h('figcaption', {}, 'Circuito del manual. Los gases que pasan entre los anillos suben por el block y la culata hasta la tapa de válvulas, donde una placa les quita las gotas de aceite. En la unión se juntan con aire limpio del filtro, y la válvula los deja entrar al múltiple para quemarlos.')),
    rdP, h('div', { class: 'controls' }, pcvC));

  let acc = 0, k = 0;
  function frame(dt) {
    const pulsesPerSec = clamp(st.rpm / 60 / 2 * 4 / 6, 1.5, 9); // en cámara lenta
    acc += dt * pulsesPerSec;
    while (acc > 1) {
      acc -= 1; const cyl = ORDER[k++ % 4];
      const n = st.rich ? 7 : 5;
      for (let i = 0; i < n; i++) {
        const m = mol.find(q => !q.alive); if (!m) break;
        m.alive = true; m.stage = 0; m.u = -i * 0.025; m.cyl = cyl;
        const r = Math.random(); m.type = st.rich ? (r < 0.75 ? 'co' : 'n2') : (r < 0.45 ? 'co' : r < 0.75 ? 'o2' : 'n2');
        m.y0 = (Math.random() - 0.5) * 14;
      }
    }
    const conv = st.hot;
    let o2Left = 0, coLeft = 0, conv1 = 0;
    for (const m of mol) {
      if (!m.alive) { m.el.style.opacity = 0; continue; }
      m.u += dt * (st.rpm / 900 * 0.35 + 0.25);
      let x, y;
      if (m.stage === 0) {
        const el = runnerEls[m.cyl], L = el.getTotalLength();
        if (m.u < 0) { m.el.style.opacity = 0; continue; }
        if (m.u >= 1) { m.stage = 1; m.u = 0; }
        const p = el.getPointAtLength(clamp(m.u, 0, 1) * L); x = p.x; y = p.y;
      } else {
        const path = paths[DX[m.cyl] === 71 ? 0 : 1], L = path.getTotalLength();
        if (m.u >= 1) { m.alive = false; m.el.style.opacity = 0; continue; }
        const p = path.getPointAtLength(m.u * L); x = p.x; y = p.y + (p.x > 150 ? m.y0 : 0);
        if (p.x > 150 && p.x < 234 && conv && m.type === 'co' && !m.done) {
          // convertir si queda oxígeno disponible
          if (!st.rich || Math.random() < 0.35) { m.type = 'co2'; } m.done = true;
        }
        if (p.x > 240) { if (m.type === 'co') coLeft++; if (m.type === 'o2') o2Left++; if (m.type === 'co2') conv1++; }
      }
      m.el.setAttribute('cx', x.toFixed(1)); m.el.setAttribute('cy', y.toFixed(1));
      m.el.setAttribute('class', 'm-' + m.type); m.el.style.opacity = 1;
    }
    mol.forEach(m => { if (!m.alive) m.done = false; });
    f.classList.toggle('cat-hot', st.hot);
    chemNote.textContent = st.hot ? (st.rich ? 'falta O₂: conversión parcial' : 'convirtiendo') : 'frío: casi sin conversión';
    rd.innerHTML = ES92 ? '<b>Sin catalizador.</b><span class="sub">El motor va bajo los asientos: cualquier fuga antes de la cola puede meter monóxido en la cabina.</span>' : `<b>${st.hot ? (st.rich ? 'Mezcla rica: el catalizador no tiene oxígeno suficiente.' : 'Catalizador caliente y mezcla correcta: CO y HC se oxidan.') : 'Catalizador frío: los gases pasan casi sin tratar.'}</b>` +
      `<span class="sub">${st.rich ? 'Con el carburador no catalítico la mezcla depende sólo del ajuste: si queda rica, el catalizador se recalienta, puede taparse y aumentan CO y HC en la revisión técnica. ' : ''}${!st.hot ? 'Los trayectos cortos en ciudad hacen que el catalizador pase mucho tiempo frío. ' : ''}El motor va bajo los asientos: cualquier fuga antes del silenciador puede meter monóxido en la cabina.</span>`;
  }
  frame(0.016); pcvFrame(0.016);
  return { tick(dt) { frame(dt); pcvFrame(dt); } };
}
