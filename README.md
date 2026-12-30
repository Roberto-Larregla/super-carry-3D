# Modelo 3D interactivo Super Carry 1000cc

![Furgón Super Carry en rayos X con el motor y los sistemas a la vista](docs/preview.png)

**[Ver el modelo en 3D →](https://roberto-larregla.github.io/super-carry-3D/)**

Modelo 3D interactivo de mi **Suzuki Super Carry 1000 (SK410) 1996**: furgón ciego, volante a la izquierda, caja de 5 velocidades y carburador no catalítico.

Incluye:

- **Carrocería** medida en fotos del furgón, con las puertas, el portalón y la cabina por dentro.
- **Chasis, suspensión y dirección:** el bastidor del plano del manual con la cuna del motor, McPherson adelante, paquetes de resortes atrás y la dirección con su palanca central. Se prueba con baches, lomos de toro, curvas, carga y neumáticos.
- **Motor F10A** completo y en su lugar, con corte, rayos X y animación.
- **Alimentación:** estanque, filtro, bomba, líneas, carburador en corte, acelerador y ahogador, con el recorrido de la bencina y del aire.
- **Transmisión:** embrague, caja de 5 marchas por dentro, cardán y puente trasero, pasando los cambios.
- **Frenos:** pedal, servofreno, bomba tándem, discos, tambores y freno de mano, con presión, cortes, fallas y desgaste.
- **Refrigeración:** radiador, ventilador, bomba, termostato y depósito, con la temperatura en marcha.
- **Calefacción:** caja con sus compuertas, la palanca y las piolas que las mueven, ventilador, ductos y mandos, con el recorrido del aire y del agua en cada modo.
- **Eléctrico:** batería, partida, carga, encendido, fusibles, luces, tablero, radio y parlantes, con la corriente animada.
- **Escape:** múltiple, catalizador, silenciador, gomas y protectores de calor.

Todo comparte un solo motor, una sola batería y una sola carga. Trae además el mapa de sensores, diagramas animados, ficha técnica, plan de mantención, diagnóstico y un mapa de qué tan preciso es cada dato.

## Modelo 1992 (no catalítico)

Se elige en la pestaña Sistemas o con `?modelo=1992` en la dirección. El de 1996 es el que se ve por defecto y no cambia.

Qué cambia en el de 1992: caja de 4 velocidades, encendido por platinos, escape sin catalizador ni sensor de oxígeno, faros redondos de 7 pulgadas, letrero SUPER CARRY y pintura azul. Las diferencias de datos están en `src/data92.js`; las de la geometría, en los `if (ES92)`.

Falta confirmar en el furgón: la forma exterior de la caja de 4, la relación del diferencial, los números de parte del distribuidor (vienen de un catálogo que no es específico de Chile), el silenciador delantero, los neumáticos, el interior y el tono de azul. El frente se dibujó a partir de una foto de referencia.

## Cómo está hecho

| Archivo | Qué tiene |
|---|---|
| `src/data.js` | Piezas, descripciones, datos técnicos, fuentes, mantención, diagnóstico y precisión de cada dato |
| `src/body3d.js` | Carrocería medida en las fotos, luces, parachoques, parrilla y ruedas |
| `src/inner3d.js` | Carrocería por dentro: pilares, contrapuertas, zócalos, marco del portalón, burletes y tapiz del techo |
| `src/doors3d.js` | Puertas por dentro: forros, manillas, alzavidrios, chapas, bisagras, rieles y rodillos de las correderas, y amortiguadores del portalón |
| `src/dash3d.js` | Tablero: visera de los relojes, bandeja, guantera, rejillas, casilleros, hueco de la radio y cenicero |
| `src/steer3d.js` | Volante, cubierta de la columna, palancas y chapa |
| `src/seatbox3d.js` | Plataforma de los asientos con su frente, y consola |
| `src/cabin3d.js` | Asientos con su reclinador, cinturones, parasoles, espejo interior y agarraderas |
| `src/van3d.js` | Arma el furgón: motor en su lugar, embrague con su pedal y piola, batería, bobina e interior |
| `src/exhaust3d.js` | Escape: tubo delantero, catalizador, silenciador, gomas de las que cuelga y protectores de calor |
| `src/brakes3d.js` | Frenos completos: pedal, servofreno, bomba tándem, depósito, cañerías, válvula DSP, discos, tambores y freno de mano |
| `src/pedals3d.js` | Soporte de los pedales y de la columna de dirección, con los brazos de los pedales de freno y embrague |
| `src/brakesim.js` | Cálculo simple del frenado: del pie a la presión, la desaceleración y el recorrido del pedal |
| `src/heater3d.js` | Calefacción: mandos del tablero con sus tres piolas, llave de agua y mangueras, y el movimiento de las compuertas, con el aire y el agua animados |
| `src/heatbox3d.js` | Caja de la calefacción: ventilador, resistencia, radiador, compuertas y la palanca con ranuras que las mueve |
| `src/heatduct3d.js` | Ductos de la caja a las rejillas y al parabrisas, y toma de aire |
| `src/heatersim.js` | Cálculo simple de la calefacción: temperatura de cada salida según los mandos |
| `src/fuel3d.js` | Alimentación: estanque, filtro, bomba, líneas, cánister, carburador por dentro, pedal del acelerador y ahogador, con la bencina y el aire animados |
| `src/fuelsim.js` | Cálculo simple de la alimentación: mezcla, vacío, rpm y consumo según el pedal y el ahogador |
| `src/drive3d.js` | Tren motriz: embrague, caja de 5 marchas con sus engranajes, sincronizadores y horquillas, cables de cambio, cardán, diferencial y palieres |
| `src/axle3d.js` | Puente trasero: carcasa, portador, piñón y corona, satélites, palieres y sus rodamientos |
| `src/shift3d.js` | Palanca de cambios con su base, mecanismo y fuelle |
| `src/drivesim.js` | Dientes y relaciones de la caja y el diferencial, y un cálculo simple de motor, embrague y furgón para pasar los cambios |
| `src/cool3d.js` | Refrigeración: radiador, bomba, ventilador, termostato, mangueras y depósito, con el agua y el aire animados |
| `src/coolsim.js` | Temperatura del agua, termostato, presión y depósito; es el estado del motor que comparten todas las vistas |
| `src/ele3d.js` | Eléctrico: chapa, caja de fusibles, destellador, bocina, radio, parlantes, antena, arneses, tablero y ampolletas, con la corriente animada |
| `src/lights3d.js` | Luces del techo y de la patente |
| `src/wiper3d.js` | Limpiaparabrisas: motor, biela, varillaje y ejes, que mueven las plumillas |
| `src/elecsim.js` | Batería, alternador, regulador, partida, consumos por fusible, destellador, encendido y radio |
| `src/frame3d.js` | Bastidor: largueros, travesaños, torres y marco de la suspensión, según el plano del manual; las alturas de atrás, de fotos de un furgón gemelo |
| `src/floor3d.js` | Zona de carga: escalón con su tapa al motor, piso, cajas de rueda y tapa de la batería |
| `src/spare3d.js` | Rueda de repuesto con su cuna, su gancho y su cable |
| `src/tire3d.js` | Neumáticos |
| `src/mounts3d.js` | Cuna del motor, soportes de goma del motor y soporte de la caja |
| `src/sus3d.js` | Suspensión y dirección: puntales, manguetas, bandejas, tirantes, barra estabilizadora, caja de dirección, palanca central, barras, paquetes de resortes, amortiguadores y topes; la carrocería y las ruedas se mueven con el camino |
| `src/sussim.js` | Geometría de la dirección (34° / 28°, 4,1 m), la carrocería sobre sus ruedas (baches, lomos de toro, curvas), la carga que comparten Frenos y Transmisión y los neumáticos (capacidad según la presión, huella y desgaste) |
| `src/motor.js` | Lo que comparten las simulaciones: torque, poleas de la correa y presión de aceite |
| `src/engine3d.js` | Motor F10A completo, por dentro y por fuera, medido en los cortes del manual |
| `src/geom.js` | Medidas que comparten las vistas y los esquemas: lugar del motor, cilindros, correas, columna de dirección, puntales, estanque y altura del piso de carga |
| `src/viewer3d.js` | Visor 3D (three.js): vistas, cortes, despiece, colores y selección |
| `src/main.js` | Interfaz: panel con Sistemas, Piezas, Sensores y Datos, hoja deslizable en el celular y controles del visor |
| `src/diagrams/` | Diagramas animados, mapa de sensores y mapa de precisión |
| `src/styles/` | Estilos: `app.css` (interfaz: mandos como el plástico del tablero y panel como la hoja del manual, en blanco, azul marino y ámbar) y `diagramas.css` |
| `index.template.html` | Estructura de la página |
| `build.mjs` | Arma el archivo único (JavaScript, tipografías y código fuente adentro) |
| `tools/` | Pruebas y capturas con Playwright |

## Precisión

Cada pieza tiene tres notas (ubicación, forma y medidas, datos) en `QUAL` dentro de `src/data.js`, que se muestran en *Datos → Precisión* y en *Color → Precisión* del visor. La lista `NEEDS` dice qué fotos o medidas subirían la precisión.

## Licencias y fuentes

- [three.js](https://threejs.org) — licencia MIT.
- Tipografías Archivo y Michroma — SIL Open Font License 1.1 (textos en `fonts/`).
- Parte de los datos técnicos viene del manual de servicio del Suzuki SK410; el resto, del catálogo de repuestos OEM y de las fuentes listadas en la página.

Modelo conceptual con fines educativos: antes de intervenir frenos, dirección, combustible, o cualquier otro cambio importante confirma los datos en el manual de taller original.
