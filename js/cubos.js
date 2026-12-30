// Portada del Inicio: cubos sueltos que forman una figura distinta en cada armado (js/figuras.js, en orden y en bucle).
// Con puntero: lo siguen; pasados los dos quintos del ancho se arma la figura y antes se desarma.
// En móvil o pantalla táctil: ciclo automático de 3 s sueltos, 1 s de armado, 3 s armado y 1 s de desarmado.
(() => {
  const portada = document.querySelector('.portada'), lienzo = portada.querySelector('.cubos'), ctx = lienzo.getContext('2d');
  const contenido = [...portada.children].filter(e => e !== lienzo);
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const automatico = matchMedia('(max-width: 819px), (hover: none)'), estrecho = matchMedia('(max-width: 819px)');
  const COLORES = [['#2aebce', .5], ['#f2f2f2', .36], ['#ffd21f', .14]]; // color y proporción de cubos
  const AZUL = [26, 23, 81];
  const SUELTO = 3, ARMAR = 1, ARMADO = 3, DESARMAR = 1; // segundos del ciclo automático
  const UMBRAL = 2 / 5, HOLGURA = .015; // punto del ancho donde el puntero arma o desarma, con margen para que no dude justo en el borde
  const GIROS = 180, POR_FILA = 30, LADO = 64; // posiciones de giro por color (cada medio grado), por fila de la hoja, y tamaño de cada una
  const REPOSO = 52;             // fotograma de los cubos ya colocados en la figura

  let ancho, alto, escala = 1, celda, cubos = [], figuras = [], turno = 0, armada = false, zona, texto, ligero = false;
  let avance = 0, meta = 0, reloj = 0, tCiclo = 0;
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
        giro: azar() * GIROS, vuelta: (azar() - .5) * 105, ladeo: (azar() - .5) * 1.6, dx: 0, dy: 0
      });
    }
    cubos.sort((a, b) => a.talla - b.talla);
  }

  const ajuste = f => Math.max(2, Math.min((zona.x1 - zona.x0) / f.cols, (zona.y1 - zona.y0) / f.filas));

  // Da a cada cubo su sitio en la figura de turno. Si sobran cubos, comparten celda y no se nota
  function colocar() {
    const f = figuras[turno], n = f.celdas.length;
    celda = ajuste(f);
    const mx = (zona.x0 + zona.x1 - celda * f.cols) / 2, my = (zona.y0 + zona.y1 - celda * f.filas) / 2;
    cubos.forEach((c, i) => {
      const s = f.celdas[Math.floor(i * n / cubos.length)];
      c.mx = mx + (s.col + .5) * celda; c.my = my + (s.r + .5) * celda; c.fijo = s.color;
    });
  }
  function poner(i) { if (i !== turno) { turno = i; colocar(); } }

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
      ? { x0: 24, x1: ancho - 24, y0: texto.aba + 28, y1: alto - 20 }
      : { x0: texto.der + 40, x1: ancho - 32, y0: 28, y1: alto - 28 };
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
    const RETRASO = .45, proporcion = LADO / (LADO * .58); // del lado del cubo al del fotograma
    for (const c of cubos) {
      const e = suave(limitar((avance - c.retraso * RETRASO) / (1 - RETRASO))), libre = 1 - e;
      // Sueltos: van tras el puntero, cada uno con su inercia. Armados: solo se apartan un poco a su paso
      let ox = 0, oy = 0;
      if (puntero.fuerza > .001) {
        ox = (puntero.x - c.sx) * c.sigue * libre; oy = (puntero.y - c.sy) * c.sigue * libre;
        const px = c.mx - puntero.x, py = c.my - puntero.y, d = Math.hypot(px, py) || 1, cerca = limitar(1 - d / 110) ** 2 * 16 * e;
        ox += px / d * cerca; oy += py / d * cerca;
      }
      const k = 1 - Math.exp(-dt * (c.inercia + e * 4));
      c.dx += (ox * puntero.fuerza - c.dx) * k; c.dy += (oy * puntero.fuerza - c.dy) * k;

      const t = reloj * c.ritmo + c.fase, flota = 14 * libre;
      const x = c.sx + (c.mx - c.sx) * e + Math.cos(t) * flota + c.dx;
      const y = c.sy + (c.my - c.sy) * e + Math.sin(t * 1.3) * flota + c.dy + Math.sin(reloj * 1.4 + c.mx * .012) * 3 * e;
      const lado = (c.tam + (celda * .86 - c.tam) * e) * proporcion;

      // Más tenues detrás del texto
      let alfa = 1;
      if (!estrecho.matches) {
        const fuera = Math.max(x - texto.der, texto.arr - y, y - texto.aba);
        alfa = .3 + .7 * limitar(fuera / 60);
      }
      // Giro continuo mientras flota; al armarse, va por el camino más corto a la posición de reposo
      let falta = (REPOSO - c.giro) % GIROS;
      if (falta > GIROS / 2) falta -= GIROS; else if (falta < -GIROS / 2) falta += GIROS;
      c.giro = (c.giro + c.vuelta * libre * dt + falta * (1 - Math.exp(-dt * 9 * e)) + GIROS) % GIROS;
      const f = Math.floor(c.giro) % GIROS, color = e > .5 && c.fijo >= 0 ? c.fijo : c.color;
      const a = c.ladeo * libre, co = Math.cos(a) * escala, se = Math.sin(a) * escala;
      ctx.globalAlpha = alfa;
      ctx.setTransform(co, se, -se, co, x * escala, y * escala);
      ctx.drawImage(hoja, f % POR_FILA * LADO, (color * GIROS / POR_FILA + Math.floor(f / POR_FILA)) * LADO, LADO, LADO, -lado / 2, -lado / 2, lado, lado);
    }
  }

  const CICLO = SUELTO + ARMAR + ARMADO + DESARMAR;
  function ciclo(t) {
    t %= CICLO;
    if (t < SUELTO) return 0;
    if ((t -= SUELTO) < ARMAR) return t / ARMAR;
    if ((t -= ARMAR) < ARMADO) return 1;
    return 1 - (t - ARMADO) / DESARMAR;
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
    if (automatico.matches) {
      avance = ciclo(tCiclo += Math.min(ms, 200) / 1000);
      poner(Math.floor(tCiclo / CICLO) % figuras.length);
    } else {
      avance += limitar(meta - avance, -dt / ARMAR, dt / ARMAR);
      // Tras un armado, al quedar sueltos otra vez, toca la figura siguiente
      if (avance > .6) armada = true;
      else if (armada && avance < .01) { armada = false; poner((turno + 1) % figuras.length); }
      puntero.fuerza += ((puntero.dentro ? 1 : 0) - puntero.fuerza) * (1 - Math.exp(-dt * 3));
    }
    dibujar(dt);
    cuadro = requestAnimationFrame(animar);
  }
  function modo() {
    cancelAnimationFrame(cuadro);
    antes = 0;
    if (quieto.matches) { avance = 1; reloj = 0; puntero.fuerza = 0; for (const c of cubos) { c.dx = c.dy = 0; c.giro = REPOSO; } dibujar(0); }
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
  automatico.addEventListener('change', () => { tCiclo = 0; meta = 0; armada = false; poner(0); puntero.dentro = false; puntero.fuerza = 0; });
  quieto.addEventListener('change', () => { tCiclo = 0; armada = false; poner(0); modo(); });
  new IntersectionObserver(es => { enPantalla = es[es.length - 1].isIntersecting; modo(); }).observe(portada);
  new ResizeObserver(rehacer).observe(portada);
  document.fonts?.ready.then(rehacer);

  pintarHoja();
  crear();
  medir();
  modo();
})();
