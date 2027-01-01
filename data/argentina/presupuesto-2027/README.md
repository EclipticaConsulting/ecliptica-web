# Presupuesto 2027 de Argentina: datos para la web

Fuente única: **Proyecto de Ley de Presupuesto General de la Administración Nacional 2027**, enviado por el Ejecutivo el 15-09-2026 (Mensaje, articulado y planillas anexas; 251 páginas). Archivo `proyecto_de_ley_de_presupuesto_2027.pdf` en el Drive de Luis, carpeta Argentina. Lectura del 31-12-2026. Las páginas que se citan son las del PDF (1 a 251), no la numeración interna del documento.

Montos en **millones de pesos**, enteros, como los traen las planillas (redondeadas al millón). Los totales exactos en pesos del articulado van en `total_exacto_pesos`. Porcentajes como fracción (0,25 = 25 %).

## Es el proyecto, no la ley sancionada

El Congreso sancionó el presupuesto el 22-12-2026 con cambios: universidades de $7,35 a $9,3 billones (Senado), unos $2,6 billones más de créditos en total (La Nación) y otros cambios en el articulado (ver `../estado_tramite.md`). Las planillas de la ley sancionada no están disponibles todavía (no se encontró publicación en el Boletín Oficial al 31-12-2026). Todo lo de esta carpeta sale del proyecto. Cuando salga la ley, hay que repetir la extracción con los mismos scripts.

## Tipo de cambio

Montos en dólares solo de referencia, a **$1.630 por US$**: cierre del dólar mayorista del 30-12-2026, última rueda del año, según MinutoUno y Urgente24 (prensa). Se pidió la referencia de la Comunicación A 3500 del BCRA, pero bcra.gob.ar no se pudo abrir desde este entorno. La A 3500 es el promedio de la rueda y puede diferir en centavos: cuando se tenga, cambiar `TC` en `scripts/build.py` y `scripts/build2.py` y volver a correrlos. El proyecto supone $1.847,6 a diciembre de 2027 (p. 34).

## Archivos

- `presupuesto-2027.json`: índice. Total, recursos, resultado, conciliación, gasto por carácter institucional y por finalidad, los tres grupos de jurisdicciones, supuestos macro y la lista de las 15 jurisdicciones ordenada por monto (con lo vigente 2026 y la variación según el Mensaje, p. 93).
- `jurisdicciones/<id>.json`: una por jurisdicción (15).
- `recursos-2027.json`: recursos por carácter económico, impuestos que quedan a la Administración Nacional, cuenta ahorro-inversión-financiamiento, fuentes y aplicaciones financieras y cuadre.
- `provincias-2027.json`: transferencias automáticas a las 23 provincias y CABA (el equivalente al situado).
- CSV: `jurisdicciones.csv`, `unidades.csv` (93 unidades), `finalidad_funcion.csv` (planilla 3), `recursos.csv`, `provincias-2027.csv`.
- `comparacion-2026-2027.json` y `.csv`: gasto por jurisdicción, 2026 vigente frente a 2027, con puesto en el ranking de cada año (para el gráfico de bandas).
- `scripts/`: `run_all.sh` regenera todo (`sh scripts/run_all.sh <pdf> <carpeta>`); `parse.py`, `build.py` (gasto), `build2.py` (recursos, provincias, índice), `build3.py` (comparación), `prov.py` (transcripción del cuadro de provincias con sus verificaciones).

### Cuando salga la ley sancionada

Los scripts leen las planillas por número de página del PDF del proyecto (por ejemplo, Planilla 4 en la p. 167). La ley publicada tendrá otra paginación: hay que ajustar esos números en `build.py`, `build2.py` y `build3.py`, que fallan con un error si una tabla no tiene las filas esperadas. Si el cuadro de provincias no cambia, `prov.py` sirve igual. Los archivos de salida conservan nombres y campos, así que la web no necesita cambios.

## Esquema de `jurisdicciones/<id>.json`

| Campo | Contenido |
|---|---|
| `orden`, `id`, `nombre` | Orden en las planillas, identificador y nombre. La ley no da códigos de jurisdicción en estas planillas (el Mensaje solo nombra la 91), así que no se inventaron. |
| `grupo` | `poderes`, `ejecutivo` u `obligaciones` (ver criterio abajo). |
| `total`, `total_usd_millones`, `porcentaje_del_total` | Planilla 4 anexa al art. 1 (p. 167). |
| `por_caracter_institucional` | Administración central, organismos descentralizados, instituciones de seguridad social (Planilla 4). |
| `economico` | Gasto por carácter económico: remuneraciones, prestaciones de la seguridad social, transferencias, inversión, etc. (Planilla 5, p. 168). |
| `fuentes_de_financiamiento` | Tesoro, recursos propios, afectación específica, transferencias internas, crédito interno y externo (Planilla 6, p. 169). |
| `finalidad_funcion` | Monto por finalidad y función (Planilla 3, p. 166). |
| `unidades[]` | Desglose al 100 %: cada subjurisdicción de la administración central (Título II, Planilla 1), cada organismo descentralizado (Título III, Planilla 1A) y cada institución de seguridad social (Planilla 1B). Campos: `nombre`, `caracter` (AC, OD, ISS), `gasto`, `porcentaje_de_la_jurisdiccion`, `porcentaje_del_total`, `gasto_usd_millones`, `gastos_figurativos`, `total_con_figurativos`, `por_finalidad`, `economico`, `fuentes`, `pagina_pdf`. |
| `verificacion` | Suma de unidades contra el total de la jurisdicción. Cuadra en las 15 (diferencias de 0 a 3 millones por redondeo). |

### Cómo se cuenta cada unidad

`gasto` es lo que la unidad gasta ella misma: el total de su planilla menos los **gastos figurativos**, que son transferencias a otras unidades de la misma Administración Nacional (por ejemplo, la Secretaría de Trabajo pasa $21,2 billones a ANSES). Sin restarlos, el dinero se contaría dos veces. Con ese criterio, la suma de unidades da el total de cada jurisdicción y la suma de jurisdicciones da el total del art. 1. En Venezuela se hizo al revés: las transferencias quedaron en el ministerio que paga y los entes se mostraron aparte. Aquí cada peso queda en quien lo ejecuta.

## Reglas para mostrar los datos

- Total: $202.101.432.500.166 (art. 1); en planillas, $202.101.433 millones. La suma de las 15 jurisdicciones da $202.101.432 millones (1 millón de redondeo).
- El cuadro del Mensaje (p. 93) muestra $198.718.199,7 millones porque resta $3.383.233 millones de intereses que el Tesoro le paga al FGS de ANSES y a otros organismos de la propia Administración. Usar el total del art. 1.
- "Servicio de la Deuda Pública" son intereses. La amortización del capital ($306,9 billones, casi toda refinanciación) no es gasto: va en aplicaciones financieras.
- "Obligaciones a Cargo del Tesoro" (Jurisdicción 91) no es un organismo. Son créditos de Hacienda para transferencias a empresas públicas, cajas previsionales provinciales, energía, transporte, etc.
- Las transferencias automáticas a provincias ($104 billones) no forman parte del total. No sumarlas.
- En recursos, el endeudamiento no aparece: en Argentina va como fuente financiera (art. 4), no como recurso. Recursos + fuentes financieras = gastos + aplicaciones financieras ($527,6 billones de cada lado; cuadra exacto).

## Agrupamiento de jurisdicciones (equivalente a las vicepresidencias de Venezuela)

La ley no agrupa. El criterio es nuestro y sigue la Constitución:

1. **Poderes Legislativo y Judicial y Ministerio Público**: 3 jurisdicciones, 2,7 %.
2. **Poder Ejecutivo**: Presidencia, Jefatura de Gabinete y 8 ministerios, 80,7 %.
3. **Deuda y obligaciones a cargo del Tesoro**: 2 jurisdicciones que no son organismos, 16,5 %.

## Arreglos y cautelas de la extracción

- El texto se extrajo con `pdftotext -layout`, en local. Tres filas se superponen con el sello de firma digital y se completaron leyendo los números legibles de la misma línea y por diferencia: Estado Mayor General del Ejército (económico y fuente) e Instituto Geográfico Nacional (fuente). Cuadran con los totales de su jurisdicción.
- Cuatro jurisdicciones tienen un solo organismo descentralizado o institución de seguridad social y la planilla de gasto no lo nombra. El nombre sale de la planilla de cargos del art. 6 (pp. 185-190): Auditoría General de la Nación, Dirección Nacional de Migraciones, Caja de Retiros de la Policía Federal, Instituto de Ayuda Financiera de Retiros Militares y ANSES.
- La Planilla 1A escribe "Fundación Miguel Lillio"; la del art. 6, "Lillo". Se usó "Lillo".
- El cuadro de provincias (p. 73) es una imagen. Se transcribió a mano; cada fila y cada columna suma su total con diferencias de hasta 3 millones (redondeo del original).
- `../totales_y_supuestos.csv` (de una tarea anterior) etiqueta $1.226.666.150.000 como "endeudamiento público" del art. 4. En las planillas ese monto es la **disminución de la inversión financiera** (uso de activos), no endeudamiento.
- El proyecto no trae el PIB nominal en pesos, solo cocientes.
