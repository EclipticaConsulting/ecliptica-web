// Transferencias automáticas a las provincias argentinas: moneda, comprobación de los datos y mapa.
// Común a la página del Presupuesto 2027 de Argentina y al Inicio, que toma de ella el mismo marcado. Montos en millones de pesos.
function monedaArgentina() {
  const NBSP = '\u00a0', num = (n, dec = 0) => n.toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const m = {
    elegida: 'ars', tasa: null, // tasa: pesos por dólar
    // `corto`: en pesos, billones (10^12) si llega; si no, el monto en millones, como lo trae la planilla
    pesos: (v, corto) => corto && Math.abs(v) >= 1e6 ? `$${num(v / 1e6, 1)}${NBSP}billones` : `$${num(v)}${NBSP}millones`,
    dolares(v) {
      const usd = v / m.tasa;
      return `US$${NBSP}` + (usd > 0 && usd < .05 ? num(usd * 1e6) : `${num(usd, usd < 10 ? 1 : 0)}${NBSP}M`);
    },
    dinero: (v, corto) => m.elegida === 'ars' ? m.pesos(v, corto) : m.dolares(v),
    otra: (v, corto) => m.elegida === 'ars' ? m.dolares(v) : m.pesos(v, corto),
  };
  return m;
}
// Las notas de los datos escriben "$3.383.233 M"; en la web, M queda para los dólares
const enMillones = s => s.replace(/(\$[\d.,]*\d) M\b/g, '$1\u00a0millones');

// Comprueba provincias-2027.json y devuelve, para cada monto, el total del cuadro y las provincias de mayor a menor.
// El cuadro original está redondeado al millón: sus filas pueden diferir del total en hasta 3 millones (README de los datos)
const REDONDEO = 3, JURISDICCIONES = 24, MONTOS_PROVINCIAS = ['total_recursos_origen_nacional', 'coparticipacion_federal'];
function leerProvincias(V) {
  const suma = k => V.provincias.reduce((s, p) => s + p[k], 0), malos = [];
  if (new Set(V.provincias.map(p => p.codigo_iso)).size !== JURISDICCIONES) malos.push(`no son ${JURISDICCIONES} jurisdicciones`);
  MONTOS_PROVINCIAS.forEach(k => { if (!(Math.abs(suma(k) - V.fila_total[k]) <= REDONDEO)) malos.push(`${k} suma ${suma(k)} y no ${V.fila_total[k]}`); });
  if (malos.length) throw Object.assign(new Error(`Datos en revisión: ${malos.join('; ')}`), { enRevision: true });
  return Object.fromEntries(MONTOS_PROVINCIAS.map(k => [k, { total: V.fila_total[k], lista: [...V.provincias].sort((a, b) => b[k] - a[k]) }]));
}

// Dibuja el mapa y llama a `conectar(forma, provincia, nota)` por cada forma. Devuelve el <svg>
function mapaProvincias(geo, provincias, conectar) {
  const porIso = new Map(provincias.map(p => [p.codigo_iso, p]));
  let caba;
  const svg = trazarMapa(geo, (c, q) => {
    const p = porIso.get(q.codigo_iso);
    if (!p) throw new Error(`El mapa trae ${q.codigo_iso}, que no está en los datos`);
    if (q.codigo_iso === 'AR-C') caba = c;
    conectar(c, p, q.reclamacion ? q.nombre : null);
  });
  // La Ciudad de Buenos Aires no se ve a esta escala: un círculo al lado repite su color. El tamaño se sabe cuando el mapa está en la página
  svg.ponerCaba = () => {
    if (!caba) return;
    const b = caba.getBBox(), x = b.x + b.width / 2, y = b.y + b.height / 2, cx = x + 170, cy = y - 95, r = 42;
    const pieza = (tipo, a) => { const e = document.createElementNS(svg.namespaceURI, tipo); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); svg.append(e); return e; };
    pieza('line', { class: 'guia-caba', x1: x, y1: y, x2: cx - r * .87, y2: cy + r * .5 });
    conectar(pieza('circle', { cx, cy, r }), porIso.get('AR-C'), null);
    pieza('text', { class: 'rotulo-caba', x: cx, y: cy - r - 16, 'text-anchor': 'middle' }).textContent = 'CABA';
  };
  return svg;
}

function provincias(piezas, moneda, { V, gasto, geo, ley }) {
  const { $, raiz, dinero, alCambiar, pct, el, verGlobo, quitarGlobo } = piezas, bloque = $('.situado-bloque'), caja = $('.lienzo-mapa');
  let P;
  try {
    P = leerProvincias(V);
    if (moneda.tasa !== V.tipo_de_cambio_referencia.valor) throw Object.assign(new Error('Datos en revisión: tasa.json y provincias-2027.json traen tipos de cambio distintos'), { enRevision: true });
  } catch (e) {
    console.error(e);
    ['.situado-cifras', '.que-es', '.situado-control', '.situado-lista', '.fuente-situado', '.fuente-mapa'].forEach(q => { $(q).hidden = true; });
    el('p', 'aviso-mapa', 'Datos en revisión', caja);
    caja.style.minHeight = '240px';
    return;
  }
  const TOTAL = 'total_recursos_origen_nacional', COPA = 'coparticipacion_federal', opciones = raiz.querySelectorAll('[data-monto]');
  const escalas = Object.fromEntries(Object.entries(P).map(([k, { lista }]) => [k, escalaSituado(lista.map(p => p[k]), true)]));
  const formas = new Map();
  let modo = TOTAL;
  const marcar = iso => formas.forEach((cs, k) => cs.forEach(c => c.classList.toggle('marcada', k === iso)));
  const soltar = () => { quitarGlobo(); marcar(null); };

  function conectar(c, p, nota) {
    formas.set(p.codigo_iso, [...(formas.get(p.codigo_iso) || []), c]);
    const ver = e => {
      const { total, lista } = P[modo];
      marcar(p.codigo_iso);
      verGlobo(e, p.provincia, dinero(p[modo], true), moneda.otra(p[modo], true), g => {
        el('span', 'parte', `${pct(p[modo] / total)} ${modo === TOTAL ? 'del total transferido' : 'de la coparticipación'} · Puesto ${lista.indexOf(p) + 1} de ${lista.length}`, g);
        if (modo === TOTAL) el('span', 'parte', `Coparticipación federal: ${dinero(p[COPA], true)}`, g);
        if (nota) el('span', 'parte', nota, g);
      });
    };
    c.addEventListener('pointermove', ver);
    c.addEventListener('pointerdown', ver);
    c.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') soltar(); });
  }
  if (geo) {
    const svg = mapaProvincias(geo, V.provincias, conectar);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Mapa de Argentina con las transferencias automáticas a cada provincia. Los montos están en la lista.');
    caja.append(svg);
    svg.ponerCaba();
    const [, , w, h] = svg.getAttribute('viewBox').split(' ').map(Number);
    caja.style.aspectRatio = `${w} / ${h}`;
    document.addEventListener('pointerdown', e => { if (!caja.contains(e.target) && caja.querySelector('.marcada')) soltar(); });
    addEventListener('scroll', () => marcar(null), { passive: true });
    $('.fuente-mapa').replaceChildren(geo.fuente, ' ', Object.assign(el('a', '', 'Ver la fuente'), { href: geo.url_fuente }), `. ${geo.nota} La escala de color es logarítmica, porque la provincia que más recibe se aleja mucho de las demás.`);
  } else {
    el('p', 'aviso-mapa', 'No se pudo cargar el mapa', caja);
    caja.style.minHeight = '240px';
  }

  function pintar() {
    const esc = escalas[modo], { total, lista } = P[modo];
    opciones.forEach(b => b.setAttribute('aria-pressed', b.dataset.monto === modo));
    formas.forEach((cs, iso) => { const p = lista.find(x => x.codigo_iso === iso); cs.forEach(c => { c.style.fill = esc.color(p[modo]); }); });
    const cifras = modo === TOTAL
      ? [['A las 23 provincias y CABA', dinero(total, true)], ['De eso, coparticipación federal', dinero(P[COPA].total, true)]]
      : [['Coparticipación federal', dinero(total, true)], ['Del total transferido', pct(total / P[TOTAL].total)]];
    $('.situado-cifras').replaceChildren(...cifras.map(([n, v]) => { const d = el('div'); el('dt', '', n, d); el('dd', 'cifra', v, d); return d; }));
    $('.que-es').textContent = `${ley ? 'Son cifras de la ley.' : 'Son cifras del proyecto de ley.'} Estas transferencias no forman parte del gasto de la Administración Nacional (${dinero(gasto, true)}) y no se suman a su total: se reparten por ley antes de que el Tesoro reciba esos impuestos.`;
    $('.escala i').style.background = esc.degradado;
    [['.escala-min', esc.min], ['.escala-mitad', esc.mitad], ['.escala-max', esc.max]].forEach(([q, v]) => { $(q).textContent = dinero(v, true); });
    $('.situado-filas').replaceChildren(...lista.map((p, i) => {
      const li = el('li'), f = el('div', 'fila', null, li);
      el('span', 'orden', i + 1, f);
      el('span', 'quien', p.provincia, f);
      el('span', 'monto', `${dinero(p[modo], true)} · ${pct(p[modo] / total)}`, f);
      li.addEventListener('pointerenter', () => marcar(p.codigo_iso));
      li.addEventListener('pointerleave', () => marcar(null));
      return li;
    }));
  }
  opciones.forEach(b => b.addEventListener('click', () => { if (modo !== b.dataset.monto) { modo = b.dataset.monto; quitarGlobo(); conTextos(bloque, pintar); } }));
  alCambiar.push(pintar);
  $('.fuente-situado').textContent = `Fuente: ${enMillones(V.fuente)}`;
}
