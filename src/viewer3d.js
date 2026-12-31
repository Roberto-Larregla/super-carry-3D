// Visor 3D: un solo modelo. El motor F10A completo va dentro del furgón; la vista "Motor" lo enfoca en su lugar.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PARTS, SYS, QLEV, MIRA, homeOf, qual3d } from './data.js';
import { TILT } from './geom.js';
import { buildVan } from './van3d.js';
import { smooth } from './frame3d.js';
import { solve as brakeSolve, FORCE_NORMAL } from './brakesim.js';
import { MOTOR } from './motor.js';
import { EFAILS, SHARED_FAILS, KEYS } from './elecsim.js';
import { DK, gearRatio, FINALR } from './drivesim.js';

const KINDS = {
  iron:   { c: '#61676c', m: 0.55, r: 0.5 },
  alu:    { c: '#adb3b7', m: 0.65, r: 0.35 },
  steel:  { c: '#454b50', m: 0.6, r: 0.45 },
  dark:   { c: '#272b2e', m: 0.3, r: 0.6 },
  rubber: { c: '#17191b', m: 0.0, r: 0.92 },
  chrome: { c: '#d8dce0', m: 1.0, r: 0.2 },
  copper: { c: '#b47a4c', m: 0.55, r: 0.45 },
  plastic:{ c: '#2e3337', m: 0.0, r: 0.7 },
  white:  { c: '#e9ecea', m: 0.05, r: 0.5 },
  ivory:  { c: '#dcd6c3', m: 0.0, r: 0.55 },
  fabric: { c: '#3d4348', m: 0.0, r: 0.95 },
  hose:   { c: '#1f2224', m: 0.0, r: 0.8 },
  amber:  { c: '#ffb04a', m: 0.1, r: 0.4, e: '#ff9a1a', ei: 0.35 },
  red:    { c: '#d83b3b', m: 0.1, r: 0.4, e: '#ff2a2a', ei: 0.25 },
  lamp:   { c: '#f2efe4', m: 0.1, r: 0.2, e: '#fff1cf', ei: 0.45 },
  ceramic:{ c: '#e7e2d6', m: 0.0, r: 0.6 },
  water:  { c: '#2f93b5', m: 0.0, r: 0.2, e: '#14506a', ei: 0.45 },
  oil:    { c: '#d9a066', m: 0.0, r: 0.3, e: '#5a3410', ei: 0.35 },
  blue:   { c: '#2d5f9e', m: 0.45, r: 0.35 },
  brass:  { c: '#b8953a', m: 0.85, r: 0.35 },
  lead:   { c: '#2a2020', m: 0.0, r: 0.6 },
  sensor: { c: '#c02f9a', m: 0.0, r: 0.5, e: '#c02f9a', ei: 0.55 },
  // carrocería e interior
  paint:  { c: '#dfe2de', m: 0.02, r: 0.42, cc: 0.7, ccr: 0.12 },
  trim:   { c: '#1b1e20', m: 0.05, r: 0.62 },
  glass:  { c: '#6f8e99', m: 0.35, r: 0.04 },
  tint:   { c: '#1a2125', m: 0.4, r: 0.06 },
  rim:    { c: '#25292c', m: 0.7, r: 0.32 },
  floorp: { c: '#e3e5e1', m: 0.05, r: 0.55 },
  felt:   { c: '#3c4f66', m: 0.0, r: 0.95 },
  seat:   { c: '#26292c', m: 0.0, r: 0.9 },
  tire:   { c: '#141618', m: 0.0, r: 0.88 },
  shade:  { c: '#cdd2cf', m: 0.12, r: 0.4 },
  lens:   { c: '#dfe9ee', m: 0.2, r: 0.03 },
  machined: { c: '#cfd4d8', m: 0.85, r: 0.24 },
  bar:    { c: '#b4babf', m: 0.75, r: 0.32 },
  mat:    { c: '#1d2022', m: 0.0, r: 0.92 },
  dash:   { c: '#43474a', m: 0.0, r: 0.82 },
  bezel:  { c: '#181a1c', m: 0.05, r: 0.62 },
  wheel:  { c: '#26292b', m: 0.0, r: 0.58 },
  needle: { c: '#ff6a2c', m: 0.0, r: 0.5, e: '#ff5a1c', ei: 0.55 },
  lining: { c: '#a2a49f', m: 0.0, r: 0.95, e: '#8f918c', ei: 0.2 },
  lining2:{ c: '#a9aba2', m: 0.05, r: 0.6, e: '#8f9186', ei: 0.16 },
  vinyl:  { c: '#73787b', m: 0.0, r: 0.72 },
  handle: { c: '#474c4f', m: 0.0, r: 0.6 },
  seam:   { c: '#141617', m: 0.0, r: 0.9 },
  mirror: { c: '#c2cdd3', m: 0.35, r: 0.12 },
  zinc:   { c: '#b3a678', m: 0.7, r: 0.38 },
  lata:   { c: '#8f9599', m: 0.55, r: 0.52 },
  tapaN:  { c: '#202325', m: 0.25, r: 0.42 },
  tapaC:  { c: '#c6cac9', m: 0.05, r: 0.45 },
  belt:   { c: '#1a1c1e', m: 0.0, r: 0.8 },
  // frenos
  pad:    { c: '#3b302a', m: 0.05, r: 0.85 },
  fluid:  { c: '#d9ad55', m: 0.0, r: 0.25, e: '#7a5212', ei: 0.3 },
  resv:   { c: '#f1ece0', m: 0.0, r: 0.3 },
  hose2:  { c: '#5a524b', m: 0.0, r: 0.75 },
  brushed:{ c: '#cfd3d6', m: 0.3, r: 0.4 },
  // calefacción
  beige:  { c: '#cbbf9f', m: 0.0, r: 0.85 },
  lamin:  { c: '#7a6557', m: 0.15, r: 0.78 },                    // láminas del estator del alternador
  cafe:   { c: '#66493f', m: 0.0, r: 0.72 },                   // manguera de aire del cánister, ya café por los años
  conduit: { c: '#5b5751', m: 0.0, r: 0.7 }, tape: { c: '#17181a', m: 0.0, r: 0.34 },    // tubo corrugado y huincha de los mazos
  funda:  { c: '#958553', m: 0.0, r: 0.6 },                    // forro de las mangueras de bencina
  gomaP:  { c: '#8b8174', m: 0.0, r: 0.93 },                    // goma del apoyo del puntal, con su polvo
  platoZ: { c: '#8fa4b0', m: 0.62, r: 0.34 },                   // su plato zincado
  foam:   { c: '#bba47a', m: 0.0, r: 0.98 },
  foamD:  { c: '#3e4144', m: 0.0, r: 0.98 },
  plated: { c: '#c6c9c4', m: 0.35, r: 0.36 },
  abs:    { c: '#303438', m: 0.0, r: 0.52 },
  // transmisión
  cast:   { c: '#979da2', m: 0.2, r: 0.62 },
  spring: { c: '#3d4856', m: 0.35, r: 0.5 },
  forro:  { c: '#80614b', m: 0.0, r: 0.92 },                    // forro del disco de embrague
  // refrigeración
  coolant: { c: '#3fb04a', m: 0.0, r: 0.2, e: '#145c1c', ei: 0.42 },
  fin:    { c: '#33373a', m: 0.45, r: 0.5 },
  label:  { c: '#e6c229', m: 0.0, r: 0.6 },
  flame:  { c: '#4f86ff', m: 0.0, r: 0.4, e: '#2a63ff', ei: 1.1 },
  glassc: { c: '#dfeaee', m: 0.1, r: 0.05 },
  // eléctrico
  fusebox:{ c: '#6b4034', m: 0.0, r: 0.6 },
  fuseO:  { c: '#d98a2b', m: 0.0, r: 0.35, sr: true },          // sr: al elegir la pieza guarda su color, sin realce
  fuseY:  { c: '#e6cf3c', m: 0.0, r: 0.35, sr: true },
  plugG:  { c: '#3f9a48', m: 0.0, r: 0.5 },
  fuseR:  { c: '#d8483a', m: 0.0, r: 0.35, sr: true },
  fuseB:  { c: '#3b6fd4', m: 0.0, r: 0.35, sr: true },
  cone:   { c: '#1e2124', m: 0.0, r: 0.85 },
  wire:   { c: '#3a3f44', m: 0.1, r: 0.6 },
  wireR:  { c: '#9c3a33', m: 0.1, r: 0.55 },
};
const NOTINT = new Set(['water', 'oil', 'sensor', 'fluid', 'brushed', 'coolant', 'flame', 'label']);
const BODYKINDS = new Set(['paint', 'trim', 'glass', 'tint', 'rim', 'floorp', 'felt', 'seat', 'tire', 'shade', 'lens', 'machined', 'bar', 'mat', 'dash', 'bezel', 'wheel', 'lining', 'lining2', 'vinyl', 'handle', 'seam', 'mirror', 'belt']);

export function createViewer(host, { labelLayer, onSelect, onTick, onBrake, onHeat, onFuel, onDrive, onCool, onElec, onSus, onEngine }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.localClippingEnabled = true;
  renderer.domElement.className = 'gl';
  host.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  // escenario: fondo degradado, niebla y piso; los colores salen de la paleta (setStage)
  const bgCanvas = document.createElement('canvas'); bgCanvas.width = 4; bgCanvas.height = 256;
  const bgTex = new THREE.CanvasTexture(bgCanvas); bgTex.colorSpace = THREE.SRGBColorSpace; scene.background = bgTex;
  scene.fog = new THREE.Fog('#2a3550', 11, 24);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.02, 60);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.09;
  controls.minDistance = 0.6; controls.maxDistance = 12;
  controls.rotateSpeed = 0.8; controls.zoomSpeed = 0.9; controls.panSpeed = 0.8;
  controls.screenSpacePanning = true;

  // luz de ambiente por imagen (reflejos en pintura, vidrios y cromados) + luces direccionales suaves
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); }
  scene.add(new THREE.HemisphereLight('#d6ecff', '#1c1712', 0.42));
  const key = new THREE.DirectionalLight('#fff8ee', 2.6); key.position.set(3, 5.5, -4); scene.add(key);
  const rim = new THREE.DirectionalLight('#c3d3ff', 0.7); rim.position.set(-4, 2.5, 3.5); scene.add(rim);
  const fill = new THREE.DirectionalLight('#eef4ff', 0.75); fill.position.set(2.5, 1.5, 4); scene.add(fill);
  const under = new THREE.DirectionalLight('#f3e4d0', 0.4); under.position.set(0.5, -3, -1); scene.add(under);

  // piso
  const floorShadows = [];
  const shadowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,0.62)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  let grid = null;
  {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.set(-0.85, 0.003, 0); sh.userData.shadow = 1; scene.add(sh); floorShadows.push(sh); }

  // ——— geometría ———
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const rbox = (w, h, d, r = 0.012) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
  const cylX = (r, len, seg = 24, r2) => { const g = new THREE.CylinderGeometry(r2 ?? r, r, len, seg); g.rotateZ(-Math.PI / 2); return g; };
  const cylY = (r, len, seg = 24, r2) => new THREE.CylinderGeometry(r2 ?? r, r, len, seg);
  const cylZ = (r, len, seg = 24) => { const g = new THREE.CylinderGeometry(r, r, len, seg); g.rotateX(Math.PI / 2); return g; };
  const tube = (pts, r, closed = false, seg, rad = r < 0.0035 ? 8 : r < 0.0065 ? 10 : r < 0.0105 ? 14 : r < 0.0160 ? 18 : 28) =>      // más caras mientras más grueso
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => Array.isArray(p) ? V(...p) : p), closed, 'catmullrom', 0.35), seg || Math.max(16, pts.length * 14), r, rad, closed);
  function helix(r, h, turns, wire) {
    class H extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const a = t * turns * Math.PI * 2; return o.set(Math.cos(a) * r, t * h - h / 2, Math.sin(a) * r); } }
    return new THREE.TubeGeometry(new H(), Math.ceil(turns * 28), wire, 6, false);
  }

  const sysColor = id => new THREE.Color(SYS[PARTS[id]?.sys]?.color || '#ffffff');
  const GHOST = new THREE.Color('#b8c2d6');
  // escenario azul marino, como el forro de la zona de carga; las piezas en transparencia quedan como siluetas claras
  function setStage({ bg = ['#323e5b', '#2a3550', '#222c43'], grid: gc = ['#4a5778', '#3c4866'], gridOp = 0.7, ghost = '#b8c2d6' } = {}) {
    const x = bgCanvas.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
    bg.forEach((c, i) => g.addColorStop([0, 0.55, 1][i] ?? 1, c));
    x.fillStyle = g; x.fillRect(0, 0, 4, 256); bgTex.needsUpdate = true;
    scene.fog.color.set(bg[1] || bg[0]);
    if (grid) { scene.remove(grid); grid.geometry.dispose(); grid.material.dispose(); }
    grid = new THREE.GridHelper(12, 48, gc[0], gc[1]); grid.material.transparent = true; grid.material.opacity = gridOp; grid.position.set(-0.9, 0, 0); scene.add(grid);
    GHOST.set(ghost);
  }
  setStage();
  const qcache = {}; const qcol = id => (qcache[id] ||= new THREE.Color(QLEV[qual3d(id)].color));
  function makeMat(part, kind, o = {}) {
    const k = KINDS[kind] || KINDS.steel;
    const Mat = k.cc ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;   // pintura con barniz: los reflejos muestran las curvas
    const mat = new Mat({ color: k.c, metalness: k.m, roughness: k.r, side: o.double ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: k.cc ? 0.95 : BODYKINDS.has(kind) ? 0.75 : 0.45 });
    if (k.cc) {
      mat.clearcoat = k.cc; mat.clearcoatRoughness = k.ccr; mat.envMapIntensity = 0.62;
      // sombreado de contacto: la parte baja de la carrocería recibe menos cielo (como en las fotos)
      mat.onBeforeCompile = sh => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <project_vertex>', '#include <project_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(0.72, 1.0, smoothstep(0.32, 1.3, vWY));');
      };
      mat.customProgramCacheKey = () => 'paint-ao';
    }
    if (o.solid) {                                                       // pieza maciza: al cortarla, lo que asoma por dentro se pinta parejo, como la cara del corte
      mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'if (!gl_FrontFacing) outgoingLight = mix(diffuseColor.rgb, vec3(0.50, 0.47, 0.42), 0.45) * 0.8;\n#include <opaque_fragment>'); };
      mat.customProgramCacheKey = () => 'solid';
    }
    if (k.e) { mat.emissive = new THREE.Color(k.e); mat.emissiveIntensity = k.ei; }
    const real = new THREE.Color(k.c), sc = sysColor(part);
    const mixAmt = NOTINT.has(kind) || BODYKINDS.has(kind) ? 0 : ['rubber', 'hose', 'lead'].includes(kind) ? 0.28 : ['dark', 'plastic'].includes(kind) ? 0.5 : 0.72;
    mat.userData = { real, sys: real.clone().lerp(sc, mixAmt), sc, kEm: k.e ? new THREE.Color(k.e) : null, kEi: k.ei || 0, casing: !!o.casing, keep: !!o.keep, sr: !!k.sr, op: o.op ?? 1, opIn: o.opIn || null, side: o.side || null, wire: !!o.wire, cut: o.cut || null, solid: !!o.solid, press: o.press || null };
    if (o.op != null && o.op < 1) { mat.transparent = true; mat.opacity = o.op; mat.depthWrite = false; }
    return mat;
  }

  // ——— un solo mundo ———
  const W = { root: new THREE.Group(), meshes: [], explodables: [], anchors: {}, partBoxes: {}, allBox: new THREE.Box3(), engBox: new THREE.Box3(), brkBox: new THREE.Box3(), calBox: new THREE.Box3(), aliBox: new THREE.Box3(), traBox: new THREE.Box3(), refBox: new THREE.Box3(), eleBox: new THREE.Box3(), susBox: new THREE.Box3(), anim: null };
  scene.add(W.root);
  const engParts = new Set(), brkParts = new Set(), calParts = new Set(), aliParts = new Set(['carburador', 'filtro_aire', 'mult_adm']),   // la vista Alimentación también muestra estas piezas del motor
    traParts = new Set(['volante']),                                                                                              // y la de Transmisión, el volante donde apoya el embrague
    refParts = new Set(['bomba_agua', 'ventilador', 'camisas', 'correa_acc', 's_temp', 'calef_mangueras', 'calef_radiador', 'calef_llave', 'olla']),   // y la de Refrigeración, la bomba, el ventilador, las camisas y la calefacción
    eleParts = new Set(['bateria', 'alternador', 'partida', 'bobina', 'distribuidor', 'bujias', 'caja_dist', 'luces', 'tablero', 'correa_acc', 'volante', 's_aceite', 's_temp', 's_senal',   // y la de Eléctrico, todo lo que usa corriente
      's_bencina', 's_freno', 's_retro', 'calef_ventilador', 'calef_resistencia', 'bomba_comb', 'carb_solenoide', 'deposito_limpia', 'limpiaparabrisas']),
    susParts = new Set(['ruedas', 'frenos_del', 'frenos_tras', 'diferencial', 'palieres', 'cardan']);   // y la de Suspensión, las ruedas con sus frenos y el puente
  let level = 'van';                         // 'eng' mientras se construye el motor, 'brk' los frenos
  function reg(obj, part, ex) {
    obj.userData.part = part; obj.userData.base = obj.position.clone();
    obj.userData.ex = ex ? V(...ex) : V(0, 0, 0); obj.userData.lvl = level;
    W.explodables.push(obj); return obj;
  }
  function add(part, geo, kind, o = {}) {
    if (geo.type === 'ExtrudeGeometry' && !geo.userData.smooth) geo = smooth(geo, 0.55);      // el canto de lo extruido, sin facetas
    const m = new THREE.Mesh(geo, makeMat(part, kind, o));
    if (o.p) m.position.set(...o.p);
    if (o.r) m.rotation.set(...o.r);
    if (o.s) m.scale.set(...o.s);
    m.userData.part = part; m.userData.pick = o.pick !== false; m.userData.noAnchor = !!o.wire || !!o.noAnchor;
    if (o.body) m.userData.body = o.body;        // pieza de carrocería: paint, trim, glass, tint, lamp, rack, int
    for (const lv of level.split('+')) {          // una pieza puede pertenecer a dos vistas (el carburador: motor y alimentación)
      if (lv === 'eng') { m.userData.eng = true; engParts.add(part); }
      if (lv === 'brk') { m.userData.brk = true; brkParts.add(part); }
      if (lv === 'cal') { m.userData.cal = true; calParts.add(part); }
      if (lv === 'ali') { m.userData.ali = true; aliParts.add(part); }
      if (lv === 'tra') { m.userData.tra = true; traParts.add(part); }
      if (lv === 'ref') { m.userData.ref = true; refParts.add(part); }
      if (lv === 'ele') { m.userData.ele = true; eleParts.add(part); }
      if (lv === 'sus') { m.userData.sus = true; susParts.add(part); }
    }
    (o.parent || W.root).add(m);
    if (o.ex !== null && o.ex !== undefined) reg(m, part, o.ex);
    W.meshes.push(m);
    return m;
  }
  function group(part, parent, p = [0, 0, 0], ex) { const g = new THREE.Group(); g.position.set(...p); (parent || W.root).add(g); reg(g, part, ex || [0, 0, 0]); return g; }
  function regMesh(mesh, part, parent) { mesh.userData.part = part; mesh.userData.pick = true; mesh.frustumCulled = false; if (level === 'eng') { mesh.userData.eng = true; engParts.add(part); } (parent || W.root).add(mesh); W.meshes.push(mesh); return mesh; }

  const clip = { casing: new THREE.Plane(V(0, 1, 0), 1e4), all: new THREE.Plane(V(0, 1, 0), 1e4) };
  const ctx = { V, rbox, cylX, cylY, cylZ, tube, helix, add, group, reg, regMesh, makeMat, lite: false, mode: 'van', exk: 1, world: W,
    setLevel: l => { level = l; }, clipAll: m => { m.clippingPlanes = [clip.all]; } };
  const VAN = buildVan(ctx); W.anim = VAN;
  VAN.ground && VAN.ground.traverse(o => { if (o.userData.shadow && o !== VAN.ground) floorShadows.push(o); });
  // al separar el conjunto, toda malla acompaña a su pieza: la que no trae su propio desplazamiento (lo que se mueve, o va adentro de otra) toma el de las demás
  { const q = new THREE.Quaternion(), own = o => { for (; o && o !== W.root; o = o.parent) if (o.userData.ex) return o; return null; }, main = new Map(); W.root.updateMatrixWorld(true);
    for (const m of W.meshes) { const o = own(m); if (!o || m.userData.eng) continue;
      const e = o.userData.ex.clone().applyQuaternion(o.parent.getWorldQuaternion(q)), k = e.toArray().map(v => v.toFixed(3)).join(), t = main.get(m.userData.part) || main.set(m.userData.part, new Map()).get(m.userData.part);
      if (!t.has(k)) t.set(k, { e, n: 0, lvl: o.userData.lvl }); t.get(k).n++; }
    for (const m of W.meshes) { const t = main.get(m.userData.part); if (!t || m.userData.eng || m.material.userData.wire || own(m)) continue;
      const b = [...t.values()].sort((x, y) => y.n - x.n)[0], e = b.e.clone().applyQuaternion(m.parent.getWorldQuaternion(q).invert()).toArray().map(v => Math.round(v * 1e5) / 1e5);
      if (b.e.lengthSq() > 1e-8) { reg(m, m.userData.part, e); m.userData.lvl = b.lvl; } } }
  mergeStatic();
  // el filtro de aceite queda entero en los dos cortes: el transversal pasa justo por su orilla
  for (const m of W.meshes) if (m.userData.eng) m.material.clippingPlanes = m.userData.part === 'filtro_aceite' ? [] : [m.material.userData.casing ? clip.casing : clip.all];
  const BR = VAN.brakes, HT = VAN.heater, FU = VAN.fuel, DR = VAN.drive, CO = VAN.cool, ELC = VAN.elec, SUSV = VAN.sus, PLANES = { ...BR.planes, ...HT.planes, ...FU.planes, ...DR.planes, ...CO.planes, ...ELC.planes };
  const SUBS = { brk: BR, cal: HT, ali: FU, tra: DR, ref: CO, ele: ELC, sus: SUSV };
  // ═══ un solo motor: encendido, agua, temperatura de afuera y fallas de la refrigeración y la calefacción, para todas las vistas ═══
  // La simulación de refrigeración (CO) es el estado del motor; corre siempre: en Refrigeración con su tiempo acelerado,
  // en las demás vistas a tiempo real, con las rpm y la carga que diga la vista activa.
  FU.link(() => ({ st: CO.state, r: CO.result }));
  CO.state.ign = false;                       // la llave parte en LOCK: sin contacto, la aguja de temperatura descansa bajo la C
  // Encender: la batería tiene que poder mover el motor de partida (vista Eléctrico); si no, no parte y se avisa por qué.
  // Apagar deja la llave en LOCK, salvo que la vista Eléctrico pida otra posición (ACC u ON con el motor detenido)
  function setEngine(on, from, key) {
    on = !!on; const changed = on !== state.engineOn;
    if (on && !state.engineOn && from !== 'ele') {
      const chk = ELC.startCheck(elecInputs());
      if (!chk.ok) { if (state.mode === 'tra') DR.set({ on: false }); onEngine && onEngine(false, from, chk.why); requestRender(); return false; }
    }
    state.engineOn = on; state.running = on; DR.rest(on);
    ELC.st.key = on ? 'on' : key || 'lock'; ELC.st.crank = null;
    if (state.mode === 'tra' && from !== 'tra') DR.set({ on });
    FU.set({ on }); CO.state.ign = ELC.st.key === 'on' || ELC.st.key === 'start'; CO.set({ on }); HT.recompute();
    elecNow(); last = performance.now(); requestRender();
    if (changed && onEngine) onEngine(on, from);
    return true;
  }
  // lo que la simulación eléctrica necesita de las demás: rpm, carga, agua, ventilador, freno, retroceso, bencina, aguja
  function elecInputs() {
    const cr = CO.result, op = state.mode === 'ref' ? (state.engineOn && cr && cr.on ? { rpm: cr.rpm, load: cr.load, kmh: cr.kmh } : { rpm: 0, load: 0, kmh: 0 }) : opNow(), fr = FU.result;
    const brake = (state.mode === 'brk' && (BR.state.on || !!BR.state.seq)) || (state.mode === 'tra' && !!DR.state.sim.brake) || ELC.st.brake;
    return { run: state.engineOn && op.rpm > 0, rpm: op.rpm, load: op.load, kmh: op.kmh || 0, pedal: FU.state.pedal, vac: fr ? fr.vac || 0 : 0,
      Te: CO.state.Te, fan: CO.state.heat.fan, engFail: CO.state.fail, brake, reverse: state.mode === 'tra' && DR.state.sim.gear === 'R',
      handbrake: BR.state.hb > 0, fuel: FU.state.level, tempNeedle: CO.state.gauge };
  }
  function elecNow() { const r = ELC.solve(elecInputs()); ELC.paintLamps(); return r; }
  const animUpd = () => W.anim.update(state.theta, ELC.st.last ? ELC.st.last.adv.total : 8);
  // llave en START: el motor de partida gira el motor; parte si la batería alcanza (rpm y chispa) y el motor "agarra"
  function crankStart() {
    if (state.engineOn || state.crank) return false;
    ELC.st.key = 'start'; ELC.st.crank = true; state.crank = { t: 0, c: null };
    CO.state.ign = true; HT.recompute(); elecNow(); last = performance.now(); requestRender(); return true;
  }
  function crankStop() { state.crank = null; ELC.st.crank = null; }
  function crankTick(dt) {
    const c = ELC.crankAt(elecInputs()); state.crank.t += dt; state.crank.c = c;
    if (c.n > 0) { state.theta += dt * Math.PI * 2 * (0.2 + 0.6 * c.n / 240); animUpd(); }
    if (c.ok && state.crank.t >= c.tCatch) { crankStop(); setEngine(true, 'ele'); return; }
    if (!c.ok && state.crank.t >= (c.click ? 1.4 : 2.6)) {   // se suelta la llave: vuelve sola a ON
      crankStop(); ELC.st.key = 'on'; elecNow(); onEngine && onEngine(false, 'ele', `No parte: ${c.why}.`);
    }
  }
  function setKey(k) {
    if (!KEYS.includes(k)) return;
    if (k === 'start') { crankStart(); return; }
    if (state.crank) crankStop();
    if (state.engineOn && k !== 'on') { setEngine(false, 'ele', k); return; }
    ELC.st.key = k; CO.state.ign = k === 'on'; HT.recompute(); elecNow();
  }
  // fallas: las del agua que también son eléctricas (correa, resistencia del ventilador) van en la falla del motor
  const elecFail = () => (SHARED_FAILS.has(CO.state.fail) ? CO.state.fail : ELC.st.fail);
  function setElecFail(f) {
    if (!EFAILS[f]) return;
    if (SHARED_FAILS.has(f)) { ELC.st.fail = 'ok'; CO.set({ fail: f }); }
    else { ELC.st.fail = f; if (SHARED_FAILS.has(CO.state.fail)) CO.set({ fail: 'ok' }); }
    MOTOR.miss = ELC.st.fail === 'bujia' ? 2 : -1;   // cilindro 3 sin chispa: el motor pierde fuerza en todas las vistas
    HT.recompute(); FU.recompute(); elecNow();
  }
  // avanza la electricidad (todas las vistas, a tiempo real) y dice si hay que seguir dibujando
  function elecAdvance(edt) {
    if (state.crank) crankTick(Math.min(edt, 0.25));
    const r = ELC.step(edt, elecInputs());
    CO.state.altA = ELC.st.altA;
    if (r.dies && state.engineOn) {
      setEngine(false, 'ele', 'on');
      onEngine && onEngine(false, 'ele', 'El motor se detuvo: con tan poco voltaje el módulo de encendido ya no da chispa.');
    }
    ELC.paintLamps();
    if (state.mode === 'ele') { ELC.paint('ele', state.colorMode); onElec && onElec(r); }
    return ELC.tick(Math.min(edt, 0.1), r) || !!state.crank;
  }
  function opNow() {   // lo que hace el motor según la vista activa: rpm, carga (0–1) y km/h
    if (!state.engineOn) return { rpm: 0, load: 0, kmh: 0 };
    if (state.mode === 'ali' || state.mode === 'ele') { const r = FU.result; return r && r.running ? { rpm: r.rpm, load: 0.03 + 0.1 * r.pedal, kmh: 0 } : { rpm: 0, load: 0, kmh: 0 }; }   // el mismo acelerador
    if (state.mode === 'tra') { const r = DR.result, sim = DR.state.sim; if (!r || !sim.on) return { rpm: 0, load: 0, kmh: 0 }; const k = Math.abs(r.kmh || 0); return { rpm: r.rpm, load: Math.min(1, sim.throttle || 0), kmh: k, moving: k > 1 }; }
    if (state.mode === 'sus') {   // andando en la vista Suspensión: una marcha según la velocidad
      const v = SUSV.sim.st.v, kmh = v * 3.6; if (kmh < 1) return { rpm: MOTOR.idle, load: 0, kmh: 0 };
      const g = kmh < 18 ? 2 : kmh < 34 ? 3 : kmh < 52 ? 4 : 5;
      return { rpm: Math.max(MOTOR.idle, v / DK.rw * 60 / (2 * Math.PI) * gearRatio(g) * FINALR), load: 0.22, kmh, moving: true };
    }
    return { rpm: MOTOR.idle, load: 0, kmh: 0 };
  }
  for (const m of W.meshes) { const c = m.material.userData.cut; if (c && PLANES[c]) m.material.clippingPlanes = [PLANES[c]]; }
  BR.bind(W.meshes.filter(m => ['f', 'rm', 'r', 'v'].includes(m.material.userData.press)));
  HT.bind(W.meshes.filter(m => ['hin', 'hout'].includes(m.material.userData.press)));
  FU.bind(W.meshes.filter(m => ['feed', 'ret'].includes(m.material.userData.press)));
  DR.bind(W.meshes.filter(m => (m.material.userData.press || '').startsWith('p_')));
  CO.bind(W.meshes.filter(m => (m.material.userData.press || '').startsWith('c_')));
  ELC.bind(W.meshes.filter(m => (m.material.userData.press || '').startsWith('e_')));
  W.explodables.forEach(o => o.userData.base.copy(o.position));

  // Junta las mallas estáticas que comparten padre, pieza y material: menos llamadas de dibujo (clave en celulares)
  function mergeStatic() {
    const groups = new Map();
    for (const m of W.meshes) {
      if (m.isInstancedMesh || m.userData.dyn || !m.parent) continue;
      const mat = m.material, ud = mat.userData;
      const exk = m.userData.base ? `${m.userData.ex.x},${m.userData.ex.y},${m.userData.ex.z},${m.userData.lvl}` : '-';
      const key = [m.parent.uuid, m.userData.part, mat.type, mat.color.getHexString(), mat.metalness, mat.roughness, mat.side, mat.emissive.getHexString(), mat.emissiveIntensity, mat.envMapIntensity, ud.op, ud.casing, ud.side, ud.wire, ud.cut || '', ud.solid, ud.press || '', m.userData.body || '', m.userData.pick, m.userData.noAnchor, !!m.userData.eng, !!m.userData.brk, !!m.userData.cal, !!m.userData.ali, !!m.userData.tra, !!m.userData.ele, !!m.userData.sus, exk].join('|');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(m);
    }
    const drop = new Set(), added = [];
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const geos = list.map(m => {
        m.updateMatrix(); let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
        if (!g.attributes.normal) g.computeVertexNormals();
        g.applyMatrix4(m.matrix); return g;
      });
      const merged = mergeGeometries(geos, false); if (!merged) continue;
      const first = list[0], mm = new THREE.Mesh(merged, first.material);
      for (const k of ['part', 'pick', 'noAnchor', 'body', 'eng', 'brk', 'cal', 'ali', 'tra', 'ref', 'ele', 'sus']) if (k in first.userData) mm.userData[k] = first.userData[k];
      first.parent.add(mm);
      if (first.userData.base) { mm.userData.base = new THREE.Vector3(); mm.userData.ex = first.userData.ex.clone(); mm.userData.lvl = first.userData.lvl; added.push(mm); }
      for (const m of list) { m.parent.remove(m); m.geometry.dispose(); if (m.material !== first.material) m.material.dispose(); drop.add(m); }
      W.meshes.push(mm);
    }
    W.meshes = W.meshes.filter(m => !drop.has(m));
    W.explodables = W.explodables.filter(o => !drop.has(o)).concat(added);
  }

  // ════════ ESTADO, MATERIALES Y SELECCIÓN ════════
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = { engineOn: false, thermT: performance.now(), elecT: performance.now(), crank: null, mode: 'van', focus: null, sel: null, colorMode: 'real', body: 'solid', labels: false, running: false, theta: 0, cut: 'none', bcut: false, speed: 0.6, exVan: 0, exEng: 0 };
  Object.defineProperty(state, 'explode', { get: () => (state.mode === 'eng' ? state.exEng : state.exVan), set: v => { if (state.mode === 'eng') state.exEng = v; else state.exVan = v; }, enumerable: true });
  const xraySys = new Set(['motor', 'electrico', 'lubricacion', 'transmision', 'sensores']);
  const matchFocus = (P, f) => !!P && (P.sys === f || P.serves === f || (P.also || []).includes(f));
  const isEngPart = id => engParts.has(id), isBrkPart = id => brkParts.has(id), isCalPart = id => calParts.has(id), isAliPart = id => aliParts.has(id);
  const SUBPARTS = { brk: brkParts, cal: calParts, ali: aliParts, tra: traParts, ref: refParts, ele: eleParts, sus: susParts };
  const SUS_CTX = new Set(['frenos_del', 'frenos_tras', 'diferencial', 'palieres', 'cardan']);   // en Suspensión, el freno y el puente como contexto
  // en Eléctrico el motor, la carrocería y el interior quedan como contexto, transparentes
  // en Refrigeración el motor queda como contexto, transparente: deja ver las camisas, la bomba y el termostato
  const REF_CTX = new Set(['bloque', 'culata', 'junta_culata', 'tapa_valvulas', 'mult_adm', 'distribucion', 'alternador', 'carburador', 'filtro_aire', 'carter', 'calef_radiador', 'calef_llave']);
  const inMode = id => (state.mode === 'eng' ? isEngPart(id) : SUBPARTS[state.mode] ? SUBPARTS[state.mode].has(id) : true);

  const EXTERIOR = new Set(['carroceria', 'luces', 'parrilla', 'ruedas']);
  function applyMaterials() {
    const isEng = state.mode === 'eng', isBrk = state.mode === 'brk', sub = SUBS[state.mode] ? state.mode : null, selP = PARTS[state.sel];
    const xray = isEng ? state.cut === 'xray' || (state.cut === 'none' && !!(selP && selP.deep)) : !sub && ((state.focus && xraySys.has(state.focus)) || (selP && (xraySys.has(selP.sys) || xraySys.has(selP.serves))));
    const focusBody = !isEng && !sub && (state.focus === 'carroceria' || (selP && selP.sys === 'carroceria'));
    const selInside = state.sel && !EXTERIOR.has(state.sel);   // una pieza de adentro elegida con la carrocería sólida: se deja en rayos X para que se vea
    const bodyMode = isEng || sub ? 'hidden' : ((selInside || (state.focus && !focusBody)) ? (state.body === 'solid' ? 'ghost' : state.body) : state.body);
    const solid = bodyMode === 'solid';
    const dimOp = state.focus === 'sensores' ? 0.16 : 0.07;
    const qmode = state.colorMode === 'qual';
    for (const m of W.meshes) {
      const ud = m.material.userData, part = m.userData.part;
      if (!ud.real) continue;
      const P = PARTS[part];
      const isSel = state.sel === part;
      const inFocus = !state.focus || matchFocus(P, state.focus);
      let op = ud.opIn && ud.opIn[state.mode] || ud.op;                     // opIn: lo que se trasluce sólo en alguna vista
      const cat = m.userData.body;
      if (cat) {
        const inner = cat === 'int' || cat === 'seat', door = cat === 'door';
        const eleCtx = sub === 'ele', susCtx = sub === 'sus';      // en Eléctrico la carrocería queda de fantasma: ampolletas, limpiaparabrisas y antena están repartidos por todo el furgón
        const hide = bodyMode === 'hidden' && !eleCtx && !susCtx && (!inner || !sub) || door && !!sub;   // en Suspensión también: se ve cómo se mueve   // «Oculta»: tampoco asientos, piso, forros ni tablero; en las vistas de un sistema quedan como silueta
        m.visible = !hide; if (hide) continue;
        m.material.color.copy(qmode ? qcol(part) : ud.real);
        if (eleCtx) op = eleParts.has(part) ? (cat === 'glass' ? 0.42 : 0.95) : inner ? 0.07 : cat === 'glass' || cat === 'tint' ? 0.035 : 0.05;
        else if (susCtx) op = inner ? 0.06 : cat === 'glass' || cat === 'tint' ? 0.03 : 0.05;
        else if (door) op = solid ? op : Math.min(op, isSel ? 0.95 : selInside ? 0.10 : focusBody ? 0.55 : 0.16);              // lo de adentro de las puertas: apenas insinuado, salvo que se elija
        else if (cat === 'int' || cat === 'seat') op = sub ? Math.min(op, sub === 'cal' ? 0.13 : 0.08) : solid ? 1 : Math.min(op, isSel ? 0.95 : selInside ? (focusBody ? 0.24 : 0.14) : focusBody ? 0.7 : 0.38);   // con una pieza de adentro elegida, asientos y piso casi no se ven
        else if (cat === 'paint') op = solid ? 1 : focusBody ? (selInside ? 0.11 : 0.2) : 0.075;
        else if (cat === 'glass') op = solid ? 0.36 : 0.1;
        else if (cat === 'tint') op = solid ? 0.84 : 0.13;
        else if (cat === 'lamp') op = solid ? 1 : 0.55;
        else op = solid ? 1 : focusBody ? (selInside ? 0.36 : 0.6) : 0.28;
        if (state.focus && !inFocus && !focusBody && !isSel) op = Math.min(op, solid ? op : 0.05);
      } else {
        m.material.color.copy(qmode ? qcol(part) : state.colorMode === 'sys' ? ud.sys : ud.real);
        if (ud.wire) m.visible = state.focus === 'sensores' || isSel;
        if (isEng && !m.userData.eng && !isSel) op = Math.min(op, inFocus && state.focus ? 0.12 : 0.06);
        else if (sub === 'ref' && REF_CTX.has(part) && !isSel) op = Math.min(op, state.bcut ? 0.1 : 0.2);
        else if (sub === 'sus' && SUS_CTX.has(part) && !isSel) op = Math.min(op, 0.3);
        else if (sub && !m.userData[sub] && !((sub === 'ali' || sub === 'tra' || sub === 'ref' || sub === 'ele' || sub === 'sus') && SUBPARTS[sub].has(part)) && !isSel) op = Math.min(op, (isBrk || sub === 'tra') && part === 'ruedas' ? (state.bcut && isBrk ? 0.07 : 0.12) : 0.06);
        else if (!inFocus && !isSel) op = Math.min(op, dimOp);
        else if (ud.casing && xray) op = Math.min(op, isEng ? 0.14 : 0.22);
        if (isEng && state.cut === 'long' && ud.side === 'ex') op = Math.min(op, 0.06);
        if (sub && state.bcut && ud.cut === 'xray') op = Math.min(op, 0.2);
        if (sub === 'ali' && state.bcut && ud.casing && part === 'filtro_aire') op = Math.min(op, 0.22);   // deja ver el elemento del filtro de aire
        if (part === 'olla') op = ud.op;                                                                    // la olla de la prueba no se atenúa
      }
      // sobre el fondo claro, lo atenuado se vuelve un fantasma claro (si no, las capas oscuras forman una mancha)
      if (op < 0.13 && !isSel && !(ud.casing && xray)) m.material.color.lerp(GHOST, 0.78);
      const tr = op < 1;
      if (m.material.transparent !== tr) m.material.needsUpdate = true;
      m.material.opacity = op; m.material.transparent = tr; m.material.depthWrite = !tr;
      const sensorGlow = state.focus === 'sensores' && P && P.sys === 'sensores';
      if (isSel && !ud.sr) { m.material.emissive.copy(ud.sc); m.material.emissiveIntensity = cat === 'door' || cat === 'int' || cat === 'seat' ? 0.5 : cat ? 0.28 : 0.55; }
      else if (sensorGlow) { m.material.emissive.copy(ud.sc); m.material.emissiveIntensity = 0.5; }
      else if (inFocus && state.focus && !cat && !sub) { m.material.emissive.copy(ud.sc); m.material.emissiveIntensity = 0.12; }
      else if (ud.kEm && !qmode) { m.material.emissive.copy(ud.kEm); m.material.emissiveIntensity = ud.kEi; }
      else { m.material.emissive.setRGB(0, 0, 0); m.material.emissiveIntensity = 0; }
    }
    VAN.setLines(sub === 'sus' ? 'ghost' : bodyMode, focusBody);
    // la sombra del piso sólo tiene sentido con la carrocería sólida; en rayos X se ve como una mancha
    { const k = bodyMode === 'solid' && !isEng ? 1 : 0.15; for (const o of floorShadows) o.material.opacity = o.userData.shadow * k; }
    const showIn = isEng ? state.cut !== 'none' : !!xray || sub === 'ele';   // en Eléctrico se ve saltar la chispa
    VAN.engine.A.sparks.forEach(s => s.visible = showIn);
    VAN.engine.A.gas.forEach(g => g.visible = isEng && state.cut !== 'none' && state.exEng < 0.04);
    if (isBrk) BR.paint('brk', state.colorMode);
    if (sub === 'cal') HT.paint('cal', state.colorMode);
    if (sub === 'ali') FU.paint('ali', state.colorMode);
    if (sub === 'tra') DR.paint('tra', state.colorMode);
    if (sub === 'ref') CO.paint('ref', state.colorMode);
    if (sub === 'ele') ELC.paint('ele', state.colorMode);
    if (sub === 'sus') SUSV.paint('sus', state.colorMode);
    ELC.setMode(state.mode, bodyMode);                             // ampolletas encendidas, tablero y radio
    requestRender();
  }

  // ——— etiquetas HTML ———
  const labelEls = {};
  function computeAnchors() {
    W.root.updateMatrixWorld(true);
    const box = new THREE.Box3(), c = new THREE.Vector3(), byPart = {};
    for (const m of W.meshes) { if (m.userData.noAnchor) continue; if (m.userData.body && m.userData.part === 'carroceria') continue; (byPart[m.userData.part] ||= []).push(m); }
    for (const k in W.anchors) delete W.anchors[k];
    for (const id in byPart) {
      box.makeEmpty();
      byPart[id].forEach(m => { if (m.isInstancedMesh) return; box.expandByObject(m); });
      if (box.isEmpty()) continue;
      box.getCenter(c); W.anchors[id] = c.clone(); W.partBoxes[id] = box.clone();
    }
    W.allBox.makeEmpty(); W.engBox.makeEmpty(); W.brkBox.makeEmpty(); W.calBox.makeEmpty(); W.aliBox.makeEmpty(); W.traBox.makeEmpty(); W.refBox.makeEmpty(); W.susBox.makeEmpty();
    W.root.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || o.userData.noBox || !o.material || o.material.userData?.wire) return;
      W.allBox.expandByObject(o);
      if (o.userData.eng) W.engBox.expandByObject(o);
      if (o.userData.brk && o.visible) W.brkBox.expandByObject(o);
      if (o.userData.cal && o.visible && o.userData.part !== 'calef_mangueras') W.calBox.expandByObject(o);
      if (o.userData.ali && o.visible && o.userData.part !== 'ahogador') W.aliBox.expandByObject(o);
      if (o.userData.tra && o.visible && !['pedal_embrague', 's_veloc', 'palanca'].includes(o.userData.part)) W.traBox.expandByObject(o);
      if (o.userData.sus && o.visible) W.susBox.expandByObject(o);
      if ((o.userData.ref || refParts.has(o.userData.part)) && o.visible && !['calef_mangueras', 'calef_radiador', 'calef_llave', 'olla', 'correa_acc'].includes(o.userData.part)) W.refBox.expandByObject(o);
    });
    W.partBoxes.carroceria = W.allBox.clone(); W.anchors.carroceria = V(-0.9, 1.8 + state.exVan * 1.25, 0.7);
  }
  const SUMMARY = {
    van: ['bloque', 'caja', 'diferencial', 'radiador', 'estanque', 'catalizador', 'bateria', 'bomba_freno', 'susp_del', 'susp_tras', 'direccion', 'calefactor'],
    solid: ['carroceria', 'luces', 'parrilla', 'ruedas'],
    eng: ['culata', 'tapa_valvulas', 'bloque', 'distribucion', 'carburador', 'mult_esc', 'alternador', 'distribuidor', 'volante', 'carter', 'ventilador', 'filtro_aceite', 'mult_adm', 'soportes_motor'],
    brk: ['pedal_freno', 'servofreno', 'bomba_freno', 'deposito_freno', 'frenos_del', 'frenos_tras', 'canerias', 'valvula_dsp', 'freno_mano'],
    cal: ['calefactor', 'calef_ventilador', 'calef_varillaje', 'calef_piolas', 'calef_radiador', 'calef_llave', 'calef_admision', 'calef_mando', 'calef_tubo', 'calef_ductos'],
    ali: ['estanque', 'filtro_comb', 'bomba_comb', 'lineas_comb', 'carburador', 'filtro_aire', 'canister', 'pedal_acel', 'ahogador'],
    sus: ['susp_del', 'cuna', 'mangueta', 'bandeja', 'tirante', 'estabilizadora', 'direccion', 'columna', 'palanca_central', 'barras_dir', 'susp_tras', 'amort_tras', 'ruedas'],
    tra: ['pedal_embrague', 'embrague', 'emb_collarin', 'caja', 'caja_sincros', 'caja_horquillas', 'soporte_caja', 'palanca', 'cardan', 'cardan_crucetas', 'dif_pinon_corona', 'dif_satelites', 'palieres'],
    ref: ['radiador', 'tapa_radiador', 'carenado', 'ventilador', 'bomba_agua', 'termostato', 'mangueras', 'tubo_agua', 'deposito', 'calef_mangueras'],
    ele: ['bateria', 'fusible_principal', 'fusibles', 'chapa', 'partida', 'alternador', 'bobina', 'distribuidor', 'tablero', 'radio', 'parlantes', 'antena', 'limpiaparabrisas', 'bocina', 'destellador', 'luces'],
  };
  function ensureLabel(id) {
    if (labelEls[id]) return labelEls[id];
    const P = PARTS[id];
    const el = document.createElement('button'); el.type = 'button'; el.className = 'tag' + (P.sensor ? ' sensor' : '');
    el.style.setProperty('--c', SYS[P.sys].color);
    const nm = (P.short || P.name).replace(/\s*\(.*?\)\s*/g, ' ').trim();
    el.innerHTML = P.sensor ? `<b>${P.sensor.n}</b>${nm}` : `<i></i>${nm}`;
    el.addEventListener('click', e => { e.stopPropagation(); select(id); });
    labelLayer.appendChild(el); labelEls[id] = el; return el;
  }
  const tmpV = new THREE.Vector3();
  const visibleIn = id => (state.mode === 'eng' ? isEngPart(id) : SUBPARTS[state.mode] ? SUBPARTS[state.mode].has(id) : !PARTS[id].deep || state.focus === 'motor' || state.sel === id);
  function updateLabels() {
    let ids = [];
    if (state.labels) {
      if (state.sel) ids = [state.sel];
      if (state.focus) ids = Object.keys(PARTS).filter(id => matchFocus(PARTS[id], state.focus) && W.anchors[id] && visibleIn(id));
      else if (!state.sel) ids = SUMMARY[state.mode === 'van' && state.body === 'solid' ? 'solid' : state.mode] || [];
    }
    const Wd = renderer.domElement.clientWidth, H = renderer.domElement.clientHeight;
    const placed = [], shown = new Set();
    const items = ids.filter(id => W.anchors[id]).map(id => { tmpV.copy(W.anchors[id]).project(camera); return { id, x: (tmpV.x + 1) / 2 * Wd, y: (1 - tmpV.y) / 2 * H, z: tmpV.z }; })
      .filter(o => o.z < 1 && o.x > 4 && o.x < Wd - 4 && o.y > 4 && o.y < H - 4)
      .sort((a, b) => (a.id === state.sel ? -1 : b.id === state.sel ? 1 : (PARTS[a.id].sensor ? -1 : 0) - (PARTS[b.id].sensor ? -1 : 0) || a.y - b.y));
    for (const o of items) {
      const el = ensureLabel(o.id);
      const w = el.offsetWidth || 90, h = 22;
      const x = Math.min(Math.max(o.x - w / 2, 4), Wd - w - 4), y = o.y - h - 6;
      if (placed.some(p => x < p.x + p.w + 3 && x + w + 3 > p.x && y < p.y + p.h + 2 && y + h + 2 > p.y)) { if (o.id !== state.sel) continue; }
      placed.push({ x, y, w, h });
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      el.classList.toggle('on', o.id === state.sel);
      el.hidden = false; shown.add(o.id);
    }
    for (const id in labelEls) if (!shown.has(id)) labelEls[id].hidden = true;
  }

  // ——— selección por toque ———
  const ray = new THREE.Raycaster(); const ptr = new THREE.Vector2();
  let down = null;
  renderer.domElement.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); const dt = performance.now() - down.t; down = null;
    if (moved > 7 || dt > 600) return;
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const bodyPick = state.body === 'solid' || state.focus === 'carroceria';
    const cand = W.meshes.filter(m => m.visible && m.userData.pick && m.material.opacity > 0.1 && (!m.userData.body || bodyPick));
    const hits = ray.intersectObjects(cand, false);
    const hit = hits.find(h => { const cp = h.object.material && h.object.material.clippingPlanes; return !cp || !cp.length || cp.every(pl => pl.distanceToPoint(h.point) >= 0); });
    if (hit) select(hit.object.userData.part); else select(null);
  });

  // el corte de las vistas con mandos
  function setBCut(on) {
    state.bcut = on; const m = state.mode;
    BR.setCuts(on && m === 'brk'); HT.setCuts(on && m === 'cal'); FU.setCuts(on && m === 'ali'); DR.setCuts(on && m === 'tra'); CO.setCuts(on && m === 'ref'); ELC.setCuts(on && m === 'ele'); applyMaterials(); requestRender();
  }
  // caja justa de una pieza, vértice por vértice: la de partBoxes crece cuando la pieza va girada, y el motor va acostado
  function tightBox(id) {
    const b = new THREE.Box3(); if (id !== 'carroceria') for (const m of W.meshes) if (m.userData.part === id && !m.userData.noAnchor && !m.isInstancedMesh) b.expandByObject(m, true);
    return b.isEmpty() ? W.partBoxes[id].clone() : b;
  }
  function select(id, { fly = true } = {}) {
    state.sel = id && W.anchors[id] ? id : null;
    applyMaterials();
    if (state.sel && fly && W.partBoxes[state.sel]) {
      const b = tightBox(state.sel); const sz = b.getSize(new THREE.Vector3()); const m = PARTS[state.sel] && PARTS[state.sel].tiny ? 0.07 : state.mode === 'eng' || isEngPart(state.sel) ? 0.16 : state.mode === 'brk' ? 0.24 : state.mode === 'cal' || state.mode === 'ali' ? 0.2 : state.mode === 'tra' || state.mode === 'ref' || state.mode === 'ele' || state.mode === 'sus' ? 0.16 : 0.32;
      b.expandByVector(V(Math.max(0, (m - sz.x) / 2), Math.max(0, (m - sz.y) / 2), Math.max(0, (m - sz.z) / 2)));
      // piezas del motor que sólo se ven desde un lado: su dirección (marco del motor) girada a como va montado
      const lk = PARTS[state.sel] && PARTS[state.sel].look && isEngPart(state.sel) && state.mode !== 'ali';
      const tiny = PARTS[state.sel] && PARTS[state.sel].tiny && state.mode === 'ali';   // interior del carburador: se abre en corte y se mira desde el frente
      const home = state.mode === homeOf(state.sel);
      if ((tiny || (home && PARTS[state.sel].cut)) && !state.bcut) setBCut(true);
      const mi = home && MIRA[state.sel], rd = a => a * Math.PI / 180;   // en la vista donde abre su ficha: por donde menos la tapan las demás
      const dir = mi ? V(Math.cos(rd(mi[1])) * Math.cos(rd(mi[0])), Math.sin(rd(mi[1])), Math.cos(rd(mi[1])) * Math.sin(rd(mi[0]))) : tiny ? V(1, 0.14, 0.22).normalize() : lk ? V(...PARTS[state.sel].look).applyAxisAngle(V(1, 0, 0), TILT).normalize() : viewDir();
      fitTo(b, dir, state.sel === 'carroceria' ? 1.04 : 1.45);
    }
    onSelect && onSelect(state.sel);
  }

  // ——— cámara ———
  const VIEWS = {
    van: { iso: [2.7, 2.0, -3.6], lado: [0, 0.1, -1], frente: [1, 0.12, 0.002], atras: [-1, 0.15, -0.35], arriba: [0, 1, 0.002], abajo: [0, -1, 0.002] },
    eng: { iso: [0.55, 0.85, -0.85], escape: [0.15, -0.7, -0.7], admision: [0.15, 0.75, 0.66], frente: [1, 0.12, 0.002], arriba: [0.002, 1, -0.05], abajo: [0.05, -1, 0.002] },
    brk: { iso: [1.6, 1.25, -2.2], lado: [0, 0.12, -1], ruedadel: { d: [0.80, 0.40, -0.66], g: 'fl' }, ruedatras: { d: [-0.25, 0.42, -1], g: 'rl' }, pedal: { d: [-0.62, 0.34, -1], g: 'pedal', pad: 0.92 }, arriba: [0.002, 1, -0.04], abajo: [0.05, -1, 0.002] },
    cal: { iso: [-1, 0.45, -0.5], cabina: [-1, 0.25, 0.002], caja: { d: [-0.55, 0.3, -1], g: 'caja', cut: true }, palanca: { d: [0.16, 0.12, -1], g: 'palanca', cut: true, pad: 1.9 }, mandos: { d: [-1, 0.15, -0.05], g: 'mandos' }, admision: { d: [-0.6, 0.35, 1], g: 'admision' }, arriba: [0.002, 1, -0.04] },
    tra: { iso: [0.35, 0.6, -1], embrague: { d: [-0.8, 0.5, -0.95], g: 'embrague', pad: 1.2 }, caja: { d: [0.12, 0.32, -1], g: 'caja', pad: 1.12 }, selector: { d: [0.5, 0.9, 1], g: 'selector', pad: 1.5 }, palanca: { d: [-0.9, 0.45, -0.7], g: 'palanca', pad: 1.5 },
      cardan: { d: [0.25, 0.35, -1], g: 'cardan', pad: 1.2 }, dif: { d: [0.55, 0.85, -0.7], g: 'dif', pad: 1.7 }, arriba: [0.002, 1, -0.04], abajo: [0.05, -1, 0.002] },
    ali: { iso: [0.9, 1.0, 1.9], carb: { d: [1, 0.12, 0.2], g: 'carb', pad: 2.3 }, palancas: { d: [-1, 0.5, 0.35], g: 'carb', pad: 2.6 }, estanque: { d: [0.2, 0.5, 1], g: 'estanque', pad: 1.5 }, pedal: { d: [-0.9, 0.5, -0.5], g: 'pedal', pad: 1.3 }, arriba: [0.002, 1, 0.04], abajo: [0.05, -1, 0.002] },
    ele: { iso: [2.5, 1.7, -3.2], tablero: { d: [-1, 0.22, -0.12], g: 'tablero', pad: 1.5 }, fusibles: { d: [-1, 0.04, -0.20], g: 'fusibles', pad: 1.35 }, chapa: { d: [-0.55, 0.2, 1], g: 'chapa', pad: 5 },
      radio: { d: [-1, 0.08, 0.1], g: 'radio', pad: 1.8 }, puerta: { d: [-0.3, 0.2, 1], g: 'puerta', pad: 1.6 }, antena: { d: [0.75, 0.35, -1], g: 'antena', pad: 1.15 }, bateria: { d: [0.3, 1, -0.6], g: 'bateria', pad: 1.9 },
      motor: { d: [-0.5, 0.45, 1], g: 'motor', pad: 1.15 }, delante: { d: [1, 0.28, -0.42], g: 'delante', pad: 1.12 }, atras: { d: [-1, 0.3, -0.45], g: 'atras', pad: 1.12 } },
    sus: { iso: [2.4, 1.25, -3.1], delantera: { d: [1, -0.13, -0.32], g: 'delantera', pad: 1 }, direccion: { d: [0.55, -0.85, -0.3], g: 'direccion', pad: 2.3 }, volante: { d: [-0.9, 0.75, -0.12], g: 'volante', pad: 2.2 },
      rueda: { d: [0.3, 0.22, -1], g: 'rueda', pad: 1.5 }, trasera: { d: [-0.55, 0.3, -1], g: 'trasera', pad: 1.12 }, lado: [0, 0.08, -1], frente: [1, 0.1, 0.002], abajo: [0.05, -1, 0.002] },
    ref: { iso: [-0.62, 0.62, -0.6], radiador: { d: [0.95, 0.38, 0.5], g: 'radiador', pad: 1.15 }, termostato: { d: [0.2, 0.85, 0.75], g: 'termostato', pad: 4.2 }, bomba: { d: [-0.35, 0.22, -1], g: 'bomba', pad: 4.2 }, tapa: { d: [0.5, 0.8, -0.6], g: 'tapa', pad: 4 }, deposito: { d: [-0.2, 0.6, -1], g: 'deposito', pad: 2.4 }, arriba: [0.002, 1, -0.04], abajo: [0.05, -1, 0.002], olla: { d: [0.55, 0.42, -1], g: 'olla', pad: 1.0 } },
  };
  let tween = null;
  const viewDir = () => camera.position.clone().sub(controls.target).normalize();
  function fitTo(box, dir, pad = 1.08, ms = 700) {
    const c = box.getCenter(new THREE.Vector3());
    const fw = dir.clone().negate();
    const r = new THREE.Vector3().crossVectors(fw, camera.up); if (r.lengthSq() < 1e-8) r.set(0, 0, -1); r.normalize();
    const u = new THREE.Vector3().crossVectors(r, fw).normalize();
    const tV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), tH = tV * camera.aspect;
    let d = 0; const q = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      q.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c);
      d = Math.max(d, q.dot(dir) + Math.abs(q.dot(r)) / tH, q.dot(dir) + Math.abs(q.dot(u)) / tV);
    }
    d = Math.max(d * pad, controls.minDistance * 1.3);
    animateCam(c.clone().addScaledVector(dir, d), c, reduced ? 0 : ms);
  }
  function setView(name, instant) {
    const v = VIEWS[state.mode][name] || VIEWS[state.mode].iso;
    computeAnchors();
    const dir = Array.isArray(v) ? v : v.d;
    if (v.cut && !state.bcut) setBCut(true);                                        // vistas por dentro: abren el corte solas
    if (!Array.isArray(v) && v.g) { const b = new THREE.Box3(); [].concat((SUBS[state.mode] || BR).groups[v.g]).forEach(g => b.expandByObject(g)); fitTo(b, V(...dir).normalize(), v.pad || (state.mode === 'cal' ? 1.6 : 1.25), instant ? 0 : 700); return; }
    const box = state.mode === 'eng' ? W.engBox : state.mode === 'brk' ? W.brkBox : state.mode === 'cal' ? W.calBox : state.mode === 'ali' ? W.aliBox : state.mode === 'tra' ? W.traBox : state.mode === 'ref' ? W.refBox : state.mode === 'sus' ? W.susBox : W.allBox;
    fitTo(box, V(...dir).normalize(), state.mode === 'eng' ? 0.94 : SUBS[state.mode] ? 0.98 : 1.04, instant ? 0 : 700);
  }
  function animateCam(p, t, ms) {
    if (!ms) { tween = null; camera.position.copy(p); controls.target.copy(t); controls.update(); requestRender(); return; }
    tween = { p0: camera.position.clone(), t0: controls.target.clone(), p, t, start: performance.now(), ms };
    requestRender();
  }

  // ——— cortes del motor (en su lugar, marco del motor) ———
  const LOCAL = { long: new THREE.Plane(V(0, 0, 1), 0), trans: new THREE.Plane(V(-1, 0, 0), -0.1143) };
  function updateCutPlanes() {
    VAN.eng.updateMatrixWorld(true);
    const off = p => p.set(V(0, 1, 0), 1e4);
    const cut = state.mode === 'eng' ? state.cut : 'none';
    if (cut === 'long') { clip.casing.copy(LOCAL.long).applyMatrix4(VAN.eng.matrixWorld); off(clip.all); }
    else if (cut === 'trans') { clip.casing.copy(LOCAL.trans).applyMatrix4(VAN.eng.matrixWorld); clip.all.copy(clip.casing); }
    else { off(clip.casing); off(clip.all); }
  }

  // ——— animación ———
  function applyExplodeAll() { for (const o of W.explodables) o.position.copy(o.userData.base).addScaledVector(o.userData.ex, (o.userData.lvl || '').startsWith('eng') ? state.exEng : state.exVan); }
  function applyExplode() { applyExplodeAll(); animUpd(); computeAnchors(); applyMaterials(); requestRender(); }

  let needs = true, visible = true, raf = 0, last = performance.now();
  function requestRender() { needs = true; if (!raf) raf = requestAnimationFrame(loop); }
  function loop(now) {
    raf = 0;
    const prevNow = last;
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;   // el rAF puede traer una hora anterior a performance.now()
    let active = false;
    if (tween) {
      const k = Math.min(1, (now - tween.start) / tween.ms); const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      camera.position.lerpVectors(tween.p0, tween.p, e); controls.target.lerpVectors(tween.t0, tween.t, e);
      if (k >= 1) tween = null; active = true;
    }
    // el motor: el agua sigue su curso en todas las vistas (en Refrigeración la avanza su propio reloj)
    const tdt = Math.max(0, Math.min(7200, (now - state.thermT) / 1000)); state.thermT = now;
    if (state.mode !== 'ref' && visible && CO.advance(tdt, opNow()) && (state.engineOn || state.mode === 'cal')) active = true;
    const edt = Math.max(0, Math.min(7200, (now - state.elecT) / 1000)); state.elecT = now;
    if (visible && elecAdvance(edt)) active = true;
    if (state.engineOn && visible && (state.mode === 'van' || state.mode === 'eng')) {
      const rps = state.mode === 'eng' ? state.speed : 0.9;
      state.theta += dt * Math.PI * 2 * rps; animUpd(); active = true;
      onTick && onTick(state.theta, state.mode);
    }
    if (visible && VAN.tick(dt, state.sel, state.mode)) active = true;
    if (state.mode === 'brk' && visible) {
      if (BR.tick(Math.max(0, Math.min(0.12, (now - prevNow) / 1000)), (aF, aR) => VAN.setWheels(aF, aR))) active = true;   // en equipos lentos la frenada no se alarga tanto
      BR.paint('brk', state.colorMode);
      onBrake && onBrake(BR.result);
    }
    if (state.mode === 'ali' && visible) {
      if (FU.tick(dt)) active = true;
      const fr = FU.result;
      if (fr && fr.running) { state.theta += dt * Math.PI * 2 * (0.8 + 2.4 * FU.state.pedal); animUpd(); active = true; }   // el motor gira según el acelerador
      FU.paint('ali', state.colorMode);
      onFuel && onFuel(fr);
    }
    if (state.mode === 'ele' && visible) {
      if (FU.tick(dt)) active = true;                                                     // el mismo acelerador de Alimentación
      const fr = FU.result;
      if (fr && fr.running && !state.crank) { state.theta += dt * Math.PI * 2 * (0.8 + 2.4 * FU.state.pedal); animUpd(); active = true; }
    }
    if (state.mode === 'tra' && visible) {
      DR.state.sim.brakeA = brakeSolve({ force: FORCE_NORMAL, fail: BR.state.fail, wear: BR.state.wear }).a * 9.81;   // frena como en la vista Frenos
      if (DR.tick(dt, (aF, aR, aRL) => VAN.setWheels(aF, aR, aRL))) active = true;
      if (state.engineOn && !DR.state.sim.on) setEngine(false, 'tra');   // se caló
      const w = DR.visOmega(); if (w > 0) { state.theta += dt * w; animUpd(); active = true; }   // el motor gira a la misma escala que el resto
      DR.paint('tra', state.colorMode);
      onDrive && onDrive(DR.result);
    }
    if (state.mode === 'sus' && visible) {
      if (SUSV.tick(dt)) active = true;
      SUSV.paint('sus', state.colorMode);
      onSus && onSus(SUSV.result);
    }
    if (state.mode === 'tra' && DR.state.turn !== state.traTurn) { state.traTurn = DR.state.turn; SUSV.steerStatic(state.traTurn); }   // la curva de Transmisión gira el volante y las ruedas
    if (state.mode === 'ref' && visible) {
      if (CO.tick(dt)) active = true;
      const w = CO.visOmega(); if (w > 0) { state.theta += dt * w; animUpd(); active = true; }   // bomba, ventilador y correa giran
      CO.paint('ref', state.colorMode);
      onCool && onCool(CO.result);
    }
    if (state.mode === 'cal' && visible) {
      if (HT.tick(dt)) active = true;
      HT.paint('cal', state.colorMode);
      onHeat && onHeat(HT.result);
    }
    inLoop = true; if (controls.update() && camMoved()) active = true; inLoop = false;
    if (needs || active) { under.intensity = 0.4 + 1.6 * Math.max(0, controls.target.y - camera.position.y) / camera.position.distanceTo(controls.target); renderer.render(scene, camera); updateLabels(); needs = false; }   // visto desde abajo, la luz de abajo sube
    if ((active || tween || (state.engineOn && visible)) && !raf) raf = requestAnimationFrame(loop);   // un solo ciclo a la vez
  }
  // OrbitControls avisa "change" aunque la cámara no se mueva (el objetivo cambia en el último decimal al
  // recortar su largo): sólo cuenta como movimiento si cambian la posición o la orientación de la cámara
  let inLoop = false;
  const lastCam = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  function camMoved() {
    const m = lastCam.p.distanceToSquared(camera.position) > 1e-12 || 1 - Math.abs(lastCam.q.dot(camera.quaternion)) > 1e-12;
    lastCam.p.copy(camera.position); lastCam.q.copy(camera.quaternion); return m;
  }
  controls.addEventListener('change', () => { if (!inLoop) requestRender(); });
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) requestRender(); }).observe(host);

  function resize() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
    requestRender();
  }
  let touched = false;
  controls.addEventListener('start', () => { touched = true; });
  new ResizeObserver(() => { resize(); if (!touched && !state.focus && !state.sel) setView('iso', true); }).observe(host);
  resize();
  W.anim.update(0); computeAnchors(); updateCutPlanes();
  applyMaterials(); setView('iso', true);

  function setMode(m) {
    if (m === state.mode) return;
    const prev = state.mode;
    state.mode = m;
    const E = m === 'eng', B = m === 'brk';
    controls.minDistance = E ? 0.22 : B ? 0.25 : m === 'cal' ? 0.18 : m === 'ali' ? 0.09 : m === 'tra' || m === 'ref' || m === 'ele' || m === 'sus' ? 0.1 : 0.6; controls.maxDistance = E ? 5 : B ? 8 : m === 'cal' ? 6 : m === 'ali' || m === 'tra' || m === 'ref' ? 9 : m === 'ele' || m === 'sus' ? 10 : 12;
    state.sel = null; state.exVan = 0; state.exEng = 0; applyExplodeAll();
    if (!E) state.cut = 'none';
    if (prev === 'brk') { BR.stopSeq(); BR.set({ on: false, pedalF: 0, v: 0, heat: 0 }); BR.setCuts(false); }
    if (prev === 'cal') { HT.setActive(false); HT.setCuts(false); }
    if (prev === 'ali') { FU.setActive(false); FU.setCuts(false); }
    if (prev === 'tra') { DR.setActive(false); DR.rest(state.engineOn); DR.setCuts(false); state.traTurn = 0; SUSV.steerStatic(0); }
    if (prev === 'sus') SUSV.setActive(false);                    // al salir, el volante vuelve al centro y el furgón queda quieto
    if (prev === 'ref') { CO.setActive(false); CO.setCuts(false); }
    if (prev === 'ele') { ELC.setActive(false); ELC.setCuts(false); FU.setActive(false); Object.assign(ELC.st, { brake: false, reverse: false, horn: false }); }   // al salir, el pie deja el acelerador y el freno (como en las otras vistas)
    if (B) { BR.setCuts(state.bcut); }
    if (m === 'cal') { HT.setActive(true); HT.setCuts(state.bcut); }
    if (m === 'ali') { FU.setActive(true); FU.setCuts(state.bcut); }
    if (m === 'tra') { if (!state.traSeen) { state.traSeen = true; state.bcut = true; } DR.setActive(true); DR.setCuts(state.bcut); if (state.engineOn) DR.set({ on: true }); }   // la primera vez se abre en corte: lo que importa está adentro
    if (m === 'ref') { if (!state.refSeen) { state.refSeen = true; state.bcut = true; } CO.setActive(true); CO.setCuts(state.bcut); }
    if (m === 'sus') SUSV.setActive(true);
    if (m === 'ele') { if (!state.eleSeen) { state.eleSeen = true; state.bcut = true; } ELC.setActive(true); ELC.setCuts(state.bcut); }   // la primera vez, la caja de fusibles abierta
    state.thermT = performance.now();
    if (state.focus && !Object.keys(PARTS).some(id => matchFocus(PARTS[id], state.focus) && W.anchors[id] && inMode(id))) state.focus = null;
    for (const id in labelEls) labelEls[id].hidden = true;
    animUpd(); updateCutPlanes(); computeAnchors();
    if (VAN.ground) VAN.ground.visible = !E;
    applyMaterials(); touched = false; setView('iso', false);
    onSelect && onSelect(null);
  }

  return {
    select,
    setFocus(sys, { fly = true } = {}) {
      state.focus = sys; if (state.sel && sys && !matchFocus(PARTS[state.sel], sys)) state.sel = null; applyMaterials();
      if (!fly) return;
      const E = state.mode === 'eng';
      if (sys) { const b = new THREE.Box3(); Object.keys(PARTS).forEach(id => { if (matchFocus(PARTS[id], sys) && W.partBoxes[id] && inMode(id)) b.union(W.partBoxes[id]); }); if (!b.isEmpty()) fitTo(b, viewDir(), sys === 'carroceria' ? 1.04 : 1.18); }
      else fitTo(E ? W.engBox : state.mode === 'brk' ? W.brkBox : state.mode === 'tra' ? W.traBox : state.mode === 'ref' ? W.refBox : state.mode === 'sus' ? W.susBox : W.allBox, viewDir(), 1.04);
    },
    setColorMode(m) { state.colorMode = m; applyMaterials(); },
    setBody(m) { state.body = m; applyMaterials(); },
    setExplode(t) { state.explode = t; applyExplode(); },
    setLabels(on) { state.labels = on; requestRender(); },
    setRunning(on) { setEngine(on, 'van'); },
    isRunning: () => state.engineOn,
    setView,
    setMode, getMode: () => state.mode,
    has: id => !!W.anchors[id] && inMode(id),
    isEng: isEngPart, isBrk: isBrkPart, isCal: isCalPart, isAli: isAliPart, inMode,
    inModeOf: (m, id) => (m === 'eng' ? isEngPart(id) : SUBPARTS[m] ? SUBPARTS[m].has(id) : !!W.anchors[id] || W.meshes.some(x => x.userData.part === id)),
    drive(o) { o = { ...(o || {}) }; const r = DR.set(o); if ('on' in o) setEngine(DR.state.sim.on, 'tra'); last = performance.now(); requestRender(); return r; },
    get driveState() { return DR.state; },
    debugDrive(sec) { for (let t = 0; t < sec; t += 1 / 30) DR.tick(1 / 30, (aF, aR, aRL) => VAN.setWheels(aF, aR, aRL)); onDrive && onDrive(DR.result); requestRender(); return DR.result; },   // adelanta la simulación (pruebas)
    fuel(o) { o = { ...(o || {}) }; if ('on' in o) { setEngine(o.on, 'ali'); delete o.on; } const r = FU.set(o); last = performance.now(); requestRender(); return r; },
    cool(o) { o = { ...(o || {}) }; if ('on' in o) { setEngine(o.on, 'ref'); delete o.on; } const r = CO.set(o); HT.recompute(); FU.recompute(); last = performance.now(); requestRender(); return r; },
    get coolState() { return CO.state; },
    debugCool(sec) { const r = CO.debug(sec); onCool && onCool(r); requestRender(); return r; },   // adelanta la simulación (pruebas)
    get fuelState() { return FU.state; },
    heat(o) {
      o = { ...(o || {}) };
      if ('on' in o) { setEngine(o.on, 'cal'); delete o.on; }
      const co = {}; for (const k of ['fail', 'amb']) if (k in o) { co[k] = o[k]; delete o[k]; }
      if (Object.keys(co).length) CO.set(co);
      const r = HT.set(o); last = performance.now(); requestRender(); return r;
    },
    setEngine(on) { setEngine(on, 'van'); },
    get engineOn() { return state.engineOn; },
    get heatState() { return HT.state; },
    settleHeat() { const r = HT.settle(); requestRender(); return r; },          // deja los mandos en su lugar, sin esperar que lleguen
    // eléctrico: llave, luces, accesorios, radio, fallas y carga de la batería (lo mismo en todas las vistas)
    elec(o) {
      o = { ...(o || {}) }; const S = ELC.st;
      if ('fail' in o) setElecFail(o.fail);
      if ('key' in o) setKey(o.key);
      if (o.crank) crankStart();
      if ('soc' in o) S.soc = Math.max(0, Math.min(1, +o.soc));
      if (o.radio) Object.assign(S.radio, o.radio);
      if ('showI' in o) ELC.showFlow(!!o.showI);
      if ('lighter' in o) S.lighter = o.lighter ? 14 : 0;                // el encendedor salta solo cuando calienta (≈ 14 s, est.)
      if ('fan' in o) { CO.set({ heat: { fan: o.fan } }); HT.recompute(); }   // el ventilador es el de la calefacción
      if ('pedal' in o) FU.set({ pedal: o.pedal });                        // el acelerador es el de Alimentación
      for (const k of ['lights', 'turn', 'hazard', 'wipers', 'horn', 'inner', 'brake', 'reverse']) if (k in o) S[k] = o[k];
      const r = elecNow(); last = performance.now(); requestRender(); return r;
    },
    get elecState() { return ELC.st; },
    get elecResult() { return ELC.result; },
    crankPreview() { return ELC.crankAt(elecInputs()); },                // cómo sería la partida ahora, sin darla
    get elecFail() { return elecFail(); },
    get cranking() { return state.crank; },
    debugElec(sec) { for (let t = 0; t < sec; t += 1 / 30) elecAdvance(1 / 30); requestRender(); return ELC.result; },   // adelanta la simulación (pruebas)
    // suspensión y dirección: volante, camino, velocidad, carga, presiones y fallas (la carga y las presiones son las de todas las vistas)
    sus(o) {
      o = { ...(o || {}) };
      if (o.moving && !state.engineOn && !setEngine(true, 'sus')) { delete o.moving; }   // para andar hay que tener el motor en marcha
      const r = SUSV.set(o); last = performance.now(); requestRender(); return r;
    },
    get susResult() { return SUSV.result; },
    get susState() { return SUSV.sim.st; },
    susFreq: () => SUSV.sim.freq(), susRearGap: () => SUSV.sim.rearGap(),
    debugSusPose() { const cg = SUSV.groups.delantera[0], f = new THREE.Vector3(1, 0, 0).applyQuaternion(cg.quaternion); return { root: [...W.root.position.toArray(), ...W.root.quaternion.toArray()].map(v => +v.toFixed(5)), fl: +(Math.atan2(-f.z, f.x) * 180 / Math.PI).toFixed(2) }; },
    debugSus(sec) { for (let t = 0; t < sec; t += 1 / 60) SUSV.tick(1 / 60); onSus && onSus(SUSV.result); requestRender(); return SUSV.result; },   // adelanta la simulación (pruebas)
    // frenos
    brake(o) { const r = BR.set(o || {}); last = performance.now(); requestRender(); return r; },
    brakeTest() { BR.startStop(); last = performance.now(); requestRender(); },
    brakeAbort() { BR.stopSeq(); requestRender(); },
    get brakeState() { return BR.state; },
    setBCut,
    setCut(c) { state.cut = c; updateCutPlanes(); applyMaterials(); },
    setSpeed(k) { state.speed = k; },
    stepTo(deg) { state.theta = deg * Math.PI / 180; animUpd(); onTick && onTick(state.theta, state.mode); requestRender(); },
    get state() { return state; },
    debugTheme(t) { setStage(t); applyMaterials(); requestRender(); },   // prueba de paletas del escenario
    debugCam(v) { animateCam(new THREE.Vector3(v[0], v[1], v[2]), new THREE.Vector3(v[3], v[4], v[5]), 0); },
    debugLoop() { return { d: +camera.position.distanceTo(controls.target).toFixed(4), p: camera.position.toArray().map(v => +v.toFixed(4)), tween: !!tween, raf: !!raf, running: state.running, brk: BR.state.seq, pedalF: BR.state.pedalF, heat: BR.state.heat, v: BR.state.v }; },
    debugIds() { return Object.keys(W.partBoxes); },   // pruebas: piezas que existen en el modelo
    debugBox(id) { const b = W.partBoxes[id]; return b ? [b.min.toArray(), b.max.toArray()] : null; },
    debugHide(parts = [], lines = true) { const set = new Set(parts); W.meshes.forEach(m => { const h = set.has(m.userData.part); if (h && m.visible) { m.visible = false; m.userData.hid = true; } else if (!h && m.userData.hid) { m.visible = true; m.userData.hid = false; } }); VAN.body.seams.visible = lines; requestRender(); },   // pruebas: esconde piezas y juntas
    debugPoke(tol = 0.0005) {   // pruebas: piezas de adentro que asoman por la cara delantera (|z| < 0,56 m, alto 0,6–1,17 m)
      const out = {}, v = new THREE.Vector3(), fp = VAN.body.facePt;
      W.meshes.forEach(m => {
        if (!m.visible || (m.userData.body && m.userData.body !== 'int')) return;   // la carrocería por fuera no cuenta; los forros y el tablero sí
        const p = m.geometry.attributes.position; m.updateWorldMatrix(true, false);
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
          if (v.x < 0.5 || Math.abs(v.z) > 0.56 || v.y < 0.6 || v.y > 1.17) continue;
          const d = v.x - fp(v.y, v.z, 0).p.x;
          if (d > tol) { const k = m.userData.part; if (!out[k] || out[k][0] < d) out[k] = [+d.toFixed(4), +v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)]; }
        }
      });
      return out;
    },
    debugStats() { renderer.render(scene, camera); return { meshes: W.meshes.length, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; },
    // vista en perspectiva con la cámara estimada de una foto (pos, target, fov vertical en grados)
    debugPersp({ pos, target, fov = 44, w = 1659, h = 2212, bg = '#000000' }) {
      const cam = new THREE.PerspectiveCamera(fov, w / h, 0.05, 60); cam.position.set(...pos); cam.lookAt(...target);
      const old = renderer.getSize(new THREE.Vector2()), oldPR = renderer.getPixelRatio(), oldBg = scene.background;
      renderer.setPixelRatio(1); renderer.setSize(w, h, false); if (bg) scene.background = new THREE.Color(bg);
      const g = VAN.ground; const gv = g ? g.visible : null; if (g) g.visible = false;
      renderer.render(scene, cam);
      const url = renderer.domElement.toDataURL('image/png');
      if (g) g.visible = gv; scene.background = oldBg; renderer.setPixelRatio(oldPR); renderer.setSize(old.x, old.y, false); needs = true;
      return url;
    },
    // vista ortográfica para comparar con fotos de plano: dir 'left' | 'front' | 'rear'; ppm = píxeles por metro
    debugOrtho({ dir = 'left', ppm = 504, w = 1659, h = 2212, cx = 0, cy = 1.24, bg = '#000000' } = {}) {
      const cam = new THREE.OrthographicCamera(-w / 2 / ppm, w / 2 / ppm, h / 2 / ppm, -h / 2 / ppm, 0.1, 50);
      if (dir === 'left') { cam.position.set(cx, cy, -20); cam.lookAt(cx, cy, 0); }
      else if (dir === 'front') { cam.position.set(20, cy, cx); cam.lookAt(0, cy, cx); }
      else { cam.position.set(-20, cy, cx); cam.lookAt(0, cy, cx); }
      const old = renderer.getSize(new THREE.Vector2()), oldPR = renderer.getPixelRatio(), oldBg = scene.background;
      renderer.setPixelRatio(1); renderer.setSize(w, h, false); scene.background = new THREE.Color(bg);
      const g = VAN.ground; const gv = g ? g.visible : null; if (g) g.visible = false;
      renderer.render(scene, cam);
      const url = renderer.domElement.toDataURL('image/png');
      if (g) g.visible = gv; scene.background = oldBg; renderer.setPixelRatio(oldPR); renderer.setSize(old.x, old.y, false); needs = true;
      return url;
    },
  };
}
