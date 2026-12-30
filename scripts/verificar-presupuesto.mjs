// Comprueba los datos del Presupuesto 2027. Uso: node scripts/verificar-presupuesto.mjs
import { readFileSync } from 'node:fs';
const leer = f => readFileSync(new URL(`../data/presupuesto-2027/${f}`, import.meta.url), 'utf8');
const P = JSON.parse(leer('presupuesto-2027.json')), R = JSON.parse(leer('recursos-2027.json')).resumen;
const total = P.total_presupuesto_republica, suma = a => a.reduce((s, n) => s + n, 0);
let fallos = 0;
const comprobar = (texto, a, b) => { const ok = a === b; if (!ok) fallos++; console.log(`${ok ? 'OK   ' : 'FALLO'} ${texto}: ${a} / ${b}`); };

// CSV con comillas: separa por comas que no estén dentro de ellas
const [cab, ...filas] = leer('organos.csv').trim().split(/\r?\n/).map(l => l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(c => c.replace(/,$/, '').replace(/^"|"$/g, '')));
const col = n => cab.indexOf(n);
const organos = filas.filter(f => f[col('tipo')] !== 'Entidad federal');
const p498 = P.partidas_nacionales.find(p => p.codigo === '498').monto;
comprobar('Número de órganos', organos.length, P.conciliacion.n_organos);
comprobar('Órganos + 4.98 = total', suma(organos.map(f => Number(f[col('total_bs')]))) + p498, total);
comprobar('Recursos = total', R.total_recursos.bs, total);

const tramos = {
  'Petróleo': R.islr_petrolero.bs + R.extraordinarios_petroleros.bs,
  'Impuestos y otros ordinarios': R.ordinarios.bs - R.islr_petrolero.bs,
  'Otros extraordinarios': R.extraordinarios.bs - R.extraordinarios_petroleros.bs,
  'Endeudamiento': R.endeudamiento.bs,
};
comprobar('Cuatro tramos de ingresos = total', suma(Object.values(tramos)), total);
const pct = Object.entries(tramos).map(([n, v]) => [n, Math.round(v / total * 1000)]);
pct.forEach(([n, v]) => console.log(`      ${n}: ${(v / 10).toFixed(1).replace('.', ',')} %`));
comprobar('Porcentajes redondeados suman 100 % (en décimas)', suma(pct.map(p => p[1])), 1000);
// Cifras confirmadas para la sección; si los datos cambian, hay que revisar el texto
comprobar('Petróleo / impuestos / otros / endeudamiento, en décimas', pct.map(p => p[1]).join(' / '), '410 / 369 / 18 / 203');
if (Math.round(tramos['Petróleo'] / total * 10) !== 4) { fallos++; console.log('FALLO El titular "Cuatro de cada diez" ya no corresponde'); }

const valor = f => Number(f[col('total_bs')]), min = suma(organos.filter(f => f[col('tipo')] === 'Ministerio').map(valor));
const gasto = [min, suma(organos.map(valor)) - min, p498].map(v => Math.round(v / total * 1000));
comprobar('Porcentajes del gasto suman 100 % (en décimas)', suma(gasto), 1000);

const S = JSON.parse(leer('situado-2027.json')), tasa = JSON.parse(leer('tasa.json'));
// La ley fija cuántos ministerios coordinan estas dos vicepresidencias (Título II, Tomo II, 084-1 y 087-1)
const enVice = v => organos.filter(f => f[col('tipo')] === 'Ministerio' && f[col('vicepresidencia')] === v).length;
comprobar('Ministerios de Socialismo Social y Territorial', enVice('Vicepresidencia Sectorial del Socialismo Social y Territorial'), 9);
comprobar('Ministerios de Economía', enVice('Vicepresidencia Sectorial de Economía'), 8);
comprobar('Situado = 20 % de los ingresos ordinarios', S.total_situado_estadal_bs + S.total_situado_municipal_bs, Math.floor(R.ordinarios.bs / 5));
comprobar('Situado por estado = estadal de la ley', suma(S.estados.map(x => x.situado_estadal_bs)), 2041594832926);
comprobar('Situado por municipio = municipal de la ley', suma(S.estados.flatMap(x => x.municipios).map(m => m.situado_municipal_bs)), 510398708231);
comprobar('Totales del archivo', `${S.total_situado_estadal_bs} / ${S.total_situado_municipal_bs}`, '2041594832926 / 510398708231');
comprobar('Municipios en el mapa', JSON.parse(leer('municipios-venezuela.geojson')).features.flatMap(f => f.properties.codigos).sort().join(), S.estados.flatMap(x => x.municipios).map(m => m.codigo).sort().join());
comprobar('Tasa igual a la de los datos', tasa.bs_por_usd, P.recursos_republica.tipo_de_cambio_referencia.bs_por_usd);
// Desgloses: cada vista debe sumar el total del órgano
const montos = l => suma(l.map(x => x.monto)), faltan = [];
let revisados = 0;
for (const f of filas) {
  const c = f[col('codigo')], T = Number(f[col('total_bs')]);
  let d; try { d = JSON.parse(leer(`organos/${c}.json`)); } catch { faltan.push(c); continue; }
  const t = d.transferencias, nombrado = montos(d.receptores);
  const malos = [
    [d.codigo === c && d.total === T, 'total distinto de organos.csv'],
    [montos(d.proyectos_y_acciones) === T, 'proyectos'],
    [montos(d.partidas) === T, 'partidas'],
    [d.proyectos_y_acciones.every(p => !p.acciones_especificas.length || montos(p.acciones_especificas) === p.monto), 'acciones específicas'],
    [nombrado === t.con_receptor_nombrado + t.con_receptor_en_otras_partidas && d.receptores.length === t.n_receptores, 'receptores'],
    [t.con_receptor_nombrado + t.sin_receptor_nombrado === t.partida_407_total && nombrado + t.sin_receptor_nombrado <= T, 'transferencias'],
  ].filter(x => !x[0]).map(x => x[1]);
  if (malos.length) { fallos++; console.log(`FALLO Desglose de ${c}: ${malos.join(', ')}`); }
  revisados++;
}
console.log(`OK    Desgloses revisados: ${revisados} de ${filas.length}${faltan.length ? `. Sin archivo: ${faltan.join(', ')}` : ''}`);
process.exit(fallos ? 1 : 0);
