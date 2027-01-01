// Presupuesto 2027 de Argentina: todas las cifras se leen o se calculan desde data/argentina/presupuesto-2027/.
// Los montos de esos archivos van en millones de pesos.
(() => {
  const RUTA = '/data/argentina/presupuesto-2027/', NBSP = '\u00a0';
  const { $, alCambiar, num, pct, suma, el, verGlobo, quitarGlobo, reparto, mosaico, interruptor } = piezasPresupuesto(dinero);
  let moneda = 'usd', tasa;

  const pesos = (m, corto) => corto && Math.abs(m) >= 1e6 ? `$${num(m / 1e6, 1)}${NBSP}billones` : `$${num(m)}${NBSP}millones`;
  function dolares(m) {
    const usd = m / tasa.pesos_por_usd;
    return `US$${NBSP}` + (usd > 0 && usd < .05 ? num(usd * 1e6) : `${num(usd, usd < 10 ? 1 : 0)}${NBSP}M`);
  }
  // `corto`: en pesos, billones (10^12) si llega; si no, el monto en millones, como lo trae la planilla
  function dinero(m, corto) { return moneda === 'ars' ? pesos(m, corto) : dolares(m); }

  const fechaLarga = f => new Date(`${f}T12:00:00Z`).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const fechaCorta = f => f.split('-').reverse().join('-');
  const mayuscula = s => s[0].toUpperCase() + s.slice(1);
  const sinPunto = s => s.replace(/\.\s*$/, '');
  const breve = s => mayuscula(s.replace(/^Ministerio (de la|del|de) /, ''));
  const deCadaDiez = p => ['Cero', 'Uno', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve', 'Diez'][Math.round(p * 10)] + ' de cada diez pesos';
  const titular = (id, texto) => $(id).replaceChildren(texto, el('span', 'punto', '.'));
  // Las notas de los datos escriben "$3.383.233 M"; aquí M queda para los dólares
  const enMillones = s => s.replace(/(\$[\d.,]*\d) M\b/g, `$1${NBSP}millones`);
  const enLista = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} y ${a.at(-1)}`;
  const C = { amarillo: 'var(--amarillo)', turquesa: 'var(--turquesa)', medio: 'rgb(242 242 242 / .5)', gris: 'var(--gris)' };

  // Nombres para las bandas: [en escritorio, en móvil]. Si aparece una jurisdicción nueva, se usa su nombre sin "Ministerio de"
  const CORTOS = {
    'ministerio-de-capital-humano': ['Capital Humano', 'C. Humano', '#8fa8ff'], 'servicio-de-la-deuda-publica': ['Deuda Pública', 'Deuda', '#ff8a65'],
    'obligaciones-a-cargo-del-tesoro': ['Oblig. del Tesoro', 'Obl. Tesoro', '#ffd21f'], 'ministerio-de-salud': ['Salud', 'Salud', '#ff6b9a'],
    'ministerio-de-seguridad-nacional': ['Seguridad', 'Seguridad', '#7ee081'], 'ministerio-de-economia': ['Economía', 'Economía', '#2aebce'],
    'ministerio-de-defensa': ['Defensa', 'Defensa', '#b39ddb'], 'poder-judicial-de-la-nacion': ['Poder Judicial', 'P. Judicial', '#ffb74d'],
    'jefatura-de-gabinete-de-ministros': ['Jefatura de Gabinete', 'Jef. Gabinete', '#4fc3f7'], 'ministerio-publico': ['Ministerio Público', 'M. Público', '#e57373'],
    'poder-legislativo-nacional': ['Poder Legislativo', 'P. Legislativo', '#c5e17a'], 'ministerio-de-relaciones-exteriores-comercio-internacional-y-culto': ['Rel. Exteriores', 'R. Exteriores', '#f48fb1'],
    'presidencia-de-la-nacion': ['Presidencia', 'Presidencia', '#90caf9'], 'ministerio-de-justicia': ['Justicia', 'Justicia', '#ce93d8'],
    'ministerio-de-desregulacion-y-transformacion-del-estado': ['Desregulación', 'Desregul.', '#80cbc4'],
  };

  async function pedir(f) {
    const r = await fetch(RUTA + f, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`);
    return r.json();
  }

  function franja(E) {
    const ley = E.estado === 'ley';
    $('#franja-chip').textContent = ley ? 'Ley' : 'Proyecto de ley';
    $('#franja-texto').textContent = ley
      ? `Ley ${E.ley}, publicada en el Boletín Oficial el ${fechaLarga(E.publicacion)}.`
      : `El Congreso sancionó el Presupuesto 2027 el ${fechaLarga(E.sancion)}. La ley todavía no se publicó en el Boletín Oficial: estas cifras son del proyecto que envió el Ejecutivo y se actualizarán cuando se publique.`;
    $('#franja').hidden = false;
  }

  function jurisdicciones(P) {
    const grupos = new Map(P.grupos.map(g => [g.id, g.nombre])), total = P.total, clase = { poderes: 'no-ministerio', obligaciones: 'amarilla' };
    const items = P.jurisdicciones.map(j => ({
      nombre: breve(j.nombre), completo: j.nombre, valor: j.total, codigo: j.id, archivo: j.archivo, clase: clase[j.grupo] || '',
      vice: grupos.get(j.grupo).split(':')[0], viceCompleta: grupos.get(j.grupo).split(':')[0],
    }));
    const CARACTER = { AC: ['Administración central', ''], OD: ['Organismo descentralizado', 'no-ministerio'], ISS: ['Institución de seguridad social', 'amarilla'] };
    const LEYENDA = { AC: 'en turquesa, la administración central', OD: 'en gris, los organismos descentralizados', ISS: 'en amarillo, las instituciones de seguridad social' };

    async function cargar(i) {
      try {
        const d = await pedir(i.archivo), us = d.unidades;
        if (d.id !== i.codigo || d.total !== i.valor || Math.abs(suma(us.map(u => u.gasto)) - d.total) > 3) {
          console.error(`Desglose en revisión: ${i.codigo} no suma su total`);
          return { aviso: 'Desglose en revisión' };
        }
        const mayor = us.reduce((a, b) => b.gasto > a.gasto ? b : a), tipos = Object.keys(LEYENDA).filter(k => us.some(u => u.caracter === k));
        const paginas = [...new Set(us.map(u => u.pagina_pdf))].filter(Boolean).sort((a, b) => a - b);
        return {
          cita: `Fuente: planillas anexas, ${paginas.length > 1 ? 'pp.' : 'p.'} ${paginas.join(', ')} del PDF. El gasto de cada unidad es lo que ejecuta ella misma, sin lo que pasa a otras de la Administración Nacional.`,
          vistas: { unica: {
            items: us.filter(u => u.gasto > 0).sort((a, b) => b.gasto - a.gasto).map(u => ({ nombre: u.nombre, completo: u.nombre, valor: u.gasto, clase: CARACTER[u.caracter][1], nota: CARACTER[u.caracter][0] })),
            leyenda: () => (us.length > 1 ? `${mayor.nombre} ocupa el ${pct(mayor.porcentaje_de_la_jurisdiccion)}. ` : 'Es una sola unidad de gasto. ') + mayuscula(tipos.map(k => LEYENDA[k]).join('; ')) + '.',
          } },
        };
      } catch (e) {
        console.error('No se pudo cargar el desglose', e);
        return { aviso: 'No se pudo cargar el desglose. Vuelve a intentarlo.' };
      }
    }
    mosaico({
      items, total, cargar,
      textos: {
        de: 'del gasto', deZoom: 'de la jurisdicción', vacio: 'Sin unidades con gasto', todos: n => `Ver las ${n} jurisdicciones`,
        estado: movil => `En turquesa, el Poder Ejecutivo; en amarillo, la deuda y las obligaciones del Tesoro; en gris, los otros poderes y el Ministerio Público. ${movil ? 'Toca' : 'Haz clic en'} una jurisdicción para ver sus unidades.`,
        datos: z => `${dinero(z.total)} · ${pct(z.total / total)} del gasto nacional · ${z.vice}`,
      },
    });
    const mayor = items.reduce((a, b) => b.valor > a.valor ? b : a);
    titular('#titulo-organos', `${mayor.nombre} concentra el ${pct(mayor.valor / total)} del gasto`);
    $('#fuente-mosaico').textContent = `Las ${items.length} jurisdicciones suman el total, salvo el redondeo de las planillas.`;
  }

  function bandas(D, P, ley) {
    const inflacion = P.supuestos_macro.ipc_dic_dic_pct['2027'], conSigno = p => `${p < 0 ? '−' : '+'}${num(Math.abs(p), 1)}${NBSP}%`;
    const porCambio = [...D.jurisdicciones].sort((a, b) => Math.abs(b.cambio_de_puesto) - Math.abs(a.cambio_de_puesto)), destacadas = porCambio.slice(0, 2).filter(j => j.cambio_de_puesto).map(j => j.id);
    const filas = D.jurisdicciones.map(j => {
      const [corto, mini, color] = CORTOS[j.id] || [breve(j.nombre), breve(j.nombre).slice(0, 12), '#cfd3ff'];
      return { id: j.id, nombre: j.nombre, corto, mini, color, a: j.vigente_2026 / 1e6, b: j.proyecto_2027 / 1e6, puestoA: j.puesto_2026, puestoB: j.puesto_2027, pct: j.variacion_pct, destacada: destacadas.includes(j.id) };
    });
    const sube = D.jurisdicciones.reduce((a, b) => b.cambio_de_puesto > a.cambio_de_puesto ? b : a);
    titular('#titulo-bandas', sube.cambio_de_puesto > 0 ? `${sube.nombre} pasa del ${sube.puesto_2026}.º al ${sube.puesto_2027}.º lugar` : 'Ninguna jurisdicción sube de puesto');

    const mayor = filas.find(f => f.puestoB === 1), boton = $('#sin-mayor');
    boton.textContent = `Ver sin ${mayor.corto}`;
    const g = crearBandas($('#lienzo'), {
      filas, inflacion, mayor: mayor.id, verGlobo, quitarGlobo, num, el,
      izquierda: { rotulo: '2026 · vigente', anio: 2026, total: D.total_2026 / 1e6 },
      derecha: { rotulo: `2027 · ${ley ? 'ley' : 'proyecto'}`, anio: 2027, total: D.total_2027 / 1e6, pct: D.variacion_pct_total },
    });
    boton.addEventListener('click', () => { const si = boton.getAttribute('aria-pressed') !== 'true'; boton.setAttribute('aria-pressed', si); g.quitarMayor(si); });
    $('#repetir').addEventListener('click', g.repetir);

    const menos = filas.filter(f => f.pct < inflacion).sort((a, b) => b.b - a.b);
    $('#frase-inflacion').textContent = menos.length
      ? `Con ${num(inflacion)}${NBSP}% de inflación prevista para 2027, lo que crece menos que eso se achica en términos reales: ${enLista(menos.map(f => `${f.corto} (${conSigno(f.pct)})`))}.`
      : `Todas las jurisdicciones crecen al menos tanto como la inflación prevista para 2027 (${num(inflacion)}${NBSP}%).`;
    $('#fuente-bandas').textContent = `Las cifras salen del cuadro «Gastos por jurisdicción» del Mensaje, que no cuenta los intereses que el Tesoro le paga a organismos de la propia Administración Nacional, sobre todo al FGS de ANSES (${pesos(P.total - D.total_2027, true)}). Por eso 2027 suma ${pesos(D.total_2027, true)} y no los ${pesos(P.total, true)} del artículo 1. Este gráfico va siempre en pesos corrientes. Fuente: ${enMillones(D.fuente)}`;
  }

  function provincias(V, gasto, geo) {
    const clave = 'total_recursos_origen_nacional', lista = [...V.provincias].sort((a, b) => b[clave] - a[clave]), total = V.fila_total[clave];
    const esc = escalaSituado(lista.map(p => p[clave]), true), caja = $('#mapa'), formas = new Map();
    const marcar = iso => formas.forEach((cs, k) => cs.forEach(c => c.classList.toggle('marcada', k === iso)));
    const soltar = () => { quitarGlobo(); marcar(null); };
    $('#escala-min').parentNode.querySelector('i').style.background = esc.degradado;

    function conectar(c, p, nota) {
      c.style.fill = esc.color(p[clave]);
      formas.set(p.codigo_iso, [...(formas.get(p.codigo_iso) || []), c]);
      const ver = e => { marcar(p.codigo_iso); verGlobo(e, p.provincia, dinero(p[clave], true), `${pct(p.porcentaje_del_total)} del total transferido`, g => {
        el('span', 'parte', `Coparticipación federal: ${dinero(p.coparticipacion_federal, true)}`, g);
        if (nota) el('span', 'parte', nota, g);
      }); };
      c.addEventListener('pointermove', ver);
      c.addEventListener('pointerdown', ver);
      c.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') soltar(); });
    }
    if (geo) {
      const porIso = new Map(lista.map(p => [p.codigo_iso, p]));
      const svg = trazarMapa(geo, (c, q) => {
        const p = porIso.get(q.codigo_iso);
        if (!p) throw new Error(`El mapa trae ${q.codigo_iso}, que no está en los datos`);
        conectar(c, p, q.reclamacion ? q.nombre : null);
      });
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', 'Mapa de Argentina con las transferencias automáticas a cada provincia. Los montos están en la lista.');
      caja.append(svg);
      const [, , w, h] = svg.getAttribute('viewBox').split(' ').map(Number);
      caja.style.aspectRatio = `${w} / ${h}`;
      // La Ciudad de Buenos Aires no se ve a esta escala: un círculo al lado repite su color
      const caba = formas.get('AR-C')?.[0], p = porIso.get('AR-C');
      if (caba && p) {
        const b = caba.getBBox(), x = b.x + b.width / 2, y = b.y + b.height / 2, cx = x + 170, cy = y - 95, r = 42;
        const pieza = (tipo, a) => { const e = document.createElementNS(svg.namespaceURI, tipo); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); svg.append(e); return e; };
        pieza('line', { class: 'guia-caba', x1: x, y1: y, x2: cx - r * .87, y2: cy + r * .5 });
        conectar(pieza('circle', { cx, cy, r }), p);
        pieza('text', { class: 'rotulo-caba', x: cx, y: cy - r - 16, 'text-anchor': 'middle' }).textContent = 'CABA';
      }
      document.addEventListener('pointerdown', e => { if (!caja.contains(e.target) && caja.querySelector('.marcada')) soltar(); });
      addEventListener('scroll', () => marcar(null), { passive: true });
      $('#fuente-mapa').replaceChildren(geo.fuente, ' ', Object.assign(el('a', '', 'Ver la fuente'), { href: geo.url_fuente }), `. ${geo.nota} La escala de color es logarítmica, porque la provincia que más recibe se aleja mucho de las demás.`);
    } else {
      el('p', 'aviso-mapa', 'No se pudo cargar el mapa', caja);
      caja.style.minHeight = '240px';
    }

    alCambiar.push(() => {
      $('#situado-cifras').replaceChildren(...[['A las 23 provincias y CABA', dinero(total, true)], ['De eso, coparticipación federal', dinero(V.fila_total.coparticipacion_federal, true)]]
        .map(([n, v]) => { const d = el('div'); el('dt', '', n, d); el('dd', 'cifra', v, d); return d; }));
      $('#que-es').textContent = `No forman parte del gasto nacional de ${dinero(gasto, true)}: se reparten por ley antes de que el Tesoro reciba esos impuestos.`;
      $('#escala-min').textContent = dinero(esc.min, true);
      $('#escala-mitad').textContent = dinero(esc.mitad, true);
      $('#escala-max').textContent = dinero(esc.max, true);
      $('#situado-filas').replaceChildren(...lista.map((p, i) => {
        const li = el('li'), f = el('div', 'fila', null, li);
        el('span', 'orden', i + 1, f);
        el('span', 'quien', p.provincia, f);
        el('span', 'monto', `${dinero(p[clave], true)} · ${pct(p.porcentaje_del_total)}`, f);
        li.addEventListener('pointerenter', () => marcar(p.codigo_iso));
        li.addEventListener('pointerleave', () => marcar(null));
        return li;
      }));
    });
    $('#fuente-situado').textContent = `Fuente: ${enMillones(V.fuente)}`;
  }

  function recursos(R) {
    const r = R.resumen, total = R.total, imp = R.impuestos_de_la_administracion_nacional;
    const fila = (nivel, concepto) => { const f = R.recursos.find(x => x.nivel === nivel && x.concepto === concepto); return f ? [f.concepto, f.total] : null; };
    const nota = x => x.nota ? enMillones(mayuscula(x.nota)) : null, detalle = (...f) => f.filter(Boolean).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
    titular('#titulo-recursos', `${deCadaDiez(r.tributarios_impuestos.monto / total)} llegan por impuestos`);
    reparto($('#barra-recursos'), [
      { nombre: 'Impuestos', valor: r.tributarios_impuestos.monto, color: C.turquesa, nota: 'Lo que le queda a la Administración Nacional después de la coparticipación.', detalle: detalle(...imp.filas.map(f => [f.impuesto, f.presupuesto_2027])) },
      { nombre: 'Seguridad social', valor: r.aportes_y_contribuciones_seguridad_social.monto, color: C.amarillo, nota: 'Aportes y contribuciones a la seguridad social.' },
      { nombre: 'Rentas de la propiedad', valor: r.rentas_de_la_propiedad.monto, color: C.gris, nota: nota(r.rentas_de_la_propiedad), detalle: detalle(fila(3, 'Intereses'), fila(3, 'Utilidades')) },
      { nombre: 'Resto', valor: r.resto.monto, color: C.medio, nota: nota(r.resto), detalle: detalle(fila(2, 'Ingresos no impositivos'), fila(2, 'Ventas de bienes y serv. de las administraciones públicas'), fila(2, 'Transferencias corrientes'), fila(1, 'Recursos de capital')) },
    ], total, 2);
    const e = R.endeudamiento;
    alCambiar.push(() => {
      $('#deuda').textContent = `El endeudamiento va aparte, porque no es un recurso: el Tesoro toma ${dinero(e.endeudamiento_publico_e_incremento_de_pasivos, true)} y devuelve ${dinero(e.amortizacion_de_deuda_y_disminucion_de_pasivos, true)}, casi todo para refinanciar títulos que vencen. La diferencia, ${dinero(e.endeudamiento_neto, true)}, es deuda neta.`;
      $('#fuente-recursos').textContent = `Recursos totales: ${dinero(total, true)}. Fuentes: ${sinPunto(enMillones(imp.fuente))}. ${e.nota.split('. El ')[0].replace(/\.$/, '')}.`;
    });
  }

  function supuestos(S) {
    const signo = n => (n > 0 ? '+' : n < 0 ? '−' : '') + num(Math.abs(n), 1) + `${NBSP}%`;
    [
      ['Crecimiento del PIB', signo(S.pib_real_var_pct['2027']), 'Variación real anual en 2027'],
      ['Inflación', `${num(S.ipc_dic_dic_pct['2027'], 1)}${NBSP}%`, 'De diciembre de 2026 a diciembre de 2027'],
      ['Dólar', `$${num(S.tipo_de_cambio_nominal_dic['2027'], 1)}`, 'Pesos por dólar en diciembre de 2027'],
      ['Saldo comercial', `US$${NBSP}${num(S.saldo_comercial_musd['2027'])}${NBSP}M`, 'Exportaciones menos importaciones en 2027'],
    ].forEach(([rotulo, valor, que]) => {
      const d = el('div', '', null, $('#tarjetas'));
      el('dt', 'etiqueta', rotulo, d);
      el('dd', 'cifra', valor, d);
      el('dd', 'que', que, d);
    });
    $('#fuente-supuestos').textContent = `Fuente: ${S.fuente}. Son previsiones del Ejecutivo y no cambian con la moneda elegida.`;
  }

  async function iniciar() {
    const [P, R, V, D, E, t, geo] = await Promise.all(['presupuesto-2027.json', 'recursos-2027.json', 'provincias-2027.json', 'comparacion-2026-2027.json', 'estado.json', 'tasa.json'].map(pedir)
      .concat(pedir('mapa-argentina.geojson').catch(e => { console.error('No se pudo cargar el mapa', e); return null; })));
    tasa = t;
    const ley = E.estado === 'ley', total = P.total, documento = P.documento.replace(/\s*Archivo .*$/, ''); // sin la ruta del archivo interno
    franja(E);
    $('#tasa').textContent = `${tasa.fuente}, ${fechaCorta(tasa.fecha)}: $${num(tasa.pesos_por_usd, tasa.pesos_por_usd % 1 ? 2 : 0)} por US$`;

    alCambiar.push(() => {
      const r = P.resultado_financiero;
      $('#total').textContent = dinero(total, true);
      $('#total-otra').textContent = moneda === 'usd' ? pesos(total, true) : dolares(total);
      $('#total-nota').textContent = `${P.n_jurisdicciones} jurisdicciones · ${P.n_unidades} unidades de gasto · ${r < 0 ? 'déficit' : 'superávit'} de ${dinero(Math.abs(r), true)}`;
    });
    $('#fuente-total').textContent = `Fuente: ${documento}`;

    // Quién ejecuta el gasto
    const jur = new Map(P.jurisdicciones.map(j => [j.id, j])), color = { ejecutivo: C.turquesa, obligaciones: C.amarillo, poderes: C.gris };
    const grupos = [...P.grupos].sort((a, b) => b.total - a.total), primero = grupos[0];
    titular('#titulo-grupos', primero.id === 'ejecutivo' ? `${deCadaDiez(primero.total / total)} los ejecuta el Poder Ejecutivo` : `${primero.nombre} concentra el ${pct(primero.total / total)}`);
    reparto($('#barra-grupos'), grupos.map(g => {
      const [nombre, resto] = g.nombre.split(': ');
      return { nombre, valor: g.total, color: color[g.id] || C.medio, nota: resto ? `${resto}.` : null, detalle: g.jurisdicciones.map(id => [breve(jur.get(id).nombre), jur.get(id).total]).sort((a, b) => b[1] - a[1]) };
    }), total, 2);
    $('#criterio').textContent = P.criterio_grupos;

    jurisdicciones(P);
    bandas(D, P, ley);
    provincias(V, total, geo);
    recursos(R);
    supuestos(P.supuestos_macro);

    $('#metodo-documento').textContent = documento;
    $('#metodo-criterio').textContent = P.criterio_grupos;
    [
      ley ? null : 'El Congreso sancionó el presupuesto con cambios que estos datos todavía no recogen.',
      'Los montos están en millones de pesos, redondeados como en las planillas; por eso algunas sumas difieren en pocos millones.',
      'Cada peso se cuenta en la unidad que lo ejecuta. No se suman los gastos figurativos, que son pases entre unidades de la misma Administración Nacional.',
      `El Servicio de la Deuda Pública son intereses. La devolución del capital (${pesos(R.endeudamiento.amortizacion_de_deuda_y_disminucion_de_pasivos, true)}) no es gasto: va en las aplicaciones financieras.`,
      'Las Obligaciones a cargo del Tesoro no son un organismo. Son créditos para empresas públicas, cajas previsionales de provincias, energía y transporte, entre otros.',
      'El cuadro de provincias es una imagen en el original: se transcribió a mano y se comprobó que cada fila y cada columna sumen.',
      'Los montos en dólares se calculan al dividir los pesos por la tasa de esta página y son solo de referencia.',
    ].filter(Boolean).forEach(t => el('li', '', t, $('#metodo-notas')));

    interruptor(m => { moneda = m; });
  }
  iniciar().catch(e => {
    console.error('No se pudieron cargar los datos', e);
    document.querySelectorAll('.bloque').forEach(s => { s.hidden = true; });
    $('#total-nota').textContent = 'No se pudieron cargar los datos. Recarga la página para volver a intentarlo.';
  });
})();
