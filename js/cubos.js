// Portada del Inicio: cubos sueltos que forman una figura distinta en cada armado (js/figuras.js, en orden y en bucle).
// Con puntero: lo siguen; pasado el primer tercio del ancho se arma la figura y antes se desarma.
// En móvil o pantalla táctil: ciclo automático (sueltos, armado, armada y desarmado) hasta que se elige una figura.
// Debajo va el rótulo que baja al bloque del país. Las pestañas de países (.paises), si las hay, arman la figura de cada uno.
// Con data-solo en el canvas, solo la animación, sin rótulo ni enlace.
(() => {
  const portada = document.querySelector('.portada'), lienzo = portada.querySelector('.cubos'), ctx = lienzo.getContext('2d');
  const contenido = [...portada.children].filter(e => e !== lienzo);
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const automatico = matchMedia('(max-width: 819px), (hover: none)'), estrecho = matchMedia('(max-width: 819px)');
  const COLORES = [['#2aebce', .5], ['#f2f2f2', .36], ['#ffd21f', .14]]; // color y proporción de cubos
  const AZUL = [26, 23, 81];
  const SUELTO = 2, ARMAR = 1, ARMADO = 6, ARMADO_GLOBO = 14, DESARMAR = 1, CAMBIAR = .9; // segundos
  const UMBRAL = 1 / 3, HOLGURA = .015; // punto del ancho donde el puntero arma o desarma, con margen para que no dude justo en el borde
  const GIROS = 180, POR_FILA = 30, LADO = 64; // posiciones de giro por color (cada medio grado), por fila de la hoja, y tamaño de cada una
  const REPOSO = 52;             // fotograma de los cubos ya colocados en la figura

  const VUELTA = 28, LON0 = -80, LAT0 = 14 * Math.PI / 180; // globo: segundos por vuelta, meridiano del que parte (América) e inclinación hacia el norte

  let ancho, alto, escala = 1, celda, cubos = [], figuras = [], turno = 0, armada = false, zona, texto, ligero = false;
  let avance = 0, meta = 0, reloj = 0, tCiclo = 0;
  let mezcla = 1, elegida = false, girado = 0, globo = null; // mezcla: paso de una figura a otra sin desarmar
  const puntero = { x: 0, y: 0, fuerza: 0, dentro: false };

  // Azar con semilla: la misma composición en cada visita
  let semilla = 7;
  const azar = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
  const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const suave = t => t * t * (3 - 2 * t);

  // Cada color se dibuja una sola vez, en todas sus posiciones de giro
  const hoja = document.createElement('canvas');
  function pintarHoja() {
    hoja.width = POR_FILA * LADO; hoja.height = COLORES.length * GIROS / POR_FILA * LADO;
    const c = hoja.getContext('2d'), s = LADO * .29, inclina = .55;
    COLORES.forEach(([hex], fila) => {
      const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
      const tono = k => `rgb(${rgb.map((v, i) => Math.round(v * k + AZUL[i] * (1 - k))).join()})`;
      for (let f = 0; f < GIROS; f++) {
        const cx = (f % POR_FILA + .5) * LADO, cy = (fila * GIROS / POR_FILA + Math.floor(f / POR_FILA) + .5) * LADO, giro = f / GIROS * Math.PI / 2;
        const punto = (a, y) => [cx + Math.SQRT2 * s * Math.cos(a), cy + Math.SQRT2 * s * Math.sin(a) * Math.sin(inclina) + y * s * Math.cos(inclina)];
        const cara = (ps, k) => { c.fillStyle = c.strokeStyle = tono(k); c.beginPath(); ps.forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); c.stroke(); };
        const v = [0, 1, 2, 3].map(i => giro + Math.PI / 4 + i * Math.PI / 2);
        for (let i = 0; i < 4; i++) {
          const normal = v[i] + Math.PI / 4;
          if (Math.sin(normal) > .001) cara([punto(v[i], -1), punto(v[i] + Math.PI / 2, -1), punto(v[i] + Math.PI / 2, 1), punto(v[i], 1)], .56 - .2 * Math.cos(normal));
        }
        cara(v.map(a => punto(a, -1)), 1);
      }
    });
  }

  function crear() {
    semilla = 7;
    figuras = FIGURAS.map(f => {
      const filas = (estrecho.matches || ligero) && f.gruesa || f.fina, celdas = [];
      if (f.globo) {
        filas.forEach((fila, r) => [...fila].forEach((c, col) => {
          if (c === '.') return;
          const lat = Math.PI * (.5 - (r + .5) / filas.length);
          celdas.push({ lon: 2 * Math.PI * (col + .5) / fila.length - Math.PI, y: Math.sin(lat), radio: Math.cos(lat), color: 'tpa'.indexOf(c) });
        }));
        return { globo: true, celdas, paso: Math.PI / filas.length, filas: 40, cols: 40 };
      }
      filas.forEach((fila, r) => [...fila].forEach((c, col) => { if (c !== '.') celdas.push({ col, r, color: 'tpa'.indexOf(c) }); }));
      return { celdas, filas: filas.length, cols: filas[0].length };
    });
    cubos = [];
    for (let n = Math.max(...figuras.map(f => f.celdas.length)); n > 0; n--) {
      let t = azar(), color = 0;
      while (color < COLORES.length - 1 && t > COLORES[color][1]) t -= COLORES[color++][1];
      cubos.push({
        color, fijo: -1, u: azar(), v: azar(), fase: azar() * 6.283, ritmo: .35 + azar() * .5,
        talla: .55 + azar() ** 3 * 2, retraso: azar(), sigue: .08 + azar() * .3, inercia: 1.6 + azar() * 4,
        giro: azar() * GIROS, vuelta: (azar() - .5) * 105, ladeo: (azar() - .5) * 1.6, dx: 0, dy: 0, mx: 0, my: 0, ml: 0, ma: 1
      });
    }
    cubos.sort((a, b) => a.talla - b.talla);
  }

  const ajuste = f => Math.max(2, Math.min((zona.x1 - zona.x0) / f.cols, (zona.y1 - zona.y0) / f.filas));

  // Da a cada cubo su sitio en la figura de turno. Si sobran cubos, comparten celda y no se nota
  function colocar() {
    const f = figuras[turno], n = f.celdas.length;
    celda = ajuste(f);
    globo = f.globo ? { x: (zona.x0 + zona.x1) / 2, y: (zona.y0 + zona.y1) / 2, r: Math.min(zona.x1 - zona.x0, zona.y1 - zona.y0) / 2 - 6 } : null;
    const mx = (zona.x0 + zona.x1 - celda * f.cols) / 2, my = (zona.y0 + zona.y1 - celda * f.filas) / 2;
    cubos.forEach((c, i) => {
      const s = c.celda = f.celdas[Math.floor(i * n / cubos.length)];
      c.fijo = s.color; c.ml = celda * .86; c.ma = 1;
      if (!globo) { c.mx = mx + (s.col + .5) * celda; c.my = my + (s.r + .5) * celda; }
    });
    if (globo) girar();
  }
  // Proyecta los cubos sobre la esfera: los de la cara oculta no se ven y los del borde se achican
  function girar() {
    const centro = (LON0 + 360 * girado / VUELTA) * Math.PI / 180, se = Math.sin(LAT0), co = Math.cos(LAT0), lado = globo.r * figuras[turno].paso * .92;
    for (const c of cubos) {
      const { lon, y, radio } = c.celda, x = radio * Math.sin(lon - centro), z = radio * Math.cos(lon - centro), frente = y * se + z * co;
      c.mx = globo.x + globo.r * x; c.my = globo.y - globo.r * (y * co - z * se);
      c.ml = lado * (.55 + .45 * Math.max(0, frente)); c.ma = limitar(frente * 6) * (.45 + .55 * frente);
    }
  }
  function poner(i) {
    if (i === turno) return;
    if (avance > .01 && !quieto.matches) { mezcla = 0; for (const c of cubos) { c.ax = c.vx; c.ay = c.vy; c.al = c.vl; c.aa = c.va; c.previo = c.fijo; } }
    turno = i; girado = 0;
    colocar(); marcar();
  }

  // Rótulo y zona de clic. Van fuera del texto que se mide
  const crearNodo = (tipo, clase, padre) => { const e = document.createElement(tipo); e.className = clase; padre.append(e); return e; };
  const mapa = crearNodo('a', 'zona-mapa', portada), pie = crearNodo('div', 'pie-mapa', portada);
  const ver = crearNodo('a', 'ver-estudios', pie), escrito = crearNodo('span', '', ver);
  mapa.tabIndex = -1; mapa.setAttribute('aria-hidden', 'true'); escrito.setAttribute('aria-hidden', 'true');
  if ('solo' in lienzo.dataset) { mapa.remove(); pie.remove(); }
  const elegir = i => { elegida = true; armada = false; meta = 1; poner(i); if (quieto.matches) modo(); };
  document.querySelectorAll('.paises a').forEach(a => {
    const i = FIGURAS.findIndex(f => f.pagina === a.hash);
    a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') elegir(i); });
    a.addEventListener('focus', () => elegir(i));
  });
  let letras = 0;
  function marcar() {
    ver.href = mapa.href = FIGURAS[turno].pagina;
    ver.setAttribute('aria-label', FIGURAS[turno].ver);
    letras = 0;
  }
  function rotular(dt) {
    const frase = FIGURAS[turno].ver + ' →', lista = avance > .85 && mezcla > .5;
    letras = quieto.matches ? frase.length : limitar(letras + (lista ? 26 : -90) * dt, 0, frase.length);
    const t = frase.slice(0, Math.ceil(letras));
    if (escrito.textContent !== t) escrito.textContent = t;
    ver.classList.toggle('visible', letras > 0); ver.classList.toggle('escribiendo', letras > 0 && letras < frase.length);
    mapa.classList.toggle('activa', avance > .6);
  }

  // Caja que ocupa el contenido, medida sobre el texto y no sobre su bloque
  function medirTexto() {
    const base = portada.getBoundingClientRect(), rango = document.createRange();
    let der = 0, arr = Infinity, aba = 0;
    for (const e of contenido) {
      rango.selectNodeContents(e);
      for (const c of rango.getClientRects()) {
        if (e.tagName === 'H1' && c.width >= e.clientWidth - 1) continue; // bloques de línea completos
        der = Math.max(der, c.right - base.left); arr = Math.min(arr, c.top - base.top); aba = Math.max(aba, c.bottom - base.top);
      }
    }
    return { der, arr, aba };
  }

  function medir() {
    ancho = portada.clientWidth; alto = portada.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, ligero ? 1 : 2);
    lienzo.width = Math.round(ancho * dpr); lienzo.height = Math.round(alto * dpr);
    escala = dpr;
    texto = medirTexto();

    // Zona de la figura: a la derecha del texto; en pantallas estrechas, centrada debajo de los botones
    const z = zona = estrecho.matches
      ? { x0: 24, x1: ancho - 24, y0: texto.aba + 24, y1: alto - pie.offsetHeight - 24 }
      : { x0: texto.der + 40, x1: ancho - 32, y0: 28, y1: alto - pie.offsetHeight - 36 };
    Object.assign(mapa.style, { left: z.x0 + 'px', top: z.y0 + 'px', width: z.x1 - z.x0 + 'px', height: z.y1 - z.y0 + 'px' });
    Object.assign(pie.style, { left: z.x0 + 'px', width: z.x1 - z.x0 + 'px' });
    colocar();
    const ref = ajuste(figuras[0]), base = estrecho.matches ? ref * .9 : limitar(ref, 9, 13); // tamaño de los sueltos, igual en todas las figuras
    for (const c of cubos) {
      if (estrecho.matches) { // nube centrada en la zona de la figura
        const a = c.u * 6.283, d = Math.sqrt(c.v);
        c.sx = (z.x0 + z.x1) / 2 + Math.cos(a) * d * (z.x1 - z.x0) * .47;
        c.sy = (z.y0 + z.y1) / 2 + Math.sin(a) * d * (z.y1 - z.y0) * .47;
      } else { // toda la portada, con más cubos hacia la izquierda
        c.sx = ancho * (.01 + .95 * c.u ** 1.7); c.sy = alto * (.02 + .96 * c.v);
      }
      c.tam = base * c.talla;
    }
  }

  function dibujar(dt) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, lienzo.width, lienzo.height);
    const cambia = suave(mezcla), hecho = suave(limitar((avance - .5) * 2)) * cambia;
    if (globo) {
      girar();
      ctx.setTransform(escala, 0, 0, escala, 0, 0);
      ctx.globalAlpha = hecho;
      ctx.beginPath(); ctx.arc(globo.x, globo.y, globo.r, 0, 6.2832);
      ctx.fillStyle = 'rgb(42 235 206 / .07)'; ctx.fill();
      ctx.strokeStyle = 'rgb(42 235 206 / .45)'; ctx.lineWidth = 1; ctx.stroke();
    }
    const RETRASO = .45, proporcion = LADO / (LADO * .58); // del lado del cubo al del fotograma
    for (const c of cubos) {
      const e = suave(limitar((avance - c.retraso * RETRASO) / (1 - RETRASO))), libre = 1 - e;
      // Sueltos: van tras el puntero, cada uno con su inercia. Armados: solo se apartan un poco a su paso
      const vx = c.vx = mezcla < 1 ? c.ax + (c.mx - c.ax) * cambia : c.mx, vy = c.vy = mezcla < 1 ? c.ay + (c.my - c.ay) * cambia : c.my;
      const vl = c.vl = mezcla < 1 ? c.al + (c.ml - c.al) * cambia : c.ml, va = c.va = mezcla < 1 ? c.aa + (c.ma - c.aa) * cambia : c.ma;
      let ox = 0, oy = 0;
      if (puntero.fuerza > .001) {
        ox = (puntero.x - c.sx) * c.sigue * libre; oy = (puntero.y - c.sy) * c.sigue * libre;
        const px = vx - puntero.x, py = vy - puntero.y, d = Math.hypot(px, py) || 1, cerca = limitar(1 - d / 110) ** 2 * 16 * e;
        ox += px / d * cerca; oy += py / d * cerca;
      }
      const k = 1 - Math.exp(-dt * (c.inercia + e * 4));
      c.dx += (ox * puntero.fuerza - c.dx) * k; c.dy += (oy * puntero.fuerza - c.dy) * k;

      const t = reloj * c.ritmo + c.fase, flota = 14 * libre;
      const x = c.sx + (vx - c.sx) * e + Math.cos(t) * flota + c.dx;
      const y = c.sy + (vy - c.sy) * e + Math.sin(t * 1.3) * flota + c.dy + (globo ? 0 : Math.sin(reloj * 1.4 + vx * .012) * 3 * e);
      const lado = (c.tam + (vl - c.tam) * e) * proporcion;

      // Más tenues detrás del texto
      let alfa = 1;
      if (!estrecho.matches) {
        const fuera = Math.max(x - texto.der, texto.arr - y, y - texto.aba);
        alfa = .3 + .7 * limitar(fuera / 60);
      }
      alfa *= 1 + (va - 1) * e;
      // Giro continuo mientras flota; al armarse, va por el camino más corto a la posición de reposo
      let falta = (REPOSO - c.giro) % GIROS;
      if (falta > GIROS / 2) falta -= GIROS; else if (falta < -GIROS / 2) falta += GIROS;
      c.giro = (c.giro + c.vuelta * libre * dt + falta * (1 - Math.exp(-dt * 9 * e)) + GIROS) % GIROS;
      const f = Math.floor(c.giro) % GIROS, color = e > .5 && c.fijo >= 0 ? (mezcla < .5 ? c.previo : c.fijo) : c.color;
      const a = c.ladeo * libre, co = Math.cos(a) * escala, se = Math.sin(a) * escala;
      if (alfa < .01) continue;
      ctx.globalAlpha = alfa;
      ctx.setTransform(co, se, -se, co, x * escala, y * escala);
      ctx.drawImage(hoja, f % POR_FILA * LADO, (color * GIROS / POR_FILA + Math.floor(f / POR_FILA)) * LADO, LADO, LADO, -lado / 2, -lado / 2, lado, lado);
    }
  }

  const duracion = () => figuras[turno].globo ? ARMADO_GLOBO : ARMADO;
  function ciclo(t) {
    if (t < SUELTO) return 0;
    if ((t -= SUELTO) < ARMAR) return t / ARMAR;
    if ((t -= ARMAR) < duracion()) return 1;
    return Math.max(0, 1 - (t - duracion()) / DESARMAR);
  }

  // Si el equipo va lento de forma sostenida: menos resolución y menos cubos
  let muestras = 0, suma = 0;
  function vigilar(ms) {
    if (ligero || ms > 200) return;
    suma += ms;
    if (++muestras < 40) return;
    if (suma / muestras > 26) { ligero = true; crear(); medir(); }
    muestras = suma = 0;
  }

  let cuadro = 0, antes = 0, enPantalla = true;
  function animar(ahora) {
    const ms = antes ? ahora - antes : 16;
    antes = ahora;
    const dt = Math.min(ms, 50) / 1000;
    vigilar(ms);
    reloj += dt;
    mezcla = Math.min(1, mezcla + dt / CAMBIAR);
    if (globo && avance > .9) girado += dt;
    if (automatico.matches && !elegida) {
      avance = ciclo(tCiclo += Math.min(ms, 200) / 1000);
      if (tCiclo >= SUELTO + ARMAR + duracion() + DESARMAR) { tCiclo = 0; poner((turno + 1) % figuras.length); }
    } else {
      avance += limitar(meta - avance, -dt / ARMAR, dt / ARMAR);
      // Tras un armado, al quedar sueltos otra vez, toca la figura siguiente
      if (avance > .6) armada = true;
      else if (armada && avance < .01) { armada = false; poner((turno + 1) % figuras.length); }
      puntero.fuerza += ((puntero.dentro ? 1 : 0) - puntero.fuerza) * (1 - Math.exp(-dt * 3));
    }
    dibujar(dt); rotular(dt);
    cuadro = requestAnimationFrame(animar);
  }
  function modo() {
    cancelAnimationFrame(cuadro);
    antes = 0;
    if (quieto.matches) { avance = 1; reloj = 0; puntero.fuerza = 0; for (const c of cubos) { c.dx = c.dy = 0; c.giro = REPOSO; } mezcla = 1; dibujar(0); rotular(0); }
    else if (enPantalla) cuadro = requestAnimationFrame(animar);
  }

  // Solo cuenta el puntero dentro de la portada: al bajar, la figura se queda como estaba
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || automatico.matches) return;
    const c = portada.getBoundingClientRect();
    puntero.dentro = e.clientY >= c.top && e.clientY <= c.bottom && !e.target.closest?.('.cabecera');
    if (!puntero.dentro) return;
    puntero.x = e.clientX - c.left; puntero.y = e.clientY - c.top;
    if (Math.abs(puntero.x / ancho - UMBRAL) > HOLGURA) meta = puntero.x / ancho > UMBRAL ? 1 : 0;
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { puntero.dentro = false; });

  const rehacer = () => { medir(); if (quieto.matches) modo(); };
  estrecho.addEventListener('change', () => { crear(); rehacer(); });
  automatico.addEventListener('change', () => { tCiclo = 0; meta = 0; armada = elegida = false; poner(0); puntero.dentro = false; puntero.fuerza = 0; });
  quieto.addEventListener('change', () => { tCiclo = 0; meta = 0; elegida = false; armada = false; poner(0); modo(); });
  new IntersectionObserver(es => { enPantalla = es[es.length - 1].isIntersecting; modo(); }).observe(portada);
  new ResizeObserver(rehacer).observe(portada);
  document.fonts?.ready.then(rehacer);

  pintarHoja();
  crear();
  medir();
  marcar();
  modo();
})();
