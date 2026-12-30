// Traza sobre cuadrícula Argentina, España y el globo para js/figuras.js, a partir de Natural Earth (dominio público).
// Uso, con los paquetes world-atlas@2 y topojson-client@3 descomprimidos en una carpeta fuera del repositorio:
//   node scripts/generar-figuras.mjs <carpeta de world-atlas> <carpeta de topojson-client> > figuras.txt
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const [atlas, cliente] = process.argv.slice(2), { feature } = createRequire(import.meta.url)(`${cliente}/dist/topojson-client.js`);
const leer = f => JSON.parse(readFileSync(`${atlas}/${f}`));
let semilla = 11;
const azar = () => (semilla = semilla * 16807 % 2147483647) / 2147483647;

const poligonos = g => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map(anillos => {
  const xs = anillos[0].map(p => p[0]), ys = anillos[0].map(p => p[1]);
  return { anillos, caja: [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] };
});
const dentro = (ps, x, y) => ps.some(({ anillos, caja: [a, b, c, d] }) => {
  if (x < a || x > b || y < c || y > d) return false;
  let si = false;
  for (const r of anillos) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) si = !si;
  }
  return si;
});
// Parte de una celda que cae en tierra, con 5 × 5 muestras
const parte = (ps, x, y, dx, dy) => {
  let n = 0;
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) n += dentro(ps, x + i * dx / 5, y + j * dy / 5);
  return n / 25;
};

const paises = leer('countries-50m.json'), tierra = leer('land-110m.json');
const pais = n => poligonos(feature(paises, paises.objects.countries.geometries.find(g => g.properties.name === n)).geometry);

// capas: [{ ps, letra }]; caja: [oeste, este, sur, norte]
function cuadricula(capas, [o, e, s, n], filas) {
  const dy = (n - s) / filas, dx = dy / Math.cos((n + s) / 2 * Math.PI / 180), cols = Math.round((e - o) / dx);
  return Array.from({ length: filas }, (_, r) => Array.from({ length: cols }, (_, c) => {
    for (const { ps, letra, minimo = .5 } of capas) if (parte(ps, o + (c + .5) * dx, n - (r + .5) * dy, dx, dy) >= minimo) return letra || (azar() < .55 ? 't' : 'p');
    return '.';
  }).join(''));
}
// Globo: una cadena por paralelo, del norte al sur, con tantas celdas como caben en él desde 180° O
function globo(filas) {
  const ps = feature(tierra, tierra.objects.land).features?.flatMap(f => poligonos(f.geometry)) ?? poligonos(feature(tierra, tierra.objects.land).geometry), d = 180 / filas;
  return Array.from({ length: filas }, (_, r) => {
    const lat = 90 - (r + .5) * d, n = Math.max(1, Math.round(2 * filas * Math.cos(lat * Math.PI / 180)));
    return Array.from({ length: n }, (_, c) => parte(ps, -180 + (c + .5) * 360 / n, lat, 360 / n, d) >= .5 ? (azar() < .6 ? 't' : 'p') : '.').join('');
  });
}

const argentina = [{ ps: pais('Argentina') }, { ps: pais('Falkland Is.'), letra: 'a', minimo: .35 }], cajaA = [-73.8, -53.4, -55.3, -21.6];
const espana = [{ ps: pais('Spain'), minimo: .4 }], cajaE = [-9.6, 4.6, 35.8, 44];
// Canarias, acercadas a la península como en los mapas oficiales
const canarias = pais('Spain').filter(p => p.caja[1] < -12).map(p => ({ anillos: p.anillos.map(a => a.map(([x, y]) => [x + 9.5, y + 7.6])), caja: [p.caja[0] + 9.5, p.caja[1] + 9.5, p.caja[2] + 7.6, p.caja[3] + 7.6] }));
espana.push({ ps: canarias, minimo: .3 });
const cajaE2 = [-9.6, 4.6, 34.9, 44];
const texto = f => '[\n' + f.map(l => `      '${l}'`).join(',\n') + '\n    ]';
const figura = (nombre, fina, gruesa) => `  {\n    nombre: '${nombre}',\n    fina: ${texto(fina)},\n    gruesa: ${texto(gruesa)}\n  }`;
console.log([
  figura('Argentina', cuadricula(argentina, cajaA, 60), cuadricula(argentina, cajaA, 36)),
  figura('España', cuadricula(espana, cajaE2, 38), cuadricula(espana, cajaE2, 24)),
  figura('Globo', globo(56), globo(38))
].join(',\n'));
