# ecliptica-web

Sitio de Eclíptica. HTML, CSS y JavaScript puros, sin compilación: Cloudflare Pages publica la raíz tal cual en cada push a `main`.

- `index.html`: Inicio. `nosotros.html`: Nosotros. `presupuesto-2027.html`: Presupuesto 2027 (con `css/presupuesto.css` y `js/presupuesto.js`). `datos.html`: índice de estudios; `venezuela.html`, `argentina.html`, `espana.html` y `global.html`: la lista de cada país y la de estudios globales. `pib-venezuela.html`: estudio del PIB. `como-trabajamos.html`: página en preparación. `404.html`: error.
- `recorrido-presupuesto-2027.html`: recorrido animado del Presupuesto 2027 de Venezuela (con `css/recorrido.css` y `js/recorrido.js`), que termina en un enlace a `presupuesto-2027.html`.
- `argentina/presupuesto-2027/index.html`: Presupuesto 2027 de Argentina (con `css/presupuesto-argentina.css`, `js/presupuesto-argentina.js` y `js/bandas.js`).
- `css/estilos.css`: sistema de diseño (variables en `:root`) y estilos.
- `js/sitio.js`: menú y línea guía. `js/inicio.js`: piezas del Inicio. `js/cubos.js`: cubos de la portada, que arman por turno las figuras de `js/figuras.js` y llevan a la página de cada país (Argentina, España y el globo salen de Natural Earth con `scripts/generar-figuras.mjs`). `js/grafico-linea.js`: gráfico de línea y su ficha, común al Inicio y a `js/estudio.js` (página de un estudio). `js/transicion.js`: efecto de sobreescritura de los textos que cambian. `js/mapa.js`: mapa de Venezuela, común al Inicio y a los presupuestos. `js/piezas-presupuesto.js`: barra apilada, mosaico, ficha e interruptor de moneda, comunes a los presupuestos de Venezuela y Argentina.
- `data/`: un JSON por pieza, con `titulo`, `unidad`, `fuente`, `url_fuente`, `fecha_consulta`, `serie` (`anio`, `valor`) y `conclusion`.

La cabecera y el pie se repiten en cada HTML: un cambio en el menú va en todos.

## Publicar un estudio
Crea su página, cambia su fila en la lista del país (de `pendiente` a enlace) y revisa el recuento en `datos.html`. Al publicar el primero de un país, quita el `noindex` de su página.

## Cambiar los datos
Edita el JSON. El gráfico, los rótulos y el porcentaje sobre el máximo se recalculan; el texto de `conclusion` se revisa a mano.

## Presupuesto 2027
`data/presupuesto-2027/` guarda los datos de la ley en bolívares enteros; la página calcula todas las cifras desde ahí. La tasa está solo en `tasa.json` y el situado de cada estado y municipio, en `situado-2027.json`. Para activar el desglose de un órgano, agrega `organos/<codigo>.json` con el formato de `093.json`. `mapa-venezuela.geojson` sale de Natural Earth (dominio público), simplificado.

`municipios-venezuela.geojson` sale de [geoBoundaries](https://www.geoboundaries.org/) VEN ADM2 (Efraín Porto Tapiquén, 2015), con licencia [ODbL](https://opendatacommons.org/licenses/odbl/1-0/), que también cubre este archivo. Se simplificó al 2,5 % con mapshaper y `scripts/unir-municipios.mjs` lo cruzó por nombre con la ley; ahí está la lista de equivalencias. geoBoundaries no trae el estado de cada municipio: se tomó de la misma capa de Porto Tapiquén.

`organos/<código>.json` tiene el desglose de cada órgano; la página lo carga al hacer clic y muestra "Desglose en revisión" si no suma el total. La vicepresidencia se toma de `organos.csv`. Los nombres en mayúsculas pasan a tipo oración en `js/nombres.js`; las siglas nuevas se añaden ahí.

Después de tocar los datos: `node scripts/verificar-presupuesto.mjs`, y luego `node scripts/generar-recorrido.mjs` para rehacer `recorrido-2027.json`, el archivo que lee el recorrido animado (cada punto es 1 % de lo que se muestra).

## Presupuesto 2027 de Argentina
`data/argentina/presupuesto-2027/` guarda los datos del proyecto de ley en millones de pesos; su esquema está en el `README.md` de esa carpeta. La página calcula todo desde ahí, también los titulares.

Cuando se publique la ley: reemplaza los archivos de datos y en `estado.json` pon `"estado": "ley"`, el número en `ley` y la fecha en `publicacion`. La tasa está solo en `tasa.json`; los `total_usd_millones` de los datos no se usan.

`mapa-argentina.geojson` sale de la capa de provincias del [Instituto Geográfico Nacional](https://www.ign.gob.ar/), simplificada con `scripts/preparar-mapa-argentina.mjs`.

Después de tocar los datos: `node scripts/verificar-argentina.mjs`.

## Verlo en local
Necesita un servidor que abra las rutas sin `.html`, como Cloudflare Pages: `npx serve .`

## Al cambiar el CSS o el JS
Sube el número de `?v=` en todos los HTML que lo usan. El dominio hace que los navegadores guarden esos archivos 4 horas; sin el cambio, quien ya visitó el sitio vería la versión anterior.
