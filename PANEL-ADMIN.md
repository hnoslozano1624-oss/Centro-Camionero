# Panel de inventario (/admin)

Permite al equipo de Centro Camionero cargar camiones (datos, ficha técnica y fotos) y publicarlos en la página web sin tocar código.

- **Panel:** `https://www.centrocamionero.com.co/admin/` (protegido con contraseña). En pruebas: `https://preview-sitio-web.centro-camionero.pages.dev/admin/` o `https://panel-admin.centro-camionero.pages.dev/admin/` (misma base de datos).
- **Web pública:** en "Camiones disponibles" aparecen primero los camiones **usados** publicados desde el panel; después quedan las fichas marcadas "Ficha de ejemplo" (se retiran del `index.html` antes del lanzamiento). Los camiones **nuevos** se muestran en el showroom FAW (`/faw/`).
- Un camión aparece en la web si está marcado **"En la web"** y su estado **no** es "Vendido". "Reservado" se muestra con una etiqueta.
- La API pública responde sin caché: lo que se guarda en el panel se ve al recargar la página.
- El botón "Habla con un asesor" de cada camión abre WhatsApp (57 324 579 2435) con el camión ya mencionado.

## Cómo funciona

| Pieza | Dónde |
|---|---|
| Panel (HTML) | `admin/index.html` |
| API (Cloudflare Pages Functions) | `functions/api/...` |
| Lógica compartida | `lib/` |
| Script que pinta los camiones en la web | `js/inventario.js` |
| Base de datos | D1 `centro-camionero-db` (tablas `vehiculos` y `vehiculo_fotos`) |
| Fotos | KV `centro-camionero-fotos` (las fotos se reducen a 1600 px en el navegador antes de subir) |

## Configuración en Cloudflare

- `wrangler.toml` enlaza la base D1 (`DB`) y el almacenamiento de fotos KV (`FOTOS`) para producción y vista previa. Al existir este archivo, esos enlaces se administran desde aquí y no desde el panel.
- **Contraseña del panel (desde noviembre de 2026):** se toma del secreto `ADMIN_PASSWORD` creado en Cloudflare (Workers & Pages → centro-camionero → Settings → Variables and Secrets, entorno Production). Ese secreto tiene prioridad sobre la contraseña anterior guardada en D1.
- Para cambiarla: editar el valor del secreto `ADMIN_PASSWORD` en Cloudflare y hacer una nueva implementación (Deployments → ⋯ → Retry deployment). Un secreto nuevo o editado no se aplica hasta la siguiente implementación.
- Última implementación forzada para aplicar el secreto: 18 de noviembre de 2026.
- Respaldo: la contraseña anterior sigue como hash (SHA-256 con sal) en la tabla `config` de D1, junto con la llave que firma las sesiones (migración `migrations/0003_config.sql`). Solo vuelve a usarse si se elimina el secreto `ADMIN_PASSWORD`. Ninguna contraseña se guarda en el repositorio.
- Producción y vista previa comparten la misma base de datos: lo que se cargue en la vista previa también aparece en la web real.

## Pendientes

- Retirar las fichas de ejemplo del `index.html` antes del lanzamiento.
- Fotos: cuando se active R2 en la cuenta de Cloudflare, se puede migrar el almacenamiento de KV a R2 (más capacidad gratuita: 10 GB vs 1 GB).
- Velocidad: las fotos se entregan reducidas con Cloudflare Images → Transformations (/cdn-cgi/image/). Debe estar activado para la zona centrocamionero.com.co; si se desactiva, las fotos se cargan en tamaño original (más lento, pero no se rompen).
