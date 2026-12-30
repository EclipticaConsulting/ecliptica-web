// Cruza por nombre el mapa municipal con situado-2027.json y escribe municipios-venezuela.geojson con el código de la ley.
// Uso: node scripts/unir-municipios.mjs mapa.geojson   (features con `municipio` y `estado`; ver README)
import { readFileSync, writeFileSync } from 'node:fs';

const DATOS = new URL('../data/presupuesto-2027/', import.meta.url);
const D = JSON.parse(readFileSync(new URL('situado-2027.json', DATOS), 'utf8'));
const mapa = JSON.parse(readFileSync(process.argv[2], 'utf8'));

const norma = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/^(alcaldia del )?(municipio |estado )?(autonomo )?/, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Mismo lugar con otro nombre u otra ortografía: [estado, nombre en la ley, nombre en el mapa]
const EQUIVALENTES = [
  ['Amazonas', 'Guainía', 'Maroa'],
  ['Anzoátegui', 'Carvajal', 'Francisco del Carmen Carvajal'],
  ['Anzoátegui', 'Diego Bautista Urbaneja', 'Diego Bautista Urbanejo'],
  ['Anzoátegui', 'Sir Mc Gregor', 'Sir Arthur Mac Gregor'],
  ['Aragua', 'Las Tejerías', 'Santos Michelena'],
  ['Bolívar', 'Angostura del Orinoco', 'Heres'],
  ['Bolívar', 'Bolivariano Angostura', 'Raúl Leoni'],
  ['Cojedes', 'Ezequiel Zamora', 'San Carlos'],
  ['Guárico', 'Juan José Rondón Delgadillo', 'Las Mercedes'],
  ['Guárico', 'Juan Germán Roscio Nieves', 'Juan Germán Roscio'],
  ['Guárico', 'Pedro Zaraza', 'Zaraza'],
  ['Táchira', 'Panamericano', 'Panamericanp'],
  ['Trujillo', 'José Felipe Márquez Cañizalez', 'José Felipe Márquez Cañizales'],
  ['Yaracuy', 'Aristide Bastidas', 'Aristides Bastidas'],
  ['Zulia', 'Indígena Bolivariano Guajira', 'Páez'],
  ['Zulia', 'Jesús María Semprún', 'Jesús María Semprum'],
];
const ESTADOS = { vargas: 'la guaira' };
// El mapa los trae en un solo polígono: [estado, nombre en la ley que falta, nombre en el mapa que lo contiene]
const JUNTOS = [['Aragua', 'Ocumare de la Costa de Oro', 'Mario Briceño Iragorry']];

const clave = (estado, nombre) => `${norma(estado)}/${norma(nombre)}`;
const ley = new Map(D.estados.flatMap(e => e.municipios.map(m => [clave(e.nombre, m.nombre), m])));
const alias = new Map(EQUIVALENTES.map(([e, l, m]) => [clave(e, m), clave(e, l)]));
const usados = new Set(), sinLey = [], cuenta = { nombre: 0, equivalente: 0 };

mapa.features = mapa.features.map(f => {
  const { municipio, estado } = f.properties;
  if (norma(estado) === 'zona en reclamacion') return { type: 'Feature', properties: { estado: 'E9900', codigos: [] }, geometry: f.geometry };
  const e = ESTADOS[norma(estado)] ?? estado, k = clave(e, municipio), propia = ley.has(k) ? k : alias.get(k);
  if (!ley.has(propia) || usados.has(propia)) { sinLey.push(`${municipio} (${estado})`); return f; }
  cuenta[propia === k ? 'nombre' : 'equivalente']++;
  usados.add(propia);
  const codigos = [ley.get(propia).codigo];
  JUNTOS.filter(([je, , jm]) => clave(je, jm) === k).forEach(([je, jl]) => { const j = clave(je, jl); if (ley.has(j)) { usados.add(j); codigos.push(ley.get(j).codigo); } });
  return { type: 'Feature', properties: { estado: codigos[0].slice(0, 3) + '00', codigos }, geometry: f.geometry };
});
const sinMapa = [...ley].filter(([k]) => !usados.has(k)).map(([, m]) => `${m.nombre} (${m.codigo})`);
console.log(`Por nombre: ${cuenta.nombre}. Por equivalencia: ${cuenta.equivalente}. En polígono compartido: ${JUNTOS.length}.`);
console.log('En la ley y no en el mapa:', sinMapa.join(', ') || 'ninguno');
console.log('En el mapa y no en la ley:', sinLey.join(', ') || 'ninguno');
if (sinMapa.length || sinLey.length) process.exit(1);
writeFileSync(new URL('municipios-venezuela.geojson', DATOS), JSON.stringify(mapa));
