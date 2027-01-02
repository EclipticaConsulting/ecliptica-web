// Común a todas las páginas: menú móvil, punto de la línea guía y pestañas de países
(() => {
  const boton = document.querySelector('.hamburguesa'), menu = document.querySelector('.menu');
  const abrir = si => {
    menu.classList.toggle('abierto', si);
    boton.setAttribute('aria-expanded', si);
    boton.setAttribute('aria-label', si ? 'Cerrar menú' : 'Abrir menú');
  };
  boton.addEventListener('click', () => abrir(!menu.classList.contains('abierto')));
  menu.addEventListener('click', e => { if (e.target.closest('a')) abrir(false); });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.classList.contains('abierto')) { abrir(false); boton.focus(); }
  });

  const punto = document.querySelector('.guia');
  let pendiente = false;
  const mover = () => {
    pendiente = false;
    const total = document.documentElement.scrollHeight - innerHeight;
    const avance = total > 0 ? Math.min(1, Math.max(0, scrollY / total)) : 0;
    const recorrido = innerHeight - punto.offsetTop - punto.offsetHeight - 24;
    punto.style.transform = `translateY(${avance * recorrido}px)`;
  };
  const pedir = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(mover); } };
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', pedir);
  mover();

  // Pestañas de países: llevan a la página del país, y se marca la del bloque que se está viendo
  const pestanas = [...document.querySelectorAll('.paises a')], bloques = pestanas.map(a => document.getElementById(a.dataset.bloque));
  if (pestanas.length) {
    const marcar = () => {
      const visto = bloques.findLastIndex(b => b.getBoundingClientRect().top < innerHeight * .45);
      pestanas.forEach((a, i) => i === visto ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    };
    addEventListener('scroll', marcar, { passive: true });
    addEventListener('resize', marcar);
    marcar();
  }
})();
