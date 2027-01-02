// Genera data/presupuesto-2027/recorrido-2027.json para el recorrido animado (recorrido-presupuesto-2027.html).
// Uso: node scripts/generar-recorrido.mjs   (después de tocar los datos del presupuesto)
import { readFileSync, writeFileSync } from 'node:fs';
const ruta = f => new URL(`../data/presupuesto-2027/${f}`, import.meta.url);
const leer = f => JSON.parse(readFileSync(ruta(f), 'utf8'));
const P = leer('presupuesto-2027.json'), R = leer('recursos-2027.json').resumen, tasa = leer('tasa.json'), S = leer('situado-2027.json');
const T = P.total_presupuesto_republica, suma = a => a.reduce((s, n) => s + n, 0);
const falla = m => { console.error('FALLO', m); process.exit(1); };
const m = k => R[k].bs;

// Cinco fuentes de ingreso que suman el total
const fuentes = [
  {id: 'impuestos', nombre: 'Impuestos', bs: m('ordinarios_no_petroleros') + m('extraordinarios_tributarios'),
    que: 'Lo que pagan personas y empresas fuera del petróleo: IVA, renta, aduanas y otros.',
    partes: [['IVA', m('iva')], ['Impuesto sobre la renta (no petrolera)', m('islr_otras_actividades')], ['Importación', m('importacion')],
      ['Otros ordinarios no petroleros', m('ordinarios_no_petroleros') - m('iva') - m('islr_otras_actividades') - m('importacion')], ['Tributarios extraordinarios', m('extraordinarios_tributarios')]]},
  {id: 'renta_petrolera', nombre: 'Renta petrolera', bs: m('islr_petrolero'), que: 'Impuesto sobre la renta que paga la actividad petrolera (ingreso ordinario).', partes: [['ISLR petrolero', m('islr_petrolero')]]},
  {id: 'excedentes', nombre: 'Excedentes petroleros', bs: m('extraordinarios_petroleros'), que: 'Ingresos extraordinarios no tributarios del petróleo.', partes: [['Extraordinarios petroleros no tributarios', m('extraordinarios_petroleros')]]},
  {id: 'deuda', nombre: 'Deuda', bs: m('endeudamiento'), que: 'Préstamos autorizados por la Ley de Endeudamiento 2027.', partes: [['Proyectos', m('endeudamiento_proyectos')], ['Servicio de la deuda', m('endeudamiento_servicio_deuda')], ['Gestión fiscal', m('endeudamiento_gestion_fiscal')]]},
  {id: 'mineria', nombre: 'Minería', bs: m('extraordinarios_mineros'), que: 'Ingresos extraordinarios no petroleros (mineros).', partes: [['Extraordinarios mineros', m('extraordinarios_mineros')]]},
];
if (suma(fuentes.map(f => f.bs)) !== T) falla('las fuentes no suman el total');
fuentes.forEach(f => { if (suma(f.partes.map(p => p[1])) !== f.bs) falla(`las partes de ${f.id} no suman`); });

// Los 52 órganos de la República (sin entidades federales), de mayor a menor
const organos = P.organos.filter(o => /^\d+$/.test(o.codigo)).sort((a, b) => b.total - a.total);
if (organos.length !== P.conciliacion.n_organos) falla('número de órganos');
const rect = P.conciliacion.partida_498_resumen_nacional;
if (suma(organos.map(o => o.total)) + rect !== T) falla('órganos + rectificaciones no suman el total');
const breve = s => { s = s.replace(/^Ministerio del Poder Popular (para|del|de)( (la|las|los|el))? /, ''); return s[0].toUpperCase() + s.slice(1); };
const SIGLAS = ['pae', 'fanb', 'ipsfa', 'corpoelec', 'fonden', 'cne', 'tsj', 'seniat', 'pdvsa', 'clap', 'vtv'];
const oracion = s => { s = s.trim().replace(/\.$/, ''); s = s[0].toUpperCase() + s.slice(1).toLowerCase(); SIGLAS.forEach(a => { s = s.replace(new RegExp(`\\b${a}\\b`, 'g'), a.toUpperCase()); }); return s; };
const todos = organos.map(o => {
  const f = leer(`organos/${o.codigo}.json`);
  const pr = [...f.proyectos_y_acciones].sort((a, b) => b.monto - a.monto), rc = [...(f.receptores || [])].sort((a, b) => b.monto - a.monto);
  if (suma(pr.map(x => x.monto)) !== f.total) falla(`proyectos de ${o.codigo}`);
  return {codigo: o.codigo, nombre: o.nombre, breve: breve(o.nombre), bs: o.total,
    partidas: f.partidas.filter(x => x.monto > 0).map(x => [x.nombre, x.monto]),
    proyectos: pr.slice(0, 6).map(x => [oracion(x.nombre), x.monto]), n_proyectos: pr.length, resto_proyectos: suma(pr.slice(6).map(x => x.monto)),
    receptores: rc.slice(0, 6).map(x => [x.nombre, x.monto]), n_receptores: rc.length, resto_receptores: suma(rc.slice(6).map(x => x.monto)), con_receptor: suma(rc.map(x => x.monto)),
    tomo: f.fuente?.tomo, pagina: f.fuente?.pagina_total};
});
const top = todos.slice(0, 8);
const salida = {
  total_bs: T, tasa, fuentes, n_organos: organos.length, rectificaciones: rect,
  organos: top.map(o => ({codigo: o.codigo})),
  otros: {n: todos.length - 8, bs: suma(todos.slice(8).map(o => o.bs))},
  situado: {estadal: S.total_situado_estadal_bs, municipal: S.total_situado_municipal_bs, paginas: S.paginas},
  todos,
};
writeFileSync(ruta('recorrido-2027.json'), JSON.stringify(salida));
console.log(`OK recorrido-2027.json: ${todos.length} órganos, ${fuentes.length} fuentes, total Bs ${T}`);
