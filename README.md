# Modelo 3D interactivo Super Carry 1000cc

![Furgón Super Carry en rayos X con el motor y los sistemas a la vista](docs/preview.png)

**[Ver el modelo en 3D →](https://roberto-larregla.github.io/super-carry-3D/)**

Modelo 3D interactivo de mi **Suzuki Super Carry 1000 (SK410) 1996**: furgón ciego, volante a la izquierda, caja de 5 velocidades y carburador no catalítico.

Incluye la carrocería medida en fotos del furgón, el motor F10A completo en su lugar (con corte, rayos X y animación), los frenos en detalle (pedal, servo, bomba tándem, discos, tambores y freno de mano, con presión, cortes, fallas y desgaste), la calefacción en detalle (caja, ventilador, toma de aire, salidas y mandos, con el recorrido del aire y del agua), la alimentación en detalle (estanque, bomba, líneas, carburador en corte, acelerador y ahogador, con el recorrido de la bencina y del aire), la transmisión, la refrigeración, el sistema eléctrico en detalle (batería, partida, carga, encendido, fusibles, luces, tablero, radio y parlantes, con la corriente animada) y la suspensión y dirección en detalle (McPherson, paquetes de resortes, la dirección del manual con su palanca central, baches, lomos de toro, curvas, carga y neumáticos), todos compartiendo un solo motor, una sola batería y una sola carga, todos los sistemas, el mapa de sensores, diagramas animados, ficha técnica, plan de mantención, diagnóstico y un mapa de qué tan preciso es cada dato mostrado.

## Cómo está hecho

| Archivo | Qué tiene |
|---|---|
| `src/data.js` | Piezas, descripciones, datos técnicos, fuentes, mantención, diagnóstico y precisión de cada dato |
| `src/body3d.js` | Carrocería medida en las fotos, luces, parachoques, parrilla y ruedas |
| `src/van3d.js` | Chasis, suspensión, dirección, embrague con su pedal y piola, escape, eléctrico e interior |
| `src/brakes3d.js` | Frenos completos: pedal, servofreno, bomba tándem, depósito, cañerías, válvula DSP, discos, tambores y freno de mano |
| `src/brakesim.js` | Cálculo simple del frenado: del pie a la presión, la desaceleración y el recorrido del pedal |
| `src/heater3d.js` | Calefacción: caja, ventilador, radiador, compuertas, llave de agua, toma de aire, ductos, salidas y mandos, con el aire y el agua animados |
| `src/heatersim.js` | Cálculo simple de la calefacción: temperatura de cada salida según los mandos |
| `src/fuel3d.js` | Alimentación: estanque, filtro, bomba, líneas, cánister, carburador por dentro, pedal del acelerador y ahogador, con la bencina y el aire animados |
| `src/fuelsim.js` | Cálculo simple de la alimentación: mezcla, vacío, rpm y consumo según el pedal y el ahogador |
| `src/drive3d.js` | Tren motriz: embrague, caja de 5 marchas con sus engranajes, sincronizadores y horquillas, palanca y cables, cardán, diferencial y palieres |
| `src/drivesim.js` | Dientes y relaciones de la caja y el diferencial, y un cálculo simple de motor, embrague y furgón para pasar los cambios |
| `src/cool3d.js` | Refrigeración: radiador, bomba, ventilador, termostato, mangueras y depósito, con el agua y el aire animados |
| `src/coolsim.js` | Temperatura del agua, termostato, presión y depósito; es el estado del motor que comparten todas las vistas |
| `src/ele3d.js` | Eléctrico: chapa, caja de fusibles, destellador, bocina, limpiaparabrisas, radio, parlantes, antena, arneses, tablero y ampolletas, con la corriente animada |
| `src/elecsim.js` | Batería, alternador, regulador, partida, consumos por fusible, destellador, encendido y radio |
| `src/sus3d.js` | Suspensión y dirección: bastidor, puntales, manguetas, bandejas, tirantes, barra estabilizadora, caja de dirección, palanca central, barras, paquetes de resortes, amortiguadores y topes; la carrocería y las ruedas se mueven con el camino |
| `src/sussim.js` | Geometría de la dirección (34° / 28°, 4,1 m), la carrocería sobre sus ruedas (baches, lomos de toro, curvas), la carga que comparten Frenos y Transmisión y los neumáticos (capacidad según la presión, huella y desgaste) |
| `src/motor.js` | Lo que comparten las simulaciones: torque, poleas de la correa y presión de aceite |
| `src/engine3d.js` | Motor F10A completo |
| `src/viewer3d.js` | Visor 3D (three.js): vistas, cortes, despiece, colores y selección |
| `src/main.js` | Interfaz: panel con Sistemas, Piezas, Sensores y Datos, hoja deslizable en el celular y controles del visor |
| `src/diagrams/` | Diagramas animados, mapa de sensores y mapa de precisión |
| `src/styles/` | Estilos: `app.css` (interfaz, paleta crema, rojo teja, mostaza y petróleo) y `diagramas.css` |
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
