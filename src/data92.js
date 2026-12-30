// Diferencias del SK410 de 1992 no catalítico respecto del 1996: caja de 4, platinos, escape sin catalizador y faros redondos.
// Cambia los datos del 1996 en su lugar. Fuentes: manual de servicio (versión de platinos), catálogo de repuestos y el dueño.
export function aplicar92({ SRC, PARTS, SPECS, DIAG, NEEDS, SENSORS, GEARS, TIRES }) {
  SRC.D92 = { short: 'Este 1992', kind: 'usr', title: 'Dato del dueño del furgón de 1992' };
  SRC.CAT4 = { short: 'Catálogo caja 4', kind: 'oem', title: 'Catálogo de repuestos Suzuki SK410 tipo 1, lámina 34 (partsouq): caja de 4 velocidades. No es específico de Chile', url: 'https://partsouq.com/' };
  SRC.CATD = { short: 'Catálogo distribuidor', kind: 'oem', title: 'Catálogo de repuestos Suzuki SK410, lámina 47 (partsouq): distribuidor con platinos. No es específico de Chile', url: 'https://partsouq.com/' };

  for (const id of ['controlador', 'sonda', 's_termo']) { delete PARTS[id]; const i = SENSORS.indexOf(id); if (i >= 0) SENSORS.splice(i, 1); }
  for (const n of NEEDS) n.parts = n.parts.filter(id => PARTS[id]);
  const set = (id, o) => Object.assign(PARTS[id], o);
  const sin = (id, re) => { PARTS[id].d = PARTS[id].d.filter(r => !re.test(r[0])); };
  const swap = (id, campo, de, a) => { PARTS[id][campo] = PARTS[id][campo].replace(de, a); };
  const row = (sys, label, value, src, newLabel) => { const rows = SPECS.find(s => s.sys === sys).rows, i = rows.findIndex(r => r[0] === label); if (i < 0) return; if (value === null) rows.splice(i, 1); else rows[i] = [newLabel || label, value, src]; };

  // ── caja de 4 velocidades ──
  GEARS.splice(4, 1);
  PARTS.emb_disco.f = PARTS.emb_disco.f.map(x => x.replace('en 4.ª o 5.ª', 'en 4.ª'));
  set('caja', { desc: 'Caja manual de 4 marchas hacia adelante y marcha atrás, apernada detrás del motor. Adelante lleva la campana que cubre el embrague y al medio la carcasa con los dos ejes en baño de aceite. La forma exterior del modelo es la de la caja de 5 del manual: falta confirmar en qué cambia la de 4.' });
  PARTS.caja.d = PARTS.caja.d.filter(r => !/velocidades en Chile/.test(r[0]));
  PARTS.caja.d[0] = ['Relaciones', '1.ª 3,652 · 2.ª 1,947 · 3.ª 1,423 · 4.ª 1,000 · R 3,466', 'CAT4'];
  swap('caja_intermediario', 'desc', 'el de 1.ª (15), el de marcha atrás (18) y el de 5.ª (44)', 'el de 1.ª (15) y el de marcha atrás (18)');
  swap('caja_secundario', 'desc', 'marcha atrás (41) y 5.ª (23)', 'marcha atrás (41)');
  sin('caja_secundario', /^5\.ª/); sin('caja_sincros', /5\.ª/);
  set('caja_sincros', { desc: 'Dos conjuntos sincronizados, el de baja (1.ª y 2.ª) y el de alta (3.ª y 4.ª), y un manguito para la marcha atrás. Cada sincronizador tiene un cubo estriado al eje principal, un manguito que se desliza sobre él y un anillo de bronce a cada lado.' });
  set('caja_horquillas', { desc: 'Tres ejes selectores corren a lo largo de la caja, cada uno con su horquilla metida en la ranura de un manguito: baja, alta y marcha atrás. Arriba, un eje atravesado lleva el dedo que los mueve.' });

  swap('palanca', 'desc', '1.ª, 3.ª y 5.ª hacia adelante', '1.ª y 3.ª hacia adelante');
  PARTS.palanca.d = PARTS.palanca.d.map(r => r[0] === 'Rejilla' ? ['Rejilla', '1-3 arriba · 2-4-R abajo', 'D92'] : r);

  // ── encendido por platinos ──
  set('distribuidor', { name: 'Distribuidor con platinos', desc: 'Va enchufado en ángulo recto en una caja de engranajes al final de la culata y gira a la mitad de la velocidad del cigüeñal. Adentro, una leva de 4 puntas abre los platinos: cada apertura corta la corriente de la bobina y salta la chispa. El condensador evita que los contactos se quemen. Adelanta la chispa con contrapesos centrífugos y una cápsula de vacío.',
    m: ['Revisar y ajustar la separación de los platinos (0,4–0,5 mm) cada 10.000 km (recomendación), y después verificar el punto a 900 rpm.', ...PARTS.distribuidor.m],
    f: ['No hay chispa o falla: platinos quemados, sucios o mal calibrados, condensador o bobina.', 'Tironeo en lluvia: humedad o grietas en la tapa.'] });
  sin('distribuidor', /Distribuidor \(Chile|Módulo de encendido|Versión de platinos/);
  PARTS.distribuidor.d.unshift(['Distribuidor', '33100-85210 (según mercado hay otros códigos)', 'CATD'], ['Platinos', '33102-75110 · separación 0,4–0,5 mm · cierre 52° ± 3°', 'CATD'], ['Condensador', '0,25 µF · 33261-73010 o 33261-77090 según mercado', 'CATD']);
  const S = PARTS.s_senal;
  Object.assign(S, { name: 'Platinos y condensador', short: 'Platinos', desc: 'Interruptor mecánico dentro del distribuidor: la leva de 4 puntas lo abre y cierra, y con cada apertura la bobina genera la chispa.',
    d: [['N.º de parte', '33102-75110', 'CATD'], ['Separación', '0,4–0,5 mm', 'MAN'], ['Ángulo de cierre', '52° ± 3°', 'MAN'], ['Condensador', '0,25 µF', 'MAN']],
    m: ['Limpiar y calibrar los contactos; cambiarlos junto con el condensador.'], f: ['Motor que no parte o falla parejo: contactos quemados o sin separación.'] });
  Object.assign(S.sensor, { mide: 'Cuándo dar la chispa', tipo: 'Contactos mecánicos abiertos por una leva', va: 'Primario de la bobina', prueba: 'Medir la separación con lámina de 0,4–0,5 mm y mirar que los contactos no estén quemados.' });
  swap('bobina', 'desc', 'Cuando el módulo corta la corriente del primario', 'Cuando los platinos cortan la corriente del primario');
  set('bobina', { f: ['Falla en caliente que desaparece al enfriar: bobina o condensador.'] });
  row('electrico', 'Encendido (Chile, catalítico)', null); row('electrico', 'Encendido (manual)', 'Platinos 0,4–0,5 mm, cierre 52° ± 3°, condensador 0,25 µF', 'MAN', 'Encendido');
  row('sensores', 'Encendido', 'Platinos en el distribuidor', 'D92'); row('sensores', 'Sensor de oxígeno (original)', null);
  for (const d of DIAG) d.c = d.c.map(c => c.replace('módulo de encendido, generador de señal o bobina', 'platinos, condensador o bobina'));

  // ── sin catalizador ──
  const pot = PARTS.bloque.d.findIndex(r => r[0] === 'Potencia (catalítico)'); if (pot >= 0) PARTS.bloque.d[pot] = ['Potencia (no catalítico)', '32 kW / 44 CV', 'UK'];
  swap('carburador', 'desc', /El original catalítico chileno[^]*$/, 'Es un carburador sin control electrónico.');
  set('catalizador', { name: 'Silenciador delantero', short: 'Silenciador delantero', desc: 'Silenciador chico en el lugar donde los catalíticos llevan el convertidor. Su presencia y forma se tomaron de un furgón gemelo sin catalizador: conviene confirmarlo mirando por debajo.',
    d: [['Lugar en el modelo', 'Al costado del cajón de la batería (furgón gemelo, ± 3 cm)', 'GEM']], m: ['Revisar que no tenga óxido ni fugas.'], f: ['Ruido de escape fuerte: lata perforada.'] });
  sin('silenciador', /N\.º original/); swap('silenciador', 'desc', 'Desde el catalizador', 'Desde el silenciador delantero');
  swap('gomas_escape', 'desc', 'junto al catalizador', 'junto al silenciador delantero');
  PARTS.gomas_escape.d = PARTS.gomas_escape.d.map(r => [r[0].replace('catalizador', 'silenciador delantero'), r[1], r[2]]);
  swap('protectores_calor', 'desc', 'sobre el catalizador', 'sobre el silenciador delantero');
  set('protectores_calor', { f: [PARTS.protectores_calor.f[0], 'Piso muy caliente sobre el escape: falta un protector.'] });
  set('carburador', { name: 'Carburador', d: PARTS.carburador.d.filter(r => !/catalítico|Original/i.test(r[0] + r[1])) });
  row('motor', 'Potencia', '44 CV (32 kW) a 5.300 rpm (no catalítico)', 'UK');
  row('combustible', 'Carburador original (Chile)', null); row('combustible', 'Carburador actual', 'Mikuni no catalítico; número sin confirmar', 'D92', 'Carburador de este furgón');
  row('escape', 'Catalizador', 'No lleva', 'D92'); row('escape', 'Sensor de oxígeno', null); row('escape', 'Catalizador y silenciador', null);
  row('escape', 'Orden', 'Múltiple → tubo de dos conductos → brida con resortes → silenciador delantero → tubo sobre el puente → silenciador → cola', 'GEM');
  row('transmision', 'Caja', '4 velocidades y marcha atrás', 'D92'); row('transmision', 'Pares de cada marcha', '1.ª 36/15 · 2.ª 32/25 · 3.ª 29/31 · 4.ª directa · R 41/18', 'CAT4'); row('transmision', 'Relaciones totales', '3,652 · 1,947 · 1,423 · 1,000 · R 3,466', 'CAT4');
  row('transmision', 'Velocidad por 1.000 rpm en 5.ª', null);
  row('chasis', 'Neumáticos', 'De fábrica: 155R12-6PR (falta confirmar los de este furgón)', 'MAN');

  // ── carrocería ──
  swap('carroceria', 'desc', /Faros rectangulares[^;]*;/, 'Faros redondos de 7 pulgadas en marcos negros; letrero SUPER CARRY bajo el parabrisas;');
  swap('carroceria', 'desc', / Un 1996 corresponde[^.]*\./, '');
  sin('carroceria', /1996/);
  PARTS.carroceria.d.unshift(['Faros', 'Redondos Silvin de 7 pulgadas', 'D92'], ['Frente', 'Dibujado desde una foto de referencia de otro furgón: medidas aproximadas', 'GEN']);
  PARTS.carroceria.d = PARTS.carroceria.d.filter(r => !/Faros cuadrados|Origen de un/.test(r[0]) && !/Desde 1996|Marcos de los faros/.test(r[1]));
  set('ruedas', { desc: 'Llantas y neumáticos tomados del modelo de 1996: falta confirmar los de este furgón.' });

  const t = TIRES.findIndex(x => x.id === '155R12'); TIRES.unshift(...TIRES.splice(t, 1));
  TIRES[0].label = '155 R12 (de fábrica)'; const u = TIRES.find(x => x.id === '175/70R13'); if (u) u.label = '175/70 R13';
}
