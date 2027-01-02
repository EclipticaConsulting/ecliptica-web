// Presupuesto 2027: todas las cifras se calculan aquí desde data/presupuesto-2027/.
(() => {
  const RUTA = 'data/presupuesto-2027/', moneda = monedaVenezuela(), { dinero } = moneda, piezas = piezasPresupuesto(dinero);
  const { $, alCambiar, num, pct, suma, el, reparto, mosaico, interruptor } = piezas;
  let tasa;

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

  async function iniciar() {
    const pedir = async (f, tipo = 'json') => { const r = await fetch(RUTA + f, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r[tipo](); };
    const [P, recursos, csv, t, S, geo] = await Promise.all([pedir('presupuesto-2027.json'), pedir('recursos-2027.json'), pedir('organos.csv', 'text'), pedir('tasa.json'), pedir('situado-2027.json'), pedir('mapa-venezuela.geojson')]);
    tasa = t; moneda.tasa = t.bs_por_usd;
    const R = Object.fromEntries(Object.entries(recursos.resumen).map(([k, v]) => [k, v.bs])), total = P.total_presupuesto_republica;
    const fecha = tasa.fecha.split('-').reverse().join('-');

    alCambiar.push(() => {
      $('#total').textContent = dinero(total);
      const otra = moneda.elegida === 'usd' ? `Bs\u00a0${num(total)}` : `US$\u00a0${num(total / tasa.bs_por_usd / 1e6)}\u00a0M`;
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
    situado(piezas, { D: S, geo, total, ordinarios: R.ordinarios });

    $('#tasa').textContent = `Tasa ${tasa.fuente} del ${fecha}, solo de referencia: Bs\u00a0${num(tasa.bs_por_usd, 4)} por dólar.`;

    interruptor(m => { moneda.elegida = m; });
  }
  iniciar().catch(e => {
    console.error('No se pudieron cargar los datos', e);
    document.querySelectorAll('.bloque').forEach(s => { s.hidden = true; });
    $('#total-nota').textContent = 'No se pudieron cargar los datos. Recarga la página para volver a intentarlo.';
  });
})();
