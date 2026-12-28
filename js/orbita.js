// Órbita del Inicio: una elipse completa detrás de la portada y la pieza destacada, y un sol que la recorre solo, a velocidad constante.
// La línea y el sol salen de la misma fórmula y del mismo SVG (1 unidad = 1 px), así que siempre coinciden.
(() => {
  const cielo = document.querySelector('.cielo'), portada = cielo.querySelector('.portada'), piezas = cielo.querySelector('.piezas');
  const escena = piezas.querySelector('.escena'), pila = piezas.querySelector('.pila'), ficha = piezas.querySelector('.ficha');
  const svg = cielo.querySelector('.orbita'), linea = svg.querySelector('ellipse'), sol = svg.querySelector('circle');
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const VUELTA = 60000; // ms por vuelta
  const RAD = Math.PI / 180, DESDE = 20 * RAD; // punto de partida: ángulo desde el punto más alto, en sentido horario
  const PASOS = 720;
  let g;

  // Borde superior de la tarjeta del gráfico, sin contar el desplazamiento de la escena fija
  const tarjeta = () => piezas.offsetTop + parseFloat(getComputedStyle(piezas).paddingTop) +
    pila.getBoundingClientRect().top - escena.getBoundingClientRect().top + parseFloat(getComputedStyle(ficha).top);

  function medir() {
    const ancho = cielo.clientWidth;
    const radio = ancho < 820 ? 8 : 11, margen = radio + 6;
    // Se cierra justo encima del gráfico, para verse entera y que nada tape el sol
    const arriba = margen + 10, abajo = tarjeta() - margen;
    // Media anchura y media altura que ocupa la elipse ya inclinada: nunca sale de la ventana
    const mx = ancho / 2 - margen, my = (abajo - arriba) / 2, prop = Math.min(mx / my, my / mx);
    // Achatamiento e inclinación que dan exactamente esa caja
    const k = Math.min(.5, prop * .8), rx = Math.sqrt((mx * mx + my * my) / (1 + k * k)), ry = k * rx;
    const giro = -Math.asin(Math.sqrt((my * my / (rx * rx) - k * k) / (1 - k * k)));
    g = { cx: ancho / 2, cy: (arriba + abajo) / 2, rx, ry, giro, fase: Math.atan2(rx * Math.sin(giro), ry * Math.cos(giro)) };

    svg.setAttribute('width', ancho);
    svg.setAttribute('height', Math.ceil(abajo + margen));
    for (const [a, v] of Object.entries({ cx: g.cx, cy: g.cy, rx, ry, transform: `rotate(${giro / RAD} ${g.cx} ${g.cy})` })) linea.setAttribute(a, v);
    sol.setAttribute('r', radio);
    // Longitud acumulada de la línea, para que el sol gire a velocidad constante
    g.largo = [0];
    for (let i = 1; i <= PASOS; i++) {
      const m = DESDE + (i - .5) / PASOS * 2 * Math.PI - Math.PI / 2 - g.fase;
      g.largo.push(g.largo[i - 1] + Math.hypot(rx * Math.sin(m), ry * Math.cos(m)));
    }
    mover();
  }

  function angulo() {
    if (quieto.matches) return DESDE;
    const meta = performance.now() % VUELTA / VUELTA * g.largo[PASOS];
    let a = 0, b = PASOS;
    while (b - a > 1) { const m = (a + b) >> 1; if (g.largo[m] <= meta) a = m; else b = m; }
    return DESDE + (a + (meta - g.largo[a]) / (g.largo[b] - g.largo[a])) / PASOS * 2 * Math.PI;
  }

  function mover() {
    const t = angulo() - Math.PI / 2 - g.fase;
    const a = g.rx * Math.cos(t), b = g.ry * Math.sin(t), c = Math.cos(g.giro), s = Math.sin(g.giro);
    sol.setAttribute('cx', g.cx + a * c - b * s);
    sol.setAttribute('cy', g.cy + a * s + b * c);
  }

  // Giro continuo, en pausa mientras la elipse no está en pantalla
  let cuadro = 0, enPantalla = true;
  const girar = () => { mover(); cuadro = requestAnimationFrame(girar); };
  function modo() {
    cancelAnimationFrame(cuadro);
    if (enPantalla && !quieto.matches) girar(); else mover();
  }
  new IntersectionObserver(es => { enPantalla = es[es.length - 1].isIntersecting; modo(); }).observe(svg);
  quieto.addEventListener('change', modo);

  addEventListener('resize', medir);
  const tamano = new ResizeObserver(medir);
  tamano.observe(portada);
  tamano.observe(pila);
  medir();
  modo();
})();
