# JESM Accesorios — Guía rápida

## Archivos
- `index.html` — la tienda que ven tus clientes
- `admin.html` — tu panel para crear, editar y borrar productos
- `products.json` — el catálogo (lo actualiza el admin)
- `config.js` — tu WhatsApp, nombre, texto de envíos e Instagram
- `style.css`, `app.js`, `admin.js` — diseño y lógica

## 1. Subir a GitHub Pages (una sola vez)
1. Crea cuenta en github.com → **New repository** → nombre `jesm-tienda` → **Public** → Create.
2. **Add file → Upload files** → arrastra TODOS los archivos de esta carpeta (no el .zip) → **Commit changes**.
3. **Settings → Pages** → Source: *Deploy from a branch* → Branch: `main` / `/ (root)` → Save.
4. En 1–2 minutos tu tienda queda en `https://TU-USUARIO.github.io/jesm-tienda/`
   y tu admin en `https://TU-USUARIO.github.io/jesm-tienda/admin.html`

## 2. Conectar el admin con GitHub (una sola vez)
En el admin pulsa **Conexión GitHub** y sigue los pasos que ahí aparecen (token con permiso *Contents: Read and write* solo para tu repositorio).
Con eso, el botón **Publicar en la tienda** actualiza el catálogo en vivo.

## 3. Uso diario
- **+ Nuevo producto** → llenas nombre, precio, stock, foto → Guardar.
- Cambiar stock: edita el número directamente en la lista.
- **Ocultar** quita un producto de la tienda sin borrarlo.
- Cuando termines, **Publicar en la tienda**. Se ve en 1–2 minutos.
- Sin conexión a GitHub: **Descargar products.json** y súbelo al repositorio reemplazando el anterior.

## Notas
- Los costos y ganancias NO van en la página: siguen privados en tu Excel.
- Cualquiera podría abrir `admin.html`, pero sin tu token no puede cambiar nada.
- No compartas tu token. Si lo pierdes, bórralo en GitHub y crea otro.
- Las fotos se reducen solas (~800 px). Con unas 100 fotos el catálogo ronda 5 MB; si pesa más, usa menos fotos.
