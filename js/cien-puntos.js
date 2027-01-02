// Cien puntos: reparte un total en `n` puntos enteros con el método del mayor resto. Común al recorrido y a su lámina en el Inicio.
const COLOR_FUENTES = {impuestos: '#2AEBCE', renta_petrolera: '#ff7a45', excedentes: '#ffb48a', deuda: '#ff5c8a', mineria: '#b8b5ff'};
function cienPuntos(items, total, n = 100) {
  const f = items.map(x => { const v = x.bs / total * n; return {...x, k: Math.floor(v), r: v - Math.floor(v)}; });
  const falta = n - f.reduce((s, x) => s + x.k, 0);
  [...f].sort((a, b) => b.r - a.r).slice(0, falta).forEach(x => x.k++);
  return f;
}
