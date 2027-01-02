// Recorrido animado del Presupuesto 2027: un punto es un dólar; cada paso de scroll arma una figura.
// Datos: data/presupuesto-2027/recorrido-2027.json, que genera scripts/generar-recorrido.mjs.
(async () => {
let D;
try { D = await (await fetch('/data/presupuesto-2027/recorrido-2027.json?v=1')).json(); }
catch (e) { document.getElementById('titulo').insertAdjacentHTML('afterend', '<p class="rotulo on" style="top:auto;bottom:40px">No se pudieron cargar los datos. Recarga la página.</p>'); return; }
const $ = s => document.querySelector(s);
const T = D.total_bs, TASA = D.tasa.bs_por_usd, N = 100;
const num = (n, d = 0) => n.toLocaleString('de-DE', {minimumFractionDigits: d, maximumFractionDigits: d});
const usd = bs => { const u = bs / TASA; return 'US$\u00a0' + (u >= 1e7 ? num(u / 1e6) + '\u00a0M' : u >= 1e5 ? num(u / 1e6, 1) + '\u00a0M' : num(u)); };
const bsTxt = bs => 'Bs\u00a0' + (bs >= 1e12 ? num(bs / 1e12, 2) + '\u00a0billones' : num(bs / 1e9, 1) + '\u00a0mil millones');
const pct = p => (p > 0 && p < .01 ? num(p * 100, 2) : num(p * 100, 1)) + '\u00a0%';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const corta = (s, n = lim()) => s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
// curvas de velocidad: arranca suave y frena suave
const suave = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const frena = t => 1 - (1 - t) ** 4;
const rebote = t => { const c = 1.7, d = t - 1; return 1 + (c + 1) * d ** 3 + c * d * d; };
const AMAR = '#FFD21F', TURQ = '#2AEBCE', PAPEL = '#F2F2F2', LILA = '#8f8cd1';
const COLOR = COLOR_FUENTES, quieto = matchMedia('(prefers-reduced-motion: reduce)');
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mezcla = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(lerp(v, y[i], t)).toString(16).padStart(2, '0')).join(''); };
const NOMBRE = {'093': 'Economía', '026': 'Interior, Justicia y Paz', '059': 'Electricidad', '010': 'Educación', '097': 'Agua', '054': 'Salud', '063': 'Consejo Federal', '008': 'Defensa'};
const PARTIDA = {'Gastos de personal': 'Personal', 'Materiales, suministros y mercancías': 'Materiales', 'Servicios no personales': 'Servicios', 'Activos reales': 'Activos reales', 'Activos financieros': 'Activos financieros', 'Gastos de defensa y seguridad del estado': 'Defensa y seguridad', 'Transferencias y donaciones': 'Transferencias', 'Otros gastos': 'Otros gastos', 'Asignaciones no distribuidas': 'No distribuidas', 'Servicio de la deuda pública': 'Servicio de deuda', 'Disminución de pasivos': 'Pasivos'};
const ENLACE = '/presupuesto-2027';
const TODOS = Object.fromEntries(D.todos.map(o => [o.codigo, o]));
const nombreDe = c => NOMBRE[c] || TODOS[c].breve;

const cien = cienPuntos;
const fuentes = cien(D.fuentes, T).sort((a, b) => b.k - a.k || b.bs - a.bs);
const TOP = D.organos.map(o => o.codigo);
const organos = cien([...TOP.map(c => ({id: c, nombre: nombreDe(c), largo: TODOS[c].nombre, bs: TODOS[c].bs, abre: 'organo'})),
  {id: 'otros', nombre: 'Otros', largo: `Otros ${D.otros.n} órganos de la República`, bs: D.otros.bs, abre: 'otros'},
  {id: 'rect', nombre: 'Rectificaciones', largo: 'Rectificaciones al presupuesto, sin órgano asignado', bs: D.rectificaciones}], T);

// cada punto tiene fuente y órgano; el punto 0 es nuestro dólar: entra por impuestos y termina en Educación
const puntos = [];
fuentes.forEach(f => { for (let i = 0; i < f.k; i++) puntos.push({fuente: f.id}); });
let semilla = 7; const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const destinos = organos.flatMap(o => Array(o.k).fill(o.id));
for (let i = destinos.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [destinos[i], destinos[j]] = [destinos[j], destinos[i]]; }
puntos.forEach((p, i) => { p.organo = destinos[i]; p.demora = azar(); p.w = .6 + azar() * .8; p.ph = azar() * 6.28; });
const HEROE = 0, iEdu = puntos.findIndex(p => p.organo === '010');
[puntos[HEROE].organo, puntos[iEdu].organo] = ['010', puntos[HEROE].organo];
puntos[HEROE].demora = .45;
const indices = f => puntos.map((p, i) => f(p, i) ? i : -1).filter(i => i >= 0);

function girasol(cx, cy, k, sp) {
  const a = [];
  for (let i = 0; i < k; i++) { const r = sp * Math.sqrt(i ? i + .5 : 0) * .95, t = i * 2.39996; a.push({x: cx + Math.cos(t) * r, y: cy + Math.sin(t) * r}); }
  return a;
}
const radioPack = (k, sp) => sp * Math.sqrt(k + .5) * .95 + sp * .5;
// cubo isométrico hecho de puntos: superficie visible de una red de 6 x 6 x 6
function cuboPuntos(cx, cy, s) {
  const v = [];
  for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) for (let z = 0; z < 6; z++)
    if (x === 5 || y === 5 || z === 5) v.push({x: cx + (x - y) * s * .866, y: cy + ((x + y) * .5 - z) * s, tope: z === 5 && x === 2 && y === 2});
  return v;
}
const angulo = (P, C) => Math.atan2(P.y - C.y, P.x - C.x);

const lim = () => movil ? 16 : 26;
let W = 0, H = 0, movil = false, C = {x: 0, y: 0}, sp = 10, rp = 4, rx = 0, ry = 0;
let E = [], deco = {}, posO = {};
const svg = $('#lienzo');

const medidor = document.createElement('canvas').getContext('2d');
const ancho = (t, fuente) => { medidor.font = fuente; return medidor.measureText(t).width; };
function renglones(txt) {
  if (W >= 1100 || txt.length <= 16) return [txt];
  const m = txt.length / 2; let corte = -1;
  for (let i = 0; i < txt.length; i++) if (txt[i] === ' ' && (corte < 0 || Math.abs(i - m) < Math.abs(corte - m))) corte = i;
  return corte > 0 ? [txt.slice(0, corte), txt.slice(corte + 1)] : [txt];
}
function etiqueta(x, y, cx, cy, txt, pc, extra) {
  const lado = W < 1100 ? 0 : x < cx - 20 ? -1 : x > cx + 20 ? 1 : 0, anc = lado < 0 ? 'end' : lado > 0 ? 'start' : 'middle';
  const lin = renglones(txt), extraY = (lin.length - 1) * 17;
  let tx = x + lado * extra;
  if (movil) {
    // se abre hacia afuera, lejos del grupo de arriba, sin salirse de la pantalla
    const medio = Math.max(...lin.map(l => ancho(l, '600 13px "Instrument Sans", sans-serif')), ancho(pc, '13px "Space Mono", monospace')) / 2 + 8;
    if (Math.abs(x - cx) > 20) tx += Math.sign(x - cx) * 16;
    tx = clamp(tx, medio, W - medio);
  }
  const ty = lado ? y - 2 - extraY / 2 : (y < cy - 20 ? y - extra - 24 - extraY : y + extra + 18);
  return `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${anc}">${lin.map((l, i) => `<tspan x="${tx.toFixed(1)}" dy="${i ? 17 : 0}">${esc(l)}</tspan>`).join('')}</text><text class="pc" x="${tx.toFixed(1)}" y="${(ty + 19 + extraY).toFixed(1)}" text-anchor="${anc}">${pc}</text>`;
}
// espacio libre entre el rótulo de arriba y los botones de abajo
function zona(cap, lleno, pie) {
  const rot = $(`.rotulo[data-c="${cap}"]`), tx = rot.querySelector('.tx'), antes = tx.textContent;
  tx.textContent = lleno || tx.dataset.t || antes;
  const x0 = $('#escena').getBoundingClientRect().left, r = document.createRange();
  const der = Math.max(...[tx, rot.querySelector('small')].filter(Boolean).flatMap(e => { r.selectNodeContents(e); return [...r.getClientRects()].map(q => q.right - x0); }));
  const arriba = der > C.x - 70 ? rot.offsetTop + rot.offsetHeight + 8 : 12;
  tx.textContent = antes;
  return {arriba, abajo: pie.offsetTop - 8};
}
// centro y radio vertical más grande (hasta ryMax) con los que grupos y etiquetas caben en la zona
function encajar(nodos, ryMax, z, giro = 0) {
  const n = nodos.length;
  for (let ry = ryMax; ; ry -= 3) {
    let min = -1e9, max = 1e9;
    nodos.forEach((o, k) => {
      const a = -Math.PI / 2 + (k + giro) * 2 * Math.PI / n, dy = Math.sin(a) * ry, alLado = W >= 1100 && Math.abs(Math.cos(a)) > .1, mas = (renglones(o.nombre).length - 1) * 17;
      const sube = alLado ? Math.max(o.rr, 20) : dy < -20 ? o.rr + 42 + mas : o.rr, baja = alLado ? Math.max(o.rr, 26) : dy < -20 ? o.rr : o.rr + 48 + mas;
      min = Math.max(min, z.arriba + sube - dy); max = Math.min(max, z.abajo - baja - dy);
    });
    if (min <= max || ry <= 70) return {x: C.x, y: min <= max ? clamp(C.y, min, max) : (min + max) / 2, ry};
  }
}
const linea = (a, b) => `<path class="linea" pathLength="1" d="M${a.x.toFixed(1)},${a.y.toFixed(1)} L${b.x.toFixed(1)},${b.y.toFixed(1)}"/>`;
const colF = i => COLOR[puntos[i].fuente];
const copia = L => L.map(q => ({...q}));

function construir() {
  const bb = svg.getBoundingClientRect(); W = bb.width; H = bb.height; movil = W < 700;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  C = {x: W / 2, y: H * (movil ? .56 : .55)};
  sp = movil ? 7 : 10; rp = sp * .4;
  const g = Math.min(W, H) * (movil ? .062 : .042), cs = Math.min(W, H) * (movil ? .03 : .027);
  rx = Math.min(W * .34, 430); ry = Math.min(H * (movil ? .27 : .29), 245);
  const base = () => puntos.map(() => ({x: C.x, y: C.y, r: rp, o: 1, c: PAPEL}));
  E = []; deco = {};
  const estado = (L, gg, cap, extra = {}) => E.push({L, g: gg, cap, tit: 1, metas: [], resalta: 0, ...extra});

  // 0 portada y 1 el punto solo
  const y0 = H * .8;
  estado(puntos.map((p, i) => ({x: C.x, y: y0, r: i === HEROE ? 8 : 0, o: i === HEROE ? 1 : 0, c: AMAR})), {sigue: 1}, 0, {tit: 0, resalta: 1});
  estado(puntos.map((p, i) => ({x: C.x, y: C.y, r: i === HEROE ? 18 : 0, o: i === HEROE ? 1 : 0, c: AMAR})), {usd1: 1}, 1, {resalta: 1});
  deco.sigue = `<text class="tenue" x="${C.x}" y="${y0 + 36}" text-anchor="middle">Sigue el punto</text>`;
  deco.usd1 = `<text class="pc" x="${C.x + 32}" y="${C.y + 6}">= US$ 1</text>`;

  // 2, 3, 4: el punto se divide en 100 puntos blancos, toman forma de cuadrícula, se pintan por fuente
  const suelto = girasol(C.x, C.y, N, sp * 2.1);
  estado(puntos.map((p, i) => ({x: suelto[i].x, y: suelto[i].y, r: i === HEROE ? rp * 2.2 : rp * 1.2, o: 1, c: i === HEROE ? AMAR : PAPEL})), {}, 2, {fase: 'divide', resalta: 1});
  const gx = movil ? C.x : C.x - g * 2.2, gy = movil ? C.y - g * 1.6 : C.y;
  const celda = i => i === HEROE ? 24 : i === 24 ? HEROE : i;
  const grilla = puntos.map((p, i) => { const k = celda(i); return {x: gx + (k % 10 - 4.5) * g, y: gy + (Math.floor(k / 10) - 4.5) * g, r: i === HEROE ? g * .42 : g * .32, o: 1}; });
  estado(grilla.map((q, i) => ({...q, c: i === HEROE ? AMAR : PAPEL})), {}, 2, {resalta: 1});
  estado(grilla.map((q, i) => ({...q, c: i === HEROE ? AMAR : colF(i)})), {conteo: 1}, 2, {resalta: 1});
  // leyenda ordenada de mayor a menor: número, rayita y qué es
  let yPrev = -1e9, ley = '';
  fuentes.forEach((f, k) => {
    const ini = fuentes.slice(0, k).reduce((s, x) => s + x.k, 0);
    let x, y;
    if (movil) { x = gx - 4.5 * g - g * .3; y = gy + 5.3 * g + 10 + k * 21; }
    else { x = gx + 5.3 * g; y = Math.max(gy + ((ini + f.k / 2) / 10 - 4.5) * g + 5, yPrev + 22); yPrev = y; }
    ley += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}"><tspan class="pc" style="fill:${COLOR[f.id]}">${f.k}</tspan><tspan class="tenue"> — </tspan><tspan>${esc(f.nombre)}</tspan></text>`;
  });
  deco.conteo = ley;

  // 5: los cinco grupos se arman de una vez, con sus líneas y etiquetas; desde aquí el punto amarillo deja de resaltar
  const rc = Math.min(rx, ry * .9);
  const KF = encajar(fuentes.map(f => ({nombre: f.nombre, rr: radioPack(f.k, sp) + 2})), rc, zona(3, '', $('#bajar')), .5);
  const posF = fuentes.map((f, k) => { const a = -Math.PI / 2 + (k + .5) * 2 * Math.PI / fuentes.length; return {x: C.x + Math.cos(a) * rc * (movil ? 1 : 1.25), y: KF.y + Math.sin(a) * KF.ry}; });
  const L5 = base();
  let dF = '', metasF = [];
  fuentes.forEach((f, k) => {
    const P = posF[k], idx = indices(p => p.fuente === f.id), a2 = girasol(P.x, P.y, idx.length, sp);
    idx.forEach((i, n) => L5[i] = {x: a2[n].x, y: a2[n].y, r: rp, o: 1, c: colF(i)});
    const rr = radioPack(idx.length, sp);
    dF += linea(P, KF) + `<g class="et">${etiqueta(P.x, P.y, KF.x, KF.y, f.nombre, pct(f.bs / T), rr + 8)}</g>`;
    metasF.push({x: P.x, y: P.y, r: rr + 18, html: `<span>${esc(f.nombre)}</span><b>${usd(f.bs)}</b><em>${bsTxt(f.bs)} · ${pct(f.bs / T)}</em>${esc(f.que)}${f.partes.length > 1 ? '<ul>' + f.partes.map(x => `<li>${esc(x[0])}: ${usd(x[1])}</li>`).join('') + '</ul>' : ''}`});
  });
  deco.fuentes = dF + `<circle cx="${KF.x}" cy="${KF.y}" r="4" fill="${TURQ}"/>`;
  estado(L5, {fuentes: 1}, 3, {metas: metasF, fase: 'divide'});

  // posiciones de los órganos alrededor del centro
  posO = {};
  const K = encajar(organos.map(o => ({nombre: o.nombre, rr: Math.max(radioPack(o.k, sp), 8)})), ry, zona(5, '', $('#completo')));
  organos.forEach((o, k) => { const a = -Math.PI / 2 + k * 2 * Math.PI / organos.length; posO[o.id] = {x: K.x + Math.cos(a) * rx, y: K.y + Math.sin(a) * K.ry}; });

  // 6: los grupos van directo a formar el cubo del presupuesto de la República
  const vc = cuboPuntos(C.x, C.y, cs);
  const lados = vc.slice().sort((a, b) => angulo(a, C) - angulo(b, C));
  const ordenOrg = organos.slice().sort((a, b) => angulo(posO[a.id], K) - angulo(posO[b.id], K));
  const L6 = base(); let cur = 0;
  ordenOrg.forEach(o => indices(p => p.organo === o.id).forEach(i => { const v = lados[cur++]; L6[i] = v ? {x: v.x, y: v.y, r: cs * .36, o: 1, c: colF(i)} : {x: C.x, y: C.y, r: 0, o: 0, c: colF(i)}; }));
  const bajo = C.y + 5 * cs + cs * .4;
  deco.republica = `<g class="et"><text x="${C.x}" y="${bajo + 38}" text-anchor="middle">Presupuesto Venezuela 2027</text><text class="pc" x="${C.x}" y="${bajo + 60}" text-anchor="middle" style="fill:${AMAR}">${usd(T)}</text></g>`;
  estado(L6, {republica: 1}, 4, {metas: [{x: C.x, y: C.y - 1.5 * cs, r: 5 * cs, html: `<span>Presupuesto de la República 2027</span><b>${usd(T)}</b><em>${bsTxt(T)}</em>Se reparte entre ${D.n_organos} órganos.`}]});

  // 7 (última): el cubo se parte y cada trozo llega a su órgano, con las etiquetas de una vez
  const L7 = base();
  let dO = '', metasO = [];
  organos.forEach(o => {
    const P = posO[o.id], idx = indices(p => p.organo === o.id), pk = girasol(P.x, P.y, idx.length, sp);
    idx.forEach((i, n) => L7[i] = {x: pk[n].x, y: pk[n].y, r: rp, o: 1, c: colF(i)});
    const rr = Math.max(radioPack(idx.length, sp), 8);
    dO += linea(K, P) + `<g class="et">${etiqueta(P.x, P.y, K.x, K.y, o.nombre, pct(o.bs / T), rr + 6)}</g>` + (idx.length ? '' : `<circle cx="${P.x}" cy="${P.y}" r="3" fill="none" stroke="${TURQ}"/>`);
    metasO.push({x: P.x, y: P.y, r: rr + 22, abre: o.abre ? {tipo: o.abre, id: o.id} : null, html: `<span>${esc(o.largo)}</span><b>${usd(o.bs)}</b><em>${bsTxt(o.bs)} · ${pct(o.bs / T)}</em>${o.abre === 'otros' ? 'Toca para ver los demás órganos' : o.abre ? 'Toca para abrirlo' : 'La ley no las asigna a ningún órgano.'}`});
  });
  deco.organos = dO + `<circle cx="${K.x}" cy="${K.y}" r="5" fill="${TURQ}"/>`;
  estado(L7, {organos: 1}, 5, {metas: metasO, flota: 1, final: 1, fase: 'divide'});
  if (pila.length) vistaActual = construirVista(pila.at(-1));
}

// vistas interactivas: un órgano (por partidas, proyectos o a quién transfiere) o los otros órganos
const VISTAS = [['partidas', 'Partidas'], ['proyectos', 'Proyectos'], ['receptores', 'A quién transfiere']];
let pila = [], vistaActual = null, modoVista = 'partidas';
function itemsDe(v) {
  if (v.tipo === 'otros') {
    const otros = D.todos.filter(o => !TOP.includes(o.codigo)), cuantos = movil ? 6 : 10, top = otros.slice(0, cuantos), resto = otros.slice(cuantos);
    const it = top.map(o => ({nombre: corta(o.breve), largo: o.nombre, bs: o.bs, abre: {tipo: 'organo', id: o.codigo}}));
    it.push({nombre: `Los otros ${resto.length}`, largo: `${resto.length} órganos más pequeños`, bs: resto.reduce((s, o) => s + o.bs, 0), lista: resto});
    return {total: D.otros.bs, it, titulo: `Otros ${otros.length} órganos`, dato: `${usd(D.otros.bs)} · ${pct(D.otros.bs / T)} del presupuesto`};
  }
  const o = TODOS[v.id], dato = `${usd(o.bs)} · ${pct(o.bs / T)} del presupuesto`;
  let it = [], vacio = '';
  if (modoVista === 'partidas') {
    const gr = o.partidas.filter(p => p[1] / o.bs >= .005), chico = o.partidas.filter(p => p[1] / o.bs < .005);
    it = gr.map(p => ({nombre: PARTIDA[p[0]] || p[0], largo: p[0], bs: p[1]}));
    if (chico.length) it.push({nombre: 'Resto', largo: chico.map(p => p[0]).join(', '), bs: chico.reduce((s, p) => s + p[1], 0)});
  } else if (modoVista === 'proyectos') {
    it = o.proyectos.map(p => ({nombre: corta(p[0]), largo: p[0], bs: p[1]}));
    if (o.resto_proyectos > 0) it.push({nombre: `Otros ${o.n_proyectos - o.proyectos.length}`, largo: `Otros ${o.n_proyectos - o.proyectos.length} proyectos y acciones`, bs: o.resto_proyectos});
  } else {
    it = o.receptores.map(p => ({nombre: corta(p[0]), largo: p[0], bs: p[1]}));
    if (o.resto_receptores > 0) it.push({nombre: `Otros ${o.n_receptores - o.receptores.length} receptores`, largo: `Otros ${o.n_receptores - o.receptores.length} receptores con nombre`, bs: o.resto_receptores});
    if (o.bs - o.con_receptor > 0) it.push({nombre: 'Sin receptor con nombre', largo: 'Gasto propio del órgano y transferencias sin receptor con nombre', bs: o.bs - o.con_receptor, gris: 1});
    if (!o.n_receptores) vacio = 'La ley no nombra a quién transfiere este órgano.';
  }
  return {total: o.bs, it: it.sort((a, b) => b.bs - a.bs), titulo: TODOS[v.id].breve, dato, vacio, fuente: `Fuente: Distribución General 2027, ${o.tomo}, p. ${o.pagina}.`};
}
function construirVista(v) {
  const info = itemsDe(v);
  $('#rVistaDato').textContent = info.dato; pintarChips(v);
  const part = cien(info.it, info.total, N), cs = Math.min(W, H) * (movil ? .026 : .022);
  const n = part.length, R = movil ? Math.min(W * .37, H * .3) : Math.min(W * .3, H * .28, 300);
  const K = encajar(part.map(p => ({nombre: p.nombre, rr: Math.max(radioPack(p.k, sp), 8)})), R, zona(6, info.titulo, chips));
  const posP = part.map((p, k) => { const a = -Math.PI / 2 + k * 2 * Math.PI / n; return {x: K.x + Math.cos(a) * R * (movil ? 1 : 1.3), y: K.y + Math.sin(a) * K.ry}; });
  const sect = cuboPuntos(K.x, K.y, cs).sort((a, b) => angulo(a, K) - angulo(b, K));
  const ordenP = part.map((p, k) => k).sort((a, b) => angulo(posP[a], K) - angulo(posP[b], K));
  const libres = puntos.map((p, i) => i);
  const asig = part.map(p => libres.splice(0, p.k));
  const color = v.tipo === 'otros' ? LILA : TURQ;
  const Lc = puntos.map(() => ({x: K.x, y: K.y, r: 0, o: 0, c: color})), La = puntos.map(() => ({x: K.x, y: K.y, r: 0, o: 0, c: color}));
  let cur = 0;
  ordenP.forEach(k => asig[k].forEach(i => { const q = sect[cur++]; Lc[i] = q ? {x: q.x, y: q.y, r: cs * .36, o: 1, c: color} : {x: K.x, y: K.y, r: 0, o: 0, c: color}; }));
  let d = ''; const metas = [];
  part.forEach((p, k) => {
    const P = posP[k], pk = girasol(P.x, P.y, asig[k].length, sp), cc = p.gris ? LILA : color;
    asig[k].forEach((i, m) => La[i] = {x: pk[m].x, y: pk[m].y, r: rp, o: 1, c: cc});
    const rr = Math.max(radioPack(asig[k].length, sp), 8);
    d += linea(K, P) + `<g class="et">${etiqueta(P.x, P.y, K.x, K.y, p.nombre, pct(p.bs / info.total), rr + 6)}</g>` + (asig[k].length ? '' : `<circle cx="${P.x}" cy="${P.y}" r="3" fill="none" stroke="${cc}"/>`);
    const extra = p.abre ? 'Toca para abrirlo' : p.lista ? '<ul>' + p.lista.slice(0, 8).map(o => `<li>${esc(corta(o.breve, 34))}: ${usd(o.bs)}</li>`).join('') + (p.lista.length > 8 ? `<li>y ${p.lista.length - 8} más</li>` : '') + '</ul>' : '';
    metas.push({x: P.x, y: P.y, r: rr + 20, abre: p.abre || null, html: `<span>${esc(p.largo)}</span><b>${usd(p.bs)}</b><em>${bsTxt(p.bs)} · ${pct(p.bs / info.total)} ${v.tipo === 'otros' ? 'de los otros órganos' : 'del órgano'}</em>${extra}`});
  });
  deco.vista = d + `<circle cx="${K.x}" cy="${K.y}" r="5" fill="${color}"/>`;
  return {info, estados: [
    {L: Lc, g: {}, cap: 6, tit: 1, metas: [], resalta: 0, fase: 'junta'},
    {L: La, g: {vista: 1}, cap: 6, tit: 1, metas, resalta: 0, flota: 1, final: 1, fase: 'divide'}]};
}

// capas y puntos en el SVG
const CAPAS = ['sigue', 'usd1', 'conteo', 'fuentes', 'republica', 'organos', 'vista'];
let circulos = [], halo, capas = {};
function montar() {
  svg.innerHTML = CAPAS.map(n => `<g class="capa" data-n="${n}" opacity="0"></g>`).join('') + `<circle id="halo" r="0" fill="none" stroke="${AMAR}" stroke-width="2" opacity="0"/><g id="puntos">${puntos.map(() => '<circle r="0"/>').join('')}</g>`;
  circulos = [...svg.querySelectorAll('#puntos circle')];
  halo = $('#halo');
  svg.querySelector('#puntos').append(circulos[HEROE]);
  svg.querySelectorAll('.capa').forEach(g => capas[g.dataset.n] = g);
  pintarDeco();
}
function pintarDeco() { CAPAS.forEach(n => { if (capas[n]) capas[n].innerHTML = deco[n] || ''; }); }

// animación: una cola de fases; cada fase arranca y frena suave
let vista = null, actual = 0, objetivo = 0, anim = null, cola = [], enFinal = null, flotar = 0;
const foto = e => ({L: e.L.map(q => ({...q})), g: {...e.g}, tit: e.tit, resalta: e.resalta || 0});
const valorCapa = (s, n) => s.g[n] || 0;
function animar(hacia, dur, alTerminar) {
  anim = {desde: vista, hacia, t0: performance.now(), dur: quieto.matches ? 1 : dur, fase: hacia.fase, alTerminar};
  mostrarRotulo(hacia.cap); ocultar();
}
function siguiente() {
  if (anim) return;
  if (cola.length) { const [h, d, f] = cola.shift(); return animar(h, d, f); }
  if (pila.length) { if (objetivo < E.length - 1) { pila = []; vistaActual = null; controles(); cola.push([E[E.length - 1], 1300, () => { actual = E.length - 1; }]); return siguiente(); } return; }
  if (actual === objetivo) return;
  const paso = objetivo > actual ? 1 : -1, faltan = Math.abs(objetivo - actual), k = actual + paso;
  const dur = faltan > 2 ? 380 : faltan > 1 ? 650 : (E[k].fase === 'divide' ? 1250 : 1050);
  animar(E[k], dur, () => { actual = k; });
}
let pedido = 0, enVista = true; // fuera de la pantalla no se dibuja
function cuadro(ahora) {
  if (anim) {
    const t = clamp((ahora - anim.t0) / anim.dur), A = anim.desde, B = anim.hacia;
    const L = B.L.map((b, i) => {
      const a = A.L[i], q = puntos[i];
      // cada punto sale con su propia demora: el grupo arranca de a poco y frena junto
      const f0 = clamp((t - q.demora * .35) / .65);
      const f = anim.fase === 'divide' ? frena(f0) : suave(f0);
      const fr = anim.fase === 'divide' && i !== HEROE ? rebote(f0) : f;
      return {x: lerp(a.x, b.x, fr), y: lerp(a.y, b.y, fr), r: Math.max(0, lerp(a.r, b.r, f)), o: lerp(a.o, b.o, f), c: a.c === b.c ? b.c : mezcla(a.c, b.c, f)};
    });
    const g = {}; CAPAS.forEach(n => g[n] = lerp(valorCapa(A, n), valorCapa(B, n), suave(t)));
    vista = {L, g, tit: lerp(A.tit, B.tit, t), resalta: lerp(A.resalta || 0, B.resalta || 0, suave(t))};
    if (t >= 1) { const fin = anim.alTerminar; vista = foto(B); enFinal = B.final ? B : null; anim = null; fin?.(); controles(); siguiente(); }
  }
  flotar = lerp(flotar, enFinal && !anim && !quieto.matches ? 1 : 0, .05);
  $('#bajar').classList.toggle('on', !!entrada.listo && actual < E.length - 1 && !pila.length);
  pintar(ahora);
  pedido = enVista ? requestAnimationFrame(cuadro) : 0;
}

function pintar(ahora) {
  if (!vista) return;
  const s = ahora / 1000;
  vista.L.forEach((q, i) => {
    const el = circulos[i], p = puntos[i];
    // los puntos flotan suave cuando el gráfico está armado
    const fx = Math.sin(s * p.w + p.ph) * 2.6 * flotar, fy = Math.cos(s * p.w * .8 + p.ph * 1.3) * 2.6 * flotar;
    el.setAttribute('cx', (q.x + fx).toFixed(1)); el.setAttribute('cy', (q.y + fy).toFixed(1)); el.setAttribute('r', (q.r * (i === HEROE ? entrada.punto : 1)).toFixed(2));
    el.setAttribute('opacity', q.o.toFixed(2)); el.setAttribute('fill', q.c);
  });
  // halo que respira alrededor de nuestro dólar
  const h = vista.L[HEROE], resp = quieto.matches ? 0 : (1 - Math.cos(ahora / 1400 * Math.PI)) / 2;
  const hx = h.x + Math.sin(s * puntos[HEROE].w + puntos[HEROE].ph) * 2.6 * flotar, hy = h.y + Math.cos(s * puntos[HEROE].w * .8 + puntos[HEROE].ph * 1.3) * 2.6 * flotar;
  halo.setAttribute('cx', hx.toFixed(1)); halo.setAttribute('cy', hy.toFixed(1));
  halo.setAttribute('r', ((h.r * entrada.punto) + 6 + resp * 9).toFixed(2));
  halo.setAttribute('opacity', (h.o * entrada.punto * vista.resalta * (.55 - resp * .4)).toFixed(3));
  halo.setAttribute('stroke-width', (2.2 - resp * 1.2).toFixed(2));
  // capas: las líneas se trazan y después entran los textos
  CAPAS.forEach(n => {
    const g = capas[n]; if (!g) return;
    const v = vista.g[n] || 0, sale = anim && valorCapa(anim.desde, n) > valorCapa(anim.hacia, n);
    g.setAttribute('opacity', (n === 'sigue' ? v * entrada.resto : sale ? v : clamp(v * 3)).toFixed(2));
    g.querySelectorAll('.linea').forEach(l => { l.style.strokeDasharray = '1 1'; l.style.strokeDashoffset = (1 - clamp(v / .6)).toFixed(3); });
    const te = sale ? v : clamp((v - .5) / .5);
    g.querySelectorAll('.et').forEach(e => e.setAttribute('opacity', te.toFixed(2)));
  });
    const k = vista.tit;
  // titular: cada letra se estira en la dirección del punto desde el primer instante y cae dentro de él
  if (entrada.escrito) letras.forEach((l, i) => {
    const e = suave(clamp((k - l.d) / (1 - l.d))), b0 = baseLetras[i]; if (!b0) return;
    const vx = hx - b0.x, vy = hy - b0.y, ang = Math.atan2(vy, vx) * 180 / Math.PI;
    const estira = (1 + Math.sin(Math.PI * Math.min(1, e * 1.15)) * 2.4) * (1 - e * .8), aplasta = Math.max(.05, 1 - e * .75);
    l.s.style.transform = e > 0 ? `translate(${(vx * e).toFixed(1)}px,${(vy * e).toFixed(1)}px) rotate(${ang.toFixed(1)}deg) scale(${estira.toFixed(3)},${aplasta.toFixed(3)}) rotate(${(-ang).toFixed(1)}deg)` : '';
    l.s.style.fontVariationSettings = `'wght' ${Math.round(700 - 400 * e)}`;
    l.s.style.opacity = (1 - e ** 4).toFixed(2);
  });
  const cur = $('#cursor'); if (cur) cur.style.visibility = k > 0 ? 'hidden' : '';
}

// rótulos que se escriben solos
const rotulos = [...document.querySelectorAll('.rotulo')];
let capActual = -1, tipeo = null;
function mostrarRotulo(c, forzar) {
  if (c === capActual && !forzar) return; capActual = c;
  clearInterval(tipeo);
  rotulos.forEach(r => r.classList.toggle('on', +r.dataset.c === c));
  const r = rotulos.find(x => +x.dataset.c === c); if (!r) return;
  const tx = r.querySelector('.tx'), lleno = tx.dataset.t || (tx.dataset.t = tx.textContent);
  let n = quieto.matches ? lleno.length : 0; tx.textContent = lleno.slice(0, n);
  tipeo = setInterval(() => { n++; tx.textContent = lleno.slice(0, n); if (n >= lleno.length) clearInterval(tipeo); }, 28);
  marcas.forEach((m, i) => m.classList.toggle('on', i === Math.min(c, 5)));
}

// controles: volver y selector de vista
const chips = $('#chips');
function pintarChips(v) {
  const destino = pila.length > 1 ? 'a otros órganos' : 'al presupuesto', clave = v.tipo + (v.id || '') + pila.length;
  if (chips.dataset.clave === clave) return;
  chips.dataset.clave = clave;
  chips.innerHTML = `<button type="button" class="volver" data-a="volver" aria-label="Volver ${destino}">← Volver<span class="largo">&nbsp;${destino}</span></button>` + (v.tipo === 'organo' ? '<span class="sep"></span>' + VISTAS.map(([id, t]) => `<button type="button" data-v="${id}">${t}</button>`).join('') : '') + `<a class="chip-enlace" href="${ENLACE}" data-sale="1">Ver el detalle del presupuesto →</a>`;
}
function controles() {
  const v = pila.at(-1), listo = !anim && !cola.length;
  $('#completo').classList.toggle('on', !v && actual === E.length - 1 && listo);
  if (!v) { chips.classList.remove('on'); chips.innerHTML = ''; chips.dataset.clave = ''; $('#sinDatos').classList.remove('on'); return; }
  pintarChips(v);
  chips.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === modoVista));
  chips.classList.add('on');
  const info = vistaActual?.info;
  $('#sinDatos').textContent = info?.vacio || '';
  $('#sinDatos').classList.toggle('on', !!info?.vacio && listo);
}
chips.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.a === 'volver') return volver();
  if (b.dataset.v && b.dataset.v !== modoVista) { modoVista = b.dataset.v; mostrar(pila.at(-1), false); }
});
function mostrar(v, conCubo = true) {
  vistaActual = construirVista(v); pintarDeco();
  const [c, a] = vistaActual.estados;
  $('#rVista').dataset.t = vistaActual.info.titulo;
  mostrarRotulo(6, true);
  anim = null; cola = [];
  if (vista) vista = {...vista, g: {...vista.g, vista: 0}};
  if (conCubo) cola.push([c, 900], [a, 1400]); else cola.push([a, 1200]);
  controles(); siguiente();
}
function abrir(a) { modoVista = 'partidas'; pila.push(a); mostrar(a); }
function volver() {
  pila.pop(); anim = null; cola = [];
  if (pila.length) return mostrar(pila.at(-1));
  vistaActual = null; anim = null; cola = []; controles();
  cola.push([E[E.length - 1], 1300]);
  siguiente();
}

// titular: se escribe letra por letra al abrir la página
const letras = (() => { const h = $('#titulo'); h.innerHTML = h.textContent.split(' ').map(w => `<span class="pal">${[...w].map(c => `<span>${esc(c)}</span>`).join('')}</span>`).join(' ') + '<span class="cursor" id="cursor"></span>'; return [...h.querySelectorAll('.pal > span')].map(s => ({s, d: Math.random() * .45})); })();
let baseLetras = [];
function medirLetras() {
  const guardado = letras.map(l => l.s.style.transform);
  letras.forEach(l => l.s.style.transform = '');
  const e = $('#escena').getBoundingClientRect();
  baseLetras = letras.map(l => { const b = l.s.getBoundingClientRect(); return {x: b.left + b.width / 2 - e.left, y: b.top + b.height / 2 - e.top}; });
  letras.forEach((l, i) => l.s.style.transform = guardado[i]);
}
// el titular se escribe cuando se ve
function alVerse(f) { new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); f(); } }, {threshold: .5}).observe($('#titulo')); }
const entrada = {punto: 0, resto: 0, escrito: false};
function animarEntrada() {
  const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches, cursor = $('#cursor'), ms = reducir ? 0 : 42;
  letras.forEach((l, i) => setTimeout(() => { l.s.style.transition = 'opacity .18s ease'; l.s.style.opacity = 1; l.s.after(cursor); }, reducir ? 0 : 250 + i * ms));
  setTimeout(() => {
    letras.forEach(l => l.s.style.transition = '');
    entrada.escrito = true;
    const t0 = performance.now();
    (function crece(ahora) { const t = clamp((ahora - t0) / 700); entrada.punto = rebote(t); entrada.resto = suave(clamp((t - .4) / .6)); if (t < 1) requestAnimationFrame(crece); else entrada.listo = true; })(t0);
    document.body.classList.add('listo');
  }, (reducir ? 0 : 250 + letras.length * ms) + 200);
}

// globo y toques
const globo = $('#globo');
function verGlobo(cx, cy, html) {
  globo.innerHTML = html; globo.classList.add('visible');
  const w = globo.offsetWidth, h = globo.offsetHeight;
  let x = cx + 16; if (x + w > innerWidth - 8) x = cx - 16 - w;
  let y = cy - h - 14; if (y < 8) y = cy + 18;
  globo.style.transform = `translate(${Math.max(8, x)}px,${Math.min(innerHeight - h - 8, y)}px)`;
}
function ocultar() { globo.classList.remove('visible'); }
function metasActivas() { if (anim || cola.length) return []; return pila.length ? vistaActual.estados.at(-1).metas : E[actual].metas || []; }
function metaEn(e) { const b = svg.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; return metasActivas().find(m => Math.hypot(m.x - x, m.y - y) < m.r); }
svg.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const m = metaEn(e); svg.style.cursor = m?.abre ? 'pointer' : ''; m ? verGlobo(e.clientX, e.clientY, m.html) : ocultar(); });
svg.addEventListener('pointerleave', ocultar);
svg.addEventListener('click', e => {
  const m = metaEn(e); if (!m) return ocultar();
  if (m.abre) { ocultar(); return abrir(m.abre); }
  verGlobo(e.clientX, e.clientY, m.html);
});

// enlace a la página completa: la escena se desplaza a la izquierda
document.addEventListener('click', e => {
  const a = e.target.closest('[data-sale]'); if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { location.href = a.href; return; }
  $('#escena').classList.add('sale');
  setTimeout(() => { location.href = a.href; }, 650);
});
// al volver con el botón Atrás, la escena vuelve a su lugar
addEventListener('pageshow', () => $('#escena').classList.remove('sale'));

// En computadora, cada tramo de scroll es una figura. En pantallas táctiles no hay tramo: cada deslizamiento pasa una sola figura,
// sin importar la fuerza, y después de la última la página sigue. El reparto en órganos es la última
const cont = $('#recorrido');
const tactil = matchMedia('(pointer: coarse)').matches;
const paso = () => innerHeight * .38, pausa = () => innerHeight * .2; // pausa: la última figura, que se toca, no se va enseguida
function alto() { if (!tactil) cont.style.height = `${(E.length - 1) * paso() + pausa() + $('#escena').offsetHeight}px`; }
const arriba = parseFloat(getComputedStyle($('#escena')).top) || 0; // lo que queda fijo encima de la escena
const enCurso = () => tactil ? clamp(history.state?.paso || 0, 0, E.length - 1) : clamp(Math.floor((arriba - cont.getBoundingClientRect().top) / paso() + .8), 0, E.length - 1);
function leerScroll() { if (tactil) return; objetivo = enCurso(); siguiente(); }
addEventListener('scroll', () => { leerScroll(); ocultar(); }, {passive: true});
if (tactil) {
  const ultima = () => E.length - 1;
  const mover = d => {
    if (pila.length) return volver(); // dentro de un rubro, retroceder lo cierra
    objetivo = clamp(objetivo + d, 0, ultima());
    history.replaceState({...history.state, paso: objetivo}, ''); // al recargar o volver con Atrás, sigue donde estaba
    ocultar(); siguiente();
  };
  const queda = d => scrollY < 3 && (d > 0 ? !pila.length && objetivo < ultima() : pila.length > 0 || objetivo > 0);
  let toque = null; // dir: sentido del gesto, si lo atiende el recorrido; 0 si lo atiende la página
  cont.addEventListener('touchstart', e => { toque = e.touches.length === 1 ? {y: e.touches[0].clientY, dir: null, hecho: false} : null; }, {passive: true});
  cont.addEventListener('touchmove', e => {
    if (!toque || e.touches.length > 1) return;
    const dy = toque.y - e.touches[0].clientY;
    if (toque.dir === null && dy) toque.dir = queda(Math.sign(dy)) ? Math.sign(dy) : 0;
    if (!toque.dir || !e.cancelable) return;
    e.preventDefault();
    if (!toque.hecho && dy * toque.dir > 20) { toque.hecho = true; mover(toque.dir); }
  }, {passive: false});
  addEventListener('keydown', e => {
    const d = {ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1}[e.key];
    if (d && queda(d)) { e.preventDefault(); mover(d); }
  });
}
const marcas = (() => { const p = $('.progreso'); p.innerHTML = Array.from({length: 6}, () => '<i></i>').join(''); return [...p.querySelectorAll('i')]; })();

// textos fijos con cifras
$('#mTotal').textContent = `${bsTxt(T)} (${usd(T)})`;
$('#mOrg').textContent = D.n_organos;
$('#mTasa').textContent = num(TASA, 4);

construir(); montar(); alto();
vista = foto(E[0]);
medirLetras();
pedido = requestAnimationFrame(cuadro);
new IntersectionObserver(es => { enVista = es.at(-1).isIntersecting; if (enVista && !pedido) pedido = requestAnimationFrame(cuadro); }).observe(cont);
// al recargar o volver con Atrás, la página abre en la figura donde estaba
if (enCurso() > 0) {
  actual = objetivo = enCurso(); vista = foto(E[actual]); enFinal = E[actual].final ? E[actual] : null;
  Object.assign(entrada, {punto: 1, resto: 1, escrito: true, listo: true});
  mostrarRotulo(E[actual].cap); controles();
}
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { construir(); pintarDeco(); medirLetras(); if (!anim) vista = foto(pila.length ? vistaActual.estados.at(-1) : E[actual]); if (!entrada.escrito) alVerse(animarEntrada); });
const ro = new ResizeObserver(() => {
  construir(); pintarDeco(); alto(); medirLetras();
  anim = null; cola = [];
  vista = foto(pila.length ? vistaActual.estados.at(-1) : E[actual]); enFinal = pila.length ? vistaActual.estados.at(-1) : E[actual].final ? E[actual] : null;
  // el cambio de tamaño corta la animación: se retoma desde la figura actual
  if (!pila.length) mostrarRotulo(E[actual].cap);
  controles(); siguiente();
});
ro.observe(svg);
})();
