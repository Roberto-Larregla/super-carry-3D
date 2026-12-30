import { PARTS, SYSTEMS, SYS, SRC, SPECS, MAINT, DIAG, SENSORS, STATUS, homeOf } from './data.js';
import { ES92, ANIO } from './modelo.js';
import { createViewer } from './viewer3d.js';
import { h } from './svgkit.js';
import { PHASES, cyclePhi, phaseOf } from './geom.js';
import { FFAILS, MIXTXT, FK } from './fuelsim.js';
import { DFAILS, GNAME, DK, FINALR, PRIM, gearRatio } from './drivesim.js';
import { CK, SCEN, CFAILS, PROC, coolColor, boilAt } from './coolsim.js';
import { motor } from './diagrams/motor.js';
import { combustible } from './diagrams/combustible.js';
import { encendido } from './diagrams/encendido.js';
import { refrigeracion } from './diagrams/refrigeracion.js';
import { calefaccion } from './diagrams/calefaccion.js';
import { lubricacion } from './diagrams/lubricacion.js';
import { escape } from './diagrams/escape.js';
import { transmision } from './diagrams/transmision.js';
import { frenos } from './diagrams/frenos.js';
import { chasis } from './diagrams/chasis.js';
import { sensorMap } from './diagrams/sensores.js';
import { qualitySheet, qualityNeeds, qualityTable, qualityLegend, qualityCardHTML } from './diagrams/calidad.js';
import { BK, FAILS } from './brakesim.js';
import { MODES as HMODES, tempColor } from './heatersim.js';
import { kgcm2 } from './motor.js';
import { EFAILS, FUSES, FEEDNAME, KEYNAME, SHARED_FAILS } from './elecsim.js';
import { SFAILS, STEER, TIRE, LOAD, TIREP, VEH, ROADS, treadOf, massProps, PSI_KPA, rrK, KTURN } from './sussim.js';

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mq = matchMedia('(max-width: 899px)');
const isMobile = () => mq.matches;
const root = document.documentElement;
root.style.setProperty('--sens', SYS.sensores.color);

const IC = {
  back: '<svg class="ic" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  chev: '<svg class="ic chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>',
  right: '<svg class="ic chevr" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  search: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
  play: '<svg class="ic" viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/></svg>',
  pause: '<svg class="ic" viewBox="0 0 24 24"><rect x="6.5" y="5.5" width="4" height="13" rx="1" fill="currentColor" stroke="none"/><rect x="13.5" y="5.5" width="4" height="13" rx="1" fill="currentColor" stroke="none"/></svg>',
  key: '<svg class="ic" viewBox="0 0 24 24"><circle cx="8" cy="12" r="4.2"/><path d="M12.2 12H21M17.5 12v3.2M20 12v2.4"/></svg>',
};

const used = new Set();
function srcBadge(key) {
  const sr = SRC[key]; if (!sr) return '';
  used.add(key);
  const cls = 'src k-' + sr.kind;
  return sr.url ? `<a class="${cls}" href="${sr.url}" target="_blank" rel="noopener" title="${sr.title}">${sr.short}</a>` : `<span class="${cls}" title="${sr.title}">${sr.short}</span>`;
}
const sysChip = id => `<span class="syschip" style="--c:${SYS[id].color}"><i></i>${SYS[id].name}</span>`;
const statusPill = st => `<span class="stpill" style="--c:${STATUS[st].color}">${STATUS[st].short || STATUS[st].label}</span>`;
const matchFocus = (P, f) => !!P && (P.sys === f || P.serves === f || (P.also || []).includes(f));
const kvRows = rows => rows.map(([k, v, s]) => `<div><dt>${k}</dt><dd>${v} ${srcBadge(s)}</dd></div>`).join('');
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;

// esquemas animados por sistema
const TABS = [
  { id: 'motor', sys: 'motor', h: 'Cómo funciona: 4 tiempos y distribución', p: 'Cada cilindro aspira, comprime, explota y expulsa en dos vueltas de cigüeñal. La correa dentada sincroniza el árbol de levas con los pistones.', mount: motor, eng3d: true },
  { id: 'combustible', sys: 'combustible', h: 'Cómo funciona: bencina y carburador', p: 'La bomba eléctrica, en el larguero derecho, llena la cuba; el venturi y los chicleres dosifican la bencina según cuánto se abra la mariposa.', mount: combustible },
  { id: 'encendido', sys: 'electrico', h: 'Cómo funciona: encendido, carga y partida', p: (ES92 ? 'Los platinos cortan' : 'El módulo corta') + ' la corriente de la bobina en el instante justo y el rotor reparte la chispa. El alternador mantiene la batería cargada; para partir, la batería mueve el motor de partida.', mount: encendido, link: () => elecLink() },
  { id: 'refrigeracion', sys: 'refrigeracion', h: 'Cómo funciona: refrigeración', p: 'La bomba hace circular el refrigerante; el termostato decide cuándo pasa por el radiador, y la calefacción toma agua caliente del múltiple de admisión.', mount: refrigeracion },
  { id: 'calefaccion', sys: 'calefaccion', h: 'Cómo funciona: de la palanca a las compuertas', p: 'El ventilador empuja el aire por una caja con un radiador de agua caliente adentro. Las tres palancas del tablero son mecánicas: cada una tira de una piola que mueve las compuertas del aire, la de la entrada o la llave del agua.', mount: calefaccion, link: () => heatLink() },
  { id: 'lubricacion', sys: 'lubricacion', h: 'Cómo funciona: lubricación a presión', p: 'La bomba de rotores lleva el aceite filtrado a bancadas, bielas, árbol de levas y balancines.', mount: lubricacion },
  { id: 'escape', sys: 'escape', h: ES92 ? 'Cómo funciona: escape' : 'Cómo funciona: escape y catalizador', p: ES92 ? 'Los gases salen en pulsos 1-3-4-2, pasan por los dos silenciadores y salen por la cola.' : 'Los gases salen en pulsos 1-3-4-2, se tratan en el catalizador y se silencian antes de la cola. Los que se escapan al cárter vuelven al motor por la válvula PCV.', mount: escape },
  { id: 'transmision', sys: 'transmision', h: 'Cómo funciona: embrague, caja y diferencial', p: 'La fuerza pasa del volante motor al disco de embrague, la caja la multiplica y el diferencial la reparte entre las ruedas traseras.', mount: transmision },
  { id: 'frenos', sys: 'frenos', h: 'Cómo funciona: frenos de doble circuito', p: 'El servofreno multiplica la fuerza del pie y la bomba tándem la convierte en presión: la cámara primaria alimenta los discos delanteros y la secundaria los tambores traseros.', mount: frenos },
  { id: 'chasis', sys: 'chasis', h: 'Cómo funciona: dirección y suspensión', p: 'El bastidor sostiene todo: adelante lleva los puntales y la cuna del motor, y atrás, los paquetes de resortes. El volante gira un piñón que corre una cremallera al lado del conductor; una varilla y la palanca central mueven las dos barras que giran las ruedas. Adelante, McPherson; atrás, el puente sobre paquetes de resortes.', mount: chasis, link: () => susLink() },
];
const tabOfSys = sys => TABS.find(t => t.sys === sys) || null;
const BLURB = {
  motor: 'F10A de 970 cm³ y 4 cilindros, inclinado bajo los asientos', combustible: 'Estanque, bomba, carburador por dentro, acelerador y ahogador', electrico: 'Batería, carga, partida, encendido, luces, fusibles y radio',
  refrigeracion: 'Radiador, bomba de agua, ventilador y termostato', lubricacion: 'Bomba, filtro, cárter y bulbo de aceite', escape: ES92 ? 'Múltiple, silenciadores, gomas y protectores de calor' : 'Múltiple, catalizador, silenciador, gomas y protectores de calor',
  transmision: ES92 ? 'Embrague, caja de 4 por dentro, palanca, cardán y diferencial' : 'Embrague, caja de 5 por dentro, palanca, cardán y diferencial', chasis: 'Bastidor con la cuna del motor, McPherson adelante, resortes atrás, dirección y neumáticos', frenos: 'Discos adelante, tambores atrás y doble circuito',
  carroceria: 'Furgón ciego, puertas por dentro, asientos, cinturones, interior y parrilla', calefaccion: 'Caja con sus compuertas, piolas, ventilador, salidas y mandos', sensores: 'Los 9 sensores e interruptores, con su cableado',
};
// Cada sistema abre su vista del modelo: los que ya están detallados tienen una propia; el resto se marca sobre el furgón completo.
const SYSVIEW = { motor: 'eng', lubricacion: 'eng', frenos: 'brk', calefaccion: 'cal', combustible: 'ali', transmision: 'tra', refrigeracion: 'ref', electrico: 'ele', chasis: 'sus' };
const MODESYS = { eng: 'motor', brk: 'frenos', cal: 'calefaccion', ali: 'combustible', tra: 'transmision', ref: 'refrigeracion', ele: 'electrico', sus: 'chasis' };
const MODENAME = { eng: 'Motor', brk: 'Frenos', cal: 'Calefacción', ali: 'Alimentación', tra: 'Transmisión', ref: 'Refrigeración', ele: 'Eléctrico', sus: 'Suspensión' };
const GRID = SYSTEMS.filter(sy => sy.id !== 'sensores');      // los sensores tienen su pestaña y aparecen en el sistema al que sirven

// ═══════════ Visor 3D ═══════════
const viewerEl = $('#viewer'), hud = $('#enghud'), bhud = $('#brkhud'), chud = $('#calhud'), ahud = $('#alihud'), thud = $('#trahud'), rhud = $('#refhud'), ehud = $('#elehud'), shud = $('#sushud');
let viewer, smap = null, quiet = false, ehKey = '', esimKey = '', bhKey = '', simKey = '', seqWas = null, chKey = '', csimKey = '', ahKey = '', asimKey = '', thKey = '', tsimKey = '', rhKey = '', rsimKey = '', guideKey = '', shKey = '', ssimKey = '';
try {
  viewer = createViewer(viewerEl, { labelLayer: $('#labels'), onSelect: onViewerSelect, onTick: (th, m) => m === 'eng' && renderHud(th), onBrake: r => onBrake(r), onHeat: r => onHeat(r), onFuel: r => onFuel(r), onDrive: r => onDrive(r), onCool: r => onCool(r), onElec: r => onElec(r), onSus: r => onSus(r), onEngine: (on, from, why) => { syncEngineUI(); if (why) toast(why, 6500); if (mode() === 'ele') { ehKey = ''; onElec(viewer.elecResult); } } });
  window.__viewer = viewer;
} catch (err) {
  viewerEl.classList.add('nogl'); $('#viewer-msg').hidden = false; $('#dock').hidden = true; console.error(err);
}
const mode = () => (viewer ? viewer.getMode() : 'van');
const inWorld = id => (viewer ? viewer.has(id) : true);
const sysAvailable = sy => Object.keys(PARTS).some(id => matchFocus(PARTS[id], sy) && inWorld(id));
const hideHint = () => $('#hint').classList.add('gone');
viewerEl.addEventListener('pointerdown', hideHint, { once: true });
setTimeout(hideHint, 12000);

let toastT = 0;
function toast(msg, ms = 5200) { const t = $('#toast'); t.textContent = msg; t.classList.remove('gone'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('gone'), ms); }

// ═══════════ Panel: pestañas y fichas ═══════════
const panel = $('#panel'), pview = $('#pview'), vDetail = $('#v-detail');
const views = { sistemas: $('#v-sistemas'), piezas: $('#v-piezas'), sensores: $('#v-sensores'), datos: $('#v-datos') };
let tab = 'sistemas', stack = [], focusSys = null;
const scrollMem = {}, built = {};

function saveScroll() { const top = stack[stack.length - 1]; if (top) top.scroll = pview.scrollTop; else scrollMem[tab] = pview.scrollTop; }
function setFocus(sys, fly = true) {
  focusSys = sys || null;
  // en la vista Motor, el sistema «Motor» muestra el motor completo; los demás sistemas resaltan sus piezas
  if (viewer) viewer.setFocus(focusSys === 'motor' && mode() === 'eng' ? null : focusSys, { fly });
  syncCrumb();
}
// arriba a la izquierda: dónde se está y cómo volver al furgón completo
function syncCrumb() {
  const c = $('#crumb'), m = mode(), sys = focusSys || MODESYS[m];
  c.hidden = m === 'van' && !focusSys;
  if (c.hidden) return;
  c.style.setProperty('--c', sys ? SYS[sys].color : 'var(--ink)');
  $('#crumb-name').textContent = sys ? SYS[sys].short : MODENAME[m];
}
function updateTabbar() { $$('#tabbar [data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab))); }

function render() {
  const top = stack[stack.length - 1];
  for (const k in views) views[k].hidden = !!top || k !== tab;
  vDetail.hidden = !top;
  activeDiag = null;
  if (top) {
    if (top.t === 'part') renderPart(top.id); else renderSys(top.id);
    if (top.anchor) { const a = $('#' + top.anchor, vDetail); top.anchor = null; requestAnimationFrame(() => a && a.scrollIntoView({ block: 'start' })); }
    else pview.scrollTop = top.scroll || 0;
  } else {
    buildTab(tab);
    pview.scrollTop = scrollMem[tab] || 0;
  }
  updateTabbar();
  if (sheet === 'peek') setSheet('peek');   // un título en dos líneas agranda la franja visible
}
function buildTab(t, force) {
  if (built[t] && !force) return;
  built[t] = true;
  ({ sistemas: renderSistemas, piezas: renderPiezas, sensores: renderSensores, datos: renderDatos })[t]();
}

function showTab(t) {
  if (t === tab && !stack.length) { if (isMobile()) setSheet(sheet === 'peek' ? 'half' : 'peek'); return; }
  saveScroll();
  if (stack.some(e => e.t === 'part') && viewer && viewer.state.sel) { quiet = true; viewer.select(null, { fly: false }); quiet = false; }
  stack = []; tab = t;
  if (t === 'sensores' && mode() === 'van') setFocus(sysAvailable('sensores') ? 'sensores' : null); else if (focusSys && mode() === 'van') setFocus(null);
  render();
  if (isMobile() && sheet === 'peek') setSheet('half');
}
function openSys(sys, { anchor } = {}) {
  hideHint();
  if (sys === 'sensores') { showTab('sensores'); return; }
  saveScroll();
  if (stack.some(e => e.t === 'part') && viewer && viewer.state.sel) { quiet = true; viewer.select(null, { fly: false }); quiet = false; }
  stack = stack.filter(e => e.t !== 'part' && !(e.t === 'sys' && e.id === sys));
  stack.push({ t: 'sys', id: sys, scroll: 0, anchor });
  const target = SYSVIEW[sys] || 'van';
  if (viewer && mode() !== target) setMode(target, null, { sys });
  else { setFocus(sys); render(); }
  if (isMobile() && sheet === 'peek') setSheet('half');
}
function back() {
  const top = stack[stack.length - 1]; if (!top) return;
  if (top.t === 'part' && viewer && viewer.state.sel) { viewer.select(null, { fly: false }); return; }   // onViewerSelect hace el resto
  stack.pop();
  if (top.t === 'sys') {
    const below = [...stack].reverse().find(e => e.t === 'sys'), sysB = below ? below.id : (tab === 'sensores' ? 'sensores' : null);
    const target = below ? (SYSVIEW[below.id] || 'van') : 'van';
    if (viewer && mode() !== target) { setMode(target, null, { sys: sysB, keep: true }); return; }
    setFocus(sysB);
  }
  render();
}
// vuelve al furgón completo sin cambiar de pestaña
function toVan() {
  if (viewer && viewer.state.sel) { quiet = true; viewer.select(null, { fly: false }); quiet = false; }
  stack = [];
  if (viewer && mode() !== 'van') setMode('van', null, { keep: true }); else { setFocus(tab === 'sensores' ? 'sensores' : null); render(); }
  if (viewer) viewer.setView('iso');
}
function goHome() {
  if (viewer && viewer.state.sel) { quiet = true; viewer.select(null, { fly: false }); quiet = false; }
  stack = []; tab = 'sistemas';
  if (viewer && mode() !== 'van') setMode('van', null, { keep: true }); else setFocus(null);
  if (viewer) viewer.setView('iso');
  render(); if (isMobile()) setSheet('peek');
}

// selección desde el 3D (tocar una pieza o una etiqueta) o desde las listas
function onViewerSelect(id) {
  if (id) hideHint();
  if (viewer) pressSeg($('#tb-bcut'), viewer.state.bcut ? 'in' : 'none');
  smap && smap.highlight(id && PARTS[id].sensor ? id : null);
  if (quiet) return;
  const top = stack[stack.length - 1];
  if (id) {
    if (top && top.t === 'part') { if (top.id !== id) { top.id = id; top.scroll = 0; } }
    else { saveScroll(); stack.push({ t: 'part', id, scroll: 0 }); }
    render();
  } else if (top && top.t === 'part') { stack.pop(); render(); }
}
function openPart(id) {
  if (isMobile() && sheet === 'full') setSheet('half');
  if (!viewer) { saveScroll(); stack.push({ t: 'part', id, scroll: 0 }); render(); return; }
  const m = mode(), home = homeOf(id);
  const here = m === 'van' ? home === 'van' : viewer.inMode(id);
  if (here) viewer.select(id); else setMode(viewer.inModeOf(home, id) ? home : 'van', id);
}

// ——— vistas ———
// pestaña con la sección del manual de servicio donde está cada sistema (como las del canto del manual)
const SEC = { motor: '3', lubricacion: '3', combustible: '4', escape: '3, 5', refrigeracion: '6', calefaccion: '7', electrico: '8–10, 20', transmision: '11–15', chasis: '16–17', frenos: '18', carroceria: '19' };
const secTab = sys => (SEC[sys] ? `<span class="sec" title="Sección ${SEC[sys]} del manual de servicio"><span class="sr-only">Sección del manual </span>${SEC[sys]}</span>` : '');
const vhead = (title, sub, withBack, sys) => `<div class="vhead">${withBack ? `<button type="button" class="back" data-back aria-label="Volver">${IC.back}</button>` : ''}<h2${title.length > 26 ? ' class="long"' : ''}>${title}${sub ? `<span class="sub">${sub}</span>` : ''}</h2>${IC.chev}${sys ? secTab(sys) : ''}</div>`;
const SPECSTRIP = [['Motor', 'F10A, 970 cm³'], ['Potencia', ES92 ? '44 CV (32 kW)' : '41 CV (30 kW)'], ['Caja', ES92 ? '4 vel. + R' : '5 vel. + R'], ['Diferencial', '5,125 : 1'], ['Entre ejes', '1.840 mm'], ['Estanque', '37 L']];

function renderSistemas() {
  const m = mode(), cur = focusSys || MODESYS[m];
  const avail = GRID.filter(sy => sysAvailable(sy.id));
  views.sistemas.innerHTML = vhead('Sistemas', 'Cada uno se abre en el modelo') + `
    <div class="idcard"><div class="idtop"><b>Super Carry 1000</b><span>Suzuki SK410, furgón ciego de ${ANIO} con volante a la izquierda</span></div>
      <div class="modsel" role="group" aria-label="Modelo">${[1996, 1992].map(a => `<a href="${a === 1992 ? '?modelo=1992' : '?'}"${a === ANIO ? ' aria-current="true"' : ''}>${a}${a === 1992 ? ' · no catalítico' : ''}</a>`).join('')}</div>
      <ul class="specstrip">${SPECSTRIP.map(([k, v]) => `<li><span>${k}</span><b>${v}</b></li>`).join('')}</ul></div>
    <div class="sysidx">${avail.map(sy => {
      const own = Object.keys(PARTS).filter(id => PARTS[id].sys === sy.id && inWorld(id)).length;
      const guests = Object.keys(PARTS).filter(id => PARTS[id].sys !== sy.id && matchFocus(PARTS[id], sy.id) && inWorld(id)).length;
      return `<button type="button" class="sysrow${sy.id === cur ? ' on' : ''}" data-sys="${sy.id}" style="--c:${sy.color}"><i></i><span class="nm"><b>${sy.name}</b><span>${BLURB[sy.id] || ''}</span><small>${plural(own, 'pieza', 'piezas')}${guests ? ` y ${guests} de otros sistemas` : ''}</small></span>${SYSVIEW[sy.id] ? '<em class="dv">Con mandos</em>' : ''}${secTab(sy.id)}</button>`;
    }).join('')}</div>
    <p class="sysnote">Cada pieza pertenece a un solo sistema, según para qué existe, y puede aparecer como invitada en otros: el radiador de calefacción es de Calefacción y participa en Refrigeración. Los sistemas <b>con mandos</b> se abren en una vista propia; el resto se marca sobre el furgón completo. El número de la derecha es la sección del manual de servicio que trata cada sistema.</p>`;
}

function rowHTML(id, guestOf) {
  const P = PARTS[id], tags = [];
  if (guestOf && P.sys !== guestOf && P.sys !== 'sensores') tags.push(`<span class="tg own" style="--c:${SYS[P.sys].color}">de ${SYS[P.sys].short}</span>`);
  if (P.sensor) tags.push(statusPill(P.sensor.status));
  if (P.deep) tags.push('<span class="tg">motor por dentro</span>');
  if (P.approx) tags.push('<span class="tg">aprox.</span>');
  return `<button type="button" class="prow" data-part="${id}" style="--c:${SYS[P.sys].color}">${P.sensor ? `<span class="snum">${P.sensor.n}</span>` : '<i></i>'}<span class="nm">${P.name}</span>${tags.join('')}${IC.right}</button>`;
}
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const SEARCH = Object.keys(PARTS).map(id => { const P = PARTS[id]; return { id, key: norm([P.name, P.short || '', SYS[P.sys].name, SYS[P.sys].short].join(' ')), desc: norm(P.desc) }; });
function renderPiezas() {
  views.piezas.innerHTML = vhead('Piezas', `${Object.keys(PARTS).length} piezas del furgón y del motor`) + `
    <div class="search"><label>${IC.search}<input type="search" id="psearch" placeholder="Buscar: bomba, filtro, sensor…" aria-label="Buscar una pieza" autocomplete="off"></label></div>
    <div id="plist"></div>`;
  $('#psearch').addEventListener('input', e => listParts(e.target.value));
  listParts('');
}
function listParts(q) {
  const qq = norm(q.trim());
  const hits = qq ? SEARCH.filter(s => qq.split(/\s+/).every(w => s.key.includes(w))).map(s => s.id) : Object.keys(PARTS);
  const more = qq.length >= 3 ? SEARCH.filter(s => !hits.includes(s.id) && s.desc.includes(qq)).map(s => s.id) : [];
  let out = SYSTEMS.map(sy => { const ids = hits.filter(id => PARTS[id].sys === sy.id); return ids.length ? `<div class="group"><h4 style="--c:${sy.color}"><i></i>${sy.name}</h4><div class="rows">${ids.map(id => rowHTML(id)).join('')}</div></div>` : ''; }).join('');
  if (more.length) out += `<div class="group"><h4>También mencionan “${q.trim()}”</h4><div class="rows">${more.map(id => rowHTML(id)).join('')}</div></div>`;
  $('#plist').innerHTML = out || `<p class="empty">No hay piezas con “${q.trim()}”. Otras palabras que sirven: “bomba”, “filtro” o “sensor”.</p>`;
}

function renderSensores() {
  views.sensores.innerHTML = vhead('Sensores', `${SENSORS.length} sensores e interruptores, marcados en el modelo`) + `
    <p class="lead">Dónde está cada uno, qué detecta y adónde manda su señal. Este furgón no tiene computador de inyección: casi todo avisa directo al tablero.</p>
    <figure class="fig smapfig"><div id="senmap"></div><figcaption>Cada número abre su ficha. ${ES92 ? '' : 'Los sensores 3 y 4 eran del sistema catalítico original: con el carburador actual ya no influyen.'}</figcaption></figure>
    <div class="group"><h4>Lista</h4><div class="rows">${SENSORS.map(id => rowHTML(id)).join('')}</div></div>`;
  try { smap = sensorMap($('#senmap'), { onPick: openPart }); } catch (err) { console.error(err); }
}

function renderPart(id) {
  const eng = mode() === 'eng';
  const P = PARTS[id], S = P.sensor;
  const sensorBlock = S ? `
    <div class="sblock" style="--c:${STATUS[S.status].color}">
      <div class="sb-top"><span class="snum">${S.n}</span>${statusPill(S.status)}</div>
      <dl class="kv"><div><dt>Qué detecta</dt><dd>${S.mide}</dd></div><div><dt>Tipo</dt><dd>${S.tipo}</dd></div><div><dt>Dónde está</dt><dd>${S.ubic}</dd></div><div><dt>Envía la señal a</dt><dd>${S.va}</dd></div></dl>
      <h4>Cómo probarlo</h4><p>${S.prueba}</p>
    </div>` : '';
  const how = P.diag && TABS.find(t => t.id === P.diag);
  const m0 = mode(), goes = [];
  if (viewer) {
    for (const [mm, nm] of [['ali', 'Alimentación'], ['tra', 'Transmisión'], ['brk', 'Frenos'], ['cal', 'Calefacción'], ['eng', 'Motor']]) if (m0 !== mm && viewer.inModeOf(mm, id)) goes.push(`<button type="button" class="btn ghost" data-mode-go="${mm}" data-part-go="${id}">Ver en la vista ${nm}</button>`);
    if (m0 !== 'van' && !P.deep) goes.push(`<button type="button" class="btn ghost" data-mode-go="van" data-part-go="${id}">Ver en el furgón</button>`);
  }
  const others = [...new Set([P.serves, ...(P.also || [])].filter(x => x && x !== P.sys && x !== 'sensores'))];
  const alsoIn = others.length ? `<p class="alsoin">Pertenece a <b>${SYS[P.sys].name}</b> y también participa en ${others.map(x => `<button type="button" class="lk" data-opensys="${x}" style="--c:${SYS[x].color}">${SYS[x].short}</button>`).join(' y ')}.</p>` : '';
  vDetail.innerHTML = vhead(P.name, SYS[P.sys].name + (S ? `, sensor ${S.n}` : ''), true, P.sys) + `
    <div class="card-head">${sysChip(P.sys)}${P.serves ? sysChip(P.serves) : ''}${P.approx ? '<span class="approx">ubicación aprox.</span>' : ''}</div>
    <p class="lead">${P.desc}</p>
    ${alsoIn}
    ${sensorBlock}
    <h4>Datos técnicos</h4><dl class="kv">${kvRows(P.d)}</dl>
    <h4>Mantención</h4><ul class="ticks">${P.m.map(x => `<li>${x}</li>`).join('')}</ul>
    <h4>Fallas típicas</h4><ul class="warns">${P.f.map(x => `<li>${x}</li>`).join('')}</ul>
    ${qualityCardHTML(id)}
    <div class="btnrow">${how ? `<button type="button" class="btn" data-opensys="${how.sys}" data-anchor="s-diag">Cómo funciona</button>` : ''}${goes.join('')}</div>`;
}

let activeDiag = null;
const diags = {};
// el esquema de Refrigeración trabaja con el mismo motor del modelo
function engLink() {
  if (!viewer) return undefined;
  return {
    read() { const st = viewer.coolState, r = st.proc || st.pot || !st.last || st.last.Qr === undefined ? null : st.last; return { st, r, on: viewer.engineOn }; },
    set(o) { const r = viewer.cool(o); if (mode() === 'ref') { onCool(r); renderGuide(); } engKey = ''; syncEngineUI(); syncHeatControls(); },
  };
}
// el de Calefacción, con los mismos mandos y fallas
function heatLink() {
  if (!viewer) return undefined;
  return { heat: {
    read() { const c = viewer.coolState; return { mode: c.heat.mode, fail: c.fail, r: viewer.heatState.last }; },
    set(o) { const r = viewer.heat(o); onHeat(r); syncHeatControls(); syncFails(); engKey = ''; syncEngineUI(); },
  } };
}
// el esquema del encendido trabaja con la misma llave, batería y motor del modelo
function elecLink() {
  if (!viewer) return undefined;
  return {
    read() { return { r: viewer.elecResult, cranking: viewer.cranking, on: viewer.engineOn, pedal: viewer.fuelState.target || 0 }; },
    set(o) { const r = viewer.elec(o); if (mode() === 'ele') onElec(r); engKey = ''; syncEngineUI(); },
  };
}
function diagFor(tb) {
  if (!diags[tb.id]) {
    const wrap = h('div', { class: 'diag-body' });
    let api; try { api = tb.mount(wrap, tb.link ? tb.link() : engLink()); } catch (err) { console.error(err); wrap.append(h('p', { class: 'muted' }, 'No se pudo cargar este esquema.')); api = { tick() {} }; }
    diags[tb.id] = { wrap, api };
  }
  return diags[tb.id];
}
function renderSys(sys) {
  const all = Object.keys(PARTS).filter(id => inWorld(id));
  const own = all.filter(id => PARTS[id].sys === sys);
  const sens = all.filter(id => PARTS[id].sys !== sys && PARTS[id].serves === sys);
  const guests = all.filter(id => PARTS[id].sys !== sys && PARTS[id].serves !== sys && (PARTS[id].also || []).includes(sys));
  const tb = tabOfSys(sys), specs = SPECS.find(sp => sp.sys === sys), maint = MAINT.filter(m => m.sys === sys || (m.also || []).includes(sys)), faults = DIAG.filter(d => d.sys === sys);
  const J = [['s-piezas', 'Piezas'], tb && ['s-diag', 'Cómo funciona'], specs && ['s-datos', 'Datos'], maint.length && ['s-mant', 'Mantención'], faults.length && ['s-fallas', 'Fallas']].filter(Boolean);
  const m = mode(), sim = { frenos: ['brk', 'brksim', ''], calefaccion: ['cal', 'calsim', ' cal'], combustible: ['ali', 'alisim', ' ali'], transmision: ['tra', 'trasim', ' tra'], refrigeracion: ['ref', 'refsim', ' ref'], electrico: ['ele', 'elesim', ' ele'], chasis: ['sus', 'sussim', ' sus'] }[sys];
  const where = SYSVIEW[sys] ? (m === SYSVIEW[sys] ? 'vista detallada' : 'tiene vista detallada') : 'marcadas en el modelo';
  vDetail.innerHTML = vhead(SYS[sys].name, `${plural(own.length, 'pieza', 'piezas')}, ${where}`, true, sys) + `
    <p class="lead">${tb && tb.sys === sys ? tb.p : (BLURB[sys] || '') + '.'}</p>
    ${sim ? (m === sim[0] ? `<div class="simbox${sim[2]}" id="${sim[1]}"></div>` : `<p><button type="button" class="btn sm" data-sys="${sys}">Abrir su vista en 3D</button></p>`) : ''}
    ${SYSVIEW[sys] === 'eng' && m !== 'eng' ? `<p><button type="button" class="btn sm" data-sys="${sys}">Abrir la vista del motor</button></p>` : ''}
    <nav class="jumps" aria-label="Ir a">${J.map(([a, t]) => `<a href="#${a}" data-jump="${a}">${t}</a>`).join('')}</nav>
    <div class="sect" id="s-piezas"><h3>Piezas</h3><div class="rows">${own.map(id => rowHTML(id)).join('')}</div>
      ${sens.length ? `<h4 class="subh">Sensores de este sistema</h4><div class="rows">${sens.map(id => rowHTML(id)).join('')}</div>` : ''}
      ${guests.length ? `<h4 class="subh">También participan</h4><p class="muted">Piezas de otros sistemas que trabajan con éste. Cada una tiene una sola ficha, en su sistema.</p><div class="rows">${guests.map(id => rowHTML(id, sys)).join('')}</div>` : ''}</div>
    ${tb ? `<div class="sect" id="s-diag"><h3>${tb.h}</h3>${tb.sys !== sys ? `<p class="muted">${tb.p}</p>` : ''}<div class="diag-slot"></div>${tb.eng3d ? '<p><button type="button" class="btn ghost sm" data-eng3d>Ver el motor en 3D, por dentro</button></p>' : ''}</div>` : ''}
    ${specs ? `<div class="sect" id="s-datos"><h3>Datos técnicos</h3><dl class="kv">${kvRows(specs.rows)}</dl></div>` : ''}
    ${maint.length ? `<div class="sect" id="s-mant"><h3>Mantención</h3><div class="mlist">${maint.map(maintHTML).join('')}</div></div>` : ''}
    ${faults.length ? `<div class="sect" id="s-fallas"><h3>Si algo falla</h3><div class="dcards">${faults.map(diagHTML).join('')}</div></div>` : ''}`;
  if (tb) { const d = diagFor(tb); $('.diag-slot', vDetail).append(d.wrap); activeDiag = d; }
  if ($('#brksim')) { simKey = ''; viewer && updateSim(viewer.brake()); }
  if ($('#calsim')) { csimKey = ''; viewer && updateCalSim(viewer.heat()); }
  if ($('#alisim')) { asimKey = ''; viewer && updateAliSim(viewer.fuel()); }
  if ($('#trasim')) { tsimKey = ''; viewer && updateTraSim(viewer.drive()); }
  if ($('#refsim')) { rsimKey = ''; viewer && updateRefSim(viewer.cool()); }
  if ($('#elesim')) { esimKey = ''; viewer && updateEleSim(viewer.elecResult); }
  if ($('#sussim')) { ssimKey = ''; viewer && updateSusSim(viewer.susResult); }
}
const maintHTML = m => `<div class="mitem"><b><span class="dot" style="--c:${SYS[m.sys].color}"></span>${m.item}${m.urgent ? ' <span class="pill">Prioridad</span>' : ''}</b><span class="when">${m.every}</span><p>${m.note} ${srcBadge(m.src)}</p></div>`;
const diagHTML = d => `<article class="dcard" style="--c:${SYS[d.sys].color}"><h5>${d.s}</h5><ol>${d.c.map(c => `<li>${c}</li>`).join('')}</ol><button type="button" class="btn ghost sm" data-part="${d.part}">Ver ${(PARTS[d.part].short || PARTS[d.part].name).replace(/\s*\(.*?\)/g, '').toLowerCase()}</button></article>`;

// ——— Datos ———
const DSUB = [['ficha', 'Ficha técnica'], ['mant', 'Mantención'], ['fallas', 'Fallas'], ['precision', 'Precisión'], ['fuentes', 'Fuentes']];
let dsub = 'ficha';
function renderDatos() {
  views.datos.innerHTML = vhead('Datos', 'Ficha técnica, mantención, fallas, precisión y fuentes') + `
    <nav class="subnav" id="dsubnav" aria-label="Datos">${DSUB.map(([k, t]) => `<button type="button" data-dsub="${k}" aria-pressed="${k === dsub}">${t}</button>`).join('')}</nav>
    <div data-dpage="ficha">
      <p class="lead">Cada dato lleva su fuente: <span class="src k-fab">Manual SK410</span> es el manual de servicio; <span class="src k-fab">Fábrica UK</span>, la especificación del Super Carry / Bedford Rascal SK410; <span class="src k-oem">OEM Chile</span>, piezas del catálogo de repuestos marcadas para Chile; <span class="src k-rec">Recomendación</span>, criterio práctico.</p>
      ${SPECS.map(sp => `<article class="speccard" style="--c:${SYS[sp.sys].color}"><h4>${SYS[sp.sys].name}</h4><dl class="kv">${kvRows(sp.rows)}</dl></article>`).join('')}
    </div>
    <div data-dpage="mant" hidden>
      <p class="lead">Pensado para uso urbano con trayectos cortos, que cuenta como servicio severo: el motor y el aceite pasan más tiempo fríos y la batería carga poco.</p>
      <div class="mlist">${MAINT.map(maintHTML).join('')}</div>
    </div>
    <div data-dpage="fallas" hidden>
      <p class="lead">Síntomas frecuentes con sus causas probables, en el orden en que conviene revisarlas.</p>
      <div class="chips" id="diagchips" role="toolbar" aria-label="Filtrar por sistema">${['', ...new Set(DIAG.map(d => d.sys))].map(id => `<button type="button" class="chip" aria-pressed="${!id}" data-ds="${id}" ${id ? `style="--c:${SYS[id].color}"` : ''}>${id ? `<i></i>${SYS[id].short}` : 'Todos'}</button>`).join('')}</div>
      <div class="dcards" id="diaglist"></div>
    </div>
    <div data-dpage="precision" hidden>
      <p class="lead">Cada pieza tiene tres notas: <b>dónde va</b> en el furgón, su <b>forma y medidas</b> en el 3D y los <b>datos</b> de su ficha. Azul es lo confirmado (medido en las fotos o sacado del manual), gris lo que viene de un catálogo y naranjo lo que todavía es una referencia general o una estimación. En el modelo, <b>Color → Precisión</b> lo pinta con la misma escala.</p>
      <div class="fig" id="qsheet"></div>
      <div class="sect"><h3>Lo que más subiría la precisión</h3><div id="qneeds"></div></div>
      <div class="sect"><h3>Pieza por pieza</h3><div id="qtable"></div></div>
    </div>
    <div data-dpage="fuentes" hidden>
      <div class="notes">
        ${ES92 ? '<p><b>Versión 1992:</b> parte del modelo de 1996 y cambia la caja (4 velocidades), el encendido (platinos), el escape (sin catalizador), los faros y el color. La carrocería, el interior y el chasis son los medidos para 1996. Las relaciones de la caja y los números de parte del distribuidor salen de catálogos que no son específicos de Chile, y el frente sale de una foto de referencia: conviene confirmarlo en el furgón. El texto que sigue describe las fuentes del modelo de 1996.</p>' : ''}
        <p><b>Manual de servicio:</b> el del SK410 en su versión de platinos, sin catalizador (traducción al español). Para este furgón valen el motor F10A, el carburador de tiro horizontal, la refrigeración, la transmisión y el chasis. No trae el encendido electrónico, el sensor de oxígeno ni el controlador del catalítico chileno 1993–99: esos datos salen del catálogo OEM.</p>
        <p><b>Qué es exacto:</b> dimensiones principales, relaciones de caja y diferencial, capacidades, reglajes y piezas de la versión chilena tal como figuran en las fuentes. El modelo 3D respeta distancia entre ejes, trochas, ruedas (175/70 R13), discos y tambores, y en el motor los diámetros de muñones, codos, pasadores, vástagos y la altura de leva del manual.</p>
        <p><b>Carrocería:</b> medida en fotos de costado, frente y atrás, con la distancia entre ejes (1.840 mm) y la patente (360 × 130 mm) como escala; el error típico es de 2 a 3 cm. Las diagonales del vano de la corredera y el alto del vano del portalón de la sección 19 del manual calzan con las fotos. El escalón, los nervios del piso y las tapas del motor y de la batería tienen la forma y las proporciones de las láminas del catálogo; el escalón parte donde termina el travesaño de los asientos.</p>
        <p><b>Parte de atrás, por debajo:</b> la altura de los largueros, el piso de carga, el portalón, los anclajes de los resortes, el silenciador con su cola, el estanque, el cajón de la batería, las cajas de rueda y la rueda de repuesto con su cuna se midieron en fotos de un furgón gemelo, el Bedford Rascal, tomadas por debajo, de costado y por dentro. La cámara de cada foto se calculó con puntos conocidos, y las medidas leídas en más de una calzan a menos de 1 cm. Como aquél lleva llantas de 12\" y éste de 13\", todo va 19 mm más arriba.</p>
        <p><b>Puertas y cabina:</b> las piezas de las puertas, las correderas, el portalón, los asientos, los cinturones, los parasoles y el techo tienen la forma de las láminas del catálogo. En la puerta delantera, su lugar se midió en la foto de la contrapuerta del manual (hoja 19-5); en el resto, en fotos de un furgón gemelo, el Bedford Rascal, con las puertas abiertas (± 2 cm). Son aproximados el grueso de puertas y pilares, el fondo a que va cada mecanismo y la curva de los rieles.</p>
        <p><b>Tablero, volante, consola y pedales:</b> tienen la forma de las láminas del catálogo, y su lugar y sus medidas salen de treinta fotos de la cabina de un furgón gemelo, el Bedford Rascal, enlazadas entre sí (± 5 a 10 mm). Aquél lleva el volante a la derecha: el tablero se dio vuelta, y lo que cambia con el volante a la izquierda se tomó de dos fotos del manual (hojas 18-29 y 18-30). En esas mismas fotos, con los asientos levantados, se midió la plataforma: va a 71 cm del suelo. Falta confirmar las cifras del velocímetro, el orden de los testigos y qué interruptores trae este furgón.</p>
        <p><b>Qué es aproximado:</b> la forma de las piezas en el 3D y la posición de las marcadas “aprox.”, tomada de referencias o estimada (el tubo del escape, el lugar de sus gomas y protectores de calor, la altura de los travesaños sobre la caja, el arnés de atrás, la bobina, el destellador, el controlador y varios sensores).</p>
        <p><b>Alimentación:</b> el orden estanque → filtro → bomba → carburador, el retorno, la línea de vapores, la bomba y el filtro en el larguero derecho, los circuitos del carburador y sus ajustes salen del manual; el pedal del acelerador, la perilla del ahogador, el filtro de aire y el cánister, de las fotos; la forma del estanque, su llenado por la punta de adelante, las cañerías con sus mangueras y las válvulas del retorno y de los vapores, de las láminas del catálogo. El lugar del filtro y de la bomba, el recorrido exacto de las líneas y de las piolas y el interior del carburador son aproximados, y las rpm, el vacío, la mezcla y el consumo de la vista Alimentación son valores típicos.</p>
        <p><b>Bajo los asientos:</b> el motor, el radiador, los depósitos, el filtro de aire, el cánister y los apoyos de la suspensión se ubicaron con las dos fotos tomadas levantando los asientos; la manilla de la varilla del aceite es la argolla que el dueño señaló en una de ellas.</p>
        <p><b>Motor, radiador y caja:</b> la forma, las medidas y el lugar de cada pieza salen de los cortes, láminas y fotos del manual, medidos a escala y comprobados con diámetros conocidos: el error típico es de 3 %. El cilindro 1 queda a 24 cm detrás del eje delantero (± 4) y el cigüeñal a 37 cm del suelo (± 2). Las poleas dan las vueltas de la bomba, del ventilador y del alternador. El ventilador de 6 aspas, el alternador, los soportes del motor, las planchas del radiador, las dos mitades de la caja y el largo de las mangueras y de los cables de bujía siguen las láminas del catálogo. Son aproximados la inclinación de los soportes, el ángulo del distribuidor y el recorrido de mangueras, cables y piolas.</p>
        <p><b>Bastidor, suspensión y dirección:</b> la planta del bastidor sale del plano con cotas del manual (hoja 19-13). Las alturas, los puntos y las piezas de la suspensión, las hojas de los resortes y las palancas de la dirección se midieron en sus dibujos, comprobados con medidas conocidas: el error típico es de 3 %, y de unos 2 cm en la altura de los largueros de atrás. La cuna del motor tiene la forma de la lámina del catálogo, con los pernos en los puntos que marca la planta del bastidor; su altura es aproximada. También son aproximados la altura de cada travesaño, el largo del eje de la columna y las vueltas del volante. La rigidez de los resortes está calculada con sus medidas.</p>
        <p><b>Transmisión:</b> salen del manual el embrague de diafragma con su disco de cuatro amortiguadores, el orden de los engranajes en los tres ejes de la caja con sus dientes y relaciones, los tres sincronizadores, el mando por dos cables, el cardán de una pieza con yugo deslizante, el diferencial hipoide en portador desmontable y los ajustes y aprietes. La carcasa del puente, el portador, la inclinación de su nariz y las puntas de los ejes se midieron en sus cortes, en el dibujo de costado y en sus fotos; los rodamientos, por su número de repuesto. La posición de cada engranaje, la distancia entre ejes, las carcasas y las palancas donde llegan los cables y la piola se midieron en sus cortes. El lugar de la palanca, entre los asientos, y su rejilla son los que indica el dueño; su base se midió en el manual, y el fuelle y la consola tienen la forma del catálogo y las medidas de un furgón gemelo. Son aproximados el selector por dentro, el recorrido de los cables y de la piola del embrague, el largo del cardán, el tapón de llenado del puente y los dientes de satélites y planetarios; los 41/8 dientes de corona y piñón se deducen de la relación 5,125. En la vista Transmisión, par, masa, roce y capacidad del embrague son valores típicos.</p>
        <p><b>Frenos:</b> discos, tambores, pastillas, balatas, pistón del caliper, recorrido del pedal y freno de mano siguen el manual, y el depósito está donde se ve en las fotos. La palanca del freno de mano va delante de la de cambios y hacia el copiloto, como indica el dueño, con la forma del catálogo y el tamaño y la inclinación de un furgón gemelo. El soporte de los pedales, el servofreno con la bomba detrás, el caliper delante del eje y el recorrido de las cañerías se sacaron de los dibujos del manual y de las láminas del catálogo, medidos a escala. Son aproximadas las alturas de las cañerías y el lugar exacto de la válvula DSP y del servofreno. La vista Frenos usa valores típicos (ayuda del servo, roce, corte de la válvula DSP) para mostrar las proporciones, no para calcular un frenado real.</p>
        <p><b>Calefacción:</b> el tipo (agua caliente), el ventilador de 3 velocidades con su resistencia, la llave de agua por piola y las piezas de la caja salen del manual. La caja, los ductos y la toma de aire tienen la forma de las láminas 108 y 109 del catálogo, y su lugar se midió en siete fotos de un furgón gemelo (± 3 a 5 mm); el tubo blanco, los mandos, la rejilla con su esponja y las salidas, en las fotos de éste. La palanca que mueve las compuertas, las dos ranuras de la caja, la varilla y las manivelas se midieron en el dibujo del manual (± 3 mm): con esas medidas, cada modo del mando deja las dos compuertas donde corresponde. Son aproximados la forma de las compuertas y de las repisas por dentro, el recorrido de las piolas y el de las mangueras bajo el piso, y las temperaturas de la vista Calefacción son valores típicos.</p>
        <p><b>Sensores:</b> los números de parte del bulbo de aceite, del interruptor de luz de freno y del distribuidor salen del catálogo OEM del SK410; el bulbo de temperatura y el interruptor de retroceso, de catálogos de repuestos. El manual confirma dónde van el bulbo de temperatura, el bulbo de aceite, el aforador y el generador de señal, y da las resistencias y presiones de prueba.</p>
        <p><b>Qué no está:</b> el CO de ralentí y las cifras del encendido electrónico de la versión catalítica (resistencia del captador, entrehierro): no aparecen en el manual ni en otra fuente verificable. El punto de 8° APMS a 900 rpm coincide entre el manual y el dato UK.</p>
      </div>
      <ul id="srclist"></ul>
    </div>`;
  renderDiagList('');
  try {
    const tbl = qualityTable($('#qtable'), { onPick: openPart });
    qualitySheet($('#qsheet'), { onSys: sys => tbl.open(sys) });
    qualityNeeds($('#qneeds'), { onPick: openPart });
  } catch (err) { console.error(err); }
  for (const id in PARTS) PARTS[id].d.forEach(r => used.add(r[2]));
  const order = Object.keys(SRC).filter(k => used.has(k) && (SRC[k].url || k === 'MAN')).sort((a, b) => (b === 'MAN') - (a === 'MAN'));
  $('#srclist').innerHTML = order.map(k => `<li>${srcBadge(k)} ${SRC[k].url ? `<a href="${SRC[k].url}" target="_blank" rel="noopener">${SRC[k].title}</a>` : `<span>${SRC[k].title}</span>`}</li>`).join('');
  showDsub(dsub);
}
function renderDiagList(sys) { $('#diaglist').innerHTML = DIAG.filter(d => !sys || d.sys === sys).map(diagHTML).join(''); }
function showDsub(k) {
  dsub = k;
  $$('[data-dsub]', views.datos).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.dsub === k)));
  $$('[data-dpage]', views.datos).forEach(p => p.hidden = p.dataset.dpage !== k);
  const nav = $('#dsubnav'); pview.scrollTop = 0;
  if (nav) nav.querySelector(`[data-dsub="${k}"]`).scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

// ——— clics dentro del panel ———
pview.addEventListener('click', e => {
  const t = e.target;
  const pb = t.closest('[data-part]'); if (pb) { openPart(pb.dataset.part); return; }
  if (t.closest('[data-back]')) { back(); return; }
  const sc = t.closest('[data-sys]'); if (sc) { openSys(sc.dataset.sys); return; }
  const os = t.closest('[data-opensys]'); if (os) { openSys(os.dataset.opensys, { anchor: os.dataset.anchor }); return; }
  const mg = t.closest('[data-mode-go]'); if (mg) { if (mg.dataset.modeGo !== mode() || mg.dataset.partGo) setMode(mg.dataset.modeGo, mg.dataset.partGo); return; }
  const jp = t.closest('[data-jump]'); if (jp) { e.preventDefault(); const a = $('#' + jp.dataset.jump, vDetail); a && a.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); return; }
  if (t.closest('[data-eng3d]')) { if (mode() !== 'eng') setMode('eng', null, { keep: true }); if (viewer) { viewer.setCut('long'); pressSeg($('#tb-cut'), 'long'); } return; }
  const ds = t.closest('[data-dsub]'); if (ds) { showDsub(ds.dataset.dsub); return; }
  const dc = t.closest('[data-ds]'); if (dc) { $$('#diagchips .chip').forEach(c => c.setAttribute('aria-pressed', String(c === dc))); renderDiagList(dc.dataset.ds); }
});
$('#tabbar').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });
$('#tabbar').addEventListener('keydown', e => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const tabs = ['sistemas', 'piezas', 'sensores', 'datos'], i = tabs.indexOf(tab), n = tabs[(i + (e.key === 'ArrowRight' ? 1 : 3)) % 4];
  e.preventDefault(); showTab(n); $(`#tabbar [data-tab="${n}"]`).focus();
});
// enlaces internos desde cualquier parte (por ejemplo, la leyenda de precisión)
document.addEventListener('click', e => {
  const n = e.target.closest('[data-nav]'); if (!n) return;
  e.preventDefault(); const [t, sub] = n.dataset.nav.split(':');
  showTab(t); if (t === 'datos' && sub) showDsub(sub);
  if (isMobile()) setSheet('full');
});
$('[data-home]').addEventListener('click', e => { e.preventDefault(); goHome(); });
$('#crumb-back').addEventListener('click', toVan);

// ═══════════ Hoja deslizable (celular) ═══════════
let sheet = 'peek';
const PEEK = 70;
function peekH() {                                       // la franja baja muestra entero el encabezado visible
  const v = [...panel.querySelectorAll('.vhead')].find(e => e.offsetParent), g = $('#grip');
  return v ? Math.max(PEEK, Math.ceil((g ? g.offsetHeight : 16) + v.offsetHeight + 2)) : PEEK;
}
function sheetH(st) {
  const top = $('.stage').getBoundingClientRect().top, tabH = $('#tabbar').offsetHeight;
  const room = window.innerHeight - top - tabH;          // alto disponible entre la barra superior y las pestañas
  return st === 'peek' ? peekH() : st === 'half' ? Math.round(room * 0.5) : room - 6;
}
function setSheet(st) {
  if (!isMobile()) return;
  sheet = st; panel.dataset.sheet = st;
  const hh = sheetH(st);
  root.style.setProperty('--sheet-h', hh + 'px');
  root.style.setProperty('--sheet-v', (st === 'full' ? sheetH('half') : hh) + 'px');
}
{
  let drag = null;
  const start = e => {
    if (!isMobile() || e.button > 0 || e.target.closest('button:not(.grip), a, input, select')) return;
    drag = { y: e.clientY, h: panel.offsetHeight, t: performance.now(), moved: false, id: e.pointerId };
  };
  const move = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = drag.y - e.clientY;
    if (!drag.moved && Math.abs(dy) < 6) return;
    if (!drag.moved) { drag.moved = true; panel.classList.add('dragging'); try { panel.setPointerCapture(e.pointerId); } catch (_) {} }
    const hh = Math.max(sheetH('peek'), Math.min(sheetH('full'), drag.h + dy));
    root.style.setProperty('--sheet-h', hh + 'px');
  };
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; panel.classList.remove('dragging');
    if (!d.moved) { setSheet(sheet === 'peek' ? 'half' : sheet === 'half' ? 'full' : 'half'); return; }
    const cur = panel.offsetHeight, v = (d.h - cur) / Math.max(1, performance.now() - d.t);   // >0 bajando
    const snaps = ['peek', 'half', 'full'].map(s => [s, sheetH(s)]);
    let best = snaps.reduce((a, b) => (Math.abs(b[1] - cur) < Math.abs(a[1] - cur) ? b : a))[0];
    if (v > 0.6) best = cur > sheetH('half') ? 'half' : 'peek'; else if (v < -0.6) best = cur < sheetH('half') ? 'half' : 'full';
    setSheet(best);
  };
  for (const el of [$('#grip'), pview]) {
    el.addEventListener('pointerdown', e => { if (el === pview && !e.target.closest('.vhead')) return; start(e); });
  }
  panel.addEventListener('pointermove', move);
  panel.addEventListener('pointerup', end);
  panel.addEventListener('pointercancel', end);
  $('#grip').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSheet(sheet === 'peek' ? 'half' : sheet === 'half' ? 'full' : 'peek'); } });
  const sync = () => { if (isMobile()) setSheet(sheet); else { root.style.removeProperty('--sheet-h'); root.style.removeProperty('--sheet-v'); } };
  mq.addEventListener('change', sync); window.addEventListener('resize', sync);
  sync();
}

// ═══════════ Barra de herramientas del visor ═══════════
function pressSeg(el, v) { el.querySelectorAll('button[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.v === v))); }
function segGroup(el, cb) { el.addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (!b) return; pressSeg(el, b.dataset.v); cb(b.dataset.v); }); }
let openPop = null;
function closePop() {
  if (!openPop) return;
  $('#pop-' + openPop).hidden = true; $(`#dock [data-pop="${openPop}"]`).setAttribute('aria-expanded', 'false'); openPop = null;
}
function togglePop(name, btn) {
  if (openPop === name) { closePop(); return; }
  closePop();
  const pop = $('#pop-' + name); pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); openPop = name;
  const vr = viewerEl.getBoundingClientRect(), br = btn.getBoundingClientRect(), w = pop.offsetWidth;
  pop.style.left = Math.max(8, Math.min(vr.width - w - 8, br.left - vr.left + br.width / 2 - w / 2)) + 'px';
}
$('#dock').addEventListener('click', e => { const b = e.target.closest('[data-pop]'); if (b) togglePop(b.dataset.pop, b); });
document.addEventListener('pointerdown', e => { if (openPop && !e.target.closest('.pop, #dock')) closePop(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); });

const VIEWS = {
  van: [['iso', '3/4'], ['lado', 'Lado conductor'], ['frente', 'Frente'], ['atras', 'Atrás'], ['arriba', 'Arriba'], ['abajo', 'Abajo']],
  eng: [['iso', '3/4'], ['escape', 'Lado escape'], ['admision', 'Lado admisión'], ['frente', 'Frente'], ['arriba', 'Arriba'], ['abajo', 'Abajo']],
  brk: [['iso', '3/4'], ['lado', 'Lado conductor'], ['ruedadel', 'Rueda delantera'], ['ruedatras', 'Rueda trasera'], ['pedal', 'Pedal y bomba'], ['arriba', 'Arriba'], ['abajo', 'Abajo']],
  cal: [['iso', '3/4'], ['cabina', 'Desde la cabina'], ['caja', 'Caja por dentro'], ['palanca', 'Palanca y piola'], ['mandos', 'Mandos'], ['admision', 'Toma de aire'], ['arriba', 'Arriba']],
  tra: [['iso', '3/4'], ['embrague', 'Embrague por dentro'], ['caja', 'Caja por dentro'], ['selector', 'Selector y cables'], ['palanca', 'Palanca'], ['cardan', 'Cardán'], ['dif', 'Diferencial por dentro'], ['arriba', 'Arriba'], ['abajo', 'Abajo']],
  ali: [['iso', '3/4'], ['carb', 'Carburador por dentro'], ['palancas', 'Palancas y piolas'], ['estanque', 'Estanque y bomba'], ['pedal', 'Pedal y ahogador'], ['arriba', 'Arriba'], ['abajo', 'Abajo']],
  ele: [['iso', '3/4'], ['tablero', 'Tablero'], ['fusibles', 'Caja de fusibles'], ['chapa', 'Chapa'], ['radio', 'Radio'], ['puerta', 'Parlante de la puerta'], ['antena', 'Antena'], ['bateria', 'Batería'], ['motor', 'Alternador y partida'], ['delante', 'Luces delanteras'], ['atras', 'Luces traseras']],
  sus: [['iso', '3/4'], ['delantera', 'Suspensión delantera'], ['direccion', 'Dirección, por abajo'], ['volante', 'Volante'], ['rueda', 'Rueda delantera'], ['trasera', 'Suspensión trasera'], ['lado', 'Lado conductor'], ['frente', 'Frente'], ['abajo', 'Abajo']],
  ref: [['iso', '3/4'], ['radiador', 'Radiador'], ['termostato', 'Termostato'], ['bomba', 'Bomba y ventilador'], ['tapa', 'Tapa del radiador'], ['deposito', 'Depósito'], ['arriba', 'Arriba'], ['abajo', 'Abajo']],
};
function renderViews(m) { $('#tb-view').innerHTML = VIEWS[m].map(([v, t], i) => `<button type="button" data-v="${v}" aria-pressed="${i === 0}">${t}</button>`).join(''); }
const COLORNOTE = { real: 'Los colores de verdad de cada pieza.', sys: 'Cada sistema con su color, el mismo de la pestaña Sistemas.', qual: 'Azul = confirmado, gris = catálogo, naranjo = estimado.' };
const run = $('#tb-run');
const syncRun = () => { if (!viewer) return; const on = viewer.isRunning(); run.innerHTML = (on ? IC.pause : IC.play) + `<span>${on ? 'Apagar' : 'Encender'}</span>`; run.setAttribute('aria-pressed', String(on)); run.setAttribute('aria-label', on ? 'Apagar el motor' : 'Encender el motor'); };
// un solo motor: todos los botones de encendido, el «Motor: Frío / Caliente» y la temperatura de afuera muestran lo mismo
const ENGSEGS = ['#tb-heng', '#tb-feng', '#tb-ceng', '#tb-eeng'];
let engKey = '';
function syncEngineUI() {
  if (!viewer) return;
  syncRun(); syncHeat(); syncFuel(); syncDrive(); syncCool(); syncElec(); syncSus();
  const st = viewer.coolState, k = [st.Te < 60, Math.round(st.amb), st.fail, st.heat.temp, st.heat.fan].join('|');
  if (k === engKey) return; engKey = k;
  for (const id of ENGSEGS) { const el = $(id); if (el) pressSeg(el, st.Te < 60 ? 'frio' : 'caliente'); }
  for (const [r, o] of [['#tb-camb', '#tb-camb-v'], ['#tb-hamb', '#tb-hamb-v'], ['#tb-eamb', '#tb-eamb-v']]) { const el = $(r); if (el) { el.value = Math.round(st.amb); $(o).textContent = nf(Math.round(st.amb)) + ' °C'; } }
  syncFails();
}
// fallas del agua (refrigeración y calefacción): una sola a la vez, la misma en las dos vistas
function syncFails() {
  if (!viewer) return;
  const f = viewer.coolState.fail;
  for (const [seg, note] of [['#tb-cfail', '#tb-cfail-note'], ['#tb-hfail', '#tb-hfail-note']]) {
    const el = $(seg); if (!el) continue;
    const here = !!el.querySelector(`[data-v="${f}"]`);
    pressSeg(el, here ? f : '');
    const n = $(note); if (n) { n.hidden = here; n.textContent = here ? '' : `Falla activa: ${CFAILS[f].name}. Todo bien la quita.`; }
  }
  const hs = viewer.coolState.heat, ch = $('#tb-cheat');
  if (ch) {
    const v = hs.temp < 0.02 ? '0' : hs.temp > 0.98 && hs.fan === 2 ? '2' : hs.temp > 0.98 && hs.fan === 3 ? '3' : '';
    pressSeg(ch, v);
    const n = $('#tb-cheat-note'); if (n) { n.hidden = !!v; n.textContent = v ? '' : `Como quedó en Calefacción: llave al ${nf(Math.round(hs.temp * 100))} %, ventilador ${hs.fan || 'OFF'}.`; }
  }
}
// Motor: Frío (a la temperatura de afuera) o Caliente (como después de andar hasta que el termostato regula)
function engTemp(v) {
  viewer.cool(v === 'frio' ? { reset: 'frio' } : { warm: true });
  engKey = ''; syncEngineUI();
  toast(v === 'frio' ? 'Motor frío: el agua está a la temperatura de afuera.' : `Motor caliente: el agua quedó en ${nf(Math.round(viewer.coolState.Te))} °C.`, 3200);
}

const BCUTNOTE = {
  brk: 'Abre el caliper, el tambor, el cilindro de rueda, la bomba, el servo y la válvula DSP.',
  cal: 'Abre la caja por el lado del conductor y deja a la vista el ventilador, el radiador, las compuertas y la palanca que las mueve; el tubo blanco, la caja de admisión y la llave de agua quedan transparentes.',
  tra: 'Abre la campana del embrague y la caja por el lado del conductor, y el puente trasero por arriba.',
  ali: 'Abre el carburador por la mitad (se mira desde el frente) y deja transparentes el estanque, la bomba, el filtro de aire, el cánister y la tapa del pedal.',
  ref: 'Abre el radiador y su tapa por la mitad, y deja transparentes el motor, la bomba y la caja del termostato.',
  ele: 'Abre la caja de fusibles: cada fusible se pinta según la corriente que pasa por él.',
  sus: 'Abre la caja de dirección (cremallera y piñón) y los amortiguadores (pistón y aceite).',
};
const MODETOAST = {
  eng: ['Motor F10A en su lugar. Capas → Corte lo abre; Encender lo pone en marcha.', 'Motor F10A en su lugar, sin carrocería. Capas → Corte lo muestra por dentro y Encender lo pone en marcha.'],
  brk: ['Pisar aprieta el pedal; Taller simula fallas, desgaste y freno de mano.', 'Los frenos solos, en su lugar. Pisar aprieta el pedal y la presión pinta cada cañería; Taller simula fallas, desgaste y el freno de mano; Capas → Cortes los abre por dentro.'],
  cal: ['Mandos cambia la salida del aire, la temperatura y el ventilador; Vista → Palanca y piola muestra cómo se mueve.', 'La calefacción sola, en su lugar. Mandos tiene las mismas palancas del tablero: al moverlas, las piolas giran la palanca de la caja y las compuertas, y se ve por dónde sale el aire. El agua caliente viene del mismo motor de las otras vistas. Taller simula fallas; Capas → Cortes abre la caja.'],
  tra: ['Cambios pasa las marchas y muestra qué engranajes llevan la fuerza.', 'El tren motriz solo, del embrague a las ruedas, abierto en corte. En Cambios se enciende el motor, se pasan las marchas y se pisa el embrague: lo que lleva la fuerza se pinta naranjo. Taller simula fallas, una curva y una rueda sin agarre.'],
  ref: ['Manejo cambia la situación y el tiempo; Taller simula fallas, cambia el agua y prueba el termostato.', 'La refrigeración en su lugar, con el motor transparente. Frío, el agua da la vuelta por el motor hasta que el termostato abre y la deja pasar al radiador. En Manejo se elige la situación, la temperatura de afuera y lo rápido que pasa el tiempo; en Taller se simulan fallas, se cambia el agua paso a paso y se prueba el termostato en una olla.'],
  ele: ['Encender da la partida; Mandos tiene la llave, las luces y la radio, y Taller las fallas y la batería.', 'Todo lo eléctrico en su lugar, con la carrocería de fantasma. Encender da la partida: la batería tiene que alcanzar. Los puntos muestran por dónde va la corriente y cuánta. En Mandos están la llave, las luces, los intermitentes, la radio y los accesorios; en Taller se simulan fallas y se cambia la carga de la batería.'],
  sus: ['Manejo gira el volante y elige el camino y la carga; Andar lo pone en movimiento.', 'La suspensión y la dirección completas, con la carrocería de fantasma. En Manejo se gira el volante, se elige el camino (lomos de toro, baches, calamina), la velocidad y la carga; Andar lo pone en movimiento y en curva se ve cómo se inclina. Taller simula fallas y cambia la presión de los neumáticos y la convergencia.'],
  ali: ['Acelerador mueve el pedal y el ahogador; Vista → Carburador por dentro lo abre.', 'La alimentación sola, del estanque al carburador. En Acelerador se pisa el pedal y se tira el ahogador; Vista → Carburador por dentro lo muestra en corte; Taller simula fallas.'],
};
// m: vista del modelo; focusPart: pieza a mostrar; opt.sys: sistema que la abre; opt.keep: no tocar la pila de fichas
function setMode(m, focusPart, opt = {}) {
  if (!viewer) return;
  closePop();
  if (m === mode() && !focusPart) return;
  const changed = m !== mode();
  viewer.setMode(m);
  $$('[data-only]').forEach(el => el.hidden = !el.dataset.only.split(' ').includes(m));
  renderViews(m);
  $('#tb-explode').value = 0; $('#tb-explode-v').textContent = '0 %';
  hud.hidden = m !== 'eng'; bhud.hidden = m !== 'brk'; chud.hidden = m !== 'cal'; ahud.hidden = m !== 'ali'; thud.hidden = m !== 'tra'; rhud.hidden = m !== 'ref'; ehud.hidden = m !== 'ele'; shud.hidden = m !== 'sus';
  viewerEl.classList.toggle('is-eng', m === 'eng'); viewerEl.classList.toggle('is-brk', m === 'brk' || m === 'cal' || m === 'ali' || m === 'tra' || m === 'ref' || m === 'ele' || m === 'sus');
  $('#tb-bcut-note').textContent = BCUTNOTE[m] || '';
  pressSeg($('#tb-bcut'), viewer.state.bcut ? 'in' : 'none');
  if (m === 'eng') renderHud(viewer.state.theta, true);
  syncRun(); syncPress(); syncHeat(); syncFuel(); syncDrive(); syncCool();
  stack = stack.filter(en => en.t !== 'part');
  // qué sistema queda abierto: el que pidió la vista o, si se llegó por una pieza o un botón, el dueño de la vista
  let sys = opt.sys !== undefined ? opt.sys : (stack.length && stack[stack.length - 1].t === 'sys' ? stack[stack.length - 1].id : null);
  if (m !== 'van' && !opt.keep && !(sys && SYSVIEW[sys] === m)) {
    sys = focusPart && SYSVIEW[PARTS[focusPart].sys] === m ? PARTS[focusPart].sys : MODESYS[m];
    saveScroll(); tab = 'sistemas'; stack = [{ t: 'sys', id: sys, scroll: 0 }];
  }
  if (m === 'van' && !opt.keep) { stack = stack.filter(en => !(en.t === 'sys' && SYSVIEW[en.id])); sys = stack.length ? stack[stack.length - 1].id : null; }
  setFocus(sys && sysAvailable(sys) ? sys : null, false);
  if (m === 'brk') { bhKey = ''; onBrake(viewer.brake()); }
  if (m === 'cal') { chKey = ''; syncHeatControls(); onHeat(viewer.heat()); }
  if (m === 'ali') { ahKey = ''; onFuel(viewer.fuel({ pedal: 0 })); }
  if (m === 'tra') { thKey = ''; resetDriveUI(); onDrive(viewer.drive()); }
  if (m === 'ref') { rhKey = ''; guideKey = ''; onCool(viewer.cool()); }
  if (m === 'sus') { shKey = ''; ssimKey = ''; syncSusControls(); onSus(viewer.sus()); }
  if (m === 'ele') { ehKey = ''; esimKey = ''; const a = $('#tb-eacc'); if (a) { a.value = 0; $('#tb-eacc-v').textContent = '0 %'; } onElec(viewer.elec()); }
  engKey = ''; syncEngineUI();
  if (m !== 'ref') { const g = $('#guide'); if (g) g.hidden = true; }
  built.sistemas = false; render();
  if (changed && !focusPart && MODETOAST[m]) toast(MODETOAST[m][isMobile() ? 0 : 1], 7000);
  if (focusPart) setTimeout(() => viewer.select(focusPart), reduced ? 0 : 750);
}

if (viewer) {
  segGroup($('#tb-body'), v => viewer.setBody(v));
  segGroup($('#tb-color'), v => { viewer.setColorMode(v); $('#qlegend').hidden = v !== 'qual'; $('#colornote').textContent = COLORNOTE[v]; });
  segGroup($('#tb-view'), v => { viewer.setView(v); pressSeg($('#tb-bcut'), viewer.state.bcut ? 'in' : 'none'); });
  segGroup($('#tb-cut'), v => viewer.setCut(v));
  segGroup($('#tb-speed'), v => viewer.setSpeed(+v));
  run.addEventListener('click', () => { viewer.setRunning(!viewer.isRunning()); syncRun(); }); syncRun();
  $('#tb-explode').addEventListener('input', e => { viewer.setExplode(+e.target.value / 100); $('#tb-explode-v').textContent = e.target.value + ' %'; });
  $('#tb-labels').addEventListener('change', e => viewer.setLabels(e.target.checked));
  $('#tb-angle').addEventListener('input', e => { if (viewer.isRunning()) { viewer.setRunning(false); syncRun(); } viewer.stepTo(+e.target.value); });
  renderViews('van');
}
try { $('#qlegend-keys').append(qualityLegend()); } catch (err) { console.error(err); }

// ——— tiempos de cada cilindro (vista Motor) ———
let hudLast = '';
function renderHud(theta, force) {
  const deg = ((theta * 180 / Math.PI) % 720 + 720) % 720;
  const ph = [0, 1, 2, 3].map(i => phaseOf(cyclePhi(deg, i)));
  const key = ph.join('') + Math.round(deg / 4);
  if (!force && key === hudLast) return; hudLast = key;
  hud.innerHTML = `<span class="hud-a">${Math.round(deg)}°</span>` + ph.map((p, i) => `<span class="hud-c" style="--c:${PHASES[p].color}"><b>${i + 1}</b>${PHASES[p].name}</span>`).join('');
  const ang = $('#tb-angle'); if (ang && document.activeElement !== ang) ang.value = Math.round(deg);
  $('#tb-angle-v').textContent = Math.round(deg) + '°';
}

// lecturas de los instrumentos: la cifra va en tipografía de tablero y la unidad aparte, en chico
function gauges(el) {
  el.querySelectorAll('.bh > b:not(.raw)').forEach(b => {
    const t = b.textContent.trim(), g = t.match(/^(\d)\.ª$/);
    if (g || /^[A-Z]$/.test(t)) { b.innerHTML = `<span class="n">${g ? g[1] : t}</span>`; return; }   // marcha: sólo la cifra o la letra, como en un indicador
    const m = t.match(/^([−\-]?[\d.,]+(?:\s?\/\s?[\d.,]+)?)\s*(.*)$/);
    if (m) b.innerHTML = `<span class="n">${m[1]}</span>${m[2] ? `<i>${m[2]}</i>` : ''}`;
  });
}

// ═══════════ Vista Frenos: pedal, fallas, desgaste y freno de mano ═══════════
function nf(n, d = 0) { return Number.isFinite(n) ? n.toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—'; }
function kgOf(n) { return Math.round(n / 9.81); }
function mixHex(a, b, t) {
  const pa = a.match(/\w\w/g).map(x => parseInt(x, 16)), pb = b.match(/\w\w/g).map(x => parseInt(x, 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
function pcol(p) { return mixHex('7a8599', 'd23a2e', Math.min(1, p / 60)); }
function syncPress() {
  const b = $('#tb-press'); if (!b || !viewer) return;
  const on = viewer.brakeState.on;
  b.setAttribute('aria-pressed', String(on)); b.querySelector('span').textContent = on ? 'Soltar' : 'Pisar';
  b.setAttribute('aria-label', on ? 'Soltar el pedal de freno' : 'Pisar el pedal de freno');
}
function onBrake(r) {
  if (!r || mode() !== 'brk') return;
  // fin de una frenada de prueba
  if (seqWas && !r.seq && viewer.brakeState.lastResult) {
    const q = viewer.brakeState.lastResult;
    toast(q.stopped ? `Se detuvo en ${nf(q.dist, 1)} m frenando con ${kgOf(r.target)} kg de pie.` : `Después de 9 s seguía a ${nf(q.v * 3.6)} km/h: con esta falla casi no frena.`, 6000);
  }
  seqWas = r.seq;
  const key = [r.seq, Math.round(r.v * 3.6), Math.round(r.force), Math.round(r.pf), Math.round(r.pr), Math.round(r.a * 100), r.lockF, r.lockR, r.dsp, r.floor, r.fail, Math.round(r.wear.pad * 10), r.hb.notches, r.hb.stretched].join('|');
  if (key !== bhKey) { bhKey = key; renderBhud(r); }
  updateSim(r);
}
function renderBhud(r) {
  const chips = [];
  if (r.seq) chips.push(`<span class="bh v"><small>Velocidad</small><b>${nf(r.v * 3.6)} km/h</b></span>`);
  chips.push(`<span class="bh"><small>Pie</small><b>${kgOf(r.force)} kg</b></span>`);
  chips.push(`<span class="bh p" style="--c:${pcol(r.pf)}"><small>Adelante</small><b>${nf(kgcm2(r.pf))} kg/cm²</b></span>`);
  chips.push(`<span class="bh p" style="--c:${pcol(r.pr)}"><small>Atrás</small><b>${nf(kgcm2(r.pr))} kg/cm²</b></span>`);
  chips.push(`<span class="bh"><small>Frena</small><b>${nf(r.a, 2)} g</b></span>`);
  if (r.force > 0.5) chips.push(`<span class="bh"><small>Para en</small><b>${Number.isFinite(r.dist) && r.dist < 400 ? nf(r.dist) + ' m' : '—'}</b></span>`);
  let line;
  if (r.force > 0.5) {
    const dist = Number.isFinite(r.dist) && r.dist < 400 ? `Desde 50 km/h se detendría en ${nf(r.dist)} m` : 'Casi no frena';
    line = `${dist}; el pedal baja ${nf(r.travel)} mm y queda a ${nf(r.reserve)} mm del piso`;
  } else line = 'Pedal suelto: <b>Pisar</b> lo aprieta y <b>Pedal → Frenada desde 50 km/h</b> prueba una frenada';
  const tags = [];
  if (r.lockF) tags.push('<span class="bt w">Se bloquean las delanteras</span>');
  if (r.lockR) tags.push('<span class="bt w">Se bloquean las traseras</span>');
  if (r.floor) tags.push('<span class="bt w">Pedal a fondo</span>');
  if (r.force > 0 && r.reserve < BK.reserveMin && !r.floor) tags.push(`<span class="bt w">A menos de ${BK.reserveMin} mm del piso</span>`);
  if (r.fail !== 'ok') tags.push(`<span class="bt f">${FAILS[r.fail].name}</span>`);
  if (r.dsp) tags.push('<span class="bt i">La válvula DSP limita atrás</span>');
  if (r.wear.metal) tags.push('<span class="bt w">Metal contra metal</span>');
  if (r.hb.notches > 0) tags.push(`<span class="bt i">Freno de mano: ${r.hb.notches} ${r.hb.notches === 1 ? 'muesca' : 'muescas'}${r.hb.e > 0 ? `, sostiene ~${nf(r.hb.grade)} %` : ', aún suelto'}</span>`);
  bhud.innerHTML = `<div class="bh-row">${chips.join('')}</div><p class="bh-line">${line}</p>${tags.length ? `<div class="bh-tags">${tags.join('')}</div>` : ''}`;
  gauges(bhud);
}
const FAILTXT = {
  ok: 'Los dos circuitos están sanos. La cámara primaria de la bomba manda presión a los discos delanteros y la secundaria a los tambores traseros. En una frenada fuerte, la válvula DSP hace que la presión de atrás suba más lento para que las ruedas traseras no se bloqueen primero.',
  del: 'Circuito delantero cortado: el pistón primario avanza sin encontrar resistencia hasta tocar al secundario con su tope y lo empuja directo. El pedal baja más y sólo frenan los tambores: la distancia de frenado se multiplica. Por eso existe el doble circuito: una fuga no deja el furgón sin frenos.',
  tras: 'Circuito trasero cortado: el pistón secundario avanza hasta el fondo de la bomba y recién ahí el primario da presión. Frenan sólo los discos delanteros, que de todas formas hacen la mayor parte del trabajo, y el pedal baja más.',
  aire: 'Aire en las cañerías: el aire se comprime antes que el líquido, así que el pedal se siente esponjoso y baja mucho más para lograr la misma presión. Se corrige purgando, empezando por la rueda más lejana a la bomba (manual).',
  vacio: 'Servofreno sin vacío (manguera suelta o motor detenido): a la bomba sólo llega la fuerza del pie por la palanca del pedal. El pedal se pone duro y hay que pisar mucho más fuerte para frenar igual, pero el freno sigue funcionando (manual).',
};
function updateSim(r) {
  const box = $('#brksim'); if (!box || !r) return;
  const ws = r.wear, hb = r.hb;
  const key = [r.fail, Math.round(ws.pad * 10), hb.notches, hb.stretched, r.dsp, r.lockF, r.lockR, Math.round(BK.mass)].join('|');
  if (key === simKey) return; simKey = key;
  const lim = (v, min, u = 'mm') => `${nf(v, 1)} ${u}${v < min ? ' <b class="bad">bajo el mínimo</b>' : ''}`;
  const wearTxt = ws.metal ? 'Las pastillas pasaron el mínimo: el respaldo de acero roza el disco, chirría y frena menos.'
    : ws.padLow || ws.liningLow ? 'Llegaron al límite del manual: hay que cambiarlas.' : 'Dentro de lo que permite el manual.';
  const hbTxt = hb.notches === 0 ? 'Suelto.' : hb.e === 0 ? 'Todavía no aprieta: el cable recién se está estirando.'
    : `Con ${hb.notches} muescas sostiene el furgón en una pendiente de hasta ~${nf(hb.grade)} %.`;
  box.innerHTML = `<h4>En el modelo</h4>
    <p>${FAILTXT[r.fail]}</p>
    <dl class="kv">
      <div><dt>Pastillas</dt><dd>${lim(ws.pad, BK.pad[1])} (nuevas 15,5; mínimo 6,5)</dd></div>
      <div><dt>Balatas</dt><dd>${lim(ws.lining, BK.lining[1])} (nuevas 7,0; mínimo 3,0)</dd></div>
      <div><dt>Disco</dt><dd>${lim(ws.disc, BK.disc[1])} (nuevo 10; mínimo 8,5)</dd></div>
      <div><dt>Depósito</dt><dd>${ws.level > 0.05 ? `${nf(ws.level * 100)} % entre MIN y MAX` : 'En el MIN'}; bajó ${nf(ws.drop)} mL por el desgaste</dd></div>
      <div><dt>Masa</dt><dd>${nf(BK.mass)} kg: el furgón con el conductor${massProps().m > VEH.m0 + 1 ? `, con ${nf(massProps().m - VEH.m0)} kg más de carga y pasajero (se cambian en Suspensión)` : ', sin carga (se carga en Suspensión)'}</dd></div>
      <div><dt>Freno de mano</dt><dd>${hbTxt} ${hb.outOfSpec ? '<b class="bad">Pasa de 8 muescas: ajustar el cable (manual).</b>' : 'El manual pide 3 a 8 muescas con 20 kg.'}</dd></div>
    </dl>
    <p class="muted">${wearTxt} A medida que se gastan pastillas y balatas, los pistones quedan más afuera y el nivel del depósito baja: un descenso leve es normal; uno rápido es una fuga (manual).</p>
    <p class="muted">Las cotas (discos, tambores, pastillas, balatas, pistón del caliper, recorrido del pedal) son del manual. Fuerzas, presiones y distancias usan valores típicos para mostrar proporciones; los movimientos dentro del caliper y del tambor están exagerados para que se vean.</p>`;
}
function wireBrakes() {
  const B = o => { const r = viewer.brake(o); onBrake(r); return r; };
  $('#tb-press').addEventListener('click', () => { const st = viewer.brakeState; if (st.seq) viewer.brakeAbort(); B({ on: !st.on }); syncPress(); });
  const setForce = v => { $('#tb-fz').value = v; $('#tb-fz-v').textContent = kgOf(v) + ' kg'; pressSeg($('#tb-force'), String(v)); B({ force: v }); };
  segGroup($('#tb-force'), v => setForce(+v));
  $('#tb-fz').addEventListener('input', e => { const v = +e.target.value; $('#tb-fz-v').textContent = kgOf(v) + ' kg'; pressSeg($('#tb-force'), ''); B({ force: v }); });
  $('#tb-stoptest').addEventListener('click', () => { closePop(); seqWas = null; viewer.brakeTest(); syncPress(); });
  segGroup($('#tb-fail'), v => { B({ fail: v }); if (v !== 'ok' && isMobile()) toast(`${FAILS[v].name}: la explicación está en el panel de Frenos.`, 4500); });
  const wearNote = () => {
    const r = viewer.brake(), ws = r.wear;
    $('#tb-wear-note').textContent = `Pastillas ${nf(ws.pad, 1)} mm, balatas ${nf(ws.lining, 1)} mm, disco ${nf(ws.disc, 1)} mm, depósito ${ws.level > 0.05 ? nf(ws.level * 100) + ' %' : 'en el MIN'}`;
  };
  $('#tb-wear').addEventListener('input', e => { $('#tb-wear-v').textContent = e.target.value + ' %'; B({ wear: +e.target.value / 100 }); wearNote(); });
  const hbNote = () => {
    const r = viewer.brake(), hb = r.hb;
    $('#tb-hb-v').textContent = `${hb.notches} ${hb.notches === 1 ? 'muesca' : 'muescas'}`;
    $('#tb-hb-note').textContent = hb.notches === 0 ? `Aprieta del todo en la muesca ${hb.full}${hb.outOfSpec ? ': pasa de 8, hay que ajustar el cable' : ' (manual: 3 a 8 con 20 kg)'}.`
      : hb.e === 0 ? 'Todavía no aprieta.' : `Sostiene en pendientes de hasta ~${nf(hb.grade)} %.`;
  };
  $('#tb-hb').addEventListener('input', e => { B({ hb: +e.target.value }); hbNote(); });
  $('#tb-hbs').addEventListener('change', e => { B({ stretched: e.target.checked }); hbNote(); });
  segGroup($('#tb-bcut'), v => viewer.setBCut(v === 'in'));
  wearNote(); hbNote();
}

// ═══════════ Vista Calefacción: mandos, recorrido del aire y del agua, fallas ═══════════
function syncHeat() {
  const b = $('#tb-heat'); if (!b || !viewer) return;
  const on = viewer.engineOn;
  b.setAttribute('aria-pressed', String(on));
  b.innerHTML = (on ? IC.pause : IC.play) + `<span>${on ? 'Apagar' : 'Encender'}</span>`;
  b.setAttribute('aria-label', on ? 'Apagar el motor' : 'Encender el motor');
}
const tcol = t => { const c = tempColor(t); return `rgb(${c.join(',')})`; };
const tfmt = t => (t == null ? '—' : `${nf(t)} °C`);
function onHeat(r) {
  if (!r || mode() !== 'cal') return;
  const key = [r.on, r.mode, r.recirc, Math.round(r.temp * 20), r.fan, r.fanEff, r.fail, Math.round(r.Thot), Math.round(r.Tw), Math.round(r.amb)].join('|');
  if (key !== chKey) { chKey = key; renderChud(r); }
  updateCalSim(r); syncEngineUI();
}
function renderChud(r) {
  const chip = (lbl, t, flow) => `<span class="bh p" style="--c:${t == null ? '#a9aeb5' : tcol(t)}"><small>${lbl}</small><b>${flow ? tfmt(t) : '—'}</b></span>`;
  const chips = [
    `<span class="bh p" style="--c:${ctcol(r.Tw)}"><small>Agua</small><b>${nf(Math.round(r.Tw))} °C</b></span>`,
    chip('Cara', r.out.cara, r.flows.cara > 0.001), chip('Pies', r.out.pies, r.flows.pies > 0.001), chip('Parabrisas', r.out.vidrio, r.flows.vidrio > 0.001),
    `<span class="bh"><small>Ventilador</small><b>${r.fan ? r.fan : 'OFF'}${r.fan && !r.fanEff ? ' ✕' : ''}</b></span>`,
  ];
  const line = !r.on ? `Motor detenido${r.Tw > r.amb + 5 ? `, con el agua a ${nf(Math.round(r.Tw))} °C` : ''}: la bomba de agua no gira y no pasa agua por la calefacción. <b>Encender</b> pone el motor en marcha.`
    : `${HMODES[r.mode].name}, ${r.recirc ? 'recirculando el aire de la cabina' : 'con aire de afuera'}; llave al ${nf(r.valve * 100)} %, ${r.m3h ? `≈ ${nf(r.m3h)} m³/h` : 'sin aire'}${r.kW > 0.05 ? ` y ≈ ${nf(r.kW, 1)} kW de calor` : ''}`;
  const tags = [];
  if (r.fail !== 'ok') tags.push(`<span class="bt f">${CFAILS[r.fail].name}</span>`);
  if (r.fan && !r.fanEff && r.on) tags.push('<span class="bt w">Esa velocidad no anda: sólo la 3</span>');
  if (r.on && r.Tw < 60) tags.push('<span class="bt i">Motor frío: el agua todavía no calienta</span>');
  if (r.on && r.mode === 'vidrio' && r.fail === 'desempanador') tags.push('<span class="bt w">Casi no sale aire al parabrisas</span>');
  if (r.on && r.mode !== 'cara' && r.Thot < 30 && r.Q > 0) tags.push('<span class="bt w">Sale casi fría</span>');
  chud.innerHTML = `<div class="bh-row">${chips.join('')}</div><p class="bh-line">${line}</p>${tags.length ? `<div class="bh-tags">${tags.join('')}</div>` : ''}`;
  gauges(chud);
}
const HMODETXT = {
  cara: 'Cara: la compuerta de arriba está acostada sobre el radiador, así que el aire no pasa por él. Todo sube sin calentarse por los dos ductos del centro a las rejillas de al lado de los mandos, y de cada ducto sale un ramal a la rejilla de su punta. Sirve para ventilar.',
  bi: 'Cara y pies: la compuerta de arriba queda a medio camino. Una parte del aire sube fresca a las rejillas y la otra baja por el radiador y sale tibia por abajo de la caja, a los pies.',
  pies: 'Pies: la compuerta de arriba se para y cierra la subida, y todo el aire baja por el radiador. La de abajo queda a medias: casi todo sale por las aberturas de abajo de la caja, hacia los dos costados (también llega a los pedales) y hacia la cabina, y un poco sube al parabrisas.',
  vidrio: 'Parabrisas: la compuerta de abajo se acuesta y cierra la bajada a los pies. El aire caliente sale por las bocas de los dos costados y sube a la base del parabrisas: a la izquierda por el tubo blanco y la manguera beige, y a la derecha por el ducto negro rígido. Un poco se cuela a los pies.',
};
const HFAILTXT = {
  abierto: 'Termostato pegado abierto: el agua pasa siempre por el radiador del motor y el motor no llega a su temperatura (cuánto llega depende de la temperatura de afuera y de cómo se ande). La calefacción sale tibia y el indicador de temperatura queda bajo.',
  aire: 'Aire en el circuito: el radiador de calefacción es el punto más alto y ahí se junta el aire, así que casi no le pasa agua y el aire sale tibio aunque el motor esté caliente. Se purga con el motor andando sin la tapa del radiador hasta que la manguera superior se calienta (manual).',
  llave: 'Llave de agua trabada: la palanca COOL–HOT se mueve pero el agua no pasa al radiador de calefacción. Sale aire frío aunque el motor esté caliente. Revisar la piola y la llave (usar la calefacción una vez al mes ayuda a que no se pegue).',
  resistencia: 'Resistencia cortada: las velocidades 1 y 2 pasan por la resistencia, así que no andan; la 3 recibe los 12 V directos y sí funciona (manual). Es la falla típica.',
  radiador: 'Radiador de calefacción tapado (o con aire): pasa poca agua y el aire sale tibio. Se purga el aire o se lava o cambia el radiador.',
  desempanador: 'Compuerta del parabrisas desajustada: el mando llega al parabrisas, pero la palanca del costado de la caja se queda a mitad de camino (funda corrida en su grapa, piola estirada o palanca trabada). La compuerta de abajo no alcanza a cerrar la bajada y casi todo el aire sigue saliendo a los pies. En este furgón sale muy poco aire en modo parabrisas (dueño); esta es una de las causas posibles, junto con un ducto suelto (el tubo blanco o su manguera) o las salidas tapadas.',
};
function updateCalSim(r) {
  const box = $('#calsim'); if (!box || !r) return;
  const key = [r.mode, r.recirc, Math.round(r.temp * 10), r.fan, r.fail, Math.round(r.Tw), Math.round(r.Tret), r.on].join('|');
  if (key === csimKey) return; csimKey = key;
  box.innerHTML = `<h4>En el modelo</h4>
    <p>${HMODETXT[r.mode]}</p>
    ${r.fail !== 'ok' ? `<p><b>${CFAILS[r.fail].name}.</b> ${(HFAILTXT[r.fail] || CFAILTXT[r.fail] || '').replace(/^[^:]+: (.)/, (m, c) => c.toUpperCase())}</p>` : ''}
    <p><button type="button" class="btn ghost sm" data-jump="s-diag">De la palanca a las compuertas</button></p>
    <dl class="kv">
      <div><dt>De dónde viene el aire</dt><dd>${r.recirc ? 'Recircula: la compuerta de la caja de admisión, al costado derecho, toma el aire de la cabina por la rejilla cuadrada, que tiene una esponja detrás que hace de filtro (dueño).' : 'Exterior: la compuerta tapa la rejilla y abre el paso del aire de afuera, que entra por la parte baja de la caja de admisión, donde llega a la esquina del piso, adelante; por fuera del furgón la entrada no se nota (dueño).'} La mueve la palanca del medio, con su piola.</dd></div>
      <div><dt>Temperatura</dt><dd>La palanca de COOL a HOT gira con su piola la llave de agua (abierta ${nf(r.valve * 100)} %): decide cuánta agua caliente del motor pasa por el radiador de calefacción. Las rejillas de arriba siempre reciben aire sin calentar.</dd></div>
      <div><dt>Ventilador</dt><dd>${r.fan === 0 ? 'Apagado.' : r.fan < 3 ? (r.fail === 'resistencia' ? `Velocidad ${r.fan}: la corriente tendría que pasar por la resistencia, que está cortada, así que el motor no gira.` : `Velocidad ${r.fan}: la corriente pasa por la resistencia y el motor gira más lento.`) : 'Velocidad 3: el motor recibe los 12 V directos, sin resistencia.'} (manual)</dd></div>
      <div><dt>Agua</dt><dd>Sale caliente del múltiple de admisión, pasa por la llave y el radiador de calefacción y vuelve a la bomba de agua. ${!r.on ? 'Con el motor detenido no circula.' : r.Tw < 60 ? `Con el motor frío todavía está a ${nf(Math.round(r.Tw))} °C.` : `Llega a ${nf(Math.round(r.Tw))} °C${r.flowW > 0.05 ? `, pasan ≈ ${nf(r.flowW, 1)} L/min y vuelve a ${nf(Math.round(r.Tret))} °C` : ''}.`} Es la misma agua de la vista Refrigeración.</dd></div>
    </dl>
    <p class="muted">En este furgón la calefacción calienta y funciona en las 3 velocidades, y en modo parabrisas sale muy poco aire (dueño). El agua, la temperatura de afuera (${nf(Math.round(r.amb))} °C; la cabina, unos grados más) y las fallas del circuito son las del único motor del modelo. Temperaturas, caudal y potencia son valores típicos para mostrar proporciones. La caja, la palanca y sus ranuras salen del dibujo del manual y de fotos de un furgón gemelo; el recorrido de las piolas y de las mangueras bajo el piso es aproximado.</p>`;
}
function syncHeatControls() {
  if (!viewer) return;
  const hs = viewer.coolState.heat;
  pressSeg($('#tb-hmode'), hs.mode); pressSeg($('#tb-hair'), hs.recirc ? 'rec' : 'ext'); pressSeg($('#tb-hfan'), String(hs.fan));
  $('#tb-htemp').value = Math.round(hs.temp * 100); $('#tb-htemp-v').textContent = Math.round(hs.temp * 100) + ' %';
}
function wireHeater() {
  const H = o => { const r = viewer.heat(o); onHeat(r); return r; };
  $('#tb-heat').addEventListener('click', () => { H({ on: !viewer.engineOn }); syncEngineUI(); });
  segGroup($('#tb-hmode'), v => H({ mode: v }));
  segGroup($('#tb-hair'), v => H({ recirc: v === 'rec' }));
  segGroup($('#tb-hfan'), v => H({ fan: +v }));
  $('#tb-htemp').addEventListener('input', e => { $('#tb-htemp-v').textContent = e.target.value + ' %'; H({ temp: +e.target.value / 100 }); });
  segGroup($('#tb-heng'), engTemp);
  $('#tb-hamb').addEventListener('input', e => { const v = +e.target.value; $('#tb-hamb-v').textContent = nf(v) + ' °C'; H({ amb: v }); });
  segGroup($('#tb-hfail'), v => { H({ fail: v }); syncFails(); if (v !== 'ok' && isMobile()) toast(`${CFAILS[v].name}: la explicación está en el panel de Calefacción.`, 4500); });
  $('#tb-hair-show').addEventListener('change', e => H({ showAir: e.target.checked }));
  $('#tb-hwater-show').addEventListener('change', e => H({ showWater: e.target.checked }));
}

// ═══════════ Vista Alimentación: acelerador, ahogador, recorrido de la bencina y del aire, fallas ═══════════
function syncFuel() {
  const b = $('#tb-fuel'); if (!b || !viewer) return;
  const on = viewer.engineOn;
  b.setAttribute('aria-pressed', String(on));
  b.innerHTML = (on ? IC.pause : IC.play) + `<span>${on ? 'Apagar' : 'Encender'}</span>`;
  b.setAttribute('aria-label', on ? 'Cortar el contacto' : 'Dar contacto y poner el motor en marcha');
}
const MIXCOL = { off: '#a9aeb5', muyrica: '#3a2c22', rica: '#8a5a2b', ok: '#3d8f5a', pobre: '#d49a1a', muypobre: '#d9482b' };
function onFuel(r) {
  if (!r || mode() !== 'ali') return;
  const key = [r.on, r.running, Math.round(r.pedal * 40), Math.round(r.choke * 20), r.cold, Math.round(r.Te / 5), r.fail, Math.round(r.rpm / 50), r.state, Math.round(r.bowl * 20), Math.round(viewer.fuelState.level * 100)].join('|');
  if (key !== ahKey) { ahKey = key; renderAhud(r); }
  updateAliSim(r);
}
function circuits(r) {
  const c = [];
  if (r.slow > 0.15) c.push('circuito lento');
  if (r.main > 0.15) c.push('circuito principal');
  if (r.power > 0.3) c.push('enriquecedor');
  if (viewer.fuelState.shot > 0.15) c.push('chorro de la bomba de aceleración');
  return c;
}
function renderAhud(r) {
  const lvl = viewer.fuelState.level;
  const chips = [
    `<span class="bh"><small>Motor</small><b>${r.running ? nf(Math.round(r.rpm / 50) * 50) + ' rpm' : 'Detenido'}</b></span>`,
    `<span class="bh"><small>Acelerador</small><b>${nf(r.pedal * 100)} %</b></span>`,
    `<span class="bh p" style="--c:${MIXCOL[r.state]}"><small>Mezcla</small><b>${r.afr ? nf(r.afr, 1) + ' : 1' : '—'}</b></span>`,
    `<span class="bh"><small>Vacío</small><b>${r.running ? nf(r.vac) + ' cmHg' : '—'}</b></span>`,
    `<span class="bh v"><small>Consumo</small><b>${r.running ? nf(r.lph, 1) + ' L/h' : '—'}</b></span>`,
  ];
  const cs = r.running ? circuits(r) : [];
  const line = !r.on ? 'Motor detenido: <b>Encender</b> da contacto, la bomba manda bencina y el motor parte.'
    : !r.running ? (r.stall === 'estanque' ? 'El estanque está vacío: la bomba no tiene qué mandar.' : 'El motor se apagó: sin el circuito lento no se sostiene en ralentí. Acelerando anda con el circuito principal.')
    : `Mezcla ${MIXTXT[r.state].toLowerCase()}; trabaja ${cs.length ? cs.join(' + ') : 'el circuito lento'}; quedan ${nf(lvl * FK.tank)} L en el estanque`;
  const tags = [];
  if (r.fail !== 'ok') tags.push(`<span class="bt f">${FFAILS[r.fail].name}</span>`);
  if (r.running && r.choke > 0.05 && !r.cold) tags.push('<span class="bt w">Ahogador tirado con el motor caliente</span>');
  if (r.running && r.cold && r.choke < 0.3) tags.push('<span class="bt w">En frío y sin ahogador: mezcla pobre, tironea</span>');
  if (r.running && r.starve > 0.05) tags.push('<span class="bt w">No llega suficiente bencina</span>');
  if (r.on && lvl < 0.12 && lvl > 0.005) tags.push('<span class="bt i">Estanque en reserva</span>');
  ahud.innerHTML = `<div class="bh-row">${chips.join('')}</div><p class="bh-line">${line}</p>${tags.length ? `<div class="bh-tags">${tags.join('')}</div>` : ''}`;
  gauges(ahud);
}
const FFAILTXT = {
  filtro: 'El filtro deja pasar poca bencina. En ralentí alcanza, pero al acelerar la cuba se vacía más rápido de lo que se llena: la mezcla queda pobre y el motor tironea y pierde fuerza. Se cambia el filtro completo.',
  bomba: 'La bomba entrega mucho menos de los 500 cm³ por minuto que pide el manual. Igual que con el filtro tapado, el motor anda bien despacio y se queda sin bencina a fondo o en subidas.',
  aguja: 'La aguja no cierra contra su asiento (suciedad o desgaste): la bencina sigue entrando, la cuba se rebalsa y la mezcla queda muy rica. Hay olor a bencina, humo negro y cuesta partir en caliente.',
  aire: 'Entra aire por una manguera de vacío suelta o por la empaquetadura del múltiple, sin pasar por el carburador. En ralentí la mezcla queda pobre: el motor sube de vueltas, queda inestable y puede silbar. Acelerando casi no se nota.',
  solenoide: 'El solenoide no recibe los 12 V (o se pegó) y su aguja mantiene cerrado el circuito lento. El motor anda mientras se acelera, con el circuito principal, y se apaga al soltar el pedal.',
  filtroaire: 'El elemento sucio frena el aire. Entra menos aire para la misma bencina: mezcla rica, más consumo y menos fuerza, sobre todo a fondo.',
};
function updateAliSim(r) {
  const box = $('#alisim'); if (!box || !r) return;
  const key = [r.on, r.running, Math.round(r.pedal * 10), Math.round(r.choke * 4), r.cold, r.fail, r.state].join('|');
  if (key === asimKey) return; asimKey = key;
  const p = r.pedal;
  const how = !r.on ? 'Con el contacto cortado la bomba eléctrica no trabaja y el solenoide cierra el circuito lento.'
    : p < 0.08 ? 'Ralentí: la mariposa está casi cerrada. El aire pasa lento por el venturi y no alcanza a sacar bencina del circuito principal; la mezcla sale por los orificios del circuito lento, junto a la mariposa. El tornillo de mezcla regula cuánta.'
    : p < 0.35 ? 'Acelerando suave: la mariposa destapa los orificios de transición y el circuito principal empieza a entregar. El aire ya corre rápido por la garganta del venturi y su succión saca la bencina por el tubo de emulsión.'
    : r.power < 0.3 ? 'Crucero: trabaja el circuito principal con una mezcla algo pobre, que es la que menos gasta. El vacío del múltiple todavía mantiene cerrado el enriquecedor.'
    : 'A fondo: la mariposa queda paralela al aire, el vacío del múltiple cae y el diafragma del enriquecedor se abre. Entra bencina extra y la mezcla queda rica, que es la que da más fuerza.';
  const chk = r.choke > 0.05 ? (r.cold ? 'Ahogador tirado en frío: su mariposa tapa la boca del carburador, la succión sube y saca más bencina. Además la leva de ralentí rápido entreabre el acelerador. Es lo correcto para partir; hay que devolver la perilla apenas el motor ande parejo.'
      : 'Ahogador tirado con el motor caliente: la mezcla queda demasiado rica, sale humo negro y la bencina sin quemar lava el aceite de los cilindros. Hay que devolver la perilla.')
    : (r.cold ? 'Motor frío sin ahogador: parte de la bencina se queda pegada en las paredes frías del múltiple y a los cilindros llega una mezcla pobre. El motor tironea o se apaga; para eso está el ahogador.' : '');
  box.innerHTML = `<h4>En el modelo</h4>
    <p>${how}</p>
    ${chk ? `<p>${chk}</p>` : ''}
    ${r.fail !== 'ok' ? `<p><b>${FFAILS[r.fail].name}.</b> ${FFAILTXT[r.fail]}</p>` : ''}
    <dl class="kv">
      <div><dt>Bencina</dt><dd>Sale del estanque por un tubo con colador, pasa por el filtro y la bomba eléctrica del larguero derecho y llega a la cuba del carburador. Lo que el motor no usa vuelve al estanque por el retorno, que la mantiene fresca (manual).</dd></div>
      <div><dt>Aire</dt><dd>Entra por el filtro de aire, bajo el asiento del copiloto, cruza el carburador de lado y sigue al múltiple de admisión, que lo reparte a los 4 cilindros.</dd></div>
      <div><dt>Pedal</dt><dd>El acelerador tira de una piola hasta la palanca de la mariposa. Si se pisa de golpe, la bomba de aceleración lanza un chorro extra de bencina para que no haya un hueco.</dd></div>
      <div><dt>Vapores</dt><dd>Los vapores del estanque van al cánister, que los guarda en carbón activado, y de ahí al motor.</dd></div>
    </dl>
    <p class="muted">Los puntos naranjos son bencina, los celestes aire, los crema mezcla y los verdosos vapores. Rpm, vacío, mezcla y consumo son valores típicos para mostrar proporciones; el ralentí, el vacío en ralentí y el caudal de la bomba son del manual. El estanque y el recorrido de las líneas bajo el piso son supuestos, y el interior del carburador es esquemático.</p>`;
}
function wireFuel() {
  const F = o => { const r = viewer.fuel(o); onFuel(r); return r; };
  $('#tb-fuel').addEventListener('click', () => { F({ on: !viewer.engineOn }); syncEngineUI(); });
  const setPedal = v => { $('#tb-acc').value = v; $('#tb-acc-v').textContent = v + ' %'; pressSeg($('#tb-accseg'), String(v)); F({ pedal: v / 100 }); };
  segGroup($('#tb-accseg'), v => setPedal(+v));
  $('#tb-acc').addEventListener('input', e => { const v = +e.target.value; $('#tb-acc-v').textContent = v + ' %'; pressSeg($('#tb-accseg'), ''); F({ pedal: v / 100 }); });
  $('#tb-kick').addEventListener('click', () => { closePop(); setPedal(0); setTimeout(() => setPedal(100), 450); setTimeout(() => setPedal(0), 2600); });
  $('#tb-choke').addEventListener('input', e => { const v = +e.target.value; $('#tb-choke-v').textContent = v === 0 ? 'Adentro' : v === 100 ? 'Tirado' : v + ' %'; F({ choke: v / 100 }); });
  segGroup($('#tb-feng'), engTemp);
  segGroup($('#tb-ffail'), v => { F({ fail: v }); if (v !== 'ok' && isMobile()) toast(`${FFAILS[v].name}: la explicación está en el panel de Alimentación.`, 4500); });
  $('#tb-flevel').addEventListener('input', e => { const v = +e.target.value; $('#tb-flevel-v').textContent = nf(v / 100 * FK.tank) + ' L'; F({ level: v / 100 }); });
  $('#tb-ffuel-show').addEventListener('change', e => F({ showFuel: e.target.checked }));
  $('#tb-fair-show').addEventListener('change', e => F({ showAir: e.target.checked }));
  $('#tb-fvap-show').addEventListener('change', e => F({ showVap: e.target.checked }));
}

// ═══════════ Vista Transmisión: cambios, embrague, camino de la fuerza, diferencial y fallas ═══════════
function syncDrive() {
  const b = $('#tb-drive'); if (!b || !viewer) return;
  const on = viewer.engineOn;
  b.setAttribute('aria-pressed', String(on));
  b.innerHTML = (on ? IC.pause : IC.play) + `<span>${on ? 'Apagar' : 'Encender'}</span>`;
  b.setAttribute('aria-label', on ? 'Apagar el motor' : 'Encender el motor');
}
const tr3 = x => nf(Math.floor(Math.abs(x) * 1000 + 1e-6) / 1000, 3);   // el manual da las relaciones truncadas a 3 decimales
if (ES92) {
  $('#tb-gear [data-v="5"]')?.remove();
  $('.brand .b3').textContent = 'SK410 furgón 1992, motor F10A';
  const p = [...document.querySelectorAll('p')].find(e => e.textContent.includes('(SK410) de 1996'));
  if (p) p.innerHTML = p.innerHTML.replace('(SK410) de 1996', '(SK410) de 1992 sin catalizador');
  document.title = document.title.replace('1996', '1992');
}
const GSHORT = { N: 'N', 1: '1.ª', 2: '2.ª', 3: '3.ª', 4: '4.ª', 5: '5.ª', R: 'R' };
const CLSTATE = { acoplado: 'acoplado', patina: 'patinando', libre: 'desacoplado', neutro: 'acoplado' };
const wheelsOf = r => { const l = r.noGrip ? r.kmh / 3.6 / DK.rw * 30 / Math.PI : r.rpmWheel * (1 + KTURN * r.turn); return [l, r.noGrip ? 2 * r.rpmWheel - l : r.rpmWheel * (1 - KTURN * r.turn)]; };
let driveOn = null;
function onDrive(r) {
  if (!r || mode() !== 'tra') return;
  const ds = viewer.driveState;
  if (r.on !== driveOn) { driveOn = r.on; syncDrive(); }
  const key = [r.on, r.stalled, r.stallMsg, r.gear, r.phase, r.target, Math.round(r.rpm / 50), Math.round(r.kmh), Math.round(r.rpmIn / 50), r.state, r.grind > 0, r.fail, r.turn, r.noGrip, r.demo, r.brake].join('|');
  if (key !== thKey) {
    thKey = key; renderThud(r);
    pressSeg($('#tb-gear'), String(r.phase === 'idle' ? r.gear : r.target));
    const sb = $('#tb-dstop'); sb.setAttribute('aria-pressed', String(!!r.brake)); sb.textContent = r.brake ? 'Soltar el freno' : 'Frenar';
  }
  const cl = $('#tb-clutch'), cv = Math.round(r.clutch * 100);
  if (document.activeElement !== cl && +cl.value !== cv) { cl.value = cv; $('#tb-clutch-v').textContent = cv === 0 ? 'Suelto' : cv === 100 ? 'A fondo' : cv + ' %'; }
  const ac = $('#tb-dacc'), av = Math.round(ds.throttle * 100);
  if (document.activeElement !== ac && +ac.value !== av) { ac.value = av; $('#tb-dacc-v').textContent = av + ' %'; }
  updateTraSim(r);
}
function renderThud(r) {
  const [wl, wr] = wheelsOf(r), split = r.turn || r.noGrip, back = r.kmh < -0.5;
  const chips = [
    `<span class="bh"><small>Motor</small><b>${r.on ? nf(Math.round(r.rpm / 50) * 50) + ' rpm' : r.stalled && r.stallMsg !== 'marcha' ? 'Se caló' : 'Detenido'}</b></span>`,
    `<span class="bh v"><small>Marcha</small><b>${GSHORT[r.gear]}</b></span>`,
    `<span class="bh"><small>Velocidad</small><b>${nf(Math.abs(r.kmh))} km/h${back ? ' atrás' : ''}</b></span>`,
    `<span class="bh"><small>Eje de entrada</small><b>${nf(Math.round(Math.abs(r.rpmIn) / 10) * 10)} rpm</b></span>`,
    `<span class="bh"><small>Cardán</small><b>${nf(Math.round(Math.abs(r.rpmOut) / 10) * 10)} rpm</b></span>`,
    `<span class="bh"><small>Ruedas${split ? ' izq. / der.' : ''}</small><b>${split ? nf(Math.abs(wl)) + ' / ' + nf(Math.abs(wr)) + ' rpm' : nf(Math.abs(r.rpmWheel)) + ' rpm'}</b></span>`,
  ];
  const line = r.gear === 'N' ? (r.on ? 'Punto muerto: giran el eje de entrada y el contraeje, pero ningún manguito está enganchado.' : 'Motor detenido: <b>Encender</b> lo pone en marcha y en <b>Cambios</b> se elige la marcha.')
    : `${GNAME[r.gear]}: ${tr3(r.ratio)} × ${nf(FINALR, 3)} = ${nf(Math.abs(r.total), 2)} vueltas de motor por vuelta de rueda; embrague ${CLSTATE[r.state]}`;
  const tags = [];
  if (r.stalled && !r.on) tags.push(`<span class="bt w">${r.stallMsg === 'marcha' ? 'No parte: hay una marcha puesta y el embrague está suelto' : 'Se caló: el embrague se soltó muy rápido o la marcha es muy alta'}</span>`);
  if (r.state === 'patina' && r.on) tags.push(`<span class="bt w">El embrague patina: ${nf(Math.abs(r.slip) / 10 * 10)} rpm de diferencia</span>`);
  if (r.grind > 0) tags.push(`<span class="bt w">${r.grindMsg === 'no' ? 'Rasca y no entra: falta pisar el embrague' : r.grindMsg === 'sincro' ? 'Rasca al entrar la 2.ª' : 'Rasca al entrar: el embrague no corta del todo'}</span>`);
  if (r.fail !== 'ok') tags.push(`<span class="bt f">${DFAILS[r.fail].name}</span>`);
  if (r.noGrip) tags.push('<span class="bt i">Rueda derecha sin agarre: se lleva todo el giro</span>');
  else if (r.turn) tags.push(`<span class="bt i">Curva a la ${r.turn < 0 ? 'izquierda' : 'derecha'}: la rueda de afuera gira más</span>`);
  if (r.demo) tags.push('<span class="bt i">Recorrido automático</span>');
  if (r.brake) tags.push('<span class="bt i">Frenando</span>');
  thud.innerHTML = `<div class="bh-row">${chips.join('')}</div><p class="bh-line">${line}</p>${tags.length ? `<div class="bh-tags">${tags.join('')}</div>` : ''}`;
  gauges(thud);
}
const DFAILTXT = {
  disco: 'Los forros están gastados y la prensa ya no aprieta el disco con toda su fuerza. Con poca carga no se nota; al acelerar a fondo en una marcha alta, las rpm suben y el furgón no acelera igual: el disco patina entre el volante y el plato. Se cambia el disco y se revisa la prensa.',
  juego0: 'La piola quedó sin juego libre: el collarín vive apoyado en los dedos del diafragma y el plato no aprieta del todo. El embrague patina con carga, y el collarín y los dedos se gastan rápido. Se regula la tuerca de la piola hasta tener 20–30 mm de juego en el pedal (manual).',
  estirada: 'La piola tiene demasiado juego: buena parte del recorrido del pedal se pierde antes de mover la horquilla y, aun a fondo, el plato no alcanza a soltar el disco. El eje de entrada sigue arrastrado por el motor: las marchas rascan al entrar y el furgón quiere avanzar con el pedal pisado. Se regula la piola o se cambia si está estirada.',
  sincro: 'El anillo de bronce del sincronizador de 2.ª está gastado y ya no iguala la velocidad del engranaje antes de que llegue el manguito: los dientes se encuentran girando distinto y la 2.ª rasca al entrar con el furgón en movimiento. Detenido entra bien. Se cambia el anillo (manual: luz anillo–engranaje bajo 0,5 mm).',
  cruceta: 'Una cruceta tiene juego en sus rodamientos de agujas: el cardán queda descentrado y vibra, y se siente un golpe seco al soltar el embrague o al pasar de avanzar a retroceder. En el modelo, el tubo del cardán gira bamboleando.',
};
function gearPath(g) {
  const pri = `El eje de entrada (${DK.prim[0]} dientes) mueve el contraeje (${DK.prim[1]}): primera reducción, ${tr3(PRIM)}.`;
  if (g === 4) return 'El manguito de alta, corrido hacia adelante, engancha el eje de entrada directamente con el eje principal: giran como uno solo (1,000). El contraeje sigue dando vueltas, pero sin llevar fuerza; por eso la 4.ª es la marcha más silenciosa y la que menos pierde.';
  const [nc, nm] = DK.pair[g], rr = nm / nc, tot = Math.abs(gearRatio(g));
  const sl = { 1: 'El manguito de baja, corrido hacia atrás,', 2: 'El manguito de baja, corrido hacia adelante,', 3: 'El manguito de alta, corrido hacia atrás,', 5: 'El manguito de 5.ª y marcha atrás, corrido hacia atrás,', R: 'El manguito de 5.ª y marcha atrás, corrido hacia adelante,' }[g];
  if (g === 'R') return `${pri} El engranaje de marcha atrás del contraeje (${nc}) mueve el piñón loco y éste al engranaje del eje principal (${nm}): ${tr3(rr)}, y con un engranaje de más en la cadena el giro sale invertido. ${sl} lo engancha al eje. Total: ${tr3(PRIM)} × ${tr3(rr)} = ${tr3(tot)}.`;
  return `${pri} El engranaje de ${GNAME[g]} del contraeje (${nc}) mueve al del eje principal (${nm}): ${tr3(rr)}${rr < 1 ? ', o sea que el eje principal gira más rápido que el contraeje' : ''}. ${sl} lo engancha al eje. Total: ${tr3(PRIM)} × ${tr3(rr)} = ${tr3(tot)}${g === 5 ? ': sobremarcha, el cardán gira más rápido que el motor' : ''}.`;
}
function updateTraSim(r) {
  const box = $('#trasim'); if (!box || !r) return;
  const key = [r.on, r.stalled, r.gear, r.state, r.fail, r.turn, r.noGrip, Math.round(r.free * 20), Math.round(r.lift * 4)].join('|');
  if (key === tsimKey) return; tsimKey = key;
  const g = r.gear, tot = Math.abs(r.total);
  const how = g === 'N' ? 'Punto muerto: con el embrague acoplado, el disco gira con el motor y arrastra el eje de entrada, el contraeje y todos los engranajes del eje principal, que dan vueltas sueltos sobre él. Como ningún manguito está enganchado, el eje principal y el cardán no reciben fuerza.' : gearPath(g);
  const cl = r.lift >= 0.999 ? 'Embrague desacoplado: el collarín hundió los dedos del diafragma, el plato se separó y el disco quedó libre. El motor gira sin arrastrar la caja: es el momento de mover la palanca.'
    : r.lift > 0.02 ? 'Embrague a medio camino: el plato aprieta sólo en parte y el disco patina. Es el punto de contacto, el que se usa un instante para salir desde detenido; sostenerlo calienta y gasta el disco.'
    : r.state === 'patina' ? 'El pedal está suelto, pero el disco patina: la fuerza que pide el motor es más que la que el embrague puede sujetar.'
    : 'Embrague acoplado: el diafragma aprieta el plato y el disco queda prensado contra el volante; motor y eje de entrada giran juntos.';
  const [wl, wr] = wheelsOf(r);
  const dif = r.noGrip ? 'Una rueda sin agarre: el diferencial reparte la misma fuerza a los dos lados, y la rueda que patina casi no opone resistencia, así que se lleva todo el giro (al doble de la corona) y la otra queda quieta. El furgón no avanza.'
    : r.turn ? `En curva la rueda de afuera recorre más camino. Los satélites giran sobre su eje y dejan que un planetario se adelante lo mismo que el otro se atrasa: ahora ${nf(Math.abs(wl))} rpm a la izquierda y ${nf(Math.abs(wr))} a la derecha; el promedio sigue siendo el de la corona.`
    : 'En línea recta los satélites no giran sobre su eje: corona, caja de satélites, planetarios y palieres dan vueltas como un solo bloque.';
  box.innerHTML = `<h4>En el modelo</h4>
    <p>${how}</p>
    <p>${cl}</p>
    ${r.fail !== 'ok' ? `<p><b>${DFAILS[r.fail].name}.</b> ${DFAILTXT[r.fail]}</p>` : ''}
    <dl class="kv">
      ${g !== 'N' ? `<div><dt>Reducción total</dt><dd>${tr3(r.ratio)} (caja) × ${nf(FINALR, 3)} (piñón y corona) = ${nf(tot, 2)} : 1. La fuerza en las ruedas se multiplica casi lo mismo.</dd></div>
      <div><dt>A 1.000 rpm</dt><dd>${nf(1000 / tot * DK.rw * 2 * Math.PI * 60 / 1000, 1)} km/h con el 175/70 R13</dd></div>` : ''}
      <div><dt>Juego libre del pedal</dt><dd>≈ ${nf(r.free * DK.pedalMM)} mm antes de que el collarín toque el diafragma (manual: 20–30 mm)</dd></div>
      <div><dt>Diferencial</dt><dd>${dif}</dd></div>
    </dl>
    <p class="muted">El giro se muestra al 4,5 % de la velocidad real para que se alcance a ver; las rpm de los indicadores son las reales. Dientes y relaciones son del manual; el par del motor, la masa, el roce y lo que aguanta el embrague son valores típicos. El movimiento de la prensa está exagerado, y el selector por dentro es esquemático.</p>`;
}
function resetDriveUI() {
  for (const [id, v] of [['#tb-tfail', 'ok'], ['#tb-turn', '0'], ['#tb-gear', 'N']]) pressSeg($(id), v);
  $('#tb-nogrip').checked = false; $('#tb-autocl').checked = true; $('#tb-tpath').checked = true;
  viewer.drive({ fail: 'ok', turn: 0, noGrip: false, auto: true, showPath: true, brake: false, throttle: 0, clutch: 0 });
  driveOn = null; syncDrive();
}
function wireDrive() {
  const T = o => { const r = viewer.drive(o); onDrive(r); return r; };
  $('#tb-drive').addEventListener('click', () => { T({ on: !viewer.engineOn }); syncEngineUI(); });
  segGroup($('#tb-gear'), v => { const r = T({ gear: isNaN(+v) ? v : +v }); if (!r.on && Math.abs(r.kmh) < 0.5 && v !== 'N') toast('Con el motor detenido la marcha entra igual; con el motor encendido se ve pasar la fuerza.', 4200); });
  $('#tb-autocl').addEventListener('change', e => T({ auto: e.target.checked }));
  $('#tb-clutch').addEventListener('input', e => { const v = +e.target.value; $('#tb-clutch-v').textContent = v === 0 ? 'Suelto' : v === 100 ? 'A fondo' : v + ' %'; T({ clutch: v / 100 }); });
  $('#tb-dacc').addEventListener('input', e => { const v = +e.target.value; $('#tb-dacc-v').textContent = v + ' %'; T({ throttle: v / 100, demo: false }); });
  $('#tb-ddemo').addEventListener('click', () => { closePop(); T({ demo: true }); syncDrive(); });
  $('#tb-dstop').addEventListener('click', () => T({ brake: !viewer.driveState.sim.brake, throttle: 0, demo: false }));
  segGroup($('#tb-tfail'), v => { T({ fail: v }); if (v !== 'ok' && isMobile()) toast(`${DFAILS[v].name}: la explicación está en el panel de Transmisión.`, 4500); });
  segGroup($('#tb-turn'), v => T({ turn: +v }));
  $('#tb-nogrip').addEventListener('change', e => T({ noGrip: e.target.checked }));
  $('#tb-tpath').addEventListener('change', e => T({ showPath: e.target.checked }));
}

// ═══════════ Vista Refrigeración: manejo, recorrido del agua y del aire, fallas, cambio de agua y prueba del termostato ═══════════
const ctcol = t => { const c = coolColor(t); return `rgb(${c.join(',')})`; };
const mmss = s => { const m = Math.floor(s / 60), r = Math.floor(s % 60); return m ? `${m} min ${String(r).padStart(2, '0')} s` : `${r} s`; };
const resTxt = L => (L >= CK.resMax - 0.002 ? 'Rebalsa' : L > CK.resFull + 0.005 ? 'Sobre FULL' : L >= CK.resLow ? 'Entre LOW y FULL' : L > CK.hoseEnd + 0.01 ? 'Bajo LOW' : 'Vacío');
function syncCool() {
  const b = $('#tb-cool'); if (!b || !viewer) return;
  const st = viewer.coolState, on = viewer.engineOn && !st.proc && !st.pot;
  b.setAttribute('aria-pressed', String(on));
  b.innerHTML = (on ? IC.pause : IC.play) + `<span>${on ? 'Apagar' : 'Encender'}</span>`;
  b.setAttribute('aria-label', on ? 'Apagar el motor' : 'Encender el motor');
}
// indicador del tablero: C a la izquierda, H a la derecha, con la zona roja al final
function gaugeSVG(g) {
  const P = (r, t) => [32 + r * Math.cos(t), 30 - r * Math.sin(t)];
  const arc = (t0, t1, r) => { const [x0, y0] = P(r, t0), [x1, y1] = P(r, t1); return `M${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 0 1 ${x1.toFixed(1)},${y1.toFixed(1)}`; };
  const a = Math.PI * (1 - Math.max(-0.06, Math.min(1.06, g))), [nx, ny] = P(19, a);
  return `<svg class="tg" viewBox="0 0 64 34" aria-hidden="true"><path d="${arc(Math.PI, Math.PI * 0.16, 23)}" class="tg-a"/><path d="${arc(Math.PI * 0.16, 0, 23)}" class="tg-h"/><text x="2" y="33" class="tg-l">C</text><text x="56" y="33" class="tg-l">H</text><line x1="32" y1="30" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" class="tg-n"/><circle cx="32" cy="30" r="2.6" class="tg-c"/></svg>`;
}
const gaugeTxt = g => (g < 0.04 ? 'en C' : g < 0.25 ? 'subiendo' : g < 0.42 ? 'a un tercio' : g < 0.6 ? 'cerca de la mitad' : g < 0.85 ? 'sobre la mitad' : 'en H');
function onCool(r) {
  if (!r || mode() !== 'ref') return;
  const st = viewer.coolState;
  const key = st.proc ? ['p', st.proc.step, Math.round(r.Te), Math.round(r.level * 20)].join('|')
    : st.pot ? ['o', Math.round(st.pot.T), Math.round(st.pot.lift * 10), st.pot.on, st.pot.cond].join('|')
    : [r.on, r.scen, r.amb, r.heater, r.heat.fan, Math.round(r.heat.temp * 10), r.fail, r.therm, r.speed, Math.round(r.Ts), Math.round(r.Te), Math.round(r.gauge * 60), Math.round(r.lift * 5), Math.round(r.Qp), Math.round(r.tOut), Math.round(r.Tr), Math.round(Math.max(0, r.P) * 20), Math.round(r.res * 50), Math.floor(r.t / 10), r.boil > 0.02, r.vent > 4e-5, r.ret > 4e-5, r.gas > 0.004, r.gv > 1e-5, Math.round(r.pocket * 50), r.moving].join('|');
  if (key !== rhKey) { rhKey = key; renderRhud(r); renderGuide(); }
  updateRefSim(r);
}
function renderRhud(r) {
  const st = viewer.coolState, chips = [], tags = [];
  let line;
  if (st.proc) {
    const P = PROC[st.proc.step];
    chips.push(`<span class="bh"><small>Paso</small><b>${st.proc.step + 1} / ${PROC.length}</b></span>`,
      `<span class="bh p" style="--c:${ctcol(r.Te)}"><small>Agua</small><b>${nf(Math.round(r.Te))} °C</b></span>`,
      `<span class="bh"><small>Radiador</small><b class="raw">${r.level < 0.02 ? 'Vacío' : r.level > 0.98 ? 'Lleno' : nf(Math.round(r.level * 100)) + ' %'}</b></span>`,
      `<span class="bh"><small>Tapa</small><b class="raw">${P.cap ? 'Puesta' : 'Sacada'}</b></span>`,
      `<span class="bh"><small>Motor</small><b class="raw">${P.run ? 'En marcha' : 'Detenido'}</b></span>`);
    line = `<b>${P.t}.</b> Anterior y Siguiente recorren el procedimiento del manual.`;
  } else if (st.pot) {
    const p = st.pot, [To] = CK.therm[st.therm];
    chips.push(`<span class="bh p" style="--c:${ctcol(p.T)}"><small>Agua de la olla</small><b>${nf(Math.round(p.T))} °C</b></span>`,
      `<span class="bh"><small>Alzada</small><b>${nf(p.lift, 1)} mm</b></span>`,
      `<span class="bh"><small>Debe empezar a abrir</small><b>${To} °C</b></span>`);
    line = p.on ? 'Calentando de a poco: la cera se derrite, se dilata y empuja la válvula.' : 'Fuego apagado. <b>Calentar</b> sube la temperatura del agua de a poco.';
  } else {
    const fl = r.Qr > 0.6;
    chips.push(`<span class="bh p" style="--c:${ctcol(r.Te)}"><small>Agua</small><b>${nf(Math.round(r.Te))} °C</b></span>`,
      `<span class="bh g"><small>Indicador</small>${gaugeSVG(r.gauge)}</span>`,
      `<span class="bh"><small>Termostato</small><b>${r.lift < 0.05 ? 'Cerrado' : r.lift >= 7.95 ? nf(r.lift, 1) + ' mm, abierto' : nf(r.lift, 1) + ' mm'}</b></span>`,
      `<span class="bh p" style="--c:${ctcol(fl ? r.tOut : r.Tr)}"><small>Radiador</small><b class="raw">${fl ? `<span class="n">${nf(Math.round(r.tIn))}</span><i>→</i><span class="n">${nf(Math.round(r.tOut))}</span><i>°C</i>` : `<span class="n">${nf(Math.round(r.Tr))}</span><i>°C</i>`}</b></span>`,
      `<span class="bh"><small>Bomba</small><b>${nf(Math.round(r.Qp))} L/min</b></span>`,
      `<span class="bh opt"><small>Ventilador</small><b>${nf(Math.round(r.wp / 10) * 10)} rpm</b></span>`,
      `<span class="bh"><small>Presión</small><b>${nf(kgcm2(Math.max(0, r.P)), 2)} kg/cm²</b></span>`,
      `<span class="bh"><small>Depósito</small><b class="raw">${resTxt(r.res)}</b></span>`,
      `<span class="bh opt"><small>Tiempo</small><b class="raw">${mmss(r.t)}</b></span>`);
    const S = SCEN[r.scen];
    const where = `${S.name}${S.stopgo ? (r.moving ? ', avanzando' : ', detenido') : ''}, ${nf(r.amb)} °C afuera. `;
    if (!r.on && r.Te < r.amb + 3) line = 'Motor detenido y frío: <b>Encender</b> lo pone en marcha, en ralentí; en <b>Manejo</b> se elige la situación y lo rápido que pasa el tiempo.';
    else if (!r.on) line = st.ign ? 'Motor apagado con la llave en ON: el agua ya no circula. El radiador se enfría primero; el motor caliente sigue entregando calor un rato y la aguja puede subir un poco.'
      : 'Motor apagado y llave en LOCK: el agua ya no circula y, sin contacto, la aguja del tablero baja a C. El radiador se enfría primero; el motor caliente sigue entregando calor un rato.';
    else if (r.boil > 0.02) line = where + `Hierve: sobre ${nf(Math.round(r.Tb))} °C la tapa ya no mantiene el agua líquida y el vapor la empuja al depósito.`;
    else if (r.lift < 0.05) line = where + `Termostato cerrado: el agua da la vuelta por el motor y vuelve a la bomba por la derivación${r.hflow ? ' y por la calefacción' : ''}; el radiador sigue frío.`;
    else if (r.lift < 7.9) line = where + `Termostato abierto ${nf(r.lift, 1)} mm: deja pasar al radiador sólo el agua necesaria para mantener ${nf(Math.round(r.Te))} °C; el resto sigue por la derivación.`;
    else line = where + 'Termostato abierto del todo: el radiador saca todo el calor que alcanza y la temperatura sube igual.';
    if (r.fail !== 'ok') tags.push(`<span class="bt f">${CFAILS[r.fail].name}</span>`);
    if (r.gauge > 0.85) tags.push('<span class="bt w">Aguja cerca de H: hay que detener el motor</span>');
    if (r.boil > 0.02) tags.push('<span class="bt w">Hierve</span>');
    if (r.on && r.Ts < r.Te - 6) tags.push('<span class="bt w">El bulbo quedó en aire: marca menos de lo que está</span>');
    if (r.on && r.slip > 0.1) tags.push(`<span class="bt w">La correa patina: bomba y ventilador ${nf(Math.round(r.slip * 100))} % más lentos</span>`);
    if ((r.on && r.gas > 0.004) || (r.gv > 1e-5 && r.res > CK.hoseEnd)) tags.push('<span class="bt w">Burbujas en el depósito</span>');
    if (r.res >= CK.resMax - 0.002) tags.push('<span class="bt w">El depósito rebalsa</span>');
    else if (r.res <= CK.hoseEnd + 0.01) tags.push('<span class="bt w">Depósito vacío</span>');
    if (r.vent > 4e-5) tags.push('<span class="bt i">La tapa deja pasar agua al depósito</span>');
    else if (r.ret > 4e-5) tags.push('<span class="bt i">Vuelve agua del depósito</span>');
    if (r.heater) tags.push(`<span class="bt i">Calefacción ${r.heat.temp >= 0.98 && r.heat.fan === 3 ? 'a fondo' : 'abierta'}</span>`);
  }
  rhud.innerHTML = `<div class="bh-row">${chips.join('')}</div><p class="bh-line">${line}</p>${tags.length ? `<div class="bh-tags">${tags.join('')}</div>` : ''}`;
  gauges(rhud);
}
// tarjeta del paso a paso (cambio de agua o prueba del termostato), sobre el modelo
const PROCVIEW = ['tapa', 'iso', 'radiador', 'radiador', 'radiador', 'radiador', 'deposito', 'tapa', 'tapa', 'tapa', 'deposito'];
function renderGuide() {
  const g = $('#guide'); if (!g || !viewer) return;
  const st = viewer.coolState;
  if (mode() !== 'ref' || (!st.proc && !st.pot)) { g.hidden = true; guideKey = ''; return; }
  g.hidden = false;
  if (st.proc) {
    const i = st.proc.step, P = PROC[i], key = 'p' + i;
    if (key === guideKey) return; guideKey = key;
    g.innerHTML = `<div class="gtop"><b>Cambiar y purgar el agua</b><span>Paso ${i + 1} de ${PROC.length}</span></div><h5>${P.t}</h5><p>${P.p}</p>
      <div class="gbtns"><button type="button" class="btn sm" data-g="prev"${i === 0 ? ' disabled' : ''}>Anterior</button><button type="button" class="btn sm" data-g="next">${i === PROC.length - 1 ? 'Terminar' : 'Siguiente'}</button><button type="button" class="btn sm ghost" data-g="exit">Salir</button></div>`;
    return;
  }
  const p = st.pot, [To, Tf] = CK.therm[st.therm];
  const verdict = p.cond === 'pegado' && p.T >= Tf - 0.5 ? `Llegó a ${Tf} °C y no abrió: el termostato está malo y hay que cambiarlo. En el motor, el agua no pasaría al radiador y hervería.`
    : p.openT != null ? (Math.abs(p.openT - To) <= 1.5 ? `Empezó a abrir a ${nf(p.openT, 1)} °C: dentro de lo que pide el manual (${To} ± 1,5 °C).` : `Empezó a abrir recién a ${nf(p.openT, 1)} °C, más de 1,5 °C sobre lo estampado: hay que cambiarlo.`) + (p.T >= Tf - 0.5 ? (p.lift >= 8 ? ` A ${Tf} °C ya abrió ${nf(p.lift, 1)} mm: más de 8, como pide el manual.` : ` A ${Tf} °C abrió sólo ${nf(p.lift, 1)} mm: no alcanza los 8 mm.`) : '')
    : p.T > To + 1.5 ? `Pasó de ${To + 1.5} °C y sigue cerrado: abre tarde, hay que cambiarlo.`
    : `Todavía cerrado. Debe empezar a abrir a ${To} °C (± 1,5 °C) y abrir más de 8 mm a ${Tf} °C.`;
  const key = ['o', p.on, p.cond, st.therm, verdict].join('|');
  if (key !== guideKey) {
    guideKey = key;
    g.innerHTML = `<div class="gtop"><b>Probar el termostato</b><span>Tipo ${st.therm}: ${To} → ${Tf} °C</span></div>
      <p class="gintro">Antes se mira que la válvula de purga esté limpia y que no haya basura en el asiento. Se cuelga en agua sin que toque la olla y se calienta de a poco, mirando el termómetro.</p>
      <div class="gread"><span><small>Agua</small><b id="g-potT"></b></span><span><small>Alzada</small><b id="g-potL"></b></span></div>
      <p class="gverd">${verdict}</p>
      <div class="segbtns" id="tb-potcond">${[['bueno', 'Bueno'], ['tarde', 'Abre tarde'], ['pegado', 'No abre']].map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${p.cond === v}">${t}</button>`).join('')}</div>
      <div class="gbtns"><button type="button" class="btn sm" data-g="heat">${p.on ? 'Apagar el fuego' : 'Calentar'}</button><button type="button" class="btn sm ghost" data-g="potreset">Agua fría</button><button type="button" class="btn sm ghost" data-g="exit">Salir</button></div>`;
  }
  $('#g-potT').innerHTML = `<span class="n">${nf(p.T, 1)}</span><i>°C</i>`; $('#g-potL').innerHTML = `<span class="n">${nf(p.lift, 1)}</span><i>mm</i>`;
}
const CFAILTXT = {
  cerrado: 'La cera del termostato ya no empuja la válvula: el agua nunca pasa al radiador. Sólo circula por el motor y la derivación, el radiador queda frío y la temperatura sube hasta hervir. La señal: la manguera superior sigue fría con el motor caliente. Se cambia el termostato.',
  abierto: 'La válvula quedó abierta y el radiador recibe agua desde la partida. El motor tarda mucho en calentar y, en carretera o con frío, no llega a su temperatura: la aguja queda baja, la calefacción sale tibia y gasta más bencina. Se cambia el termostato.',
  correa: 'La correa del alternador y ventilador patina en las poleas: la bomba y el ventilador giran más lento, más mientras más carga. Al subir con carga el motor se recalienta; además puede chillar y prenderse la luz de carga, porque también mueve el alternador. Se tensa moviendo el alternador hasta tener 6–9 mm de flecha con 10 kg (manual).',
  carenado: 'Sin el carenado el ventilador mueve aire por todos lados en vez de hacerlo pasar por el panal, y vuelve a tragar el aire caliente que sale del motor. Andando casi no se nota, pero en taco o detenido el motor se recalienta.',
  panal: 'Barro, pasto o aletas aplastadas tapan el panal por fuera (o hay sarro por dentro): pasa menos aire y el radiador saca menos calor. Se nota al subir con carga o en verano. Se limpia por fuera y se lava el circuito (manual).',
  tapa: 'La válvula de presión ya no aguanta 0,9 kg/cm² y la de vacío no deja volver el agua: hierve antes (≈ 109 °C en vez de 123 °C), lo que se dilata se va al depósito y no regresa, y al apagar en caliente puede botar agua. Se prueba con un medidor de presión y se cambia (manual).',
  bomba: 'El rotor está gastado y el sello gotea por el agujero de alivio: la bomba mueve menos agua y se pierde de a poco. Con carga el motor se calienta más de lo normal. No se desarma: se cambia completa (manual), y para eso hay que sacar la correa de distribución.',
  aire: 'Quedó aire atrapado al rellenar y se junta en los puntos altos: la calefacción y la caja del termostato. La bomba mueve menos, la calefacción sale fría y el bulbo, rodeado de aire, hace bailar la aguja. Se purga haciendo andar el motor sin la tapa hasta que la manguera superior se calienta (manual).',
  fuga: 'Falta agua por una fuga (manguera, abrazadera, tapón o radiador). Con poca agua la bomba aspira aire y el motor se recalienta; además el bulbo puede quedar seco y marcar menos de lo que está: la aguja engaña. Se rellena con el motor frío y se busca la fuga.',
  llave: 'La llave de la calefacción no deja pasar agua aunque la palanca esté en HOT: el motor pierde esa salida de calor y la calefacción sale fría. Para el motor no es grave; en la vista Calefacción se ve el aire.',
  radiador: 'El radiador de calefacción tapado deja pasar poca agua: la calefacción saca menos calor del motor y sale tibia. Al motor casi no le afecta.',
  resistencia: 'Falla eléctrica del ventilador de la calefacción: las velocidades 1 y 2 no andan y la 3 sí. Con el ventilador detenido la calefacción casi no saca calor del motor.',
  desempanador: 'Falla de la compuerta del parabrisas: no cambia nada en el circuito de agua; en la vista Calefacción se ve por dónde sale el aire.',
  culata: 'La empaquetadura de culata deja pasar gases de la combustión al agua: la presión sube aunque el motor esté frío, salen burbujas en el depósito, el agua se va al depósito hasta rebalsar y el motor termina recalentándose. Puede haber humo blanco y aceite color café con leche. Se cambia la empaquetadura y se revisa la culata.',
};
function updateRefSim(r) {
  const box = $('#refsim'); if (!box || !r) return;
  const st = viewer.coolState;
  const key = st.proc ? 'p' + st.proc.step : st.pot ? 'o' : [r.on, r.fail, r.scen, r.heater, r.hflow, r.therm, Math.round(r.lift), Math.round(r.Te / 4), r.boil > 0.02, Math.round(r.Qp / 3), Math.round(r.air * 4), Math.round(r.gauge * 10), Math.round(r.pocket * 20), Math.round(r.res * 20), Math.round(r.m * 20)].join('|');
  if (key === rsimKey) return; rsimKey = key;
  if (st.proc) { const P = PROC[st.proc.step]; box.innerHTML = `<h4>Cambiar y purgar el agua: paso ${st.proc.step + 1} de ${PROC.length}</h4><p><b>${P.t}.</b> ${P.p}</p><p class="muted">Procedimiento de la sección 6 del manual. Con el motor caliente no se saca la tapa del radiador ni la del depósito.</p>`; return; }
  if (st.pot) { const [To, Tf] = CK.therm[st.therm]; box.innerHTML = `<h4>Prueba del termostato (manual)</h4><p>El termostato se sumerge en agua y se calienta de a poco. La válvula debe empezar a abrir a la temperatura estampada (tipo ${st.therm}: ${To} °C ± 1,5 °C) y abrir más de 8 mm a ${Tf} °C. Si abre muy antes o muy después, se cambia: reusado, el motor se recalentaría o no llegaría a su temperatura.</p><p class="muted">En la olla el agua no pasa de 100 °C, que es justo donde el tipo B debe estar abierto del todo.</p>`; return; }
  const [To, Tf] = CK.therm[r.therm], dV = Math.max(0, (CK.vSys * CK.beta * (r.Te - 20)));
  const how = !r.on && r.Te < r.amb + 3 ? 'Motor detenido y frío. Al encenderlo, la bomba empieza a mover el agua: entra a la camisa junto al cilindro 1, recorre el block hacia atrás, sube a la culata, vuelve hacia adelante y sale por el múltiple de admisión.'
    : r.lift < 0.05 ? `Termostato cerrado (abre a ${To} °C): el agua que sale del múltiple vuelve a la bomba por la manguera de derivación${r.hflow ? ' y por el radiador de calefacción' : ''}, sin pasar por el radiador. Así el motor se calienta rápido y parejo.`
    : `El termostato abrió ${nf(r.lift, 1)} mm: ≈ ${nf(Math.round(r.Qr))} de los ${nf(Math.round(r.Qp))} L/min van al radiador. Entran por arriba a ${nf(Math.round(r.tIn))} °C, bajan por los tubos y salen por abajo a ≈ ${nf(Math.round(r.tOut))} °C hacia el tubo de entrada de la bomba.`;
  const air = r.on ? `El aire entra por debajo del furgón, cruza el panal y el ventilador lo empuja hacia el motor: ≈ ${nf(r.air, 1)} m/s en el panal (${nf(r.airFan, 1)} del ventilador${r.airRam > 0.05 ? ` y ${nf(r.airRam, 1)} por avanzar` : ''}). El radiador saca ≈ ${nf(r.Qrad, 1)} kW; el motor le entrega al agua ≈ ${nf(r.Qin, 1)} kW.` : '';
  const prs = r.Te > 40 ? `Caliente, el agua ocupa ≈ ${nf(Math.round(dV * 1000))} mL más que fría: cuando la presión llega a 0,9 kg/cm² la tapa la deja pasar al depósito, y al enfriarse la recupera por la válvula de vacío. Con esa presión la mezcla hierve recién a ≈ ${nf(Math.round(boilAt(CK.cap)))} °C.` : '';
  box.innerHTML = `<h4>En el modelo</h4>
    <p>${how}</p>${air ? `<p>${air}</p>` : ''}${prs ? `<p>${prs}</p>` : ''}
    ${r.fail !== 'ok' ? `<p><b>${CFAILS[r.fail].name}.</b> ${CFAILTXT[r.fail] || ''}</p>` : ''}
    <dl class="kv">
      <div><dt>Termostato</dt><dd>Tipo ${r.therm}: empieza a abrir a ${To} °C y abre del todo a ${Tf} °C (más de 8 mm)</dd></div>
      <div><dt>Bulbo e indicador</dt><dd>${nf(Math.round(r.Ts))} °C → ${nf(Math.round(r.R))} Ω; aguja ${gaugeTxt(r.gauge)}</dd></div>
      <div><dt>Hierve a</dt><dd>${r.fail === 'tapa' ? '≈ 109 °C (tapa vencida)' : `≈ ${nf(Math.round(boilAt(CK.cap)))} °C con la tapa; ≈ 106 °C sin ella`}</dd></div>
      <div><dt>Agua en el circuito</dt><dd>${nf(Math.max(0, r.m), 2)} de 3,4 L; ${nf(r.res, 2)} L en el depósito${r.pocket > 0.02 ? `; ≈ ${nf(r.pocket, 2)} L de aire, gases o vapor adentro` : ''}${r.lost > 0.01 ? `; perdidos ${nf(r.lost, 2)} L` : ''}</dd></div>
    </dl>
    <p class="muted">El tiempo del modelo va ${r.speed === 1 ? 'a velocidad real' : `${r.speed} veces más rápido`}. Del manual: capacidades, tapa, termostato y bulbo; del catálogo de repuestos, el panal. El calor del motor, el caudal de la bomba, el aire y las masas son valores típicos: con ellos, el termostato de 82 °C deja la aguja a un tercio, como en este furgón. El recorrido de las mangueras y del tubo de entrada es aproximado.</p>`;
}
function wireCool() {
  const C = o => { const r = viewer.cool(o); onCool(r); renderGuide(); syncEngineUI(); return r; };
  $('#tb-cool').addEventListener('click', () => { const st = viewer.coolState; if (st.proc || st.pot) { C({ proc: null, pot: null }); viewer.setView('iso'); } C({ on: !viewer.engineOn }); });
  segGroup($('#tb-cscen'), v => { const S = SCEN[v]; C({ scen: v, ...(S.amb != null ? { amb: S.amb } : {}), ...(viewer.engineOn ? {} : { on: true }) }); });
  $('#tb-camb').addEventListener('input', e => { const v = +e.target.value; $('#tb-camb-v').textContent = nf(v) + ' °C'; C({ amb: v }); });
  // la misma calefacción de la vista Calefacción: Cerrada (llave en COOL), Media (HOT, ventilador 2) o A fondo (HOT, ventilador 3)
  segGroup($('#tb-cheat'), v => { C({ heat: v === '0' ? { temp: 0 } : { temp: 1, fan: +v } }); syncHeatControls(); });
  segGroup($('#tb-cspeed'), v => C({ speed: +v }));
  segGroup($('#tb-ctherm'), v => C({ therm: v }));
  segGroup($('#tb-ceng'), v => { engTemp(v); onCool(viewer.cool()); renderGuide(); });
  $('#tb-crefill').addEventListener('click', () => { C({ refill: true }); toast('Circuito lleno y purgado; el depósito, entre LOW y FULL.', 3500); });
  segGroup($('#tb-cfail'), v => { C({ fail: v }); if (v !== 'ok' && isMobile()) toast(`${CFAILS[v].name}: la explicación está en el panel de Refrigeración.`, 4500); });
  $('#tb-cair').addEventListener('change', e => C({ showA: e.target.checked }));
  // en el celular el paso a paso necesita el modelo grande: el panel baja a su franja
  const roomy = v => { if (isMobile() && sheet !== 'peek') { setSheet('peek'); setTimeout(() => viewer.setView(v), 260); } else viewer.setView(v); };
  $('#tb-cproc').addEventListener('click', () => { closePop(); C({ on: false, pot: null, proc: { k: 'cambio' } }); roomy(PROCVIEW[0]); });
  $('#tb-cpot').addEventListener('click', () => { closePop(); C({ on: false, proc: null, pot: true }); roomy('olla'); });
  $('#guide').addEventListener('click', e => {
    const b = e.target.closest('[data-g], #tb-potcond button[data-v]'); if (!b) return;
    const st = viewer.coolState;
    if (b.dataset.v) { C({ potCond: b.dataset.v, potReset: true }); return; }
    const g = b.dataset.g;
    if (g === 'exit') { C({ proc: null, pot: null }); viewer.setView('iso'); return; }
    if (g === 'prev' || g === 'next') {
      const i = st.proc.step + (g === 'next' ? 1 : -1);
      if (i >= PROC.length) { C({ proc: null, refill: true, reset: 'frio' }); viewer.setView('iso'); toast('Listo: circuito lleno con mezcla nueva y sin aire.', 3800); return; }
      C({ step: i }); viewer.setView(PROCVIEW[i]); return;
    }
    if (g === 'heat') C({ potOn: !st.pot.on });
    if (g === 'potreset') C({ potReset: true });
  });
}

// ═══════════ Vista Eléctrico: llave, partida, luces, radio, fallas y batería ═══════════
const EFAILTXT = {
  bateria: 'La batería perdió capacidad (placas sulfatadas): en reposo marca casi normal, pero apenas se le pide corriente el voltaje se cae. Al dar la partida suena clic-clic o el motor gira muy lento, peor en frío. Se prueba con carga y se cambia.',
  borne: 'Un borne sulfatado o suelto agrega resistencia justo en el cable más cargado: con poca corriente casi no se nota, pero en la partida el voltaje se pierde ahí y suena clic-clic. Se limpian y aprietan los bornes; el polvo blanco verdoso es sulfato.',
  correa: 'La misma correa mueve la bomba de agua, el ventilador y el alternador: suelta, patina más mientras más corriente se le pide al alternador. Con mucho consumo la batería deja de cargar, puede chillar y el motor se calienta. Se tensa a 6–9 mm de flecha con 10 kg (manual).',
  nocarga: 'El alternador no entrega corriente (diodos, carbones o regulador): la luz de carga queda encendida en marcha y todo sale de la batería, que se va descargando. Con el tiempo todo baja y el motor termina deteniéndose. Con el motor acelerado debe haber 14,4–15,0 V en la batería (manual).',
  sobrecarga: 'El regulador deja pasar de más: la batería recibe ≈ 15,9 V. Las ampolletas brillan más y se queman antes, y la batería hierve y pierde agua. El regulador va dentro del alternador.',
  ampolleta: 'Falta la ampolleta trasera izquierda de 21 W: por ese lado pasa menos corriente y el destellador, que la mide, destella mucho más rápido. A la derecha destella normal. Si destella rápido de un solo lado, se busca una ampolleta quemada de ese lado.',
  destellador: 'El destellador está defectuoso: destella rápido de los dos lados aunque todas las ampolletas encienden, como en este furgón. Antes de cambiarlo se confirma que todas las ampolletas sean de 21 W.',
  parlantes: 'Falso contacto en los cables o conectores de los parlantes: la radio sigue encendida y mostrando todo, pero de repente no suena, y el sonido vuelve solo o con un bache, como en este furgón. Se revisan los conectores de los parlantes y el paso del cable por la bisagra de cada puerta.',
  resistencia: 'La resistencia del ventilador de la calefacción está cortada: las velocidades 1 y 2 no andan y la 3 sí, porque va directo. Es la misma falla de Calefacción y Refrigeración.',
  bujia: 'El cable de la bujía del cilindro 3 está cortado: ese cilindro no explota. El motor tiembla, tiene menos fuerza en todas las vistas y la bencina que no se quema sale por el escape. Cada cable se mide: máximo 20 kΩ (manual).',
};
const vcol = V => (V < 11.6 ? '#d23a2e' : V < 12.3 ? '#e0a030' : V > 15.3 ? '#d23a2e' : V > 13.6 ? '#2e9461' : '#7a8599');
const amps = (a, d) => nf(Math.abs(a), d ?? (Math.abs(a) < 10 ? 1 : 0));
function syncElec() {
  const b = $('#tb-elec'); if (!b || !viewer) return;
  const on = viewer.engineOn, cr = !!viewer.cranking, S = viewer.elecState;
  b.setAttribute('aria-pressed', String(on || cr));
  b.innerHTML = (on ? IC.pause : IC.key) + `<span>${on ? 'Apagar' : cr ? 'Partida' : 'Encender'}</span>`;
  b.setAttribute('aria-label', on ? 'Apagar el motor: llave a LOCK' : 'Dar la partida');
  const seg = (sel, v) => { const el = $(sel); if (el) pressSeg(el, String(v)); };
  seg('#tb-key', S.key); seg('#tb-lights', S.lights); seg('#tb-eturn', S.turn); seg('#tb-wipe', S.wipers); seg('#tb-radio', S.radio.on ? 'on' : 'off');
  seg('#tb-efan', viewer.coolState.heat.fan); seg('#tb-efail', viewer.elecFail);
  const chk = (sel, v) => { const el = $(sel); if (el) el.checked = !!v; };
  chk('#tb-hazard', S.hazard); chk('#tb-ebrake', S.brake); chk('#tb-erev', S.reverse); chk('#tb-inner', S.inner);
  const rng = (sel, out, v, txt) => { const el = $(sel); if (el && document.activeElement !== el) { el.value = v; $(out).textContent = txt; } };
  rng('#tb-soc', '#tb-soc-v', Math.round(S.soc * 100), nf(Math.round(S.soc * 100)) + ' %');
  rng('#tb-vol', '#tb-vol-v', Math.round(S.radio.vol * 50), nf(Math.round(S.radio.vol * 50)));
  const cf = viewer.coolState.fail, n = $('#tb-efail-note');
  if (n) { const show = cf !== 'ok' && !SHARED_FAILS.has(cf); n.hidden = !show; n.textContent = show ? `Además sigue una falla del agua: ${CFAILS[cf].name} (se quita en Refrigeración).` : ''; }
}
function onElec(r) {
  if (!r || mode() !== 'ele') return;
  const c = r.crank;
  const key = [r.key, c ? Math.round(c.I / 5) : 0, r.run, Math.round(r.V * 10), Math.round(r.iAlt), Math.round(r.iLoad * 2), Math.round(r.iBat * 2), Math.round(r.soc * 100), r.lamps.charge, r.fail, r.engFail, r.radio.on, r.radio.sound, r.turnFast, r.flashing, r.wiper, Math.round(r.rpm / 50), r.lights, viewer.cranking ? 1 : 0].join('|');
  if (key !== ehKey) { ehKey = key; renderEhud(r); syncElec(); }
  updateEleSim(r);
}
function renderEhud(r) {
  const c = r.crank, chips = [], tags = [];
  chips.push(`<span class="bh"><small>Llave</small><b class="raw">${KEYNAME[r.key]}</b></span>`,
    `<span class="bh p" style="--c:${vcol(r.V)}"><small>Voltaje</small><b>${nf(r.V, 1)} V</b></span>`,
    c ? `<span class="bh p" style="--c:#d23a2e"><small>Motor de partida</small><b>${amps(c.I, 0)} A</b></span>` : `<span class="bh"><small>Alternador</small><b>${amps(r.iAlt)} A</b></span>`,
    `<span class="bh"><small>Consumo</small><b>${amps(r.iLoad)} A</b></span>`,
    `<span class="bh"><small>Batería</small><b>${Math.abs(r.iBat) < 0.05 ? '0 A' : (r.iBat > 0 ? '+' : '−') + amps(r.iBat) + ' A'}</b></span>`,
    `<span class="bh opt"><small>Carga</small><b>${nf(Math.round(r.soc * 100))} %</b></span>`);
  if (r.run) chips.push(`<span class="bh opt"><small>Motor</small><b>${nf(Math.round(r.rpm / 10) * 10)} rpm</b></span>`);
  let line;
  if (c) line = `<b>Partida:</b> el motor de partida pide ≈ ${amps(c.I, 0)} A y la batería baja a ${nf(c.vBat, 1)} V; el motor gira a ≈ ${nf(Math.round(c.n))} rpm. ${c.ok ? 'Alcanza: parte en un momento.' : 'Así ' + c.why + '.'}`;
  else if (!r.run && r.key === 'lock') line = 'Llave en LOCK: sólo tiene corriente lo permanente (faros, cola, bocina, balizas y la memoria de la radio). <b>Encender</b> da la partida.';
  else if (!r.run && r.key === 'acc') line = 'ACC: tienen corriente la radio y el encendedor; el encendido sigue cortado.';
  else if (!r.run) line = 'Contacto puesto con el motor detenido: luces de carga y de aceite encendidas, y la bobina, la bomba de bencina y los indicadores con corriente. Todo sale de la batería.';
  else if (r.iMax < 0.5) line = `En marcha, pero el alternador no carga: todo sale de la batería (${amps(r.iBat)} A).`;
  else if (r.iBat < -0.3) line = `En marcha a ${nf(Math.round(r.rpm / 10) * 10)} rpm: el alternador da todo lo que puede a esas vueltas (${amps(r.iAlt)} A) y no alcanza; la batería pone ${amps(r.iBat)} A.`;
  else line = `En marcha a ${nf(Math.round(r.rpm / 10) * 10)} rpm: el alternador entrega ${amps(r.iAlt)} A a ${nf(r.V, 1)} V, alimenta todo y ${r.iBat > 0.3 ? `carga la batería con ${amps(r.iBat)} A` : 'mantiene la batería'}.`;
  if (!c && r.iBat < -0.3 && r.hoursLeft != null) line += ` Así le quedan ≈ ${r.hoursLeft < 1 ? nf(Math.max(1, Math.round(r.hoursLeft * 60))) + ' min' : nf(r.hoursLeft, 1) + ' h'} antes de quedar sin fuerza para partir.`;
  const f = viewer.elecFail;
  if (f !== 'ok') tags.push(`<span class="bt f">${EFAILS[f].name}</span>`);
  if (r.run && r.lamps.charge) tags.push('<span class="bt w">Luz de carga encendida</span>');
  if (r.lamps.oil && r.run) tags.push('<span class="bt w">Luz de aceite encendida</span>');
  if (r.flashing && r.turnFast) tags.push('<span class="bt w">Intermitentes rápidos</span>');
  if (r.radio.mute) tags.push('<span class="bt w">La radio está encendida pero no suena</span>');
  if (r.V > 15.3) tags.push('<span class="bt w">Voltaje alto: la batería hierve</span>');
  if (r.soc < 0.45 && !c) tags.push('<span class="bt w">Batería baja: puede no partir</span>');
  if (r.misfire && r.run) tags.push('<span class="bt w">El cilindro 3 no explota</span>');
  if (r.lights !== 'off' && r.run && r.iBat < -0.3) tags.push('<span class="bt i">En ralentí las luces gastan batería</span>');
  ehud.innerHTML = `<div class="bh-row">${chips.join('')}</div><p class="bh-line">${line}</p>${tags.length ? `<div class="bh-tags">${tags.join('')}</div>` : ''}`;
  gauges(ehud);
}
function updateEleSim(r) {
  const box = $('#elesim'); if (!box || !r || !viewer) return;
  const c = r.crank || viewer.crankPreview();
  const key = [r.key, r.run, Math.round(r.V * 5), Math.round(r.iAlt / 2), Math.round(r.iLoad), Math.round(r.iBat), Math.round(r.soc * 50), r.fail, r.engFail, r.lights, r.radio.on, r.radio.sound, r.flashing, r.wiper, Math.round(r.rpm / 200), !!r.crank, Math.round(c.n / 10), c.ok, Math.round(r.adv.total)].join('|');
  if (key === esimKey) return; esimKey = key;
  const f = viewer.elecFail;
  const items = r.items.filter(i => i.I > 0.02).sort((a, b) => b.I - a.I);
  const fus = r.fuses.map(F => `<div><dt>${F.name} <span class="muted">${F.A} A · ${FEEDNAME[F.feed]}</span></dt><dd>${F.live ? (F.I > 0.02 ? amps(F.I) + ' A' : 'con corriente, sin consumo') : 'sin corriente'}</dd></div>`).join('');
  const cr = c.click ? 'Suena clic-clic: el interruptor magnético no alcanza a quedar cerrado (necesita ≈ 8 V) y el motor no gira.'
    : `El motor de partida pediría ≈ ${amps(c.I, 0)} A; la batería bajaría a ${nf(c.vBat, 1)} V y el motor giraría a ≈ ${nf(Math.round(c.n))} rpm${c.ok ? ', suficiente para partir (sobre ≈ 140 rpm y con chispa).' : `: ${c.why}.`}`;
  const alt = r.run ? `El alternador gira 1,6 veces lo que el motor: ${nf(Math.round(r.nAlt / 100) * 100)} rpm. A esas vueltas puede dar hasta ${amps(r.iMax, 0)} A${r.slip > 0.03 ? ` (la correa patina ${nf(Math.round(r.slip * 100))} %)` : ''}; el regulador lo frena para no pasar de ${nf(r.vSet, 1)} V.`
    : 'Con el motor detenido el alternador no gira: no carga y la luz de carga se enciende con el contacto.';
  const adv = r.run ? `Avance: ${nf(r.adv.base)}° de base + ${nf(r.adv.cent, 1)}° centrífugo + ${nf(r.adv.vac, 1)}° de vacío = ${nf(r.adv.total, 1)}° antes del PMS. La bobina alcanza ≈ ${nf(Math.round(r.kvAvail))} kV y la bujía necesita ≈ ${nf(Math.round(r.kvNeed))} kV para saltar.` : '';
  box.innerHTML = `<h4>En el modelo</h4>
    <p>${r.run ? 'Con el motor en marcha, el alternador alimenta todo lo encendido y lo que sobra carga la batería.' : 'Con el motor detenido, todo lo encendido sale de la batería.'} La corriente sale del positivo, pasa por un fusible y vuelve por la carrocería, que es la masa.</p>
    ${f !== 'ok' ? `<p><b>${EFAILS[f].name}.</b> ${EFAILTXT[f] || ''}</p>` : ''}
    <dl class="kv">
      <div><dt>Batería</dt><dd>${nf(r.V, 2)} V; carga ${nf(Math.round(r.soc * 100))} % de ${nf(Math.round(r.ah))} Ah${Math.abs(r.iBat) > 0.05 ? `; ${r.iBat > 0 ? 'recibe' : 'entrega'} ${amps(r.iBat)} A` : ''}</dd></div>
      <div><dt>Carga</dt><dd>${alt}</dd></div>
      <div><dt>Partida</dt><dd>${cr}</dd></div>
      ${adv ? `<div><dt>Encendido</dt><dd>${adv}</dd></div>` : ''}
      <div><dt>Radio Sony</dt><dd>${r.radio.on ? `encendida, ${amps(r.radio.I)} A${r.radio.sound ? '' : '; los parlantes no suenan'}` : r.acc ? 'apagada' : 'sin ACC: apagada, guarda la memoria por el cable amarillo'}</dd></div>
    </dl>
    ${items.length ? `<h4 class="subh">Lo que consume ahora</h4><dl class="kv">${items.map(i => `<div><dt>${i.name}</dt><dd>${amps(i.I)} A</dd></div>`).join('')}</dl>` : ''}
    <h4 class="subh">Fusibles</h4><dl class="kv">${fus}</dl>
    <p class="muted">Del manual: alternador y regulador, motor de partida, fusibles, ampolletas, limpiaparabrisas y punto de encendido. De Sony: la radio y su conector. Estimados: la batería por dentro, la curva del alternador entre los puntos del manual, el avance centrífugo y de vacío, el consumo de la radio y el recorrido de los cables.</p>`;
}
function wireElec() {
  const E = o => { const r = viewer.elec(o); onElec(r); engKey = ''; syncEngineUI(); return r; };
  $('#tb-elec').addEventListener('click', () => { if (viewer.engineOn) E({ key: 'lock' }); else if (!viewer.cranking) E({ crank: true }); });
  segGroup($('#tb-key'), v => E({ key: v }));
  $('#tb-eacc').addEventListener('input', e => { const v = +e.target.value; $('#tb-eacc-v').textContent = v + ' %'; E({ pedal: v / 100 }); });
  segGroup($('#tb-lights'), v => E({ lights: v }));
  segGroup($('#tb-eturn'), v => E({ turn: +v }));
  $('#tb-hazard').addEventListener('change', e => E({ hazard: e.target.checked }));
  segGroup($('#tb-radio'), v => E({ radio: { on: v === 'on' } }));
  $('#tb-vol').addEventListener('input', e => { const v = +e.target.value; $('#tb-vol-v').textContent = nf(v); E({ radio: { vol: v / 50 } }); });
  segGroup($('#tb-wipe'), v => E({ wipers: v }));
  segGroup($('#tb-efan'), v => { E({ fan: +v }); syncHeatControls(); });
  $('#tb-ebrake').addEventListener('change', e => E({ brake: e.target.checked }));
  $('#tb-erev').addEventListener('change', e => E({ reverse: e.target.checked }));
  $('#tb-inner').addEventListener('change', e => E({ inner: e.target.checked }));
  // bocina: suena mientras se mantiene apretada
  const horn = $('#tb-horn');
  const hornOn = e => { e.preventDefault(); horn.setAttribute('aria-pressed', 'true'); E({ horn: true }); };
  const hornOff = () => { horn.setAttribute('aria-pressed', 'false'); if (viewer.elecState.horn) E({ horn: false }); };
  horn.addEventListener('pointerdown', hornOn);
  for (const t of ['pointerup', 'pointerleave', 'pointercancel']) horn.addEventListener(t, hornOff);
  horn.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') hornOn(e); });
  horn.addEventListener('keyup', hornOff);
  $('#tb-lighter').addEventListener('click', () => { E({ lighter: true }); toast(viewer.elecState.key === 'lock' ? 'Sin ACC el encendedor no calienta.' : 'Encendedor apretado: pide ≈ 10 A hasta que calienta y salta solo.', 3200); });
  segGroup($('#tb-efail'), v => { E({ fail: v }); if (v !== 'ok' && isMobile()) toast(`${EFAILS[v].name}: la explicación está en el panel de Eléctrico.`, 4500); });
  $('#tb-soc').addEventListener('input', e => { const v = +e.target.value; $('#tb-soc-v').textContent = v + ' %'; E({ soc: v / 100 }); });
  $('#tb-eamb').addEventListener('input', e => { const v = +e.target.value; $('#tb-eamb-v').textContent = nf(v) + ' °C'; viewer.cool({ amb: v }); engKey = ''; syncEngineUI(); onElec(viewer.elec()); });
  segGroup($('#tb-eeng'), v => { engTemp(v); onElec(viewer.elec()); });
  $('#tb-eflow').addEventListener('change', e => E({ showI: e.target.checked }));
}

// ═══════════ Vista Suspensión: volante, camino, carga, curvas, neumáticos y fallas ═══════════
const R2D = 180 / Math.PI;
const swTxt = (sw, long) => (Math.abs(sw) < 2 ? 'Recto' : `${nf(Math.abs(sw))}° ${sw > 0 ? (long ? 'a la izquierda' : 'izq.') : (long ? 'a la derecha' : 'der.')}`);
const sliderOfSw = sw => Math.round(sw >= 0 ? -sw / STEER.swMax * 100 : sw / STEER.swMin * 100);
const swOfSlider = v => (v <= 0 ? -v / 100 * STEER.swMax : v / 100 * STEER.swMin);
const WHEELS = ['del. izq.', 'del. der.', 'tras. izq.', 'tras. der.'];
const kgcol = (kg, cap) => (kg > cap ? '#d23a2e' : kg > cap * 0.9 ? '#e0a030' : '#2e9461');
// lo que se ve en el indicador: el máximo de cada rueda en los últimos dos segundos (sobre la posición quieta con esta carga)
const susPeak = { t: 0, F: 0, R: 0, B: 0 };
function susLink() {
  if (!viewer) return undefined;
  return {
    read() { return { r: viewer.susResult }; },
    set(o) { const r = viewer.sus(o); if (mode() === 'sus') { onSus(r); syncSusControls(); } return r; },
  };
}
function syncSus() {
  const b = $('#tb-sus'); if (!b || !viewer) return;
  const on = !!viewer.susState.moving;
  b.setAttribute('aria-pressed', String(on));
  b.innerHTML = (on ? IC.pause : IC.play) + `<span>${on ? 'Detener' : 'Andar'}</span>`;
  b.setAttribute('aria-label', on ? 'Frenar hasta detenerse' : 'Andar a la velocidad elegida');
}
function syncSusControls() {
  if (!viewer || !$('#tb-steer')) return;
  const st = viewer.susState;
  const rng = (sel, out, v, txt) => { const el = $(sel); if (el && document.activeElement !== el) { el.value = v; $(out).textContent = txt; } };
  rng('#tb-steer', '#tb-steer-v', sliderOfSw(st.steer), swTxt(st.steer));
  rng('#tb-sspeed', '#tb-sspeed-v', st.target, nf(st.target) + ' km/h');
  rng('#tb-cargo', '#tb-cargo-v', LOAD.cargo, nf(LOAD.cargo) + ' kg');
  rng('#tb-psif', '#tb-psif-v', TIREP.f, nf(TIREP.f) + ' psi');
  rng('#tb-psir', '#tb-psir-v', TIREP.r, nf(TIREP.r) + ' psi');
  rng('#tb-toe', '#tb-toe-v', st.toe, (st.toe > 0 ? '' : st.toe < 0 ? '−' : '') + nf(Math.abs(st.toe)) + ' mm');
  pressSeg($('#tb-road'), st.road); pressSeg($('#tb-sfail'), st.fail);
  $('#tb-high').checked = LOAD.high; $('#tb-pass').checked = LOAD.pass;
  $('#tb-patch').checked = st.show.patch; $('#tb-spath').checked = st.show.path;
  syncSus();
}
function onSus(r) {
  if (!r || mode() !== 'sus') return;
  const now = performance.now(), c0 = r.c0 || [0, 0, 0, 0];
  if (now - susPeak.t > 2200) { susPeak.F = susPeak.R = susPeak.B = 0; susPeak.t = now; }
  susPeak.F = Math.max(susPeak.F, Math.abs(r.c[0] - c0[0]), Math.abs(r.c[1] - c0[1]));
  susPeak.R = Math.max(susPeak.R, Math.abs(r.c[2] - c0[2]), Math.abs(r.c[3] - c0[3]));
  susPeak.B = Math.max(susPeak.B, Math.abs(r.zDyn || 0));
  const key = [Math.round(r.sw / 3), r.moving, Math.round(r.v * 3.6), Math.round(r.ayF * 50), Math.round(r.ph * R2D * 5), r.kg.map(k => Math.round(k / 3)).join(','), r.bump.join(','), r.lifted.join(','), r.slide, r.fail, r.road,
    Math.round(susPeak.F * 500), Math.round(susPeak.R * 500), r.clunk > 0, r.psi.join(','), Math.round(r.u * 1000), r.toe, LOAD.cargo, LOAD.high, LOAD.pass].join('|');
  if (key !== shKey) { shKey = key; renderShud(r); syncSus(); }
  updateSusSim(r);
}
function renderShud(r) {
  const l = r.l, tg = r.tg, chips = [], tags = [], dL = Math.abs(l.dL * R2D), dR = Math.abs(l.dR * R2D), mp = r.mp;
  const moving = r.v > 0.3, turning = !tg.straight, kmh = r.v * 3.6;
  chips.push(`<span class="bh"><small>Volante</small><b>${swTxt(r.sw)}</b></span>`);
  chips.push(`<span class="bh"><small>Ruedas izq. / der.</small><b>${nf(dL, 1)} / ${nf(dR, 1)}°</b></span>`);
  chips.push(`<span class="bh${turning ? '' : ' opt'}"><small>Radio de giro</small><b>${turning ? nf(tg.R, 1) + ' m' : '—'}</b></span>`);
  chips.push(`<span class="bh v"><small>Velocidad</small><b>${moving ? nf(kmh) + ' km/h' : 'Detenido'}</b></span>`);
  if (moving && turning) chips.push(`<span class="bh"><small>Hacia afuera</small><b>${nf(Math.abs(r.ayF) / 9.81, 2)} g</b></span>`, `<span class="bh"><small>Inclinación</small><b>${nf(Math.abs(r.ph * R2D), 1)}°</b></span>`);
  else if (moving) chips.push(`<span class="bh"><small>Ruedas del. / tras.</small><b>±${nf(susPeak.F * 1000)} / ${nf(susPeak.R * 1000)} mm</b></span>`, `<span class="bh opt"><small>Carrocería</small><b>±${nf(susPeak.B * 1000)} mm</b></span>`);
  const kg = r.kg, cap = r.cap, overF = Math.max(kg[0], kg[1]) > Math.min(cap[0], cap[1]), overR = Math.max(kg[2], kg[3]) > Math.min(cap[2], cap[3]);   // en el teléfono, la carga sólo si pasa de lo que aguanta
  chips.push(`<span class="bh p${overF ? '' : ' opt'}" style="--c:${kgcol(Math.max(kg[0], kg[1]), Math.min(cap[0], cap[1]))}"><small>Carga adelante</small><b>${nf(kg[0])} / ${nf(kg[1])} kg</b></span>`);
  chips.push(`<span class="bh p${overR ? '' : ' opt'}" style="--c:${kgcol(Math.max(kg[2], kg[3]), Math.min(cap[2], cap[3]))}"><small>Carga atrás</small><b>${nf(kg[2])} / ${nf(kg[3])} kg</b></span>`);
  let line;
  if (moving && turning) line = `Curva de ${nf(tg.R, 1)} m a ${nf(kmh)} km/h: ${nf(Math.abs(r.ayF) / 9.81, 2)} g hacia afuera. La carrocería se inclina ${nf(Math.abs(r.ph * R2D), 1)}° y el peso pasa a las ruedas de ${r.ayF < 0 ? 'la derecha' : 'la izquierda'}.`;
  else if (moving) line = r.road === 'plano' ? `A ${nf(kmh)} km/h por un camino plano: las ruedas casi no se mueven.` : `A ${nf(kmh)} km/h ${r.road === 'lomo' ? 'sobre lomos de toro' : r.road === 'bache' ? 'con baches a la derecha' : 'por calamina'}: la rueda sube y baja para seguir el camino, el resorte se comprime y el amortiguador frena el rebote; la carrocería se mueve mucho menos.`;
  else if (Math.abs(r.sw) >= 2) line = `Volante ${swTxt(r.sw, true)}: la cremallera se corre ${nf(Math.abs(l.u * 1000))} mm, la palanca central gira ${nf(Math.abs(l.phi * R2D), 1)}° y las ruedas ${nf(dL, 1)}° y ${nf(dR, 1)}°: la de adentro gira más.`;
  else line = 'Detenido: <b>Manejo</b> gira el volante y elige el camino y la carga; <b>Andar</b> lo pone en movimiento.';
  if (r.fail !== 'ok') tags.push(`<span class="bt f">${SFAILS[r.fail].name}</span>`);
  if (r.bump[0] || r.bump[1]) tags.push('<span class="bt w">Adelante llegó al tope de goma</span>');
  if (r.bump[2] || r.bump[3]) tags.push('<span class="bt w">Atrás el puente toca los topes</span>');
  const lifted = r.lifted.map((v, i) => (v ? WHEELS[i] : null)).filter(Boolean);
  if (lifted.length) tags.push(`<span class="bt w">${lifted.length > 1 ? 'Se levantan las ruedas' : 'Se levanta la rueda'} ${lifted.join(' y ')}${lifted.length > 1 && r.lifted[0] === r.lifted[2] ? ': así se vuelca' : ''}</span>`);
  if (r.slide) tags.push('<span class="bt w">Patina: no alcanza el agarre y el furgón se abre</span>');
  const over = kg.map((k, i) => k > cap[i]).some(Boolean);
  if (over) tags.push(`<span class="bt w">Neumático sobre lo que aguanta a ${nf(Math.max(...r.psi.filter((p, i) => kg[i] > cap[i])))} psi</span>`);
  if (mp.used > VEH.payload) tags.push(`<span class="bt w">Sobre la carga útil: ${nf(mp.used)} de ${VEH.payload} kg</span>`);
  if (r.clunk > 0) tags.push('<span class="bt w">Golpe seco en la suspensión delantera</span>');
  if (r.fail === 'amort' && moving && susPeak.B > 0.012) tags.push('<span class="bt i">La carrocería sigue rebotando</span>');
  if (r.fail === 'terminal' && Math.abs(r.sw) > 2) tags.push('<span class="bt i">El volante gira y las ruedas todavía no: juego</span>');
  if (Math.abs(r.psi[0] - r.psi[1]) > 3 && moving) tags.push(`<span class="bt i">Tira hacia la ${r.psi[0] < r.psi[1] ? 'izquierda' : 'derecha'}</span>`);
  shud.innerHTML = `<div class="bh-row">${chips.join('')}</div><p class="bh-line">${line}</p>${tags.length ? `<div class="bh-tags">${tags.join('')}</div>` : ''}`;
  gauges(shud);
}
const SFAILTXT = {
  amort: 'Los amortiguadores perdieron aceite o tienen las válvulas gastadas: ya no frenan el resorte. Después de un lomo de toro la carrocería sube y baja varias veces, la rueda rebota en la calamina y pierde agarre. En el modelo amortiguan una cuarta parte. Este furgón tiene los cuatro nuevos.',
  terminal: 'Las rótulas de los terminales tienen juego: el volante gira unos grados antes de mover las ruedas, el furgón se va de un lado a otro en recta y la convergencia cambia sola, lo que gasta los neumáticos de adelante en serrucho. En este furgón ya están cambiados; el manual pide revisar la convergencia y el ángulo de giro después.',
  rotula: 'La rótula de la bandeja tiene juego: en cada bache la mangueta golpea contra la bandeja (un «toc» seco) y la rueda cambia un poco su caída. Es peligrosa si se suelta: la rueda se dobla hacia afuera.',
  estab: 'Los bujes de la barra estabilizadora están gastados: la barra se mueve suelta antes de torcerse. En curva el furgón se inclina más, y con una rueda en un hoyo se oye un golpeteo.',
  espiral: 'El espiral del lado derecho se cortó: esa esquina queda unos 3 cm más abajo, el furgón se inclina y el puntal llega antes al tope. Se cambia el espiral (y se recomienda el del otro lado).',
  resorte: 'Los paquetes de resortes perdieron su curva: atrás el furgón queda unos 3,5 cm más bajo y con poca carga ya se acerca a los topes; con carga los toca en cada lomo de toro.',
  neumatico: 'El neumático delantero derecho tiene 14 psi: aguanta menos peso, su huella se alarga y se apoya en los bordes, la dirección se pone más dura y el furgón tira hacia ese lado. Cuesta más rodar y se gasta por los bordes.',
};
const WEARTXT = { parejo: 'parejo en toda la banda', bordes: 'en los dos bordes (le falta presión para la carga)', centro: 'al centro (le sobra presión)', convergencia: 'en el borde de afuera, en serrucho (convergencia muy cerrada)', divergencia: 'en el borde de adentro, en serrucho (convergencia abierta)', afuera: 'en el borde de afuera (caída)', adentro: 'en el borde de adentro (caída)' };
function updateSusSim(r) {
  const box = $('#sussim'); if (!box || !r || !viewer) return;
  const key = [Math.round(r.sw / 10), Math.round(r.l.u * 1000), r.fail, r.road, r.moving, Math.round(r.v * 3.6 / 5), r.psi.join(','), r.toe, LOAD.cargo, LOAD.high, LOAD.pass, r.kg.map(k => Math.round(k / 10)).join(','), r.slide].join('|');
  if (key === ssimKey) return; ssimKey = key;
  const l = r.l, tg = r.tg, mp = r.mp, dL = Math.abs(l.dL * R2D), dR = Math.abs(l.dR * R2D);
  const fq = viewer.susFreq ? viewer.susFreq() : null, gap = viewer.susRearGap ? viewer.susRearGap() : null;
  const steer = Math.abs(r.sw) < 2 ? `Volante al centro. Al girarlo, el piñón corre la cremallera hacia un lado; la varilla empuja la palanca central, que gira en su perno, y su otro brazo mueve las dos barras que van detrás del eje. Cada barra gira su mangueta alrededor del eje que va de la rótula al apoyo de arriba del puntal. De tope a tope, el volante da ≈ ${nf(STEER.turns, 1)} vueltas (aprox.).`
    : `Volante ${swTxt(r.sw, true)}: la cremallera se corrió ${nf(Math.abs(l.u * 1000))} mm y la palanca central giró ${nf(Math.abs(l.phi * R2D), 1)}°. La rueda de adentro gira ${nf(Math.max(dL, dR), 1)}° y la de afuera ${nf(Math.min(dL, dR), 1)}°: como la de adentro va por una curva más cerrada, tiene que doblar más, y los brazos de las manguetas, inclinados hacia adentro, lo hacen solos. Las cuatro ruedas giran alrededor de un mismo punto sobre la línea del eje trasero; la delantera de afuera traza un círculo de ${nf(tg.R, 1)} m de radio.${Math.abs(r.sw) > STEER.swMax * 0.97 || Math.abs(r.sw) > -STEER.swMin * 0.97 ? ' A tope: 34° y 28°, y 4,1 m de radio, como dice el manual.' : ''}`;
  const tw = [0, 1, 2, 3].map(i => treadOf({ psi: r.psi[i], kg: r.kg[i], front: i < 2, toe: r.toe }));
  const sag = r.c0 || [0, 0, 0, 0];
  const capTxt = i => `${nf(r.kg[i])} kg; a ${nf(r.psi[i])} psi aguanta ${nf(r.cap[i])} kg${r.kg[i] > r.cap[i] ? ` <b class="bad">— le faltan ${nf(Math.ceil(TIRE.needPsi(r.kg[i])))} psi para esa carga</b>` : ''}`;
  const rr = (rrK(30) - 1) * 100;
  box.innerHTML = `<h4>En el modelo</h4>
    <p>${steer}</p>
    ${r.fail !== 'ok' ? `<p><b>${SFAILS[r.fail].name}.</b> ${SFAILTXT[r.fail]}</p>` : ''}
    <dl class="kv">
      <div><dt>Carga</dt><dd>${nf(mp.m)} kg en total: el furgón vacío con el conductor${LOAD.pass ? ', el acompañante' : ''}${LOAD.cargo ? ` y ${nf(LOAD.cargo)} kg atrás${LOAD.high ? ', apilados hasta el techo' : ''}` : ''}. Carga útil usada: ${nf(mp.used)} de ${VEH.payload} kg (con el conductor). Adelante va el ${nf(mp.front * 100)} %.</dd></div>
      <div><dt>Cuánto baja</dt><dd>Con esta carga, adelante ${nf(Math.max(0, (sag[0] + sag[1]) / 2 * 1000))} mm y atrás ${nf(Math.max(0, (sag[2] + sag[3]) / 2 * 1000))} mm${gap != null ? `; atrás quedan ${nf(Math.max(0, gap * 1000))} mm hasta los topes de goma` : ''}.</dd></div>
      ${fq ? `<div><dt>Rebote</dt><dd>Adelante ${nf(fq.f, 1)} y atrás ${nf(fq.r, 1)} veces por segundo: ${fq.help ? 'con esta carga ya trabaja la hoja gruesa de abajo, y el paquete se pone más duro' : 'con más carga el resorte trasero rebota más lento, hasta que entra a trabajar la hoja gruesa de abajo'}. Los amortiguadores frenan cada rebote${r.fail === 'amort' ? ', aunque ahora casi no lo hacen' : ' y en dos o tres vueltas la carrocería queda quieta'}.</dd></div>` : ''}
      <div><dt>Neumático del. izq.</dt><dd>${capTxt(0)}</dd></div><div><dt>Del. der.</dt><dd>${capTxt(1)}</dd></div>
      <div><dt>Tras. izq.</dt><dd>${capTxt(2)}</dd></div><div><dt>Tras. der.</dt><dd>${capTxt(3)}</dd></div>
      <div><dt>Huella</dt><dd>Adelante ≈ ${nf(tw[0].area * 1e4)} cm², atrás ≈ ${nf(tw[2].area * 1e4)} cm²: la presión del aire sostiene el peso, así que con menos presión o más carga la huella crece. Desgaste adelante: ${WEARTXT[tw[0].kind]}; atrás: ${WEARTXT[tw[2].kind]}.</dd></div>
      <div><dt>Al rodar</dt><dd>${Math.abs(rr) < 1 ? 'La misma resistencia que con 26 psi.' : `${rr > 0 ? 'Cuesta un' : 'Cuesta un'} ${nf(Math.abs(rr))} % ${rr > 0 ? 'más' : 'menos'} rodar que con 26 psi (Transmisión usa lo mismo).`}</dd></div>
      <div><dt>Convergencia</dt><dd>${nf(r.toe, 1)} mm (manual: 2–5 mm). Es lo único de la alineación que se ajusta, girando las barras; caída (1°) y avance (5°) vienen dados por las piezas.</dd></div>
    </dl>
    <p class="muted">En este furgón los cuatro amortiguadores, los terminales de la dirección y los bujes son nuevos (dato del dueño). Del manual: los ángulos y el radio de giro, la alineación, los aprietes y, medidos en sus dibujos, la forma de las suspensiones, las palancas de la dirección y la luz a los topes. Calculada con las medidas de los resortes, su rigidez (± 25 %). De la tabla de carga, lo que aguanta cada neumático. Estimados: las vueltas del volante, la rigidez de los neumáticos y de la barra, la amortiguación y las masas. Los movimientos son los reales; la carga en curva incluye lo que pasa por los centros de balanceo.</p>`;
}
const SUSDEMO = {
  lomo: { road: 'lomo', target: 20, steer: 0 }, bache: { road: 'bache', target: 30, steer: 0 }, calamina: { road: 'calamina', target: 40, steer: 0 },
  rotonda: { road: 'plano', target: 25, steer: 190 }, esquina: { road: 'plano', target: 10, steer: STEER.swMax },
};
function wireSus() {
  const S = o => { const r = viewer.sus(o); onSus(r); syncSusControls(); engKey = ''; syncEngineUI(); return r; };
  $('#tb-sus').addEventListener('click', () => { const was = viewer.susState.moving; const r = S({ moving: !was }); if (!was && !r.moving) toast('No partió el motor: revisar la batería en Eléctrico.', 4500); });
  $('#tb-steer').addEventListener('input', e => { const sw = swOfSlider(+e.target.value); $('#tb-steer-v').textContent = swTxt(sw); const r = viewer.sus({ steer: sw }); onSus(r); });
  segGroup($('#tb-road'), v => S({ road: v }));
  $('#tb-sspeed').addEventListener('input', e => { const v = +e.target.value; $('#tb-sspeed-v').textContent = nf(v) + ' km/h'; viewer.sus({ target: v }); });
  $('#tb-cargo').addEventListener('input', e => { const v = +e.target.value; $('#tb-cargo-v').textContent = nf(v) + ' kg'; onSus(viewer.sus({ load: { cargo: v } })); });
  $('#tb-high').addEventListener('change', e => S({ load: { high: e.target.checked } }));
  $('#tb-pass').addEventListener('change', e => S({ load: { pass: e.target.checked } }));
  segGroup($('#tb-sdemo'), v => { closePop(); pressSeg($('#tb-sdemo'), ''); const r = S({ ...SUSDEMO[v], moving: true }); if (r.moving && isMobile()) toast('Detener frena; el resto se cambia en Manejo.', 3500); });
  segGroup($('#tb-sfail'), v => { S({ fail: v }); if (v !== 'ok' && isMobile()) toast(`${SFAILS[v].name}: la explicación está en el panel de Suspensión.`, 4500); });
  $('#tb-psif').addEventListener('input', e => { const v = +e.target.value; $('#tb-psif-v').textContent = nf(v) + ' psi'; onSus(viewer.sus({ psi: { f: v } })); });
  $('#tb-psir').addEventListener('input', e => { const v = +e.target.value; $('#tb-psir-v').textContent = nf(v) + ' psi'; onSus(viewer.sus({ psi: { r: v } })); });
  $('#tb-toe').addEventListener('input', e => { const v = +e.target.value; $('#tb-toe-v').textContent = (v < 0 ? '−' : '') + nf(Math.abs(v)) + ' mm'; onSus(viewer.sus({ toe: v })); });
  $('#tb-patch').addEventListener('change', e => S({ show: { patch: e.target.checked } }));
  $('#tb-spath').addEventListener('change', e => S({ show: { path: e.target.checked } }));
}

// ═══════════ Acerca de ═══════════
const about = $('#about');
$('#helpbtn').addEventListener('click', () => { if (about.showModal) about.showModal(); else about.setAttribute('open', ''); });
about.addEventListener('click', e => { if (e.target === about || e.target.closest('[data-close-about]')) about.close(); });

// ═══════════ Animación de los esquemas ═══════════
let last = performance.now(), acc = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (activeDiag && !vDetail.hidden && !document.hidden) {
    const r = activeDiag.wrap.getBoundingClientRect(), pr = pview.getBoundingClientRect();
    if (r.bottom > pr.top && r.top < pr.bottom && r.height) {
      if (reduced) { acc += dt; if (acc > 0.25) { activeDiag.api.tick(acc); acc = 0; } }
      else activeDiag.api.tick(dt);
    }
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

render();
if (viewer) { wireBrakes(); wireHeater(); wireFuel(); wireDrive(); wireCool(); wireElec(); wireSus(); }
window.__app = { showTab, openPart, openSys, setSheet, back, get state() { return { tab, stack: stack.map(e => e.t + ':' + e.id), sheet, focus: focusSys }; } };
