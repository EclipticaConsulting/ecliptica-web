// Presupuesto 2027: todas las cifras se calculan aquí desde data/presupuesto-2027/.
(() => {
  const RUTA = 'data/presupuesto-2027/', $ = s => document.querySelector(s);
  const estrecho = matchMedia('(max-width: 819px)');
  let moneda = 'usd', tasa;
  const alCambiar = []; // funciones que reescriben las cifras al cambiar de moneda

  // Formato: punto de miles y coma decimal
  const num = (n, dec = 0) => n.toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  // Un monto real nunca se muestra como "0,00 %"
  const pct = p => p > 0 && p < .00005 ? 'menos de 0,01\u00a0%' : num(p * 100, p > 0 && p < .001 ? 2 : 1) + '\u00a0%';
  // `corto`: en bolívares, billones (10^12) si llega; si no, el monto completo
  function dinero(bs, corto) {
    if (moneda === 'bs') return 'Bs\u00a0' + (corto && bs >= 1e12 ? num(bs / 1e12, 2) + '\u00a0billones' : num(bs));
    const usd = bs / tasa.bs_por_usd;
    return 'US$\u00a0' + (usd >= 1e6 ? num(usd / 1e6, usd < 1e7 ? 1 : 0) + '\u00a0M' : num(usd));
  }
  const suma = a => a.reduce((s, x) => s + x, 0);
  const el = (tipo, clase, texto, padre) => {
    const e = document.createElement(tipo);
    if (clase) e.className = clase;
    if (texto != null) e.textContent = texto;
    if (padre) padre.append(e);
    return e;
  };

  // CSV con comillas
  function leerCSV(texto) {
    const filas = [[]];
    let campo = '', dentro = false;
    const t = texto.replace(/^\ufeff/, '').replace(/\r\n/g, '\n').trimEnd() + '\n';
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (dentro) { if (c !== '"') campo += c; else if (t[i + 1] === '"') { campo += c; i++; } else dentro = false; }
      else if (c === '"') dentro = true;
      else if (c === ',' || c === '\n') { filas.at(-1).push(campo); campo = ''; if (c === '\n') filas.push([]); }
      else campo += c;
    }
    const [cab, ...resto] = filas.slice(0, -1);
    return resto.map(f => Object.fromEntries(cab.map((k, i) => [k, f[i]])));
  }
  const mayuscula = s => s[0].toUpperCase() + s.slice(1);
  const breve = s => mayuscula(s.replace(/^Ministerio del Poder Popular (para|del|de)( (la|las|los|el))? /, ''));
  const breveVice = s => mayuscula(s.replace(/^Vicepresidencia Sectorial (del|de) /, ''));

  // Ficha flotante que sigue al puntero
  const globo = el('div', 'globo globo-pagina', null, document.body);
  globo.setAttribute('aria-hidden', 'true');
  function verGlobo(e, titulo, valor, nota) {
    globo.replaceChildren();
    el('span', '', titulo, globo);
    if (valor) el('b', '', valor, globo);
    if (nota) el('span', '', nota, globo);
    globo.classList.add('visible');
    const w = globo.offsetWidth, h = globo.offsetHeight;
    const x = e.clientX + 16 + w > innerWidth - 8 ? e.clientX - 16 - w : e.clientX + 16;
    const y = e.clientY - h - 14 < 80 ? e.clientY + 18 : e.clientY - h - 14;
    globo.style.transform = `translate(${Math.max(8, Math.min(innerWidth - w - 8, x))}px, ${y}px)`;
  }
  const quitarGlobo = () => globo.classList.remove('visible');
  addEventListener('scroll', quitarGlobo, { passive: true });

  // Barra apilada con leyenda y desglose. tramos = [{ nombre, valor, color, detalle: [[nombre, valor]], nota }]
  function reparto(caja, tramos, total) {
    if (suma(tramos.map(t => t.valor)) !== total) throw new Error(`Los tramos de #${caja.id} no suman el total`);
    const barra = el('div', 'tramos', null, caja), leyenda = el('div', 'leyenda', null, caja), ficha = el('div', 'desglose', null, caja);
    ficha.setAttribute('aria-live', 'polite');
    barra.setAttribute('aria-hidden', 'true');
    let activo = 0;
    const piezas = tramos.map((t, i) => {
      const trozo = el('div', 'tramo', null, barra), boton = el('button', '', null, leyenda);
      trozo.style.cssText = `flex-grow:${t.valor / total * 100};--color:${t.color}`;
      boton.type = 'button';
      boton.style.setProperty('--color', t.color);
      el('span', 'nombre', t.nombre, boton);
      el('b', '', pct(t.valor / total), boton);
      const monto = el('span', 'monto', '', boton);
      const activar = () => { if (activo !== i) { activo = i; pintar(); } };
      [trozo, boton].forEach(e => { e.addEventListener('pointerenter', activar); e.addEventListener('click', activar); });
      boton.addEventListener('focus', activar);
      return { trozo, boton, monto };
    });
    function pintar() {
      piezas.forEach((p, i) => {
        p.monto.textContent = dinero(tramos[i].valor, true);
        p.trozo.classList.toggle('activo', i === activo);
        p.boton.setAttribute('aria-pressed', i === activo);
      });
      const t = tramos[activo];
      ficha.style.setProperty('--color', t.color);
      ficha.replaceChildren();
      el('h3', '', t.nombre, ficha);
      if (t.nota) el('p', '', t.nota, ficha);
      const lista = el('dl', '', null, ficha);
      (t.detalle || []).forEach(([n, v]) => {
        const f = el('div', '', null, lista);
        el('dt', '', n, f);
        el('dd', '', `${dinero(v)} · ${pct(v / total)}`, f);
      });
    }
    alCambiar.push(pintar);
  }

  // Mosaico (treemap) por el método "squarified". Devuelve cada elemento con x, y, w, h
  function cuadricular(items, x, y, w, h) {
    const salida = [], total = suma(items.map(i => i.valor));
    if (!total || w <= 0 || h <= 0) return salida;
    const k = w * h / total;
    let resto = [...items].sort((a, b) => b.valor - a.valor);
    const peor = (fila, lado) => { const s = suma(fila) * k; return Math.max(lado * lado * fila[0] * k / (s * s), s * s / (lado * lado * fila.at(-1) * k)); };
    while (resto.length) {
      const lado = Math.min(w, h);
      let n = 1;
      while (n < resto.length && peor(resto.slice(0, n + 1).map(i => i.valor), lado) <= peor(resto.slice(0, n).map(i => i.valor), lado)) n++;
      const fila = resto.slice(0, n), grosor = suma(fila.map(i => i.valor)) * k / lado;
      let p = 0;
      fila.forEach(i => {
        const largo = i.valor * k / grosor;
        salida.push(w >= h ? { ...i, x, y: y + p, w: grosor, h: largo } : { ...i, x: x + p, y, w: largo, h: grosor });
        p += largo;
      });
      if (w >= h) { x += grosor; w -= grosor; } else { y += grosor; h -= grosor; }
      resto = resto.slice(n);
    }
    return salida;
  }

  function mosaico(organos, total) {
    const caja = $('#mosaico'), estado = $('#estado-organos'), volver = $('.volver'), botones = [...document.querySelectorAll('.agrupar button')];
    const SIN = 'Sin vicepresidencia asignada', PRIMEROS = 10;
    let grupo = 'organo', zoom = null, todos = false, pedido = 0;

    const items = organos.map(o => ({
      nombre: breve(o.nombre), completo: o.nombre, valor: Number(o.total_bs), codigo: o.codigo, clase: o.tipo === 'Ministerio' ? '' : 'no-ministerio',
      vice: o.vicepresidencia ? breveVice(o.vicepresidencia) : SIN, nota: `${o.tomo}, p. ${o.pagina_total}`,
    }));
    const porVice = () => {
      const g = new Map();
      items.forEach(i => g.set(i.vice, [...(g.get(i.vice) || []), i]));
      return [...g].map(([nombre, hijos]) => ({ nombre, hijos, valor: suma(hijos.map(h => h.valor)) })).sort((a, b) => b.valor - a.valor);
    };
    const base = () => zoom ? zoom.total : total;
    const de = () => zoom ? 'del órgano' : 'del presupuesto';

    function celda(i, padre) {
      const b = el(i.codigo ? 'button' : 'div', 'celda ' + (i.clase || ''), null, padre);
      if (i.codigo) { b.type = 'button'; b.dataset.codigo = i.codigo; b.addEventListener('click', () => abrir(i)); }
      else b.tabIndex = 0;
      b.setAttribute('aria-label', `${i.completo}: ${dinero(i.valor)}, ${pct(i.valor / base())} ${de()}`);
      if (!i.codigo) b.setAttribute('role', 'img');
      return b;
    }
    function ponerCelda(r, padre, extra) {
      const b = celda(r, padre);
      b.style.cssText = `left:${r.x}px;top:${r.y}px;width:${Math.max(1, r.w - 2)}px;height:${Math.max(1, r.h - 2)}px`;
      if (r.w > 84 && r.h > 40) {
        const n = el('span', 'nombre', r.nombre, b), lineas = Math.max(1, Math.floor((r.h - 34) / 17));
        n.style.webkitLineClamp = Math.min(4, lineas);
        const valor = r.w > 210 && r.h > 90 ? `${pct(r.valor / base())} · ${dinero(r.valor, true)}` : pct(r.valor / base());
        el('span', 'valor', valor, b);
      }
      b.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') verGlobo(e, r.completo, dinero(r.valor), [`${pct(r.valor / base())} ${de()}`, extra, r.nota].filter(Boolean).join(' · ')); });
      b.addEventListener('pointerleave', quitarGlobo);
    }
    function enMosaico(lista) {
      const w = caja.clientWidth, h = caja.clientHeight;
      if (zoom || grupo === 'organo') { cuadricular(lista, 0, 0, w, h).forEach(r => ponerCelda(r, caja)); return; }
      cuadricular(porVice(), 0, 0, w, h).forEach(g => {
        const alto = g.w > 90 && g.h > 60 ? 24 : 0;
        if (alto) {
          const t = el('p', 'grupo', null, caja);
          el('span', '', g.nombre, t); // si no cabe, se recorta el nombre, nunca la cifra
          el('span', '', `\u00a0· ${pct(g.valor / total)}`, t);
          t.style.cssText = `left:${g.x}px;top:${g.y}px;width:${g.w - 8}px`;
        }
        cuadricular(g.hijos, g.x, g.y + alto, g.w - 4, g.h - alto - 4).forEach(r => ponerCelda(r, caja, `${g.nombre} (${pct(g.valor / total)})`));
      });
    }
    function enLista(lista) {
      const filas = (hijos, tope) => hijos.forEach(i => {
        const b = celda(i, caja), linea = el('span', 'linea', null, b);
        el('span', 'nombre', i.nombre, linea);
        el('span', 'valor', pct(i.valor / base()), linea);
        el('span', 'relleno', null, el('span', 'pista', null, b)).style.width = `${i.valor / tope * 100}%`;
        el('span', 'monto', dinero(i.valor, true), b);
      });
      const maximo = Math.max(...lista.map(i => i.valor));
      if (!zoom && grupo === 'vicepresidencia') {
        porVice().forEach(g => { el('p', 'grupo', `${g.nombre} · ${pct(g.valor / total)}`, caja); filas(g.hijos, maximo); });
        return;
      }
      const corta = lista.length > PRIMEROS + 6 && !todos;
      filas(corta ? lista.slice(0, PRIMEROS) : lista, maximo);
      if (corta) {
        const mas = el('button', 'boton boton-contorno', `Ver los ${lista.length} órganos`, caja);
        mas.type = 'button';
        mas.addEventListener('click', () => { todos = true; pintar(); caja.children[PRIMEROS].focus({ preventScroll: true }); });
      }
    }
    function pintar() {
      quitarGlobo();
      const lista = zoom ? zoom.items : items;
      caja.classList.toggle('lista', estrecho.matches);
      caja.replaceChildren();
      volver.hidden = !zoom;
      $('.agrupar').hidden = !!zoom;
      if (zoom) {
        estado.textContent = `${zoom.nombre}: ${dinero(zoom.total)}. ` + (zoom.items.length
          ? `Sus ${zoom.items.length} proyectos y acciones centralizadas suman el ${num(suma(zoom.items.map(x => x.valor)) / zoom.total * 100)}\u00a0%. En turquesa, los proyectos; en gris, las acciones.` + (zoom.receptor ? ` Principal receptor de transferencias: ${zoom.receptor.nombre}, con ${dinero(zoom.receptor.monto)} (${pct(zoom.receptor.monto / zoom.total)}).` : '')
          : '');
        if (!zoom.items.length) { el('p', 'proximamente', zoom.aviso, caja); return; }
      } else estado.textContent = 'En turquesa, los ministerios; en gris, los órganos no ministeriales. ' + (estrecho.matches ? 'Toca un órgano para ver su desglose.' : 'Pasa el puntero para ver el monto. Haz clic para ver el desglose.');
      (estrecho.matches ? enLista : enMosaico)(lista);
    }
    async function abrir(i) {
      const turno = ++pedido;
      let items = [], receptor, aviso = 'Desglose próximamente';
      try {
        const r = await fetch(`${RUTA}organos/${i.codigo}.json`, { cache: 'no-cache' });
        if (r.ok) {
          const d = await r.json();
          items = d.proyectos_y_acciones.map(p => ({ nombre: p.nombre, completo: `${p.tipo}: ${p.nombre}`, valor: p.monto, nota: `${d.fuente.tomo}, p. ${p.pagina_total}`, clase: p.tipo === 'Proyecto' ? '' : 'no-ministerio' })).sort((a, b) => b.valor - a.valor);
          receptor = [...d.receptores].sort((a, b) => b.monto - a.monto)[0];
        } else if (r.status !== 404) throw new Error(`HTTP ${r.status}`);
      } catch (e) { console.error('No se pudo cargar el desglose', e); items = []; aviso = 'No se pudo cargar el desglose. Vuelve a intentarlo.'; }
      if (turno !== pedido) return;
      zoom = { codigo: i.codigo, nombre: i.completo, total: i.valor, items, receptor, aviso };
      pintar();
      volver.focus({ preventScroll: true });
      if (estrecho.matches) $('#organos .controles').scrollIntoView({ block: 'start' });
    }
    const cerrar = () => {
      const codigo = zoom.codigo;
      zoom = null; pedido++; pintar();
      caja.querySelector(`[data-codigo="${codigo}"]`)?.focus({ preventScroll: !estrecho.matches });
    };
    volver.addEventListener('click', cerrar);
    addEventListener('keydown', e => { if (e.key === 'Escape' && zoom && document.activeElement.closest('#organos')) cerrar(); });
    botones.forEach(b => b.addEventListener('click', () => {
      grupo = b.dataset.grupo;
      botones.forEach(o => o.setAttribute('aria-pressed', o === b));
      pintar();
    }));
    let ancho = caja.clientWidth;
    new ResizeObserver(() => { if (caja.clientWidth !== ancho) { ancho = caja.clientWidth; pintar(); } }).observe(caja);
    estrecho.addEventListener('change', pintar);
    alCambiar.push(pintar);

    const mayor = items.reduce((a, b) => b.valor > a.valor ? b : a);
    $('#titulo-organos').replaceChildren(`${mayor.nombre} concentra el ${pct(mayor.valor / total)} del presupuesto`, el('span', 'punto', '.'));
  }

  // Mapa: proyección plana corregida por la latitud media. Más turquesa, más situado
  function mapa(geo, S) {
    const montos = S.estados.map(x => x.monto_bs), min = Math.min(...montos), max = Math.max(...montos);
    if (suma(montos) !== S.estadal_bs) throw new Error('El situado por estado no suma el estadal');
    const orden = [...S.estados].sort((a, b) => b.monto_bs - a.monto_bs);
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), caja = $('#mapa');
    const poligonos = f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    const puntos = geo.features.flatMap(f => poligonos(f).flat(2));
    const xs = puntos.map(p => p[0]), ys = puntos.map(p => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], k = Math.cos((y0 + y1) / 2 * Math.PI / 180), e = 60;
    const px = p => [(p[0] - x0) * k * e, (y1 - p[1]) * e];
    svg.setAttribute('viewBox', `-3 -3 ${(x1 - x0) * k * e + 6} ${(y1 - y0) * e + 6}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Mapa de Venezuela con el situado de cada estado. Los montos están en la lista por entidad.');
    geo.features.forEach(f => {
      const c = document.createElementNS(NS, 'path'), dato = S.estados.find(x => x.nombre === (f.properties.reclamacion ? 'Guayana Esequiba' : f.properties.nombre));
      const nombre = f.properties.reclamacion ? `${dato.nombre}, zona en reclamación` : f.properties.nombre;
      if (dato) c.style.fill = `rgb(42 235 206 / ${(.12 + .88 * (dato.monto_bs - min) / (max - min || 1)).toFixed(3)})`;
      c.setAttribute('d', poligonos(f).flat().map(a => 'M' + a.map(p => px(p).map(n => n.toFixed(1)).join(' ')).join('L') + 'Z').join(''));
      if (f.properties.reclamacion) c.setAttribute('class', 'reclamacion');
      const ver = ev => dato
        ? verGlobo(ev, nombre, dinero(dato.monto_bs), `${pct(dato.monto_bs / S.estadal_bs)} del situado estadal · Tomo I, p.\u00a0${dato.pagina}`)
        : verGlobo(ev, nombre, null, 'Sin asignación en el situado');
      c.addEventListener('pointermove', ver);
      c.addEventListener('pointerdown', ver);
      c.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') quitarGlobo(); });
      svg.append(c);
    });
    document.addEventListener('pointerdown', ev => { if (!caja.contains(ev.target)) quitarGlobo(); });
    caja.append(svg);
    $('#estados-titulo').textContent = `Ver el situado de las ${S.estados.length} entidades`;
    alCambiar.push(() => {
      $('#escala-min').textContent = dinero(min);
      $('#escala-max').textContent = dinero(max);
      $('#estados').replaceChildren(...orden.map(x => {
        const d = el('div');
        el('dt', '', x.nombre, d);
        el('dd', '', `${dinero(x.monto_bs)} · ${pct(x.monto_bs / S.estadal_bs)}`, d);
        return d;
      }));
    });
  }

  async function iniciar() {
    const pedir = async (f, tipo = 'json') => { const r = await fetch(RUTA + f, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r[tipo](); };
    const [P, recursos, csv, t, S, geo] = await Promise.all([pedir('presupuesto-2027.json'), pedir('recursos-2027.json'), pedir('organos.csv', 'text'), pedir('tasa.json'), pedir('situado.json'), pedir('mapa-venezuela.geojson')]);
    tasa = t;
    const R = Object.fromEntries(Object.entries(recursos.resumen).map(([k, v]) => [k, v.bs])), total = P.total_presupuesto_republica;
    const fecha = tasa.fecha.split('-').reverse().join('-');

    alCambiar.push(() => {
      $('#total').textContent = dinero(total);
      const otra = moneda === 'usd' ? `Bs\u00a0${num(total)}` : `US$\u00a0${num(total / tasa.bs_por_usd / 1e6)}\u00a0M`;
      $('#total-nota').textContent = `${otra}, a la tasa ${tasa.fuente} del ${fecha}`;
    });

    // Ingresos
    if (Math.round((R.islr_petrolero + R.extraordinarios_petroleros) / total * 10) !== 4) throw new Error('El titular "Cuatro de cada diez" ya no corresponde a los datos');
    const C = { amarillo: 'var(--amarillo)', turquesa: 'var(--turquesa)', medio: 'rgb(242 242 242 / .5)', gris: 'var(--gris)' };
    reparto($('#barra-ingresos'), [
      { nombre: 'Petróleo', valor: R.islr_petrolero + R.extraordinarios_petroleros, color: C.amarillo,
        detalle: [['Ingresos petroleros extraordinarios', R.extraordinarios_petroleros], ['Impuesto sobre la renta petrolero', R.islr_petrolero]] },
      { nombre: 'Impuestos y otros ordinarios', valor: R.ordinarios - R.islr_petrolero, color: C.turquesa,
        detalle: [['Impuesto al valor agregado (neto)', R.iva], ['Impuesto sobre la renta de otras actividades', R.islr_otras_actividades], ['Impuestos de importación', R.importacion], ['Otros impuestos, tasas y multas', R.ordinarios - R.islr_petrolero - R.iva - R.islr_otras_actividades - R.importacion]] },
      { nombre: 'Otros extraordinarios', valor: R.extraordinarios - R.extraordinarios_petroleros, color: C.medio,
        detalle: [['Tributarios', R.extraordinarios_tributarios], ['Mineros', R.extraordinarios_mineros]] },
      { nombre: 'Endeudamiento', valor: R.endeudamiento, color: C.gris,
        detalle: [['Para proyectos', R.endeudamiento_proyectos], ['Para la gestión fiscal', R.endeudamiento_gestion_fiscal], ['Para el servicio de la deuda', R.endeudamiento_servicio_deuda]] },
    ], total);
    $('#fuente-ingresos').textContent = `Fuente: ${recursos.documento}, pp. ${recursos.paginas.join('-')}.`;

    // Gasto
    const organos = leerCSV(csv).filter(o => o.tipo !== 'Entidad federal');
    const p498 = P.partidas_nacionales.find(p => p.codigo === '498'), partida = p498.codigo.replace(/^4/, '4.');
    const ministerios = organos.filter(o => o.tipo === 'Ministerio'), otros = organos.filter(o => o.tipo !== 'Ministerio');
    const deLista = (lista, nombre, color) => {
      const o = lista.map(x => [breve(x.nombre), Number(x.total_bs)]).sort((a, b) => b[1] - a[1]), valor = suma(o.map(x => x[1]));
      return { nombre: `${lista.length} ${nombre}`, valor, color, detalle: [...o.slice(0, 3), [`Los otros ${o.length - 3}`, suma(o.slice(3).map(x => x[1]))]] };
    };
    const tresMayores = suma(ministerios.map(o => Number(o.total_bs)).sort((a, b) => b - a).slice(0, 3));
    $('#titulo-gasto').replaceChildren(`Tres ministerios reciben el ${pct(tresMayores / total)} del presupuesto`, el('span', 'punto', '.'));
    reparto($('#barra-gasto'), [
      deLista(ministerios, 'ministerios', C.turquesa),
      deLista(otros, 'órganos no ministeriales', C.gris),
      { nombre: `Partida ${partida}, ${p498.nombre}`, valor: p498.monto, color: C.amarillo, nota: 'El Resumen Nacional la incluye en el total, pero no está asignada a ningún órgano.', detalle: [[p498.nombre, p498.monto]] },
    ], total);
    const F = P.fuente_total, tomos = [...new Set(organos.map(o => o.tomo.replace('Tomo ', '')))].sort();
    $('#fuente-gasto').textContent = `Fuente: ${P.documento}, ${F.tomo}, p. ${F.pagina} (${F.seccion}), y ${tomos.length > 1 ? 'Tomos' : 'Tomo'} ${tomos.join(' y ')} para cada órgano.`;
    $('#fuente-organos').textContent = `Los ${organos.length} órganos más la partida ${partida} suman el total; esa partida no aparece en este gráfico.`;
    mosaico(organos, total);

    // Situado
    alCambiar.push(() => $('#situado-cifras').replaceChildren(...[['Situado estadal', S.estadal_bs], ['Situado municipal', S.municipal_bs]].map(([n, v]) => {
      const d = el('div');
      el('dt', '', n, d);
      el('dd', 'cifra', dinero(v, true), d);
      el('dd', '', `${pct(v / total)} del presupuesto`, d);
      return d;
    })));
    $('#fuente-situado').textContent = `Fuente: ${S.fuente}. Juntos equivalen al ${num((S.estadal_bs + S.municipal_bs) / R.ordinarios * 100)}\u00a0% de los ingresos ordinarios.`;
    mapa(geo, S);

    $('#tasa').textContent = `Tasa ${tasa.fuente} del ${fecha}, solo de referencia: Bs\u00a0${num(tasa.bs_por_usd, 4)} por dólar.`;

    const refrescar = () => alCambiar.forEach(f => f());
    document.querySelectorAll('.interruptor button').forEach((b, _, todos) => b.addEventListener('click', () => {
      moneda = b.dataset.moneda;
      todos.forEach(o => o.setAttribute('aria-pressed', o === b));
      refrescar();
    }));
    refrescar();
    dispatchEvent(new Event('resize')); // la línea guía recalcula la altura de la página
  }
  iniciar().catch(e => {
    console.error('No se pudieron cargar los datos', e);
    document.querySelectorAll('.bloque').forEach(s => { s.hidden = true; });
    $('#total-nota').textContent = 'No se pudieron cargar los datos. Recarga la página para volver a intentarlo.';
  });
})();
