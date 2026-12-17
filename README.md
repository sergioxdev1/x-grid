# X Grid

[Versión en español](#versión-en-español)

<p align="center"><img src="docs/images/x-grid.png" alt="X Grid" width="264"></p>

X Grid is an open-source spreadsheet built with React.js as a PWA, with online and offline support. Its Spanish interface follows X Note's ribbon and local-first approach, with flag green and lime green branding.

Try the app: **[x-grid.pixcomp.com](https://x-grid.pixcomp.com/)**.

## Getting started

Use an up-to-date Node.js 22 LTS release (22.14 or later) and npm.

```sh
git clone https://github.com/sergioxdev1/x-grid.git
cd x-grid
npm ci
npm run dev
```

To test installation and offline behavior, build and preview production:

```sh
npm run build
npm run preview
```

Open the localhost URL printed by Vite. The development server does not register a service worker.

## Features

- Named workbooks, search, favorites, and a recoverable trash bin.
- Multiple sheets: add, rename, duplicate, and delete. Explicit sheet references update when renaming.
- Keyboard editing, range selection, address box, formula bar, and copying/pasting tabular values.
- Basic formulas, arithmetic, comparisons, ranges, absolute references, and references to other sheets in the same workbook. Circular references and invalid formulas display errors; formulas never use JavaScript `eval`.
- Bold, italic, underline, font size, text and fill colors, alignment, column widths, number, MXN currency, and percentage formats.
- Range sorting, text row filtering, cell search, selection statistics, zoom, and a bar chart preview of a two-column range.
- Up to 50 undo/redo steps per workbook during a session. Up to 20 manually saved versions per workbook in IndexedDB; restoring also saves the current version.
- Automatic local saving, pending/error indicators, and a warning before closing with unsaved changes. A second editor tab is blocked when Web Locks is available.
- XLSX, CSV, TSV, and `.xgrid` import. XLSX and CSV export; `.xgrid` copies of one workbook or the entire library, including trash.
- Blank, monthly budget, and project tracking templates. Printing or PDF through the browser.
- Installable PWA, complete offline app cache, and optional persistent storage request from Help. No account, remote API, CDN, external web fonts, or telemetry.

## Formulas

| English       | Spanish alias   |
| ------------- | --------------- |
| SUM, AVERAGE  | SUMA, PROMEDIO  |
| MIN, MAX, ABS | Same names      |
| COUNT, COUNTA | CONTAR, CONTARA |
| IF, ROUND     | SI, REDONDEAR   |
| AND, OR, NOT  | Y, O, NO        |
| CONCAT        | CONCATENAR      |

```text
=SUM(B3:B7)
=IF(C2>100,"High","Low")
=SI(C2>100;"Alto";"Bajo")
='Ventas'!$A$1*2
=ROUND(25%*200,2)
```

Use a decimal point; commas or semicolons separate arguments. Operators: `+ - * / ^ & = <> < > <= >=`, parentheses, and postfix `%`. Text constants use double quotes. Prefix a cell with an apostrophe to keep it as literal text. Ranges are rectangular A1 ranges within a single sheet. Whole-column references, named ranges, external workbooks, and most Excel functions are not supported.

## Installation and offline use

1. Open the app over **HTTPS** or localhost while online. Wait for **Disponible offline**.
2. In Chrome or Edge, use the installation option. On iPhone/iPad, open Safari → Share → Add to Home Screen. Other installation options depend on the browser.
3. Open, edit, import, export, and reload without an internet connection. All application chunks, including XLSX support and the supplied logo, are precached.
4. When an update is available, select **Guardar y actualizar**. X Grid saves before applying it; it does not force reloads during editing.

**Workbooks belong to this browser, profile, device, and web origin. There is no cloud synchronization or live collaboration.** Clearing site data, using private browsing, or losing the device can delete workbooks. Export `.xgrid` backups regularly and use Import on another device. Changing the domain or port changes the storage space. The browser decides whether to grant persistent storage.

Without Web Locks, simultaneous editor tabs cannot be protected: use one tab at a time. Manually saved versions are local and are not included in `.xgrid` exports. CSV contains only the active sheet's calculated values; it does not preserve formulas, styles, or other sheets. CSV export escapes formula-like text; CSV/TSV import treats leading `=` as literal text.

## Compatibility and scope

Version 1.0 is an independent implementation built with open-source libraries. It contains no code or assets extracted from Microsoft Excel or Google Sheets. The supplied X Grid logo is included as provided; local PNG installation icons are derived from it.

Limits: **100 workbooks** including trash, **20 sheets per workbook**, **2,000 rows × 52 columns per sheet**, and **100,000 populated or formatted cells per workbook**. Imports are limited to **10 MB**; decompressed XLSX content is limited to 40 MB. Maximum cell text length is 32,767 characters; formulas are limited to 4,096 characters and bounded nesting/dependency depth. Very large text backups can exceed the import limit; keep smaller workbook copies as well.

XLSX supports basic cell values, stored formulas, and supported formatting. Dates import as ISO text. Unsupported formulas show `#NAME?` or another error; cached Excel results are not used as a substitute. Macros, merged cells, Excel charts, images, tables, validations, conditional formatting, external links, named ranges, and full Excel layout/format fidelity are not preserved. Review imported/exported files. XLS, XLSM, ODS, and password-protected files must be converted to XLSX first. XLSX exports normalize supported Spanish function aliases and semicolon separators to English formula syntax. Unsupported functions retain their stored names.

Sorting moves the selected cell records and keeps formula references literally as written. Copy/paste copies values, not formatting or adjusted formulas. Adding rows/columns appends them; inserting in the middle, formula fill handles, and structural reference rewriting are not implemented. The chart is a temporary preview of up to 24 rows, not a saved/exported chart. Printing includes populated rows and the current row filter; the browser controls pagination. Worksheet headers stay visible when scrolling.

## Deployment

```sh
npm ci
npm run build
```

Publish the **contents** of `dist/` to a static HTTPS host. Relative paths support a domain root or subpath. On DreamHost, include the hidden `.htaccess` file in the subdomain's web directory. It sets the web manifest content type and revalidation for the HTML, service worker, and manifest. Do not rewrite these files to HTML or cache `sw.js` indefinitely. No Node.js server or database server is required on the host.

The previous React 15 RealWorld application is preserved in [`backup/before-x-grid`](https://github.com/sergioxdev1/x-grid/tree/backup/before-x-grid) and Git history. Its Redux, authentication, article API, and old components have been removed from the new app. External services and credentials are unaffected.

## Verification

```sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Local browser tests use installed Chrome; CI uses Chromium. Tests cover formula evaluation and errors, backup validation, storage/version retention, editing, formatting, undo/redo, offline reload and XLSX export, XLSX round trips, sheets, backups, trash, filtering/sorting, keyboard editing, cross-tab locking, print virtualization, and mobile layout. Set `BASE_URL` to test an existing deployment instead of the local preview server. Use a fresh browser profile when testing a PWA on a previously used localhost port.

```text
src/components/   Grid, dialogs, and virtualized rows
src/hooks/        Local persistence and PWA lifecycle
src/lib/          Models, formula parser, storage, and file formats
public/           Supplied logo, installation icons, and Apache configuration
scripts/          Local installation icon generation
tests/            Production-build browser tests
```

## License and paid services

X Grid's original source code is licensed under the [Mozilla Public License 2.0 (MPL-2.0)](LICENSE). The [official web app](https://x-grid.pixcomp.com/) is free to use, including for businesses. Distributing modified covered files requires making their source available under the MPL; unrelated files do not become MPL-covered merely by being distributed together. See [NOTICE.md](NOTICE.md). Third-party components retain their own licenses: React, ExcelJS, Papa Parse, idb, Lucide, Vite, and Workbox, among others.

Pixcomp offers optional paid **customization, implementation and rollout, training, and technical support**. [Contact Pixcomp](https://pixcomp.com/contacto/) or read [how to contribute](CONTRIBUTING.md).

## Pixcomp Open Suite

X Grid, [X Demo](https://github.com/sergioxdev1/x-demo) and [X Note](https://github.com/sergioxdev1/x-note) are part of **Pixcomp Open Suite**, a project to make free, open-source apps available to everyone.

<p align="center"><img src="docs/images/pixcomp-open-suite.png" alt="Pixcomp Open Suite" width="360"></p>

---

## Versión en español

[English version](#x-grid)

<p align="center"><img src="docs/images/x-grid.png" alt="X Grid" width="264"></p>

X Grid es una hoja de cálculo open source desarrollada con React.js como una PWA, con soporte online y offline. Sigue la línea de X Note: interfaz en español, cinta de herramientas y archivos privados en el navegador, con identidad verde bandera y verde limón.

Prueba la app: **[x-grid.pixcomp.com](https://x-grid.pixcomp.com/)**.

### Empezar

Usa Node.js 22 LTS actualizado (22.14 o superior) y npm.

```sh
git clone https://github.com/sergioxdev1/x-grid.git
cd x-grid
npm ci
npm run dev
```

Para probar instalación y uso offline, ejecuta `npm run build` y `npm run preview`. Abre la dirección localhost indicada por Vite. El servidor de desarrollo no registra el service worker.

### Funciones

- Libros con nombre, búsqueda, favoritos y papelera recuperable. Varias hojas con creación, renombrado, duplicación y eliminación.
- Edición con teclado, selección de rangos, barra de fórmulas, cuadro de dirección y copiar/pegar tablas de valores.
- Fórmulas básicas, operaciones, comparaciones, referencias absolutas, rangos y referencias a otras hojas del libro. Consulta la tabla de funciones y ejemplos de arriba. Usa punto decimal y comas o punto y coma entre argumentos.
- Negrita, cursiva, subrayado, tamaño de letra, colores, alineación, ancho de columnas y formatos numérico, moneda MXN y porcentaje.
- Ordenar rangos, filtrar filas por texto, buscar celdas, estadísticas de selección, zoom y vista de gráfico de barras.
- Hasta 50 pasos de deshacer/rehacer por libro durante la sesión y 20 versiones manuales por libro en IndexedDB. Al restaurar una versión también se conserva la anterior.
- Guardado automático, indicador de pendientes y errores, aviso antes de cerrar con cambios sin guardar y protección entre pestañas cuando hay Web Locks.
- Importación XLSX, CSV, TSV y `.xgrid`; exportación XLSX, CSV y copias `.xgrid` de un libro o de la biblioteca con su papelera.
- Plantillas de presupuesto y proyectos, impresión/PDF mediante el navegador, instalación como PWA y funcionamiento sin conexión.

### Instalación y uso offline

1. Abre la app con conexión por **HTTPS** o localhost y espera **Disponible offline**.
2. Instálala desde Chrome/Edge. En iPhone/iPad: Safari → Compartir → Añadir a pantalla de inicio. La disponibilidad depende del navegador.
3. Puedes abrir, editar, importar, exportar y recargar sin internet. Se precarga toda la aplicación, incluido el soporte XLSX y el logo.
4. Las actualizaciones se aplican al pulsar **Guardar y actualizar**, después de guardar los libros. No se fuerza una recarga mientras editas.

**Los libros pertenecen a este navegador, perfil, dispositivo y origen web. No hay sincronización entre equipos ni colaboración en vivo.** Borrar datos del sitio o usar navegación privada puede eliminarlos. Descarga copias `.xgrid` regularmente. Cambiar el dominio o puerto cambia el almacenamiento. Desde Ayuda puedes solicitar almacenamiento persistente; el navegador decide si lo concede. Sin Web Locks, trabaja en una sola pestaña.

Las versiones manuales no se incluyen en las copias `.xgrid`. CSV exporta los valores calculados de la hoja activa, sin fórmulas ni estilos, y protege textos que podrían interpretarse como fórmulas. La importación CSV/TSV trata el prefijo `=` como texto literal.

### Compatibilidad y alcance

Primera versión independiente basada en bibliotecas abiertas, sin código ni recursos extraídos de Excel o Google Sheets. Se incluye el logo proporcionado y se generan iconos PNG locales para la instalación.

Límites: **100 libros** incluida la papelera, **20 hojas por libro**, **2,000 filas × 52 columnas por hoja**, **100,000 celdas con contenido o formato por libro**, archivos de importación de **10 MB** y XLSX descomprimidos de 40 MB. Cada celda admite 32,767 caracteres; cada fórmula, 4,096 caracteres y una profundidad limitada. Una copia con mucho texto puede superar el límite de importación: conserva también libros individuales pequeños.

XLSX conserva valores, fórmulas almacenadas y formato básico compatible. Las fechas se importan como texto ISO. Las funciones no implementadas muestran errores. No se preservan macros, celdas combinadas, gráficos de Excel, imágenes, tablas, validaciones, formato condicional, enlaces externos, rangos con nombre ni toda la maquetación. Revisa los archivos. Convierte XLS, XLSM, ODS y archivos protegidos a XLSX primero. La exportación XLSX convierte los alias españoles compatibles y los separadores punto y coma a la sintaxis inglesa de Excel. Las funciones no implementadas conservan su nombre.

Ordenar mueve las celdas del rango y mantiene las referencias literalmente; copiar/pegar copia valores sin formatos ni ajuste de referencias. Las filas y columnas nuevas se agregan al final. Todavía no hay inserción intermedia, arrastre de autorrelleno ni reescritura estructural de referencias. El gráfico muestra hasta 24 filas y no se guarda ni exporta. La impresión incluye las filas con contenido y respeta el filtro actual; el navegador pagina. No hay cuenta, API remota, CDN, fuentes web externas ni telemetría.

### Publicación y verificación

Ejecuta `npm ci` y `npm run build`; publica el **contenido** de `dist/`. En DreamHost incluye `.htaccess` en la carpeta web del subdominio. No hace falta un servidor Node.js. Revalida `index.html`, `sw.js` y el manifiesto; no los sustituyas por HTML. La base relativa permite publicar desde raíz o subruta.

El código anterior se conserva en [`backup/before-x-grid`](https://github.com/sergioxdev1/x-grid/tree/backup/before-x-grid) y en Git. La aplicación nueva elimina React 15, Redux y la API de artículos. No modifica servicios ni credenciales externos.

```sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Las pruebas cubren cálculo y errores, archivos, almacenamiento, versiones, edición, formato, offline, XLSX, libros/hojas, copias, papelera, filtros, orden, teclado, bloqueo entre pestañas, impresión y móvil. En local usan Chrome instalado; CI usa Chromium. `BASE_URL` permite probar un despliegue existente. Para probar PWA en un puerto localhost usado anteriormente, utiliza un perfil limpio.

### Licencia y servicios de pago

El código fuente original de X Grid usa [MPL-2.0](LICENSE). La [app oficial](https://x-grid.pixcomp.com/) es gratuita, también en empresas. Al distribuir archivos cubiertos modificados debes publicar su fuente bajo MPL; los archivos independientes no quedan cubiertos solo por distribuirse juntos. Consulta [NOTICE.md](NOTICE.md). Las bibliotecas conservan sus licencias propias.

Pixcomp ofrece servicios opcionales de **adaptación, implementación y puesta en marcha, capacitación y soporte técnico**. [Contacta a Pixcomp](https://pixcomp.com/contacto/) o consulta la [guía para colaborar](CONTRIBUTING.md).

### Pixcomp Open Suite

X Grid, [X Demo](https://github.com/sergioxdev1/x-demo) y [X Note](https://github.com/sergioxdev1/x-note) forman parte de **Pixcomp Open Suite**, un proyecto para ofrecer aplicaciones gratuitas y de código abierto a todas las personas.

<p align="center"><img src="docs/images/pixcomp-open-suite.png" alt="Pixcomp Open Suite" width="360"></p>
