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

const S = JSON.parse(leer('situado.json')), tasa = JSON.parse(leer('tasa.json'));
// La ley fija cuántos ministerios coordinan estas dos vicepresidencias (Título II, Tomo II, 084-1 y 087-1)
const enVice = v => organos.filter(f => f[col('tipo')] === 'Ministerio' && f[col('vicepresidencia')] === v).length;
comprobar('Ministerios de Socialismo Social y Territorial', enVice('Vicepresidencia Sectorial del Socialismo Social y Territorial'), 9);
comprobar('Ministerios de Economía', enVice('Vicepresidencia Sectorial de Economía'), 8);
comprobar('Situado = 20 % de los ingresos ordinarios', S.estadal_bs + S.municipal_bs, Math.floor(R.ordinarios.bs / 5));
comprobar('Situado por estado = estadal', suma(S.estados.map(x => x.monto_bs)), S.estadal_bs);
comprobar('Tasa igual a la de los datos', tasa.bs_por_usd, P.recursos_republica.tipo_de_cambio_referencia.bs_por_usd);
for (const o of P.organos) {
  let d; try { d = JSON.parse(leer(o.archivo)); } catch { continue; }
  comprobar(`Proyectos y acciones de ${o.codigo} = su total`, suma(d.proyectos_y_acciones.map(p => p.monto)), o.total);
}
process.exit(fallos ? 1 : 0);
