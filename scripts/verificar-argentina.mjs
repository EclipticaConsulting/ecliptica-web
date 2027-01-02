// Comprueba los datos del Presupuesto 2027 de Argentina. Uso: node scripts/verificar-argentina.mjs
import { readFileSync } from 'node:fs';
const leer = f => readFileSync(new URL(`../data/argentina/presupuesto-2027/${f}`, import.meta.url), 'utf8'), json = f => JSON.parse(leer(f));
const P = json('presupuesto-2027.json'), R = json('recursos-2027.json'), V = json('provincias-2027.json'), C = json('comparacion-2026-2027.json'), tasa = json('tasa.json'), estado = json('estado.json');
const suma = a => a.reduce((s, n) => s + n, 0);
let fallos = 0;
const exigir = (texto, ok, nota = '') => { if (!ok) fallos++; console.log(`${ok ? 'OK   ' : 'FALLO'} ${texto}${nota && `: ${nota}`}`); };
// Montos en millones de pesos; `margen` cubre el redondeo de las planillas
const cuadrar = (texto, a, b, margen = 0) => exigir(texto, Math.abs(a - b) <= margen + 1e-6, `${+a.toFixed(1)} / ${b} (tolerancia ${margen})`);

const ids = P.jurisdicciones.map(j => j.id);
exigir('Número de jurisdicciones', ids.length === P.n_jurisdicciones && new Set(ids).size === ids.length, `${ids.length} / ${P.n_jurisdicciones}`);
cuadrar('Jurisdicciones = total', suma(P.jurisdicciones.map(j => j.total)), P.total, 2);
cuadrar('Recursos − gasto = resultado financiero', P.recursos - P.total, P.resultado_financiero, 1);
cuadrar('Total en pesos exactos', P.total_exacto_pesos / 1e6, P.total, 1);

let unidades = 0;
for (const j of P.jurisdicciones) {
  const d = json(`jurisdicciones/${j.id}.json`);
  unidades += d.unidades.length;
  cuadrar(`Unidades de ${j.nombre}`, suma(d.unidades.map(u => u.gasto)), j.total, 3);
  exigir(`  ficha igual al índice (${j.id})`, d.id === j.id && d.total === j.total && d.grupo === j.grupo && d.unidades.length === j.unidades);
  exigir('  porcentaje_de_la_jurisdiccion = gasto / total', d.unidades.every(u => Math.abs(u.porcentaje_de_la_jurisdiccion - u.gasto / d.total) < 2e-5));
}
exigir('Número de unidades', unidades === P.n_unidades, `${unidades} / ${P.n_unidades}`);

const enGrupos = P.grupos.flatMap(g => g.jurisdicciones);
exigir('Cada jurisdicción está en un solo grupo', [...enGrupos].sort().join() === [...ids].sort().join());
P.grupos.forEach(g => {
  cuadrar(`Grupo ${g.id}`, suma(P.jurisdicciones.filter(j => j.grupo === g.id).map(j => j.total)), g.total, 2);
  exigir('  porcentaje del grupo', Math.abs(g.porcentaje - g.total / P.total) < 1e-4);
});

const r = R.resumen;
cuadrar('Cuatro tramos de recursos = total', suma([r.tributarios_impuestos, r.aportes_y_contribuciones_seguridad_social, r.rentas_de_la_propiedad, r.resto].map(x => x.monto)), R.total, 2);
cuadrar('Detalle de impuestos = impuestos', suma(R.impuestos_de_la_administracion_nacional.filas.map(f => f.presupuesto_2027)), r.tributarios_impuestos.monto, 2);
cuadrar('Recursos iguales en los dos archivos', R.total, P.recursos);
const e = R.endeudamiento;
cuadrar('Endeudamiento neto', e.endeudamiento_publico_e_incremento_de_pasivos - e.amortizacion_de_deuda_y_disminucion_de_pasivos, e.endeudamiento_neto);

// El cuadro de provincias redondea cada fila y cada columna: el propio archivo admite hasta 3 millones
const T = V.fila_total;
exigir('Número de provincias (23 y CABA)', V.provincias.length === 24 && new Set(V.provincias.map(p => p.codigo_iso)).size === 24);
['total_recursos_origen_nacional', 'coparticipacion_federal', 'compensacion_consenso_fiscal'].forEach(c => cuadrar(`Provincias, ${c} = fila_total`, suma(V.provincias.map(p => p[c])), T[c], 3));
cuadrar('Total de provincias', T.total_recursos_origen_nacional, V.total);
exigir('porcentaje_del_total de cada provincia', V.provincias.every(p => Math.abs(p.porcentaje_del_total - p.total_recursos_origen_nacional / V.total) < 2e-5));

cuadrar('Comparación, suma de 2026 = total_2026', suma(C.jurisdicciones.map(j => j.vigente_2026)), C.total_2026, .1);
cuadrar('Comparación, suma de 2027 = total_2027', suma(C.jurisdicciones.map(j => j.proyecto_2027)), C.total_2027, .1);
exigir('Comparación con las mismas jurisdicciones', C.jurisdicciones.map(j => j.id).sort().join() === [...ids].sort().join());
const puestos = (monto, puesto) => [...C.jurisdicciones].sort((a, b) => b[monto] - a[monto]).every((j, i) => j[puesto] === i + 1);
exigir('Puestos según el monto', puestos('vigente_2026', 'puesto_2026') && puestos('proyecto_2027', 'puesto_2027'));
exigir('cambio_de_puesto y variacion_pct', C.jurisdicciones.every(j => j.cambio_de_puesto === j.puesto_2026 - j.puesto_2027 && Math.abs(j.variacion_pct - (j.proyecto_2027 / j.vigente_2026 - 1) * 100) <= .051));
exigir('variacion_pct_total', Math.abs(C.variacion_pct_total - (C.total_2027 / C.total_2026 - 1) * 100) <= .051);

const filas = leer('jurisdicciones.csv').trim().split(/\r?\n/).slice(1);
exigir('CSV igual al índice', filas.length === ids.length && P.jurisdicciones.every(j => filas.some(f => f.includes(`,${j.id},`) && f.includes(`,${j.grupo},${j.total},`))));
exigir('Tasa y estado con los campos esperados', tasa.pesos_por_usd > 0 && !!tasa.fecha && !!tasa.fuente && (estado.estado === 'proyecto' ? !!estado.sancion : estado.estado === 'ley' && !!estado.ley && !!estado.publicacion));

exigir('Tasa igual al tipo_de_cambio_referencia de las provincias', tasa.pesos_por_usd === V.tipo_de_cambio_referencia.valor);
let mapa; try { mapa = json('mapa-argentina.geojson'); } catch { /* se informa abajo */ }
exigir('Mapa con las 24 provincias, por codigo_iso', !!mapa && [...new Set(mapa.features.map(f => f.properties.codigo_iso))].sort().join() === V.provincias.map(p => p.codigo_iso).sort().join());
console.log(fallos ? `\n${fallos} comprobaciones fallaron` : '\nTodo cuadra');
process.exit(fallos ? 1 : 0);
