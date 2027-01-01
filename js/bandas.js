// Gráfico de bandas: cada fila une su puesto y su monto de un año con los del siguiente. Todo en SVG, sin librerías.
// crearBandas(caja, { filas, izquierda, derecha, inflacion, mayor, verGlobo, quitarGlobo, num, el })
//   filas: [{ id, nombre, corto, mini, a, b, puestoA, puestoB, pct, color, destacada }], con a y b en billones
//   izquierda y derecha: { rotulo, anio, total }; derecha.pct es la variación total
//   mayor: id de la fila que se puede quitar
// Devuelve { quitarMayor(si), repetir() }
function crearBandas(caja, { filas, izquierda, derecha, inflacion, mayor, verGlobo, quitarGlobo, num, el }) {
  const NS = 'http://www.w3.org/2000/svg', HUECO = 4, NBSP = '\u00a0';
  const monto = x => x > 0 && x < .05 ? '<0,1' : num(x, 1);
  const conSigno = p => `${p < 0 ? '−' : '+'}${num(Math.abs(p), 1)}${NBSP}%`;
  const ordinal = n => `${n}.º`;
  const suma = a => a.reduce((s, x) => s + x, 0);
  const crear = (tipo, atributos, padre, texto) => {
    const e = document.createElementNS(NS, tipo);
    Object.entries(atributos).forEach(([k, v]) => e.setAttribute(k, v));
    if (texto != null) e.textContent = texto;
    padre.append(e);
    return e;
  };
  const svg = crear('svg', { role: 'group', 'aria-label': `Gasto de cada jurisdicción en ${izquierda.anio} y ${derecha.anio}, en billones de pesos` }, caja);
  let sinMayor = false, vista = false, ancho = 0, cortes = [], turno = 0, tocada = null;

  // Apila por puesto, alineado abajo: el alto de cada columna es proporcional a su total
  function apilar(orden, clave, k, fondo) {
    const alto = suma(orden.map(f => Math.max(f[clave] * k, 1.2))) + HUECO * (orden.length - 1), sitio = new Map();
    let y = fondo - alto;
    orden.forEach(f => { const h = Math.max(f[clave] * k, 1.2); sitio.set(f, { y, h }); y += h + HUECO; });
    return { sitio, tope: fondo - alto };
  }
  // Separa las etiquetas para que no se pisen
  function separar(orden, sitio, paso) {
    const m = new Map();
    let ultima = -Infinity;
    orden.forEach(f => { const { y, h } = sitio.get(f); ultima = Math.max(y + h / 2, ultima + paso); m.set(f, ultima); });
    return { m, fin: ultima };
  }

  function dibujar() {
    quitar();
    svg.replaceChildren();
    const W = ancho = svg.clientWidth, movil = W < 640, TOPE = movil ? 78 : 56, H = movil ? 520 : 600;
    const visibles = filas.filter(f => !(sinMayor && f.id === mayor));
    const L = [...visibles].sort((p, q) => p.puestoA - q.puestoA), R = [...visibles].sort((p, q) => p.puestoB - q.puestoB);
    const totalA = sinMayor ? suma(visibles.map(f => f.a)) : izquierda.total, totalB = sinMayor ? suma(visibles.map(f => f.b)) : derecha.total;
    const k = (H - HUECO * (visibles.length - 1)) / Math.max(suma(visibles.map(f => f.a)), suma(visibles.map(f => f.b)));
    const A = apilar(L, 'a', k, TOPE + H), B = apilar(R, 'b', k, TOPE + H), etA = separar(L, A.sitio, 16), etB = separar(R, B.sitio, 16);
    const x0 = movil ? 142 : 210, x1 = W - (movil ? 108 : 250), xm = (x0 + x1) / 2;
    svg.setAttribute('height', Math.max(TOPE + H, etA.fin, etB.fin) + 14);

    const variacion = conSigno(sinMayor ? (totalB / totalA - 1) * 100 : derecha.pct), resto = sinMayor ? ' (resto)' : '';
    const cabeza = (c, lado, x, ancla, y) => {
      crear('text', { x, y: y - 30, 'text-anchor': ancla, class: 'suave' }, svg, c.rotulo + resto);
      return crear('text', { x, y: y - 10, 'text-anchor': ancla, class: 'suma', ...(movil && { style: 'font-size:16px' }) }, svg, `$${num(lado, 1)}${NBSP}billones`);
    };
    cabeza(izquierda, totalA, x0 - (movil ? 0 : 8), 'end', A.tope);
    if (movil) {
      cabeza(derecha, totalB, W, 'end', B.tope - 18);
      crear('text', { x: W, y: B.tope - 9, 'text-anchor': 'end', class: 'alza' }, svg, variacion);
    } else crear('tspan', { class: 'alza', dx: 8 }, cabeza(derecha, totalB, x1, 'start', B.tope), variacion);

    const defs = crear('defs', {}, svg);
    cortes = [];
    [...visibles].sort((p, q) => p.destacada - q.destacada).forEach((f, i) => {
      const a = A.sitio.get(f), b = B.sitio.get(f), fino = Math.min(a.h, b.h), c = f.color;
      const corte = crear('rect', { x: x0 - 12, y: 0, width: vista || sinMovimiento.matches ? W : 0, height: TOPE + H + 300 }, crear('clipPath', { id: `corte-${f.id}` }, defs));
      const g = crear('g', { class: 'banda', tabindex: 0, role: 'img', 'aria-label': `${f.nombre}. ${ficha(f).join('. ')}` }, svg);
      const d = crear('g', { 'clip-path': `url(#corte-${f.id})` }, g);
      crear('path', { class: 'borde', d: `M${x0},${a.y} C${xm},${a.y} ${xm},${b.y} ${x1},${b.y} L${x1},${b.y + b.h} C${xm},${b.y + b.h} ${xm},${a.y + a.h} ${x0},${a.y + a.h}Z`, fill: c, 'fill-opacity': f.destacada ? .85 : .62, stroke: c, 'stroke-opacity': .9 }, d);
      // Rayitas que siguen la curva: más cuanto más gruesa es la banda; en las muy finas no van
      const n = fino < 5 ? 0 : Math.min(9, Math.max(1, Math.floor(fino / 10)));
      for (let j = 0; j < n; j++) {
        const r = (j + .5) / n, ya = a.y + a.h * r, yb = b.y + b.h * r;
        crear('path', { class: 'corriente', d: `M${x0},${ya} C${xm},${ya} ${xm},${yb} ${x1},${yb}`, 'stroke-width': Math.min(2.5, Math.max(1, fino / n * .35)), style: `animation-delay:${(-j * .37 - i * .11).toFixed(2)}s` }, d);
      }
      crear('rect', { x: x0 - 8, y: a.y, width: 8, height: a.h, fill: c }, d);
      crear('rect', { x: x1, y: b.y, width: 8, height: b.h, fill: c }, d);

      // Etiquetas, con una línea corta hasta su banda si se corrieron. La izquierda se ve desde el principio
      const ya = etA.m.get(f), yb = etB.m.get(f), ca = a.y + a.h / 2, cb = b.y + b.h / 2, guia = { stroke: c, 'stroke-opacity': .7, fill: 'none' };
      if (Math.abs(ya - ca) > 3) crear('path', { d: `M${x0 - 9},${ca} L${x0 - 15},${ya}`, ...guia }, g);
      if (Math.abs(yb - cb) > 3) crear('path', { d: `M${x1 + 9},${cb} L${x1 + 15},${yb}`, ...guia }, d);
      if (movil) crear('text', { x: 0, y: ya + 4.5, style: 'font-size:12px' }, g, f.mini);
      const izq = crear('text', { x: x0 - 17, y: ya + 4.5, 'text-anchor': 'end' }, g);
      if (!movil) { crear('tspan', { class: 'suave' }, izq, ordinal(f.puestoA)); izq.append(` ${f.corto} `); }
      crear('tspan', { class: 'monto', style: `fill:${c}` }, izq, monto(f.a));
      const der = crear('text', { x: x1 + 17, y: yb + 4.5 }, d);
      crear('tspan', { class: 'monto', style: `fill:${c}` }, der, monto(f.b));
      der.append(movil ? ' ' : ` ${f.corto} `);
      crear('tspan', { class: f.pct < inflacion ? 'suave' : 'monto' }, der, conSigno(f.pct));

      const centro = () => { const r = g.querySelector('.borde').getBoundingClientRect(); return { clientX: r.left + r.width / 2, clientY: Math.min(innerHeight - 40, Math.max(180, r.top + r.height / 2)) }; };
      g.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') ver(f, g, e); });
      g.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') quitar(); });
      g.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') ver(f, g, e); });
      g.addEventListener('focus', () => { if (g.matches(':focus-visible')) ver(f, g, centro()); });
      g.addEventListener('blur', quitar);
      g.alVer = () => ver(f, g, centro());
      cortes.push({ corte, destacada: f.destacada });
    });
  }

  const entero = x => x < .05 ? `$${num(x * 1e6)}${NBSP}millones` : `$${num(x, 1)}${NBSP}billones`;
  const ficha = f => [
    `${izquierda.anio}: ${entero(f.a)}, ${ordinal(f.puestoA)} lugar`,
    `${derecha.anio}: ${entero(f.b)}, ${ordinal(f.puestoB)} lugar`,
    `Variación: ${conSigno(f.pct)}${f.pct < inflacion ? ', menos que la inflación prevista' : ''}`,
  ];
  function ver(f, g, e) {
    tocada = g;
    svg.classList.add('atenuado');
    svg.querySelectorAll('.banda').forEach(x => x.classList.toggle('activa', x === g));
    verGlobo(e, f.nombre, null, null, caja => ficha(f).forEach(t => el('span', '', t, caja)));
  }
  function quitar() {
    if (!tocada) return;
    tocada = null;
    svg.classList.remove('atenuado');
    quitarGlobo();
  }
  document.addEventListener('pointerdown', e => { if (!e.target.closest?.('.banda')) quitar(); });
  addEventListener('scroll', quitar, { passive: true });
  // Con el teclado, el foco puede mover la página: la ficha vuelve cuando se detiene
  addEventListener('scrollend', () => { const g = document.activeElement; if (svg.contains(g) && g.matches(':focus-visible')) g.alVer?.(); });

  // Entrada: se descubren de izquierda a derecha, primero las demás y al final las destacadas
  function animar() {
    const mio = ++turno, t0 = performance.now(), demas = cortes.filter(c => !c.destacada), ultimas = cortes.filter(c => c.destacada), W = ancho + 24;
    vista = true;
    if (sinMovimiento.matches) { cortes.forEach(c => c.corte.setAttribute('width', W)); return; }
    const plan = [...demas.map((c, i) => ({ ...c, desde: i * 45, dura: 900 })), ...ultimas.map((c, i) => ({ ...c, desde: demas.length * 45 + 700 + i * 250, dura: 1300 }))];
    const paso = t => {
      if (mio !== turno) return;
      let sigue = false;
      plan.forEach(({ corte, desde, dura }) => {
        const p = Math.min(1, Math.max(0, (t - t0 - desde) / dura));
        if (p < 1) sigue = true;
        corte.setAttribute('width', (1 - (1 - p) ** 3) * W);
      });
      if (sigue) requestAnimationFrame(paso);
    };
    paso(t0);
  }

  dibujar();
  new ResizeObserver(() => { if (svg.clientWidth !== ancho) { turno++; dibujar(); } }).observe(svg);
  const mirar = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { mirar.disconnect(); if (!vista) animar(); } }, { threshold: .25 });
  mirar.observe(svg);
  const repetir = () => { dibujar(); animar(); };
  return { repetir, quitarMayor: si => { sinMayor = si; repetir(); } };
}
