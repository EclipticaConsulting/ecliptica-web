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
  function verGlobo(e, titulo, valor, nota, extra) {
    globo.replaceChildren();
    el('span', '', titulo, globo);
    if (valor) el('b', '', valor, globo);
    if (nota) el('span', '', nota, globo);
    extra?.(globo);
    globo.classList.add('visible');
    const w = globo.offsetWidth, h = globo.offsetHeight;
    const x = e.clientX + 16 + w > innerWidth - 8 ? e.clientX - 16 - w : e.clientX + 16;
    const y = e.clientY - h - 14 >= 80 ? e.clientY - h - 14 : Math.max(8, Math.min(innerHeight - h - 8, e.clientY + 18));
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
      const activar = () => { if (activo !== i) { activo = i; conTextos(ficha, pintar); } };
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
    const caja = $('#mosaico'), estado = $('#estado-organos'), volver = $('#detalle .volver'), botones = [...document.querySelectorAll('#organos .agrupar button')];
    const SIN = 'Sin vicepresidencia asignada', PRIMEROS = 10, RECEPTORES = 12;
    const detalle = $('#detalle'), cabecera = $('#cabecera-organos'), pestanas = [...document.querySelectorAll('.pestanas button')], cargados = new Map();
    let grupo = 'organo', zoom = null, vista = 'proyectos', todos = false, pedido = 0;

    const items = organos.map(o => ({
      nombre: breve(o.nombre), completo: o.nombre, valor: Number(o.total_bs), codigo: o.codigo, clase: o.tipo === 'Ministerio' ? '' : 'no-ministerio',
      viceCompleta: o.vicepresidencia || SIN, vice: o.vicepresidencia ? breveVice(o.vicepresidencia) : SIN, nota: `${o.tomo}, p. ${o.pagina_total}`,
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
      else if (!estrecho.matches) b.tabIndex = 0;
      b.setAttribute('aria-label', `${i.completo}: ${dinero(i.valor)}, ${pct(i.valor / base())} ${de()}`);
      if (!i.codigo && !estrecho.matches) b.setAttribute('role', 'img');
      return b;
    }
    // Ejecutor y acciones específicas de un proyecto. `tope` limita la lista en la ficha flotante
    function ponerAcciones(r, padre, tope = Infinity) {
      if (r.ejecutor) el('span', 'ejecutor', `Ejecutor: ${r.ejecutor}`, padre);
      if (!r.acciones.length) return;
      el('span', 'rotulo', r.acciones.length === 1 ? 'Acción específica' : `${r.acciones.length} acciones específicas`, padre);
      const ul = el('ul', '', null, padre);
      r.acciones.slice(0, tope).forEach(a => el('li', '', `${a.nombre} · ${dinero(a.monto)}`, ul));
      if (r.acciones.length > tope) el('li', '', `y ${r.acciones.length - tope} más`, ul);
    }
    function ponerCelda(r, padre, extra) {
      const b = celda(r, padre);
      b.style.cssText = `left:${r.x}px;top:${r.y}px;width:${Math.max(1, r.w - 2)}px;height:${Math.max(1, r.h - 2)}px`;
      if (r.w > 84 && r.h > 46) {
        const n = el('span', 'nombre', r.nombre, b), lineas = Math.max(1, Math.floor((r.h - 34) / 17));
        n.style.webkitLineClamp = Math.min(4, lineas);
        const valor = r.w > 210 && r.h > 90 ? `${pct(r.valor / base())} · ${dinero(r.valor, true)}` : pct(r.valor / base());
        el('span', 'valor', valor, b);
      }
      const ver = e => verGlobo(e, r.completo, dinero(r.valor), [`${pct(r.valor / base())} ${de()}`, extra, r.nota].filter(Boolean).join(' · '), r.acciones && (g => ponerAcciones(r, g, 5)));
      b.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') ver(e); });
      b.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') quitarGlobo(); });
      if (!r.codigo) { // en el desglose, la ficha también sale al tocar o con el teclado
        b.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') ver(e); });
        b.addEventListener('focus', () => { if (b.matches(':focus-visible')) { const c = b.getBoundingClientRect(); ver({ clientX: c.left + c.width / 2, clientY: c.top + 20 }); } });
        b.addEventListener('blur', quitarGlobo);
      }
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
        el('span', 'monto', dinero(i.valor, true) + (zoom && i.nota ? ` · ${i.nota}` : ''), b);
        if (i.acciones?.length) {
          const d = el('details', 'acciones', null, caja);
          el('summary', '', i.ejecutor ? 'Ver ejecutor y acciones específicas' : 'Ver acciones específicas', d);
          ponerAcciones(i, d);
        }
      });
      const maximo = Math.max(...lista.map(i => i.valor));
      if (!zoom && grupo === 'vicepresidencia') {
        porVice().forEach(g => { el('p', 'grupo', `${g.nombre} · ${pct(g.valor / total)}`, caja); filas(g.hijos, maximo); });
        return;
      }
      const corta = !zoom && lista.length > PRIMEROS + 6 && !todos;
      filas(corta ? lista.slice(0, PRIMEROS) : lista, maximo);
      if (corta) {
        const mas = el('button', 'boton boton-contorno', `Ver los ${lista.length} órganos`, caja);
        mas.type = 'button';
        mas.addEventListener('click', () => { transitar('igual', null, () => { todos = true; }); caja.children[PRIMEROS].focus({ preventScroll: true }); });
      }
    }
    // Movimiento: `foto` guarda dónde está cada celda y `mover` las lleva desde ahí a su sitio nuevo.
    // tipo 'abrir': el desglose crece desde el órgano elegido; 'cerrar': todo se encoge hasta su sitio; 'igual': cada celda viaja
    const CURVA = { duration: 550, easing: 'cubic-bezier(.3, .7, .2, 1)' };
    const caja2 = (e, o = caja.getBoundingClientRect()) => { const r = e.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; };
    const celdas = () => [...caja.querySelectorAll('.celda')];
    function foto() {
      const o = caja.getBoundingClientRect(), datos = celdas().map(c => ({ ...caja2(c, o), codigo: c.dataset.codigo, barra: c.querySelector('.relleno')?.getBoundingClientRect().width }));
      return { datos, lista: caja.classList.contains('lista'), W: o.width, H: o.height, copia: caja.cloneNode(true) };
    }
    function mover(antes, tipo, codigo) {
      const o = caja.getBoundingClientRect(), W = o.width, H = o.height, nuevas = celdas(), porCodigo = new Map(antes.datos.map(d => [d.codigo, d]));
      const previa = (c, i) => c.dataset.codigo ? porCodigo.get(c.dataset.codigo) : tipo === 'igual' ? antes.datos[i] : null;
      if (estrecho.matches) {
        if (!antes.lista) return;
        nuevas.forEach((c, i) => {
          const r = c.getBoundingClientRect();
          if (r.bottom < 0 || r.top > innerHeight) return;
          const d = previa(c, i), b = c.querySelector('.relleno'), salto = d && tipo === 'igual' ? Math.max(-300, Math.min(300, d.y - (r.top - o.top))) : 24;
          c.animate([{ transform: `translateY(${salto}px)`, opacity: d ? 1 : 0 }, { transform: 'none', opacity: 1 }], CURVA);
          b.animate([{ width: `${d?.barra ?? 0}px` }, { width: `${b.getBoundingClientRect().width}px` }], CURVA);
        });
        return;
      }
      if (antes.lista) return;
      const finales = nuevas.map(c => caja2(c, o));
      let desde = (f, c, i) => previa(c, i);
      if (tipo === 'abrir') { const a = porCodigo.get(codigo); if (a) desde = f => ({ x: a.x + f.x * a.w / W, y: a.y + f.y * a.h / H, w: f.w * a.w / W, h: f.h * a.h / H }); }
      if (tipo === 'cerrar') {
        const a = finales[nuevas.findIndex(c => c.dataset.codigo === codigo)];
        if (a) { const kx = Math.min(20, W / a.w), ky = Math.min(20, H / a.h), px = a.x / (W - a.w || 1) * W, py = a.y / (H - a.h || 1) * H; desde = f => ({ x: px + (f.x - px) * kx, y: py + (f.y - py) * ky, w: f.w * kx, h: f.h * ky }); }
      }
      nuevas.forEach((c, i) => {
        const f = finales[i], d = desde(f, c, i), px = r => ({ left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
        c.animate(d ? [px(d), px(f)] : [{ ...px({ x: f.x + f.w / 2, y: f.y + f.h / 2, w: 0, h: 0 }), opacity: 0 }, { ...px(f), opacity: 1 }], CURVA);
      });
      caja.querySelectorAll('.grupo, .proximamente').forEach(g => g.animate([{ opacity: 0 }, { opacity: 1 }], CURVA));
      if (tipo !== 'igual' || !nuevas.length) {
        const k = antes.copia;
        k.removeAttribute('id'); k.removeAttribute('role'); k.inert = true;
        k.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
        k.setAttribute('aria-hidden', 'true');
        k.classList.add('anterior');
        k.style.cssText = `left:${caja.offsetLeft}px;top:${caja.offsetTop}px;width:${W}px;height:${H}px`;
        caja.before(k);
        k.animate([{ opacity: 1 }, { opacity: 0 }], CURVA).finished.catch(() => {}).then(() => k.remove());
      }
    }
    // Repinta con transición. `preparar` cambia el estado antes de pintar
    function transitar(tipo, codigo, preparar) {
      conTextos($('#organos'), () => {
        const antes = sinMovimiento.matches ? null : foto();
        preparar();
        pintar();
        if (antes) mover(antes, tipo, codigo);
      });
    }
    function pintar() {
      quitarGlobo();
      caja.classList.toggle('lista', estrecho.matches);
      caja.replaceChildren();
      detalle.hidden = !zoom;
      cabecera.hidden = $('#fuente-mosaico').hidden = !!zoom;
      $('#fuente-detalle').hidden = !zoom || !$('#fuente-detalle').textContent;
      if (zoom) caja.setAttribute('role', 'tabpanel'); else { caja.removeAttribute('role'); caja.removeAttribute('aria-labelledby'); }
      if (!zoom) {
        estado.textContent = 'En turquesa, los ministerios; en gris, los órganos no ministeriales. ' + (estrecho.matches ? 'Toca un órgano para ver su desglose.' : 'Pasa el puntero para ver el monto. Haz clic para ver el desglose.');
        (estrecho.matches ? enLista : enMosaico)(items);
        return;
      }
      $('#detalle-datos').textContent = `${dinero(zoom.total)} · ${pct(zoom.total / total)} del presupuesto nacional · ${zoom.vice}`;
      $('.pestanas').hidden = !zoom.vistas;
      pestanas.forEach(p => { const si = p.dataset.vista === vista; p.setAttribute('aria-selected', si); p.tabIndex = si ? 0 : -1; if (si) caja.setAttribute('aria-labelledby', p.id); });
      const v = zoom.vistas?.[vista];
      estado.textContent = v ? v.leyenda() : '';
      if (!v || !v.items.length) {
        const p = el('div', 'proximamente', null, caja);
        el('p', '', v ? 'Este órgano no transfiere a instituciones con nombre' : zoom.aviso, p);
        return;
      }
      (estrecho.matches ? enLista : enMosaico)(v.items);
    }

    // Lee un desglose y comprueba que cada vista sume el total del órgano. Si algo no cuadra, lanza un error
    function leerDesglose(d, i) {
      const T = i.valor, montos = l => suma(l.map(x => x.monto)), tr = d.transferencias, nombrado = montos(d.receptores);
      const exigir = (ok, que) => { if (!ok) throw new Error(`${d.codigo}: ${que}`); };
      exigir(d.codigo === i.codigo && d.total === T, 'el total no coincide con organos.csv');
      exigir(montos(d.proyectos_y_acciones) === T, 'los proyectos y acciones no suman el total');
      exigir(montos(d.partidas) === T, 'las partidas no suman el total');
      d.proyectos_y_acciones.forEach(p => exigir(!p.acciones_especificas.length || montos(p.acciones_especificas) === p.monto, `las acciones específicas de ${p.codigo} no suman su monto`));
      exigir(nombrado === tr.con_receptor_nombrado + tr.con_receptor_en_otras_partidas, 'los receptores no suman lo transferido');
      exigir(tr.con_receptor_nombrado + tr.sin_receptor_nombrado === tr.partida_407_total, 'las transferencias no suman la partida 4.07');
      const resto = T - nombrado - tr.sin_receptor_nombrado;
      exigir(resto >= 0, 'las transferencias superan el total');

      const orden = l => l.filter(x => x.valor > 0).sort((a, b) => b.valor - a.valor);
      const receptores = orden(d.receptores.map(r => ({ nombre: r.nombre, completo: r.nombre, valor: r.monto, nota: r.tipo })));
      const mayores = receptores.length > RECEPTORES ? receptores.slice(0, RECEPTORES) : receptores, otros = receptores.slice(mayores.length);
      if (otros.length) mayores.push({ nombre: `Otros (${num(otros.length)} receptores)`, completo: `Otros (${num(otros.length)} receptores)`, valor: suma(otros.map(o => o.valor)), clase: 'otros' });
      const sinNombre = tr.sin_receptor_nombrado;
      const cuantos = receptores.length === 1 ? 'un receptor' : `${num(receptores.length)} receptores`;
      return {
        proyectos: {
          items: orden(d.proyectos_y_acciones.map(p => {
            const nombre = nombreOracion(p.nombre);
            return { nombre, completo: nombre, valor: p.monto, nota: `${p.tipo}, p. ${p.pagina_total}`, clase: p.tipo === 'Proyecto' ? '' : 'no-ministerio', ejecutor: nombreOracion(p.ejecutor), acciones: p.acciones_especificas.map(a => ({ nombre: nombreOracion(a.nombre), monto: a.monto })) };
          })),
          leyenda: () => 'En turquesa, los proyectos; en gris, las acciones centralizadas.',
        },
        receptores: {
          items: receptores.length ? [...mayores,
            ...(sinNombre ? [{ nombre: 'Sin receptor nombrado en la ley', completo: 'Sin receptor nombrado en la ley', valor: sinNombre, clase: 'no-ministerio' }] : []),
            ...(resto ? [{ nombre: 'Gasto que no se transfiere', completo: 'Gasto que no se transfiere a otros', valor: resto, clase: 'resto' }] : [])] : [],
          leyenda: () => receptores.length
            ? `Transfiere ${dinero(nombrado)} (${pct(nombrado / T)}) a ${cuantos} con nombre.` + (resto ? ' En tono oscuro, el gasto que no se transfiere.' : '')
            : sinNombre ? `La ley asigna ${dinero(sinNombre)} (${pct(sinNombre / T)}) a transferencias sin receptor nombrado.` : '',
        },
        partidas: {
          items: orden(d.partidas.map(p => { const n = `${p.codigo.replace(/^4/, '4.')} ${p.nombre}`; return { nombre: n, completo: n, valor: p.monto }; })),
          leyenda: () => 'Las partidas son los tipos de gasto que fija la ley.',
        },
      };
    }
    async function abrir(i) {
      const turno = ++pedido;
      let vistas = cargados.get(i.codigo), aviso = 'Desglose próximamente', cita = '';
      if (!vistas) {
        estado.textContent = 'Cargando el desglose…';
        try {
          const r = await fetch(`${RUTA}organos/${i.codigo}.json`, { cache: 'no-cache' });
          if (r.ok) {
            const d = await r.json();
            cita = `Distribución General, ${d.fuente.tomo}, pp. ${d.fuente.paginas.join('-')}`;
            try { vistas = leerDesglose(d, i); vistas.cita = cita; cargados.set(i.codigo, vistas); }
            catch (e) { console.error('Desglose en revisión:', e.message); aviso = 'Desglose en revisión'; }
          } else if (r.status !== 404) throw new Error(`HTTP ${r.status}`);
          else console.warn(`No existe el desglose del órgano ${i.codigo}`);
        } catch (e) { console.error('No se pudo cargar el desglose', e); aviso = 'No se pudo cargar el desglose. Vuelve a intentarlo.'; }
      }
      if (turno !== pedido) return;
      transitar('abrir', i.codigo, () => {
        zoom = { codigo: i.codigo, total: i.valor, vice: i.viceCompleta, vistas, aviso };
        vista = 'proyectos';
        $('#miga-organo').textContent = i.nombre;
        $('#detalle-nombre').textContent = i.completo;
        $('#fuente-detalle').textContent = vistas?.cita || cita;
      });
      volver.focus({ preventScroll: true });
      // Al abrir, el desglose empieza a la vista
      if (detalle.getBoundingClientRect().top < 0 || estrecho.matches) detalle.scrollIntoView({ block: 'start' });
    }
    pestanas.forEach((p, n) => {
      p.addEventListener('click', () => { if (vista !== p.dataset.vista) transitar('igual', null, () => { vista = p.dataset.vista; }); });
      p.addEventListener('keydown', e => {
        const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!paso) return;
        e.preventDefault();
        const q = pestanas[(n + paso + pestanas.length) % pestanas.length];
        q.focus(); q.click();
      });
    });
    $('#miga-todo').addEventListener('click', () => cerrar());
    const cerrar = () => {
      const codigo = zoom.codigo;
      transitar('cerrar', codigo, () => { zoom = null; pedido++; });
      caja.querySelector(`[data-codigo="${codigo}"]`)?.focus({ preventScroll: !estrecho.matches });
    };
    volver.addEventListener('click', cerrar);
    addEventListener('keydown', e => { if (e.key === 'Escape' && zoom && document.activeElement.closest('#organos')) cerrar(); });
    botones.forEach(b => b.addEventListener('click', () => {
      if (grupo === b.dataset.grupo) return;
      transitar('igual', null, () => {
        grupo = b.dataset.grupo;
        botones.forEach(o => o.setAttribute('aria-pressed', o === b));
      });
    }));
    let ancho = caja.clientWidth;
    new ResizeObserver(() => { if (caja.clientWidth !== ancho) { ancho = caja.clientWidth; pintar(); } }).observe(caja);
    estrecho.addEventListener('change', pintar);
    alCambiar.push(pintar);

    const mayor = items.reduce((a, b) => b.valor > a.valor ? b : a);
    $('#titulo-organos').replaceChildren(`${mayor.nombre} concentra el ${pct(mayor.valor / total)} del presupuesto`, el('span', 'punto', '.'));
  }

  // Situado: mapa por estados y por municipios (js/mapa.js), con zoom a un estado
  function situado(D, geo, total, ordinarios) {
    let S;
    try { S = leerSituado(D); } catch (e) {
      console.error(e);
      ['#situado-cifras', '#situado-control', '#situado-lista', '#fuente-situado', '#fuente-mapa'].forEach(q => { $(q).hidden = true; });
      el('p', 'aviso-mapa', 'Datos en revisión', $('#mapa'));
      return;
    }
    const caja = $('#mapa'), nota = $('#mapa-nota'), opciones = document.querySelectorAll('[data-situado]'), TOPE = 10;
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
      const r = await fetch(RUTA + 'municipios-venezuela.geojson', { cache: 'no-cache' });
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
      $('#situado-cifras').replaceChildren(...cifras.map(([n, v]) => { const d = el('div'); el('dt', '', n, d); el('dd', 'cifra', v, d); return d; }));
      $('#escala-min').textContent = dinero(esc.min);
      $('#escala-mitad').textContent = dinero(Math.round(esc.mitad));
      $('#escala-max').textContent = dinero(esc.max);
      $('#situado .escala i').style.background = esc.degradado;
      $('#situado-ruta').hidden = !zoom;
      $('#miga-estado').textContent = zoom?.nombre ?? '';
      $('#clave-trama').hidden = !municipal || !!zoom;
      $('#fuente-municipal').hidden = !municipal;
      opciones.forEach(b => b.setAttribute('aria-pressed', b.dataset.situado === modo));

      const filas = zoom ? zoom.municipios.slice().sort((a, b) => b.monto - a.monto) : municipal ? S.municipios : S.estados, base = municipal ? S.municipal : S.estadal;
      const unidad = municipal ? 'municipios' : 'entidades', largas = filas.length > TOPE;
      $('#situado-lista h3').textContent = zoom ? (filas.length === 1 ? `Único municipio de ${zoom.nombre}` : `Municipios de ${zoom.nombre}`) : `${municipal ? 'Los' : 'Las'} ${TOPE} ${unidad} con más situado`;
      $('#situado-filas').replaceChildren(...(completa ? filas : filas.slice(0, TOPE)).map((x, i) => {
        const li = el('li'), abre = x.municipios?.length, f = el(abre ? 'button' : 'div', 'fila', null, li);
        if (abre) { f.type = 'button'; f.title = 'Ver sus municipios'; f.addEventListener('click', () => { cambiar('municipal', x); $('#situado-ruta .volver').focus({ preventScroll: true }); }); }
        el('span', 'orden', i + 1, f);
        const n = el('span', 'quien', null, f);
        el('span', '', x.nombre, n);
        if (municipal && !zoom) el('small', '', porCodigo.get(x.estado).nombre, n);
        el('span', 'monto', `${dinero(x.monto)} · ${pct(x.monto / base)}`, f);
        return li;
      }));
      const mas = $('#situado-mas');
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
      conTextos($('#situado'), pintar);
    }
    const volver = () => { const m = origen; cambiar(m).then(() => document.querySelector(`[data-situado="${m}"]`).focus({ preventScroll: true })); };

    opciones.forEach(b => b.addEventListener('click', () => cambiar(b.dataset.situado)));
    $('#situado-ruta .volver').addEventListener('click', volver);
    $('#miga-pais').addEventListener('click', volver);
    $('#situado-mas').addEventListener('click', () => { completa = !completa; conTextos($('#situado-lista'), pintar); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && zoom && document.activeElement.closest('#situado')) volver(); });
    document.addEventListener('pointerdown', ev => { if (!caja.contains(ev.target)) quitarGlobo(); });
    alCambiar.push(pintar);

    $('#fuente-situado').textContent = `Fuente: ${D.documento}, pp.\u00a0${D.paginas.join('-')}. El estadal y el municipal juntos equivalen al ${num((S.estadal + S.municipal) / ordinarios * 100)}\u00a0% de los ingresos ordinarios.`;
  }

  async function iniciar() {
    const pedir = async (f, tipo = 'json') => { const r = await fetch(RUTA + f, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r[tipo](); };
    const [P, recursos, csv, t, S, geo] = await Promise.all([pedir('presupuesto-2027.json'), pedir('recursos-2027.json'), pedir('organos.csv', 'text'), pedir('tasa.json'), pedir('situado-2027.json'), pedir('mapa-venezuela.geojson')]);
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
    situado(S, geo, total, R.ordinarios);

    $('#tasa').textContent = `Tasa ${tasa.fuente} del ${fecha}, solo de referencia: Bs\u00a0${num(tasa.bs_por_usd, 4)} por dólar.`;

    const refrescar = () => alCambiar.forEach(f => f());
    document.querySelectorAll('.interruptor button').forEach((b, _, todos) => b.addEventListener('click', () => {
      moneda = b.dataset.moneda;
      todos.forEach(o => o.setAttribute('aria-pressed', o === b));
      conTextos($('#contenido'), refrescar);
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
