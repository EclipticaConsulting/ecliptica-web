// Inicio: una presentación de estudios por país y, debajo, los bloques a los que baja cada estudio.
// Ninguna cifra está escrita aquí: todas salen de data/. Los bloques de presupuesto se toman de sus propias páginas (data-de), sin copiar su marcado.
(() => {
  const ESPERA = 4000, NBSP = '\u00a0', VE = '/data/presupuesto-2027/', AR = '/data/argentina/presupuesto-2027/';
  const $ = s => document.querySelector(s), num = (n, dec = 0) => n.toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  const pct = p => num(p * 100, 1) + NBSP + '%', fecha = f => f.split('-').reverse().join('-');
  const el = (tipo, clase, texto, padre) => { const e = document.createElement(tipo); if (clase) e.className = clase; if (texto != null) e.textContent = texto; padre?.append(e); return e; };
  const pedidos = new Map(); // cada archivo se pide una vez, aunque lo usen la lámina y el bloque
  const pedir = ruta => {
    if (!pedidos.has(ruta)) pedidos.set(ruta, fetch(ruta, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`${ruta}: HTTP ${r.status}`); return r.json(); }));
    return pedidos.get(ruta);
  };

  // Presentación: pasa de lámina cada 4 segundos. Se detiene con el puntero encima, al tocarla, con el foco dentro, fuera de la pantalla o con el botón
  function presentar(pais) {
    const caja = pais.querySelector('.laminas'), laminas = [...caja.children], motivos = new Set(['fuera']);
    let activa = -1, reloj, mando, puntos, pausa;
    if (laminas.length > 1) {
      mando = el('div', 'mando');
      mando.setAttribute('role', 'group');
      mando.setAttribute('aria-label', `Estudios de ${pais.querySelector('h2').textContent.replace('.', '')}`);
      const boton = (texto, rotulo, alPulsar) => { const b = el('button', '', texto, mando); b.type = 'button'; b.setAttribute('aria-label', rotulo); b.addEventListener('click', alPulsar); return b; };
      boton('←', 'Estudio anterior', () => mostrar(activa - 1));
      puntos = laminas.map((l, i) => { const b = boton('', `Estudio ${i + 1} de ${laminas.length}: ${l.querySelector('h3').textContent}`, () => mostrar(i)); b.className = 'paso'; return b; });
      boton('→', 'Estudio siguiente', () => mostrar(activa + 1));
      pausa = boton('', '', () => detener('boton', !motivos.has('boton')));
      pausa.className = 'pausa';
      pais.querySelector('h2').after(mando);
    }
    function mostrar(i) {
      activa = (i + laminas.length) % laminas.length;
      laminas.forEach((l, k) => { l.classList.toggle('activa', k === activa); l.inert = k !== activa; });
      puntos?.forEach((b, k) => k === activa ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
      // La línea del gráfico se vuelve a trazar
      const g = laminas[activa].querySelector('.grafico.dibujado');
      if (g && !sinMovimiento.matches) { g.classList.remove('dibujado'); g.getBoundingClientRect(); g.classList.add('dibujado'); }
      contar();
    }
    function contar() {
      if (!mando) return;
      clearTimeout(reloj);
      const quieta = sinMovimiento.matches, corre = !quieta && !motivos.size;
      mando.classList.remove('corre');
      pausa.hidden = quieta;
      pausa.setAttribute('aria-label', motivos.has('boton') ? 'Reanudar la presentación' : 'Pausar la presentación');
      pausa.classList.toggle('parada', motivos.has('boton'));
      if (!corre) return;
      mando.getBoundingClientRect(); // reinicia la barra de avance
      mando.classList.add('corre');
      reloj = setTimeout(() => mostrar(activa + 1), ESPERA);
    }
    const detener = (motivo, si) => { if (motivos.has(motivo) === si) return; si ? motivos.add(motivo) : motivos.delete(motivo); contar(); };

    [caja, mando].filter(Boolean).forEach(z => {
      z.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') detener('puntero', true); });
      z.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') detener('puntero', false); });
      z.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) detener('foco', true); });
      z.addEventListener('focusout', () => detener('foco', false));
    });
    document.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') detener('toque', caja.contains(e.target) || !!mando?.contains(e.target)); });
    document.addEventListener('visibilitychange', () => detener('oculta', document.hidden));
    sinMovimiento.addEventListener('change', contar);
    new IntersectionObserver(es => detener('fuera', !es.at(-1).isIntersecting), { threshold: .4 }).observe(caja);

    // Un clic en el estudio baja a su bloque, sin salir del Inicio. Los enlaces a la fuente siguen siendo enlaces,
    // y en el gráfico de línea un toque muestra el año
    caja.addEventListener('click', e => {
      if (e.target.closest('a') || (e.pointerType === 'touch' && e.target.closest('.grafico'))) return;
      e.target.closest('.lamina')?.querySelector('.seguir').click();
    });
    mostrar(0);
  }
  document.querySelectorAll('.pais:has(.laminas)').forEach(presentar);

  // Ficha del mapa de una lámina
  function fichaMapa(vista, contar) {
    const globo = el('div', 'globo', null, vista), titulo = el('span', '', '', globo), valor = el('b', '', '', globo), nota = el('span', 'mas', '', globo);
    return (forma, datos) => {
      forma.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        [titulo.textContent, valor.textContent, nota.textContent] = contar(datos);
        const r = vista.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, w = globo.offsetWidth, h = globo.offsetHeight;
        globo.style.transform = `translate(${x + 16 + w > r.width ? Math.max(0, x - 16 - w) : x + 16}px, ${Math.max(0, y - h - 14)}px)`;
        vista.classList.add('marcada');
      });
      forma.addEventListener('pointerleave', () => vista.classList.remove('marcada'));
    };
  }
  const escribir = (lamina, textos) => Object.entries(textos).forEach(([clase, t]) => { lamina.querySelector('.' + clase).textContent = t; });
  // Cada parte carga por su cuenta: si una falla, las demás siguen
  const intentar = (hueco, tarea) => tarea().catch(e => {
    console.error(e);
    hueco.replaceChildren(el('p', 'aviso', e.enRevision ? 'Datos en revisión' : 'No se pudieron cargar los datos. Recarga la página para volver a intentarlo.'));
  });

  // Venezuela: PIB
  const pib = $('#venezuela .lamina'), momentos = $('#venezuela-pib');
  intentar(pib.querySelector('.grafico'), async () => {
    const d = await pedir('/data/pib-venezuela.json'), { iMax, iMin, iFin } = hitos(d.serie), maximo = d.serie[iMax];
    fichaLinea(pib, pib, d);
    const rotulos = new Map([[0, 'Inicio de la serie'], [iMax, 'Máximo'], [iMin, 'Mínimo desde el máximo'], [iFin, 'Último dato']]);
    [...rotulos].sort((a, b) => a[0] - b[0]).forEach(([i, que]) => {
      const { anio, valor } = d.serie[i], f = el('div', '', null, momentos.querySelector('dl'));
      el('dt', 'etiqueta', `${anio} · ${que}`, f);
      el('dd', 'cifra', cifra(valor), f);
      el('dd', 'que', i === iMax ? 'El punto más alto de la serie' : `${pct(valor / maximo.valor)} del máximo de ${maximo.anio}`, f);
    });
    momentos.querySelector('.fuente').textContent = `${d.unidad}. Fuente: ${d.fuente}.`;
  });

  // Venezuela: Presupuesto 2027. Cien puntos, uno por cada dólar de cien, con el color de su origen, como en el recorrido
  const presupuesto = $('#lamina-presupuesto');
  intentar(presupuesto.querySelector('.lamina-vista'), async () => {
    const [D, R] = await Promise.all([pedir(VE + 'recorrido-2027.json'), pedir(VE + 'recursos-2027.json')]), vista = presupuesto.querySelector('.lamina-vista');
    const fuentes = cienPuntos(D.fuentes, D.total_bs).sort((a, b) => b.k - a.k || b.bs - a.bs), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    const figura = el('div', 'cien', null, vista), leyenda = el('ul', '', null, figura);
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    fuentes.flatMap(f => Array(f.k).fill(f.id)).forEach((id, i) => {
      const c = document.createElementNS(NS, 'circle'), x = i % 10 * 10 + 5, y = Math.floor(i / 10) * 10 + 5;
      c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 3.6); c.setAttribute('fill', COLOR_FUENTES[id]);
      c.style.cssText = `--x:${50 - x}px;--y:${50 - y}px;--i:${i}`;
      svg.append(c);
    });
    figura.prepend(svg);
    fuentes.forEach(f => { const li = el('li', '', null, leyenda); el('b', '', f.k, li).style.color = COLOR_FUENTES[f.id]; el('span', '', f.nombre, li); });
    const [a, b] = fuentes;
    escribir(presupuesto, {
      cifra: `US$${NBSP}${num(D.total_bs / D.tasa.bs_por_usd / 1e6)}${NBSP}M`,
      'cifra-nota': `Presupuesto de la República, a la tasa ${D.tasa.fuente} del ${fecha(D.tasa.fecha)}`,
      conclusion: `De cada 100 dólares, ${a.k} vienen de ${a.nombre.toLowerCase()} y ${b.k}, de ${b.nombre.toLowerCase()}.`,
      fuente: `Fuente: ${R.documento}, pp. ${R.paginas.join('-')}.`,
    });
  });

  // Venezuela: situado
  const laminaSituado = $('#lamina-situado');
  intentar(laminaSituado.querySelector('.lamina-vista'), async () => {
    const [D, tasa, geo] = await Promise.all(['situado-2027.json', 'tasa.json', 'mapa-venezuela.geojson'].map(f => pedir(VE + f)));
    const S = leerSituado(D), escala = escalaSituado(S.estados.map(e => e.monto)), vista = laminaSituado.querySelector('.lamina-vista'), moneda = monedaVenezuela();
    moneda.tasa = tasa.bs_por_usd;
    const ficha = fichaMapa(vista, e => e.monto ? [e.nombre, moneda.dinero(e.monto), `${pct(e.monto / S.estadal)} del situado estadal`] : [e.nombre, '', 'Sin asignación en el situado']);
    vista.prepend(trazarMapa(geo, (c, p) => {
      const e = S.estados.find(x => x.nombre === (p.reclamacion ? 'Guayana Esequiba' : p.nombre));
      if (e) c.style.fill = escala.color(e.monto);
      ficha(c, e || { nombre: p.nombre });
    }));
    const [mayor] = S.estados;
    escribir(laminaSituado, {
      cifra: moneda.dinero(S.estadal + S.municipal),
      'cifra-nota': `${moneda.dinero(S.estadal)} a los estados y ${moneda.dinero(S.municipal)} a los municipios`,
      conclusion: `${mayor.nombre} es la entidad que más recibe: el ${pct(mayor.monto / S.estadal)} del situado estadal.`,
      fuente: `Fuente: ${D.documento}, pp. ${D.paginas.join('-')}. Estados: Natural Earth; con borde de trazos, el Esequibo, zona en reclamación.`,
    });
  });

  // Argentina: provincias
  const laminaProvincias = $('#lamina-provincias');
  intentar(laminaProvincias.querySelector('.lamina-vista'), async () => {
    const [V, geo, E] = await Promise.all(['provincias-2027.json', 'mapa-argentina.geojson', 'estado.json'].map(f => pedir(AR + f)));
    const { total, lista } = leerProvincias(V).total_recursos_origen_nacional, clave = 'total_recursos_origen_nacional', escala = escalaSituado(lista.map(p => p[clave]), true);
    const vista = laminaProvincias.querySelector('.lamina-vista'), moneda = monedaArgentina();
    moneda.tasa = V.tipo_de_cambio_referencia.valor;
    const ficha = fichaMapa(vista, p => [p.provincia, moneda.pesos(p[clave], true), `${moneda.dolares(p[clave])} · ${pct(p[clave] / total)} · Puesto ${lista.indexOf(p) + 1} de ${lista.length}`]);
    const svg = mapaProvincias(geo, V.provincias, (c, p) => { c.style.fill = escala.color(p[clave]); ficha(c, p); });
    vista.prepend(svg);
    svg.ponerCaba();
    const [mayor] = lista;
    escribir(laminaProvincias, {
      cifra: moneda.pesos(total, true),
      'cifra-nota': `${moneda.dolares(total)}, a $${num(moneda.tasa, moneda.tasa % 1 ? 2 : 0)} por US$`,
      conclusion: `${mayor.provincia} recibe el ${pct(mayor[clave] / total)} de las transferencias automáticas, más que ninguna otra jurisdicción.`,
      'aviso-datos': `${E.estado === 'ley' ? 'Cifras de la ley.' : 'Cifras del proyecto de ley.'} No forman parte del gasto de la Administración Nacional ni se suman a su total.`,
      fuente: `Fuente: ${V.fuente.split(' (')[0]}. ${geo.fuente}`,
    });
  });

  // Bloques que vienen de otra página: se toma su marcado y se usa su mismo código
  const pagina = async ruta => { const r = await fetch(ruta, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${ruta}: HTTP ${r.status}`); return new DOMParser().parseFromString(await r.text(), 'text/html'); };

  const huecoRecorrido = $('#venezuela-presupuesto');
  const recorrido = () => intentar(huecoRecorrido, async () => {
    const doc = await pagina(huecoRecorrido.dataset.de), h1 = doc.querySelector('h1'), h3 = doc.createElement('h3');
    [...h1.attributes].forEach(a => h3.setAttribute(a.name, a.value)); // en el Inicio ya hay un h1
    h3.textContent = h1.textContent;
    h1.replaceWith(h3);
    huecoRecorrido.append(doc.querySelector('#recorrido'), doc.querySelector('.metodo-recorrido'));
    document.body.append(doc.querySelector('#globo'));
    const guion = el('script');
    guion.src = doc.querySelector('script[src*="recorrido.js"]').getAttribute('src');
    document.body.append(guion);
  });

  async function bloqueSituado(hueco, moneda) {
    const doc = await pagina(hueco.dataset.de), bloque = doc.querySelector('.situado-bloque'), texto = bloque.querySelector('.situado-texto');
    bloque.removeAttribute('id');
    texto.prepend(doc.querySelector('.interruptor'));
    const boton = el('a', 'boton boton-amarillo', 'Ver el detalle del presupuesto', texto);
    boton.href = hueco.dataset.de;
    hueco.append(bloque);
    return piezasPresupuesto(moneda.dinero, hueco);
  }
  const huecoSituado = $('#venezuela-situado');
  const bloqueVenezuela = () => intentar(huecoSituado, async () => {
    const moneda = monedaVenezuela(), [D, geo, P, R, tasa] = await Promise.all(['situado-2027.json', 'mapa-venezuela.geojson', 'presupuesto-2027.json', 'recursos-2027.json', 'tasa.json'].map(f => pedir(VE + f)));
    moneda.tasa = tasa.bs_por_usd;
    const piezas = await bloqueSituado(huecoSituado, moneda);
    situado(piezas, { D, geo, total: P.total_presupuesto_republica, ordinarios: R.resumen.ordinarios.bs });
    piezas.interruptor(m => { moneda.elegida = m; });
  });
  const huecoProvincias = $('#argentina-provincias');
  const bloqueArgentina = () => intentar(huecoProvincias, async () => {
    const moneda = monedaArgentina(), [V, geo, P, E, tasa] = await Promise.all(['provincias-2027.json', 'mapa-argentina.geojson', 'presupuesto-2027.json', 'estado.json', 'tasa.json'].map(f => pedir(AR + f)));
    moneda.tasa = tasa.pesos_por_usd;
    const piezas = await bloqueSituado(huecoProvincias, moneda);
    provincias(piezas, moneda, { V, gasto: P.total, geo, ley: E.estado === 'ley' });
    piezas.interruptor(m => { moneda.elegida = m; });
  });

  // Los bloques cambian el alto de la página: si se llegó con un ancla (/#argentina), se vuelve a ella mientras cargan y nadie la haya movido
  const bloques = [recorrido(), bloqueVenezuela(), bloqueArgentina()], destino = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (destino) {
    const vigia = new ResizeObserver(() => destino.scrollIntoView({ behavior: 'instant' })), soltar = () => vigia.disconnect();
    vigia.observe($('.por-pais'));
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(t => addEventListener(t, soltar, { once: true, passive: true }));
    Promise.allSettled(bloques).then(() => setTimeout(soltar, 2000));
  }
  Promise.allSettled(bloques).then(() => dispatchEvent(new Event('resize'))); // la línea guía recalcula la altura
})();
