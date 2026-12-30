// Gráfico de línea interactivo. Todo sale del JSON: series, rótulos, escala y tramo reciente.
// Uso: graficoLinea(contenedor, datos), con datos.serie = [{ anio, valor }]
const cifra = (n, dec = 1) => n.toLocaleString('es-VE', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: false }).replace('.', ',');

function hitos(serie) {
  const iMax = serie.reduce((m, d, i) => d.valor > serie[m].valor ? i : m, 0);
  // El tramo reciente empieza en el mínimo posterior al máximo
  let iMin = iMax;
  for (let i = iMax; i < serie.length; i++) if (serie[i].valor < serie[iMin].valor) iMin = i;
  return { iMax, iMin, iFin: serie.length - 1 };
}

function graficoLinea(caja, datos) {
  const serie = datos.serie, n = serie.length, { iMax, iMin, iFin } = hitos(serie);
  const NS = 'http://www.w3.org/2000/svg';
  const nodo = (tipo, attrs, padre, texto) => {
    const e = document.createElementNS(NS, tipo);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (texto != null) e.textContent = texto;
    padre.append(e);
    return e;
  };
  const svg = document.createElementNS(NS, 'svg'), globo = document.createElement('div');
  svg.setAttribute('aria-hidden', 'true');
  globo.className = 'globo';
  globo.setAttribute('aria-hidden', 'true');
  caja.replaceChildren(svg, globo);

  // Escala del eje Y: pasos redondos desde cero
  const tope = serie[iMax].valor, base = 10 ** Math.floor(Math.log10(tope / 3));
  const paso = [1, 2, 5, 10].map(m => m * base).find(p => tope / p <= 4);
  const yMax = Math.ceil(tope * 1.04 / paso) * paso;

  let x, y, ancho, alto, cursor, actual = iFin;

  function dibujar() {
    ancho = caja.clientWidth; alto = caja.clientHeight;
    if (!ancho || !alto) return;
    const m = { arr: 14, der: 40, aba: 26, izq: 34 };
    const a0 = serie[0].anio, a1 = serie[iFin].anio;
    x = i => m.izq + (serie[i].anio - a0) / (a1 - a0) * (ancho - m.izq - m.der);
    y = v => alto - m.aba - v / yMax * (alto - m.arr - m.aba);
    svg.replaceChildren();
    svg.setAttribute('width', ancho); svg.setAttribute('height', alto);

    for (let v = 0; v <= yMax; v += paso) {
      nodo('line', { x1: m.izq, x2: ancho - m.der, y1: y(v), y2: y(v), class: v ? 'rejilla' : 'base' }, svg);
      nodo('text', { x: m.izq - 8, y: y(v) + 4, 'text-anchor': 'end', class: 'eje-y' }, svg, v);
    }
    const salto = ancho < 480 ? 20 : 10;
    serie.forEach((d, i) => {
      const cabe = d.anio % salto === 0 && x(iFin) - x(i) > 36; // sin pisar el último año
      if (cabe || i === iFin) nodo('text', { x: x(i), y: alto - 6, 'text-anchor': 'middle' }, svg, d.anio);
    });

    const camino = (a, b) => 'M' + serie.slice(a, b + 1).map((d, j) => `${x(a + j).toFixed(1)} ${y(d.valor).toFixed(1)}`).join('L');
    const trazado = nodo('g', { class: 'trazado' }, svg);
    // Rectángulo invisible: el recorte animado abarca todo el ancho
    nodo('rect', { width: ancho, height: alto, fill: 'none' }, trazado);
    nodo('path', { d: camino(0, iMin), class: 'linea' }, trazado);
    if (iMin < iFin) nodo('path', { d: camino(iMin, iFin), class: 'linea reciente' }, trazado);

    const rotulos = nodo('g', { class: 'rotulos' }, svg);
    const marca = (i, dx, dy, ancla, texto) => {
      nodo('circle', { cx: x(i), cy: y(serie[i].valor), r: 5.5, class: 'hito' + (i === iFin ? ' ultimo' : '') }, rotulos);
      nodo('text', { x: x(i) + dx, y: y(serie[i].valor) + dy, 'text-anchor': ancla, class: 'rotulo' }, rotulos, texto);
    };
    marca(0, 4, 22, 'start', cifra(serie[0].valor));
    if (iMax !== iFin && iMax !== 0) marca(iMax, -12, 0, 'end', `Máximo ${serie[iMax].anio}: ${cifra(serie[iMax].valor)}`);
    marca(iFin, 0, -14, 'middle', cifra(serie[iFin].valor));

    cursor = nodo('g', { class: 'cursor' }, svg);
    nodo('line', { x1: 0, x2: 0, y1: m.arr, y2: alto - m.aba }, cursor);
    nodo('circle', { r: 7 }, cursor);
    colocar();
  }

  function colocar() {
    const d = serie[actual], px = x(actual), py = y(d.valor);
    cursor.firstChild.style.transform = `translateX(${px}px)`;
    cursor.lastChild.style.transform = `translate(${px}px, ${py}px)`;
    globo.innerHTML = '';
    const v = document.createElement('b');
    v.textContent = cifra(d.valor);
    globo.append(String(d.anio), v);
    const gx = px + 14 + globo.offsetWidth > ancho ? px - 14 - globo.offsetWidth : px + 14;
    const gy = Math.max(0, Math.min(alto - globo.offsetHeight - 30, py - globo.offsetHeight - 12));
    globo.style.transform = `translate(${gx}px, ${gy}px)`;
    caja.setAttribute('aria-valuenow', d.anio);
    caja.setAttribute('aria-valuetext', `${d.anio}: ${cifra(d.valor)}`);
  }
  const marcar = i => { actual = Math.max(0, Math.min(iFin, i)); colocar(); caja.classList.add('marcado'); };
  const soltar = () => caja.classList.remove('marcado');

  // Ratón y toque: el año más cercano al puntero
  const alPuntero = e => {
    const px = e.clientX - caja.getBoundingClientRect().left;
    let mejor = 0;
    for (let i = 1; i < n; i++) if (Math.abs(x(i) - px) < Math.abs(x(mejor) - px)) mejor = i;
    marcar(mejor);
  };
  caja.addEventListener('pointermove', alPuntero);
  caja.addEventListener('pointerdown', alPuntero);
  caja.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') soltar(); });
  document.addEventListener('pointerdown', e => { if (!caja.contains(e.target)) soltar(); });

  // Teclado: el gráfico se recorre como un control deslizante
  Object.entries({ tabindex: 0, role: 'slider', 'aria-valuemin': serie[0].anio, 'aria-valuemax': serie[iFin].anio,
    'aria-label': `${datos.titulo}. ${datos.unidad}. Usa las flechas para recorrer los años` }).forEach(([k, v]) => caja.setAttribute(k, v));
  caja.addEventListener('keydown', e => {
    const pasos = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10, Home: -n, End: n };
    if (!(e.key in pasos)) return;
    e.preventDefault();
    marcar(actual + pasos[e.key]);
  });
  caja.addEventListener('focus', () => { if (caja.matches(':focus-visible')) marcar(actual); });
  caja.addEventListener('blur', soltar);

  new ResizeObserver(dibujar).observe(caja);
  dibujar();
  // La línea se dibuja al entrar en pantalla
  new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { caja.classList.add('dibujado'); o.disconnect(); } }, { threshold: .4 }).observe(caja);
}

// Rellena una pieza de línea a partir de su JSON: título, gráfico, cifra, conclusión, fuente y tabla. La usan el Inicio y js/estudio.js
function fichaLinea(ficha, panel, d) {
  ficha.querySelector('h1, h3').textContent = d.titulo;
  ficha.querySelector('.unidad').textContent = d.unidad;
  graficoLinea(ficha.querySelector('.grafico'), d);

  const { iMax, iFin } = hitos(d.serie), max = d.serie[iMax], fin = d.serie[iFin];
  panel.querySelector('.cifra').textContent = cifra(fin.valor / max.valor * 100) + '\u00a0%';
  panel.querySelector('.cifra-nota').textContent = `del máximo de ${max.anio}, en ${fin.anio}`;
  panel.querySelector('.conclusion').textContent = d.conclusion;
  const enlace = document.createElement('a');
  enlace.href = d.url_fuente;
  enlace.textContent = 'Ver la serie original';
  panel.querySelector('.fuente').replaceChildren(`Fuente (${ficha.dataset.procedencia}): ${d.fuente}. Consulta: ${d.fecha_consulta.split('-').reverse().join('/')}. `, enlace);

  // Tabla equivalente para lectores de pantalla
  const tabla = document.createElement('table');
  tabla.createCaption().textContent = `${d.titulo}. ${d.unidad}`;
  const cab = tabla.createTHead().insertRow();
  ['Año', 'Valor'].forEach(t => { const th = document.createElement('th'); th.scope = 'col'; th.textContent = t; cab.append(th); });
  const cuerpo = tabla.createTBody();
  d.serie.forEach(s => { const f = cuerpo.insertRow(); f.insertCell().textContent = s.anio; f.insertCell().textContent = cifra(s.valor); });
  const envoltorio = document.createElement('div');
  envoltorio.className = 'oculto';
  envoltorio.append(tabla);
  ficha.append(envoltorio);
}
