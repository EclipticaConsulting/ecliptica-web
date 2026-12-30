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
process.exit(fallos ? 1 : 0);
