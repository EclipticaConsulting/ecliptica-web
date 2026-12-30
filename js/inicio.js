// Inicio: pila de piezas (scroll o clic en el índice) y carga de los datos de cada una.
// Para activar una pieza: añade data-datos="data/archivo.json" y data-procedencia a su .ficha en index.html.
(() => {
  const seccion = document.querySelector('.piezas'), escena = seccion.querySelector('.escena');
  const pila = seccion.querySelector('.pila'), fichas = [...seccion.querySelectorAll('.ficha')];
  const botones = [...seccion.querySelectorAll('.indice :is(button, a)')], numero = seccion.querySelector('.contador b');
  const paneles = [...seccion.querySelectorAll('.info > div')];
  const fija = matchMedia('(min-width: 1000px) and (min-height: 600px)');
  const pasos = [...seccion.querySelectorAll('[data-paso]')]; // flechas, donde no hay scroll que pase las piezas
  let activa = -1;

  function mostrar(i) {
    if (i === activa) return;
    if (activa < 0) cambiar(i); else conTextos(escena, () => cambiar(i));
  }
  function cambiar(i) {
    activa = i;
    pila.style.setProperty('--i', i);
    fichas.forEach((f, k) => { f.classList.toggle('activa', k === i); f.inert = k !== i; });
    botones.forEach((b, k) => k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
    paneles.forEach((p, k) => { p.hidden = k !== i; });
    pasos.forEach(b => { b.disabled = !fichas[i + Number(b.dataset.paso)]; });
    numero.textContent = String(i + 1).padStart(2, '0');
  }

  const inicio = () => seccion.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(escena).top);
  const recorrido = () => seccion.offsetHeight - escena.offsetHeight;
  function alDesplazar() {
    if (!fija.matches) return;
    const avance = Math.min(1, Math.max(0, (scrollY - inicio()) / recorrido()));
    mostrar(Math.round(avance * (fichas.length - 1)));
  }
  pasos.forEach(b => b.addEventListener('click', () => mostrar(activa + Number(b.dataset.paso))));
  // Las piezas con página propia son enlaces y no pasan por aquí
  botones.forEach((b, i) => b.matches('button') && b.addEventListener('click', () => {
    if (fija.matches) scrollTo({ top: inicio() + recorrido() * i / (fichas.length - 1) });
    else mostrar(i);
  }));
  addEventListener('scroll', alDesplazar, { passive: true });
  addEventListener('resize', alDesplazar);
  mostrar(0);
  alDesplazar();

  const fecha = iso => iso.split('-').reverse().join('/');
  function rellenar(ficha, panel, d) {
    ficha.querySelector('h3').textContent = d.titulo;
    ficha.querySelector('.unidad').textContent = d.unidad;
    graficoLinea(ficha.querySelector('.grafico'), d);

    const { iMax, iFin } = hitos(d.serie), max = d.serie[iMax], fin = d.serie[iFin];
    panel.querySelector('.cifra').textContent = cifra(fin.valor / max.valor * 100) + '\u00a0%';
    panel.querySelector('.cifra-nota').textContent = `del máximo de ${max.anio}, en ${fin.anio}`;
    panel.querySelector('.conclusion').textContent = d.conclusion;
    const enlace = document.createElement('a');
    enlace.href = d.url_fuente;
    enlace.textContent = 'Ver la serie original';
    panel.querySelector('.fuente').replaceChildren(`Fuente (${ficha.dataset.procedencia}): ${d.fuente}. Consulta: ${fecha(d.fecha_consulta)}. `, enlace);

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
  fichas.forEach(async (ficha, i) => {
    if (!ficha.dataset.datos) return;
    try {
      const r = await fetch(ficha.dataset.datos, { cache: 'no-cache' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      rellenar(ficha, paneles[i], await r.json());
    } catch (e) {
      console.error('No se pudieron cargar los datos', e);
      ficha.querySelector('.grafico').innerHTML = '<p class="aviso">No se pudieron cargar los datos. Recarga la página para volver a intentarlo.</p>';
    }
  });

  // Vista previa del Presupuesto 2027: mapa del situado. Cifras y mapa salen de la misma carpeta que usa su página
  (async () => {
    const vista = seccion.querySelector('.vista'), caja = vista.querySelector('.mapa-inicio');
    const crear = (tipo, texto, padre) => { const e = document.createElement(tipo); e.textContent = texto; padre.append(e); return e; };
    try {
      const [D, tasa, geo] = await Promise.all(['situado-2027.json', 'tasa.json', 'mapa-venezuela.geojson'].map(async f => {
        const r = await fetch('data/presupuesto-2027/' + f, { cache: 'no-cache' });
        if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`);
        return r.json();
      }));
      const S = leerSituado(D), escala = escalaSituado(S.estados.map(e => e.monto));
      const dolares = bs => `US$\u00a0${(bs / tasa.bs_por_usd / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 0 })}\u00a0M`;
      [['Estadal', S.estadal], ['Municipal', S.municipal]].forEach(([nombre, bs]) => {
        const d = crear('div', '', vista.querySelector('.situado'));
        crear('dt', nombre, d);
        crear('dd', dolares(bs), d);
      });

      caja.append(trazarMapa(geo, (c, p) => {
        const e = S.estados.find(x => x.nombre === (p.reclamacion ? 'Guayana Esequiba' : p.nombre));
        c.dataset.nombre = p.reclamacion ? 'Guayana Esequiba, zona en reclamación' : p.nombre;
        if (e) c.style.fill = escala.color(e.monto);
      }));
      const globo = crear('div', '', vista), estado = crear('span', '', globo);
      globo.className = 'globo';
      globo.setAttribute('aria-hidden', 'true');
      crear('b', 'Ver el presupuesto', globo);
      vista.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        estado.textContent = e.target.dataset.nombre || '';
        const r = vista.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, w = globo.offsetWidth, h = globo.offsetHeight;
        globo.style.transform = `translate(${x + 16 + w > r.width ? Math.max(0, x - 16 - w) : x + 16}px, ${Math.max(0, y - h - 14)}px)`;
        vista.classList.add('marcada');
      });
      vista.addEventListener('pointerleave', () => vista.classList.remove('marcada'));
    } catch (e) {
      console.error('No se pudo cargar el mapa del situado', e);
      caja.innerHTML = `<p class="aviso">${e.enRevision ? 'Datos en revisión' : 'No se pudo cargar el mapa.'}</p>`;
    }
  })();
})();
