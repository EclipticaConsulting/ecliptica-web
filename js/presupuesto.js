// Presupuesto 2027: todas las cifras se calculan aquí desde data/presupuesto-2027/.
(() => {
  const RUTA = 'data/presupuesto-2027/', { $, alCambiar, num, pct, suma, el, globo, verGlobo, quitarGlobo, reparto, mosaico, interruptor } = piezasPresupuesto(dinero);
  let moneda = 'usd', tasa;

  // `corto`: en bolívares, billones (10^12) si llega; si no, el monto completo
  function dinero(bs, corto) {
    if (moneda === 'bs') return 'Bs\u00a0' + (corto && bs >= 1e12 ? num(bs / 1e12, 2) + '\u00a0billones' : num(bs));
    const usd = bs / tasa.bs_por_usd;
    return 'US$\u00a0' + (usd >= 1e6 ? num(usd / 1e6, usd < 1e7 ? 1 : 0) + '\u00a0M' : num(usd));
  }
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

  // Mosaico por órgano o por vicepresidencia, con el desglose de cada órgano
  const SIN = 'Sin vicepresidencia asignada', RECEPTORES = 12;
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
  async function cargarDesglose(i) {
    let aviso = 'Desglose próximamente', cita = '', vistas;
    try {
      const r = await fetch(`${RUTA}organos/${i.codigo}.json`, { cache: 'no-cache' });
      if (r.ok) {
        const d = await r.json();
        cita = `Distribución General, ${d.fuente.tomo}, pp. ${d.fuente.paginas.join('-')}`;
        try { vistas = leerDesglose(d, i); }
        catch (e) { console.error('Desglose en revisión:', e.message); aviso = 'Desglose en revisión'; }
      } else if (r.status !== 404) throw new Error(`HTTP ${r.status}`);
      else console.warn(`No existe el desglose del órgano ${i.codigo}`);
    } catch (e) { console.error('No se pudo cargar el desglose', e); aviso = 'No se pudo cargar el desglose. Vuelve a intentarlo.'; }
    return { vistas, aviso, cita };
  }
  function mosaicoOrganos(organos, total) {
    const items = organos.map(o => ({
      nombre: breve(o.nombre), completo: o.nombre, valor: Number(o.total_bs), codigo: o.codigo, clase: o.tipo === 'Ministerio' ? '' : 'no-ministerio',
      viceCompleta: o.vicepresidencia || SIN, vice: o.vicepresidencia ? breveVice(o.vicepresidencia) : SIN, nota: `${o.tomo}, p. ${o.pagina_total}`,
    }));
    mosaico({
      items, total, cargar: cargarDesglose,
      textos: {
        de: 'del presupuesto', deZoom: 'del órgano', vacio: 'Este órgano no transfiere a instituciones con nombre',
        todos: n => `Ver los ${n} órganos`,
        estado: movil => 'En turquesa, los ministerios; en gris, los órganos no ministeriales. ' + (movil ? 'Toca un órgano para ver su desglose.' : 'Pasa el puntero para ver el monto. Haz clic para ver el desglose.'),
        datos: z => `${dinero(z.total)} · ${pct(z.total / total)} del presupuesto nacional · ${z.vice}`,
      },
    });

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
    mosaicoOrganos(organos, total);

    // Situado
    situado(S, geo, total, R.ordinarios);

    $('#tasa').textContent = `Tasa ${tasa.fuente} del ${fecha}, solo de referencia: Bs\u00a0${num(tasa.bs_por_usd, 4)} por dólar.`;

    interruptor(m => { moneda = m; });
  }
  iniciar().catch(e => {
    console.error('No se pudieron cargar los datos', e);
    document.querySelectorAll('.bloque').forEach(s => { s.hidden = true; });
    $('#total-nota').textContent = 'No se pudieron cargar los datos. Recarga la página para volver a intentarlo.';
  });
})();
