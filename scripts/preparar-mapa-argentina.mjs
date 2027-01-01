// Prepara mapa-argentina.geojson con los límites provinciales del Instituto Geográfico Nacional (capa ign:provincia) y los une por codigo_iso.
// Uso, con el paquete mapshaper@0.6 instalado en una carpeta fuera del repositorio:
//   curl -o ign.json "https://wms.ign.gob.ar/geoserver/ign/ows?service=WFS&version=2.0.0&request=GetFeature&typeNames=ign:provincia&outputFormat=application/json&srsName=EPSG:4326"
//   node scripts/preparar-mapa-argentina.mjs ign.json <carpeta de mapshaper>
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const [origen, carpeta] = process.argv.slice(2), mapshaper = createRequire(import.meta.url)(carpeta);
const DATOS = new URL('../data/argentina/presupuesto-2027/', import.meta.url);
const provincias = JSON.parse(readFileSync(new URL('provincias-2027.json', DATOS), 'utf8')).provincias;
const capa = JSON.parse(readFileSync(origen, 'utf8'));

const features = [], usados = new Set();
for (const f of capa.features) {
  const p = provincias.find(x => x.provincia === f.properties.nam.split(',')[0]);
  if (!p || usados.has(p.codigo_iso)) throw new Error(`Provincia sin pareja en los datos: ${f.properties.nam}`);
  usados.add(p.codigo_iso);
  let poligonos = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const propiedades = { codigo_iso: p.codigo_iso, nombre: p.provincia }, agregar = (coordinates, mas) => features.push({ type: 'Feature', properties: { ...propiedades, ...mas }, geometry: { type: 'MultiPolygon', coordinates } });
  if (p.codigo_iso === 'AR-V') {
    // El IGN incluye aquí la Antártida y las islas del Atlántico Sur. Se dibujan la isla Grande con las vecinas y, aparte, las Malvinas
    const punto = q => q[0][0], malvinas = q => { const [x, y] = punto(q); return x > -62 && x < -57 && y > -53.5 && y < -50; };
    agregar(poligonos.filter(malvinas), { nombre: 'Islas Malvinas, parte de Tierra del Fuego según el IGN. En disputa de soberanía con el Reino Unido', reclamacion: true });
    poligonos = poligonos.filter(q => punto(q)[0] < -62 && punto(q)[1] > -56);
  }
  agregar(poligonos);
}
if (usados.size !== provincias.length) throw new Error('Faltan provincias en el mapa');

const salida = await mapshaper.applyCommands('-i m.json -simplify weighted 0.6% keep-shapes -clean -filter-islands min-area=60km2 -o s.json format=geojson precision=0.001', { 'm.json': JSON.stringify({ type: 'FeatureCollection', features }) });
writeFileSync(new URL('mapa-argentina.geojson', DATOS), JSON.stringify({
  type: 'FeatureCollection',
  fuente: 'Límites: Instituto Geográfico Nacional (IGN) de Argentina, capa de provincias, simplificada.',
  url_fuente: 'https://www.ign.gob.ar/',
  nota: 'Con borde de trazos, las Islas Malvinas, en disputa de soberanía con el Reino Unido, que el IGN incluye en Tierra del Fuego. No se dibujan la Antártida ni las demás islas del Atlántico Sur.',
  features: JSON.parse(salida['s.json']).features,
}));
