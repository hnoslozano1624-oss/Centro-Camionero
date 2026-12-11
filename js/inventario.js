/* Inventario en vivo: muestra los camiones USADOS cargados desde el panel /admin.
   Si no hay camiones publicados o la API no responde, se muestra el aviso #sinCamiones.
   Los camiones nuevos se muestran en el showroom independiente /faw/ (FAW Centro Camionero). */
(function () {
  var WHATSAPP = "573157207016"; // Asesor Centro Camionero (camiones usados)
  var fmt = function (n) { return Number(n).toLocaleString("es-CO"); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var SVG = '<svg viewBox="0 0 200 120" fill="none"><path d="M10 95H160V55H120L100 35H55L40 55H30V95" stroke="#fff" stroke-width="3"/><circle cx="60" cy="98" r="13" stroke="var(--red)" stroke-width="3"/><circle cx="140" cy="98" r="13" stroke="var(--red)" stroke-width="3"/></svg>';
  var CACHE = {};
  // Fotos livianas: Cloudflare entrega cada foto al ancho en que se muestra y en formato moderno (WebP/AVIF)
  // con /cdn-cgi/image/. Si esa función no está activa, la foto se carga normal (onerror).
  function foto(src, w) {
    src = String(src || "");
    if (!/^\/(api\/fotos|assets)\//.test(src)) return 'src="' + esc(src) + '"';
    return 'src="/cdn-cgi/image/width=' + w + ',quality=75,fit=scale-down,format=auto' + esc(src) + '" onerror="this.onerror=null;this.src=\'' + esc(src) + '\'"';
  }

  var css = document.createElement("style");
  css.textContent =
    ".card-camion[data-id]{cursor:pointer}" +
    // Con foto, el fondo del recuadro es blanco: si la foto (casi siempre de fondo blanco) es más baja que el recuadro, no quedan franjas azules
    ".card-camion .thumb.con-foto{background:#fff;box-shadow:none}.cc-det .big.con-foto{background:#fff}" +
    ".ver-mas-camiones{display:flex;justify-content:center;margin-top:32px}.ver-mas-camiones[hidden]{display:none}" +
    ".sin-camiones{text-align:center;color:#fff;font-size:16px;padding:28px 16px;border:1px dashed rgba(255,255,255,.35);border-radius:16px;background:rgba(255,255,255,.06)}" +
    ".card-camion .estado-pill{position:absolute;top:10px;right:10px;background:var(--red);color:#fff;font-family:'IBM Plex Mono',monospace;font-size:9.5px;letter-spacing:.1em;text-transform:uppercase;padding:4px 8px;border-radius:99px}" +
    ".card-camion .nfotos{position:absolute;bottom:10px;right:10px;background:rgba(4,16,43,.65);color:#fff;font-family:'IBM Plex Mono',monospace;font-size:10px;padding:3px 7px;border-radius:99px}" +
    // Ventana de detalle: la foto se ajusta SIEMPRE dentro de su recuadro (nunca desborda), el fondo es claro y,
    // si la pantalla es baja, la ventana completa se desplaza en lugar de cortar fotos o botones.
    "dialog.cc-det{border:0;padding:0;width:min(980px,calc(100% - 24px));max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;border-radius:8px;background:var(--bg-elevated);color:var(--fg);box-shadow:var(--shadow)}" +
    "dialog.cc-det::backdrop{background:rgba(1,11,61,.7)}" +
    ".cc-det .wrap{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);align-items:start}" +
    ".cc-det .gal{background:#fff;display:flex;flex-direction:column;min-width:0;border-right:1px solid var(--border)}" +
    ".cc-det .big{position:relative;aspect-ratio:4/3;overflow:hidden;background:linear-gradient(155deg,var(--navy),var(--navy-deep))}" +
    ".cc-det .big img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}" +
    ".cc-det .big svg{position:absolute;left:50%;top:50%;width:60%;transform:translate(-50%,-50%)}" +
    ".cc-det .mins{display:flex;gap:8px;padding:10px 12px;overflow-x:auto;background:#F3F4F7;border-top:1px solid var(--border)}" +
    ".cc-det .mins button{flex:none;width:76px;aspect-ratio:4/3;padding:0;border:2px solid transparent;border-radius:6px;overflow:hidden;background:#fff;cursor:pointer;opacity:.75}" +
    ".cc-det .mins button[aria-current=true]{border-color:var(--red);opacity:1}.cc-det .mins img{width:100%;height:100%;object-fit:cover;display:block}" +
    ".cc-det .txt{padding:28px 28px 26px;display:flex;flex-direction:column;gap:14px;min-width:0}" +
    ".cc-det h3{font-size:30px;padding-right:34px}.cc-det .pr{font-family:'Big Shoulders Display',sans-serif;font-size:32px;color:var(--navy)}" +
    ".cc-det .desc{color:var(--fg-muted);font-size:14.5px;white-space:pre-line}" +
    ".cc-det .cerrar{position:sticky;top:10px;z-index:5;display:block;width:38px;height:38px;margin:10px 10px -48px auto;border:0;border-radius:50%;background:rgba(4,16,43,.78);color:#fff;font-size:22px;line-height:1;cursor:pointer}" +
    "@media (max-width:760px){.cc-det .wrap{grid-template-columns:1fr}.cc-det .gal{border-right:0}dialog.cc-det{width:100%;max-width:100%;height:100vh;height:100dvh;max-height:100vh;max-height:100dvh;margin:0;border-radius:0}.cc-det .txt{padding:20px 18px 28px}.cc-det h3{font-size:28px}.cc-det .mins button{width:68px}}";
  document.head.appendChild(css);

  function specs(v) {
    var f = v.ficha || {}, out = [];
    if (v.marca) out.push(["Marca", v.marca]);
    if (v.modelo_anio) out.push(["Modelo", v.modelo_anio]);
    if (v.tipo === "usado" && v.kilometraje != null) out.push(["Kilometraje", fmt(v.kilometraje) + " km"]);
    if (v.tipo === "nuevo") out.push(["Kilometraje", "0 km"]);
    [["motor", "Motor"], ["carroceria", "Carrocería"], ["capacidad", "Capacidad"], ["transmision", "Transmisión"], ["combustible", "Combustible"], ["configuracion", "Configuración"]]
      .forEach(function (k) { if (f[k[0]]) out.push([k[1], f[k[0]]]); });
    return out;
  }
  function precio(v) { return v.precio ? "$ " + fmt(v.precio) : "Precio a consultar"; }
  function linkCotizar(v) {
    if (!WHATSAPP) return "#financiamiento";
    // "usado" solo si el camión tiene kilometraje real (> 0); los 0 km no llevan la palabra.
    var usado = v.tipo === "usado" && Number(v.kilometraje) > 0;
    var msg = "Hola, me interesa el camión" + (usado ? " usado " : " ") + v.marca + " " + v.linea + (v.modelo_anio ? " " + v.modelo_anio : "") + (usado ? " (" + fmt(v.kilometraje) + " km)" : "") + " publicado en la página web.";
    return "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(msg);
  }

  // Dirección de la ficha de cada usado: /usados/<marca-linea-año-id> (igual que /lib/inventario.js)
  function slug(t) { return String(t || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }
  function urlFicha(v) { return "/usados/" + slug([v.marca, v.linea, v.modelo_anio].filter(Boolean).join(" ")) + "-" + v.id; }

  function tarjeta(v) {
    var nombre = v.marca + " " + v.linea;
    var sp = specs(v).slice(0, 5).map(function (s) { return "<span>" + esc(s[0]) + " <b>" + esc(s[1]) + "</b></span>"; }).join("");
    return '<article class="card-camion" data-id="' + v.id + '" tabindex="0" role="button" aria-label="Ver detalle de ' + esc(nombre) + '">' +
      '<div class="thumb' + (v.fotos[0] ? " con-foto" : "") + '">' + (v.fotos[0] ? '<img ' + foto(v.fotos[0], 480) + ' alt="' + esc(nombre + (v.modelo_anio ? " " + v.modelo_anio : "")) + '" loading="lazy" decoding="async">' : SVG) +
      (v.estado === "reservado" ? '<span class="estado-pill">Reservado</span>' : "") +
      (v.fotos.length > 1 ? '<span class="nfotos">' + v.fotos.length + " fotos</span>" : "") + "</div>" +
      '<div class="body"><div class="name-row"><h3>' + (v.tipo === "usado" ? '<a class="ficha-link" href="' + urlFicha(v) + '">' + esc(nombre + (v.modelo_anio ? " " + v.modelo_anio : "")) + "</a>" : esc(nombre)) + '</h3><span class="price' + (v.precio ? "" : " muted") + '">' + precio(v) + "</span></div>" +
      (sp ? '<div class="specs">' + sp + "</div>" : "") +
      '<a class="btn btn-primary" href="' + linkCotizar(v) + '"' + (WHATSAPP ? ' target="_blank" rel="noopener"' : "") + ' data-cotizar>Habla con un asesor →</a></div></article>';
  }

  var dlg;
  function detalle(v) {
    if (!dlg) {
      dlg = document.createElement("dialog"); dlg.className = "cc-det"; document.body.appendChild(dlg);
      dlg.addEventListener("click", function (e) { if (e.target === dlg || e.target.closest(".cerrar")) dlg.close(); });
    }
    var fotos = v.fotos;
    dlg.innerHTML = '<button class="cerrar" aria-label="Cerrar">×</button><div class="wrap"><div class="gal"><div class="big' + (fotos[0] ? " con-foto" : "") + '">' +
      (fotos[0] ? '<img src="' + esc(fotos[0]) + '" alt="">' : SVG) + "</div>" +
      (fotos.length > 1 ? '<div class="mins">' + fotos.map(function (f, i) { return '<button data-i="' + i + '" aria-current="' + (i === 0) + '"><img ' + foto(f, 160) + ' alt="Foto ' + (i + 1) + '" loading="lazy"></button>'; }).join("") + "</div>" : "") +
      '</div><div class="txt"><p class="eyebrow">' + (v.tipo === "nuevo" ? "Camión nuevo" : "Camión usado") + (v.estado === "reservado" ? " · Reservado" : "") + "</p>" +
      "<h3>" + esc(v.marca + " " + v.linea) + '</h3><span class="pr">' + precio(v) + "</span>" +
      '<div class="specs">' + specs(v).map(function (s) { return "<span>" + esc(s[0]) + " <b>" + esc(s[1]) + "</b></span>"; }).join("") + "</div>" +
      (v.descripcion ? '<p class="desc">' + esc(v.descripcion) + "</p>" : "") +
      '<a class="btn btn-primary" href="' + linkCotizar(v) + '" style="margin-top:auto;justify-content:center"' + (WHATSAPP ? ' target="_blank" rel="noopener"' : "") + ">Habla con un asesor →</a>" +
      (v.tipo === "usado" ? '<a class="btn btn-ghost on-light" href="' + urlFicha(v) + '" style="justify-content:center">Ver ficha completa</a>' : "") + "</div></div>";
    dlg.querySelectorAll(".mins button").forEach(function (b) {
      b.addEventListener("click", function () {
        dlg.querySelector(".big img").src = fotos[+b.dataset.i];
        dlg.querySelectorAll(".mins button").forEach(function (x) { x.setAttribute("aria-current", x === b); });
      });
    });
    dlg.querySelector(".btn").addEventListener("click", function () { if (!WHATSAPP) dlg.close(); });
    dlg.showModal();
  }

  function activar(grid) {
    grid.addEventListener("click", function (e) {
      if (e.target.closest("[data-cotizar], .ficha-link")) return;
      var c = e.target.closest(".card-camion[data-id]"); if (c) detalle(CACHE[c.dataset.id]);
    });
    grid.addEventListener("keydown", function (e) {
      var c = e.target.closest(".card-camion[data-id]");
      if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); detalle(CACHE[c.dataset.id]); }
    });
  }

  fetch("/api/vehiculos?tipo=usado").then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
    var lista = d.vehiculos || [];
    lista.forEach(function (v) { CACHE[v.id] = v; });
    var usados = lista.filter(function (v) { return v.tipo === "usado"; });
    var grid = document.querySelector("#camiones .grid-camiones");
    if (grid && usados.length) {
      // En el inicio la cuadrícula trae data-max="8": se muestran solo esos y el botón lleva a /camiones/ con todos
      var max = parseInt(grid.getAttribute("data-max"), 10) || 0;
      var visibles = max ? usados.slice(0, max) : usados;
      grid.innerHTML = visibles.map(tarjeta).join(""); grid.classList.add("in"); activar(grid);
      var vm = document.getElementById("verMasCamiones");
      if (vm) { vm.hidden = false; var a = vm.querySelector("a"); if (a) a.textContent = "Ver todos los camiones (" + usados.length + ") →"; }
      var tot = document.getElementById("totalCamiones");
      if (tot) tot.textContent = usados.length === 1 ? "Hoy tenemos 1 camión disponible." : "Hoy tenemos " + usados.length + " camiones disponibles.";
    }
    else sinCamiones();
  }).catch(sinCamiones);

  function sinCamiones() { var p = document.getElementById("sinCamiones"); if (p) p.hidden = false; }
})();
