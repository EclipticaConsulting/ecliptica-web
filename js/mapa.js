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
