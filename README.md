# Portafolio — Valentina Mesa

Portafolio estático preparado para GitHub Pages.

## Estructura

- `index.html`: portada y catálogo de proyectos.
- `project.html`: caso de estudio del sistema comercial en WhatsApp.
- `styles.css`: estilos responsive, animaciones discretas y sistema visual.
- `app.js`: navegación, copia de correo y diagrama interactivo de 30 nodos.

## Publicación en GitHub Pages

1. Sube estos cuatro archivos a la raíz del repositorio.
2. En GitHub, abre **Settings → Pages**.
3. En **Build and deployment**, selecciona **Deploy from a branch**.
4. Selecciona la rama `main` y la carpeta `/ (root)`, y guarda.
5. Espera a que GitHub Pages publique el sitio. La portada se sirve desde `index.html` y el caso desde `project.html`.

No configures un dominio personalizado si todavía no has comprado uno.

## Actualizar evidencia del caso

La sección `04 / Evidencia de operación` en `project.html` contiene cuatro tarjetas editoriales preparadas para añadir extractos de WhatsApp y Telegram. Sustituye los textos descriptivos por mensajes reales anonimizados y agrega las imágenes optimizadas cuando tengas las capturas. No publiques nombres, teléfonos, tokens, datos personales ni información comercial confidencial de clientes.

## Seguridad

No incluyas en este repositorio el export JSON del workflow de n8n. El archivo de exportación compartido durante el trabajo contenía credenciales embebidas en nodos HTTP Request. Revoca y regenera las credenciales expuestas antes de volver a usar ese workflow. Mantén secretos en credenciales/variables seguras de n8n, nunca en archivos públicos.
