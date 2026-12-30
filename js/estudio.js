// Página de un estudio con gráfico de línea: los datos salen del JSON que indica data-datos
(async () => {
  const estudio = document.querySelector('.estudio');
  try {
    const r = await fetch(estudio.dataset.datos, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    fichaLinea(estudio, estudio.querySelector('.info'), await r.json());
  } catch (e) {
    console.error('No se pudieron cargar los datos', e);
    estudio.querySelector('.grafico').innerHTML = '<p class="aviso">No se pudieron cargar los datos. Recarga la página para volver a intentarlo.</p>';
  }
})();
