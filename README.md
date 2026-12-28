# ecliptica-web

Sitio de Eclíptica. HTML, CSS y JavaScript puros, sin compilación: Cloudflare Pages publica la raíz tal cual en cada push a `main`.

- `index.html`: Inicio. `nosotros.html`: Nosotros. `datos.html` y `como-trabajamos.html`: páginas en preparación. `404.html`: error.
- `css/estilos.css`: sistema de diseño (variables en `:root`) y estilos.
- `js/sitio.js`: menú y línea guía. `js/inicio.js`: piezas del Inicio. `js/cubos.js`: cubos de la portada, que arman por turno las figuras de `js/figuras.js`. `js/grafico-linea.js`: gráfico de línea.
- `data/`: un JSON por pieza, con `titulo`, `unidad`, `fuente`, `url_fuente`, `fecha_consulta`, `serie` (`anio`, `valor`) y `conclusion`.

La cabecera y el pie se repiten en cada HTML: un cambio en el menú va en los cinco archivos.

## Cambiar los datos
Edita el JSON. El gráfico, los rótulos y el porcentaje sobre el máximo se recalculan; el texto de `conclusion` se revisa a mano.

## Verlo en local
Necesita un servidor, porque el gráfico lee el JSON: `npx serve .`

## Al cambiar el CSS o el JS
Sube el número de `?v=` en los cinco HTML. El dominio hace que los navegadores guarden esos archivos 4 horas; sin el cambio, quien ya visitó el sitio vería la versión anterior.
