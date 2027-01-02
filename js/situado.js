// Situado constitucional de Venezuela: montos en la moneda elegida y mapa por estados y por municipios.
// Común a presupuesto-2027.html y al Inicio, que toma de esa página el mismo marcado. Usa js/mapa.js, js/transicion.js y js/piezas-presupuesto.js.
function monedaVenezuela() {
  const num = (n, dec = 0) => n.toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const m = {
    elegida: 'usd', tasa: null, // tasa: bolívares por dólar
    // `corto`: en bolívares, billones (10^12) si llega; si no, el monto completo
    dinero(bs, corto) {
      if (m.elegida === 'bs') return 'Bs\u00a0' + (corto && bs >= 1e12 ? num(bs / 1e12, 2) + '\u00a0billones' : num(bs));
      const usd = bs / m.tasa;
      return 'US$\u00a0' + (usd >= 1e6 ? num(usd / 1e6, usd < 1e7 ? 1 : 0) + '\u00a0M' : num(usd));
    },
  };
  return m;
}

function situado(piezas, { D, geo, total, ordinarios }) {
  const { $, raiz, dinero, alCambiar, num, pct, suma, el, globo, verGlobo, quitarGlobo } = piezas, bloque = $('.situado-bloque');
  let S;
  try { S = leerSituado(D); } catch (e) {
    console.error(e);
    ['.situado-cifras', '.situado-control', '.situado-lista', '.fuente-situado', '.fuente-mapa'].forEach(q => { $(q).hidden = true; });
    el('p', 'aviso-mapa', 'Datos en revisión', $('.lienzo-mapa'));
    return;
  }
  const caja = $('.lienzo-mapa'), nota = $('.mapa-nota'), opciones = raiz.querySelectorAll('[data-situado]'), TOPE = 10;
  const porCodigo = new Map([...S.estados, ...S.municipios].map(x => [x.codigo, x])), puesto = new Map(S.estados.map((e, i) => [e, i + 1]));
  const escalas = { estadal: escalaSituado(S.estados.map(e => e.monto)), municipal: escalaSituado(S.municipios.map(m => m.monto), true) };
  const mapas = {}, formas = new Map(); // formas: código de estado → sus municipios en el mapa
  let modo = 'estadal', zoom = null, origen = 'estadal', completa = false, dedo = false, tocada = null;

  // Un clic acerca al estado; con el dedo, el primer toque muestra la ficha y el segundo acerca
  function conectar(c, ficha, estado) {
    const acerca = () => estado?.municipios.length && zoom !== estado;
    const ver = ev => { ficha(ev, acerca() ? (ev.pointerType === 'mouse' ? 'Haz clic' : 'Toca otra vez') + ' para ver sus municipios' : null); };
    c.addEventListener('pointermove', ver);
    c.addEventListener('pointerdown', ev => { dedo = ev.pointerType !== 'mouse' && !(tocada === c && globo.classList.contains('visible')); tocada = c; ver(ev); });
    c.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') quitarGlobo(); });
    c.addEventListener('click', () => { if (!dedo && acerca()) cambiar('municipal', estado); });
    if (estado?.municipios.length) c.classList.add('abre');
  }
  const aviso = texto => texto ? g => el('span', 'accion', texto, g) : null;

  const armar = (geografia, rotulo, alCrear) => {
    const svg = trazarMapa(geografia, alCrear);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', rotulo);
    svg.dataset.completo = svg.getAttribute('viewBox');
    caja.append(svg);
    return svg;
  };
  mapas.estadal = armar(geo, 'Mapa de Venezuela con el situado estadal de cada entidad. Los montos están en la lista.', (c, p) => {
    const e = S.estados.find(x => x.nombre === (p.reclamacion ? 'Guayana Esequiba' : p.nombre));
    if (!e) return conectar(c, ev => verGlobo(ev, p.nombre, null, 'Sin asignación en el situado'));
    c.dataset.codigo = e.codigo;
    c.style.fill = escalas.estadal.color(e.monto);
    conectar(c, (ev, a) => verGlobo(ev, e.nombre, dinero(e.monto), `${pct(e.monto / S.estadal)} del situado estadal · Puesto ${puesto.get(e)} de ${S.estados.length}`, aviso(a || (e.municipios.length ? null : 'Zona en reclamación. Sin municipios en la ley'))), e);
  });
  const [, , w0, h0] = mapas.estadal.dataset.completo.split(' ').map(Number);
  caja.style.aspectRatio = `${w0} / ${h0}`;

  // El mapa municipal pesa más: se pide la primera vez que hace falta
  let pedido;
  const cargarMunicipios = () => pedido ??= (async () => {
    const r = await fetch('/data/presupuesto-2027/municipios-venezuela.geojson', { cache: 'no-cache' });
    if (!r.ok) throw new Error(`municipios-venezuela.geojson: HTTP ${r.status}`);
    const g = await r.json(), codigos = g.features.flatMap(f => f.properties.codigos);
    if (codigos.length !== S.municipios.length || !S.municipios.every(m => codigos.includes(m.codigo))) throw new Error('El mapa municipal no corresponde a los datos');
    const svg = armar(g, 'Mapa de Venezuela con el situado municipal. Los montos están en la lista.', (c, p) => {
      const e = porCodigo.get(p.estado), ms = p.codigos.map(k => porCodigo.get(k));
      formas.set(e, [...(formas.get(e) || []), c]);
      c.dataset.codigo = p.codigos.join(' ') || p.estado;
      if (!ms.length) {
        c.setAttribute('class', 'reclamacion');
        c.style.fill = 'url(#trama)';
        return conectar(c, ev => verGlobo(ev, e.nombre, null, 'Zona en reclamación. Sin municipios en la ley'));
      }
      const monto = suma(ms.map(m => m.monto));
      c.style.fill = escalas.municipal.color(monto);
      // Un polígono puede traer dos municipios que el mapa público no separa: se nombran y se listan los dos
      conectar(c, (ev, a) => verGlobo(ev, ms.map(m => m.nombre).join(' y '), dinero(monto), `${e.nombre} · ${pct(monto / S.municipal)} del situado municipal`, g => {
        if (ms.length > 1) ms.forEach(m => el('span', 'parte', `${m.nombre}: ${dinero(m.monto)} · ${pct(m.monto / S.municipal)}`, g));
        if (a) el('span', 'accion', a, g);
      }), e);
    });
    svg.insertAdjacentHTML('afterbegin', '<defs><pattern id="trama" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#f2f2f2"/><rect width="4" height="14" fill="#1a1751" fill-opacity=".45"/></pattern></defs>');
    return mapas.municipal = svg;
  })().catch(e => { pedido = null; throw e; });

  // Encuadre: todo el país o los municipios de un estado, con el mismo alto de mapa
  let cuadro;
  function encuadrar(svg) {
    const de = svg.getAttribute('viewBox').split(' ').map(Number);
    let a = svg.dataset.completo.split(' ').map(Number);
    if (zoom) {
      const b = formas.get(zoom).map(c => c.getBBox()), x = Math.min(...b.map(r => r.x)), y = Math.min(...b.map(r => r.y));
      const w = Math.max(...b.map(r => r.x + r.width)) - x, h = Math.max(...b.map(r => r.y + r.height)) - y, m = Math.max(w, h) * .05;
      a = [x - m, y - m, w + 2 * m, h + 2 * m];
    }
    formas.forEach((cs, e) => cs.forEach(c => c.classList.toggle('fuera', !!zoom && e !== zoom)));
    cancelAnimationFrame(cuadro);
    const t0 = performance.now(), dura = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450;
    const paso = t => {
      const p = dura ? Math.min(1, Math.max(0, (t - t0) / dura)) : 1, k = 1 - (1 - p) ** 3;
      svg.setAttribute('viewBox', de.map((v, i) => v + (a[i] - v) * k).join(' '));
      if (p < 1) cuadro = requestAnimationFrame(paso);
    };
    paso(t0);
  }

  function pintar() {
    const esc = escalas[modo], municipal = modo === 'municipal';
    const cifras = zoom
      ? [[`Situado municipal de ${zoom.nombre}`, dinero(zoom.municipal, true)], ['Del situado municipal del país', pct(zoom.municipal / S.municipal)]]
      : [[`Situado ${modo}`, dinero(S[modo], true)], ['Del presupuesto nacional', pct(S[modo] / total)]];
    $('.situado-cifras').replaceChildren(...cifras.map(([n, v]) => { const d = el('div'); el('dt', '', n, d); el('dd', 'cifra', v, d); return d; }));
    $('.escala-min').textContent = dinero(esc.min);
    $('.escala-mitad').textContent = dinero(Math.round(esc.mitad));
    $('.escala-max').textContent = dinero(esc.max);
    $('.escala i').style.background = esc.degradado;
    $('.situado-ruta').hidden = !zoom;
    $('.miga-estado').textContent = zoom?.nombre ?? '';
    $('.clave-trama').hidden = !municipal || !!zoom;
    $('.fuente-municipal').hidden = !municipal;
    opciones.forEach(b => b.setAttribute('aria-pressed', b.dataset.situado === modo));

    const filas = zoom ? zoom.municipios.slice().sort((a, b) => b.monto - a.monto) : municipal ? S.municipios : S.estados, base = municipal ? S.municipal : S.estadal;
    const unidad = municipal ? 'municipios' : 'entidades', largas = filas.length > TOPE;
    $('.situado-lista h3').textContent = zoom ? (filas.length === 1 ? `Único municipio de ${zoom.nombre}` : `Municipios de ${zoom.nombre}`) : `${municipal ? 'Los' : 'Las'} ${TOPE} ${unidad} con más situado`;
    $('.situado-filas').replaceChildren(...(completa ? filas : filas.slice(0, TOPE)).map((x, i) => {
      const li = el('li'), abre = x.municipios?.length, f = el(abre ? 'button' : 'div', 'fila', null, li);
      if (abre) { f.type = 'button'; f.title = 'Ver sus municipios'; f.addEventListener('click', () => { cambiar('municipal', x); $('.situado-ruta .volver').focus({ preventScroll: true }); }); }
      el('span', 'orden', i + 1, f);
      const n = el('span', 'quien', null, f);
      el('span', '', x.nombre, n);
      if (municipal && !zoom) el('small', '', porCodigo.get(x.estado).nombre, n);
      el('span', 'monto', `${dinero(x.monto)} · ${pct(x.monto / base)}`, f);
      return li;
    }));
    const mas = $('.situado-mas');
    mas.hidden = !largas;
    mas.textContent = completa ? `Ver solo ${municipal ? 'los' : 'las'} ${TOPE} primer${municipal ? 'o' : 'a'}s` : `Ver ${municipal ? 'los' : 'las'} ${filas.length} ${unidad}`;
    mas.setAttribute('aria-expanded', completa);
  }

  let turno = 0;
  async function cambiar(m, estado = null) {
    const mio = ++turno;
    quitarGlobo();
    nota.textContent = '';
    if (m === 'municipal' && !mapas.municipal) {
      nota.textContent = 'Cargando los municipios…';
      try { await cargarMunicipios(); } catch (e) {
        console.error(e);
        if (mio === turno) nota.textContent = 'No se pudo cargar el mapa de municipios. Vuelve a intentarlo.';
        return;
      }
      mapas.municipal.classList.toggle('oculta', modo !== 'municipal');
      mapas.municipal.getBoundingClientRect(); // fija el punto de partida del fundido
      if (mio !== turno) return;
      nota.textContent = '';
    }
    if (estado && !zoom) origen = modo;
    modo = m; zoom = estado; completa = false; tocada = null;
    Object.entries(mapas).forEach(([k, svg]) => svg.classList.toggle('oculta', k !== m));
    if (m === 'municipal') encuadrar(mapas.municipal);
    conTextos(bloque, pintar);
  }
  const volver = () => { const m = origen; cambiar(m).then(() => raiz.querySelector(`[data-situado="${m}"]`).focus({ preventScroll: true })); };

  opciones.forEach(b => b.addEventListener('click', () => cambiar(b.dataset.situado)));
  $('.situado-ruta .volver').addEventListener('click', volver);
  $('.miga-pais').addEventListener('click', volver);
  $('.situado-mas').addEventListener('click', () => { completa = !completa; conTextos($('.situado-lista'), pintar); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && zoom && bloque.contains(document.activeElement)) volver(); });
  document.addEventListener('pointerdown', ev => { if (!caja.contains(ev.target)) quitarGlobo(); });
  alCambiar.push(pintar);

  $('.fuente-situado').textContent = `Fuente: ${D.documento}, pp.\u00a0${D.paginas.join('-')}. El estadal y el municipal juntos equivalen al ${num((S.estadal + S.municipal) / ordinarios * 100)}\u00a0% de los ingresos ordinarios.`;
}
