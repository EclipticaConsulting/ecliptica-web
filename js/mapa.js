// Mapa de Venezuela, común al Inicio y al Presupuesto 2027. Proyección plana corregida por la latitud media.
// Llama a `alCrear(path, propiedades)` por cada estado y devuelve el <svg>. El Esequibo lleva la clase `reclamacion`.
function trazarMapa(geo, alCrear) {
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
  const poligonos = f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const puntos = geo.features.flatMap(f => poligonos(f).flat(2));
  const xs = puntos.map(p => p[0]), ys = puntos.map(p => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], k = Math.cos((y0 + y1) / 2 * Math.PI / 180), e = 60;
  const px = p => [(p[0] - x0) * k * e, (y1 - p[1]) * e];
  svg.setAttribute('viewBox', `-3 -3 ${(x1 - x0) * k * e + 6} ${(y1 - y0) * e + 6}`);
  geo.features.forEach(f => {
    const c = document.createElementNS(NS, 'path');
    c.setAttribute('d', poligonos(f).flat().map(a => 'M' + a.map(p => px(p).map(n => n.toFixed(1)).join(' ')).join('L') + 'Z').join(''));
    if (f.properties.reclamacion) c.setAttribute('class', 'reclamacion');
    alCrear(c, f.properties);
    svg.append(c);
  });
  return svg;
}

// Situado 2027 (situado-2027.json), con los nombres sin "Estado", "Municipio" ni "Alcaldía del". Falla si algo no suma lo que dice la ley.
function leerSituado(D) {
  const suma = a => a.reduce((s, x) => s + x, 0), mayuscula = s => s[0].toUpperCase() + s.slice(1);
  const estados = D.estados.map(e => ({
    codigo: e.codigo, nombre: e.nombre.replace(/^Estado /, ''), monto: e.situado_estadal_bs, municipal: e.situado_municipal_total_bs, pagina: e.pagina,
    municipios: e.municipios.map(m => ({ codigo: m.codigo, nombre: mayuscula(m.nombre.replace(/^(Alcald[ií]a del )?Municipio (Autónomo )?/, '')), monto: m.situado_municipal_bs, pagina: m.pagina, estado: e.codigo })),
  }));
  const municipios = estados.flatMap(e => e.municipios), v = D.verificacion;
  const malos = [
    [suma(estados.map(e => e.monto)) === D.total_situado_estadal_bs, 'los estados no suman el situado estadal'],
    [suma(municipios.map(m => m.monto)) === D.total_situado_municipal_bs, 'los municipios no suman el situado municipal'],
    [estados.every(e => suma(e.municipios.map(m => m.monto)) === e.municipal), 'los municipios de algún estado no suman su total'],
    [estados.length === v.n_estados && municipios.length === v.n_municipios, 'faltan o sobran entidades'],
  ].filter(x => !x[0]).map(x => x[1]);
  if (malos.length) throw Object.assign(new Error(`Datos en revisión: ${malos.join('; ')}`), { enRevision: true });
  const porMonto = (a, b) => b.monto - a.monto;
  return { estadal: D.total_situado_estadal_bs, municipal: D.total_situado_municipal_bs, estados: estados.sort(porMonto), municipios: municipios.sort(porMonto) };
}

// Escala de turquesa claro a azul marino, pasando por el turquesa. `log` para los municipios: el mayor recibe muchas veces más que el menor.
// `mitad` es el monto que cae en el centro de la escala, para rotularla.
const RAMPA = [[0, [190, 240, 232]], [.4, [42, 235, 206]], [1, [26, 23, 81]]];
function escalaSituado(montos, log) {
  const min = Math.min(...montos), max = Math.max(...montos), f = log ? Math.log : x => x;
  const color = v => {
    const t = Math.min(1, Math.max(0, (f(v) - f(min)) / (f(max) - f(min)))), i = t <= RAMPA[1][0] ? 0 : 1, [[a, p], [b, q]] = [RAMPA[i], RAMPA[i + 1]];
    return `rgb(${p.map((c, k) => Math.round(c + (q[k] - c) * (t - a) / (b - a))).join(' ')})`;
  };
  return { min, max, mitad: log ? Math.sqrt(min * max) : (min + max) / 2, color, degradado: `linear-gradient(90deg, ${RAMPA.map(([t, c]) => `rgb(${c.join(' ')}) ${t * 100}%`).join(', ')})` };
}
