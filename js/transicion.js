// Transición de textos: al cambiar, el nuevo se escribe encima del anterior, de izquierda a derecha.
// El texto definitivo está en la página desde el primer momento (para lectores de pantalla y para medir);
// lo que se ve durante el efecto es un ::after con `data-efecto` (css/estilos.css).
const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)');
const conTextos = (() => {
  const enCurso = new WeakMap(), CIFRAS = '0123456789', LETRAS = 'abcdefghijklmnopqrstuvwxyz';
  const seVe = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight; };
  // Elementos con texto y sin otros dentro, cada uno con su posición en el árbol como clave
  function textos(raiz) {
    const m = new Map();
    (function recorrer(e, clave) {
      if (e.hidden || e.matches('svg, noscript, .oculto, .globo')) return;
      if (!e.children.length) { if (e.textContent.trim() && seVe(e)) m.set(clave, e); return; }
      [...e.children].forEach((h, i) => recorrer(h, `${clave}/${i}`));
    })(raiz, '');
    return m;
  }
  const azar = s => s[Math.floor(Math.random() * s.length)];
  const ruido = c => /\d/.test(c) ? azar(CIFRAS) : /\p{Lu}/u.test(c) ? azar(LETRAS).toUpperCase() : /\p{L}/u.test(c) ? azar(LETRAS) : c;

  function escribir(e, viejo) {
    const nuevo = e.textContent, n = nuevo.length, dura = Math.min(650, 260 + n * 9), inicio = performance.now(), turno = {};
    enCurso.set(e, turno);
    e.classList.toggle('una-linea', e.getClientRects().length === 1 && e.offsetHeight < parseFloat(getComputedStyle(e).fontSize) * 2.2);
    const paso = t => {
      if (enCurso.get(e) !== turno) return;
      const p = Math.min(1, Math.max(0, (t - inicio) / dura));
      if (p === 1 || !e.isConnected || e.textContent !== nuevo) { delete e.dataset.efecto; enCurso.delete(e); return; }
      const k = Math.floor(p * (n + 3)), frente = Math.max(0, k - 3);
      e.dataset.efecto = nuevo.slice(0, frente) + [...nuevo.slice(frente, k)].map(ruido).join('') + viejo.slice(k, n);
      requestAnimationFrame(paso);
    };
    paso(inicio);
  }

  // Ejecuta `cambio` y anima los textos de `raiz` que hayan quedado distintos
  return (raiz, cambio) => {
    if (sinMovimiento.matches) return cambio();
    const antes = new Map([...textos(raiz)].map(([k, e]) => [k, e.textContent]));
    const salida = cambio();
    textos(raiz).forEach((e, k) => {
      const v = antes.get(k) ?? '';
      if (v === e.textContent) return;
      // Rótulos fijos que solo aparecen, enlaces y textos en línea partidos en varios renglones: basta un fundido
      if (e.matches('a') || (!v && e.matches('button, .etiqueta, .agrupar span')) || e.getClientRects().length > 1) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: 'ease' });
      else escribir(e, v);
    });
    return salida;
  };
})();
