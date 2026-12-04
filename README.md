# Valentina Mesa · Portafolio

El sitio está en español y consta de la portada (`index.html`) y un caso independiente (`project.html`). Todos los enlaces internos son relativos para que funcionen desde la raíz o desde el subdirectorio de GitHub Pages.

1. Extrae el ZIP y coloca su contenido en la carpeta que sirve GitHub Pages en tu repositorio.
2. Comprueba que `index.html` quede directamente en esa carpeta, junto a `project.html`, `styles.css`, `dual.css`, `app.js`, `editorial.js`, `dual.js`, `.nojekyll` y `assets/`.
3. Puedes previsualizarlo con un servidor estático local. Desde la carpeta extraída, ejecuta `python3 -m http.server 8000` y visita `http://localhost:8000/`.

GSAP, ScrollTrigger y Lenis usan jsDelivr. Las tipografías cargan desde Google Fonts. Los logos de tecnologías se incluyen como SVG de Simple Icons en `assets/icons/`. Ante un fallo de red, se conservan la navegación, el contenido, los nombres del stack, el grafo y sus controles. Lenis suaviza la rueda del ratón en escritorio. El desplazamiento táctil y el modo de movimiento reducido usan el comportamiento nativo. El botón de pausa detiene las filas de herramientas. El botón de copiar usa el portapapeles del navegador y tiene un segundo método para navegadores compatibles.

La portada permite sumar casos en la sección `#proyectos`. Los nodos y las conexiones están en `app.js` y proceden del ZIP V3. Los recorridos se simulan en el navegador. Las tarjetas de evidencia contienen extractos anonimizados. Conserva ese formato cuando incorpores nuevas evidencias.
