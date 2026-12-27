// Inicio: pila de piezas (scroll o clic en el índice) y carga de los datos de cada una.
// Para activar una pieza: añade data-datos="data/archivo.json" y data-procedencia a su .ficha en index.html.
(() => {
  const seccion = document.querySelector('.piezas'), escena = seccion.querySelector('.escena');
  const pila = seccion.querySelector('.pila'), fichas = [...seccion.querySelectorAll('.ficha')];
  const botones = [...seccion.querySelectorAll('.indice button')], numero = seccion.querySelector('.contador b');
  const paneles = [...seccion.querySelectorAll('.info > div')];
  const fija = matchMedia('(min-width: 1000px) and (min-height: 600px)');
  let activa = -1;

  function mostrar(i) {
    if (i === activa) return;
    activa = i;
    pila.style.setProperty('--i', i);
    fichas.forEach((f, k) => { f.classList.toggle('activa', k === i); f.inert = k !== i; });
    botones.forEach((b, k) => k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
    paneles.forEach((p, k) => { p.hidden = k !== i; });
    numero.textContent = String(i + 1).padStart(2, '0');
  }

  const inicio = () => seccion.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(escena).top);
  const recorrido = () => seccion.offsetHeight - escena.offsetHeight;
  function alDesplazar() {
    if (!fija.matches) return;
    const avance = Math.min(1, Math.max(0, (scrollY - inicio()) / recorrido()));
    mostrar(Math.round(avance * (fichas.length - 1)));
  }
  botones.forEach((b, i) => b.addEventListener('click', () => {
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
})();
