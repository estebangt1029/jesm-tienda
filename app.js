(() => {
const $ = id => document.getElementById(id);
const fmt = n => "$" + Math.round(n).toLocaleString("es-CO");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const store = {
  get(k, d){ try{ const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); }catch(e){ return d; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
};

let products = [];
let cat = "";
let cart = store.get("jesm_cart", {});
const num = n => n.toLocaleString("es-CO");
const size = p => [p.medida, p.mm && num(p.mm) + " mm", p.peso && num(p.peso) + " g"].filter(Boolean).join(" · ");
const offer = p => p.antes > p.precio;
const price = p => (offer(p) ? `<s class="antes">${fmt(p.antes)}</s> ` : "") + fmt(p.precio);
document.addEventListener("click", e => {
  const id = e.target.dataset.share; if(!id) return;
  const url = location.origin + location.pathname + "#" + id;
  if(navigator.share) navigator.share({title: find(id).nombre, url}).catch(() => {});
  else navigator.clipboard.writeText(url).then(() => e.target.textContent = "Enlace copiado");
});
const PAGE = 24; let shown = PAGE;
const find = id => products.find(p => p.id === id);

const PLACEHOLDER = '<div class="noimg"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="12" cy="14" r="7"/><path d="M12 7V3M9.5 3h5"/></svg></div>';

/* ---------- Carga ---------- */
async function load(){
  try{
    const res = await fetch("products.json?v=" + Date.now(), {cache: "no-store"});
    if(!res.ok) throw new Error(res.status);
    const data = await res.json();
    const list = Array.isArray(data) ? data : (data.products || []);
    products = list.filter(p => p && p.nombre && p.visible !== false && Number(p.precio ?? p.detal) > 0).map(p => ({
      id: String(p.id), nombre: String(p.nombre), categoria: p.categoria || "Otros", material: p.material || "",
      medida: p.medida || "", mm: Number(p.mm) || 0, peso: Number(p.peso) || 0, precio: Number(p.precio ?? p.detal) || 0,
      stock: Number(p.stock) || 0, antes: Number(p.antes) || 0, foto: p.foto || "", desc: p.desc || ""
    }));
    buildFilters(); render(); renderCart();
    if(find(location.hash.slice(1))) viewProduct(location.hash.slice(1));
  }catch(e){
    $("grid").innerHTML = '<div class="state">No pudimos cargar el catálogo. Escríbenos por WhatsApp y te ayudamos.</div>';
  }
}

function buildFilters(){
  const cats = [...new Set(products.map(p => p.categoria))].sort();
  $("chips").innerHTML = '<button class="chip on" data-c="">Todo</button>' +
    (products.some(offer) ? '<button class="chip" data-c="*">Ofertas</button>' : "") +
    cats.map(c => `<button class="chip" data-c="${esc(c)}">${esc(c)}</button>`).join("");
  const mats = [...new Set(products.map(p => p.material).filter(Boolean))].sort();
  $("mat").innerHTML = '<option value="">Todos los materiales</option>' + mats.map(m => `<option>${esc(m)}</option>`).join("");
}

/* ---------- Catálogo ---------- */
function photo(p){ return p.foto ? `<img src="${esc(p.foto)}" alt="${esc(p.nombre)}" loading="lazy" onerror="this.remove()">` : ""; }

function render(){
  $("more").hidden = true;
  const q = norm($("q").value), m = $("mat").value, s = $("sort").value;
  const list = products.filter(p =>
    (!cat || (cat === "*" ? offer(p) : p.categoria === cat)) && (!m || p.material === m) &&
    (!q || norm([p.nombre, p.categoria, p.material, p.desc].join(" ")).includes(q)));
  list.sort((a, b) => (a.stock <= 0) - (b.stock <= 0) || (s ? (s === "asc" ? 1 : -1) * (a.precio - b.precio) : offer(b) - offer(a)));
  $("count").textContent = list.length + (list.length === 1 ? " producto" : " productos");
  if(!products.length){ $("grid").innerHTML = '<div class="empty">Pronto tendremos productos nuevos.</div>'; return; }
  if(!list.length){ $("grid").innerHTML = '<div class="empty">No encontramos productos con esos filtros.</div>'; return; }
  $("more").hidden = list.length <= shown;
  $("grid").innerHTML = list.slice(0, shown).map(p => {
    const out = p.stock <= 0, low = !out && p.stock <= CONFIG.STOCK_BAJO;
    return `<article class="card">
      <button class="ph" data-view="${esc(p.id)}" aria-label="Ver ${esc(p.nombre)}">
        ${photo(p)}${PLACEHOLDER}
        <span class="badge${offer(p) ? " low of" : ""}">${offer(p) ? "Oferta" : esc(p.material || p.categoria)}</span>
        ${out ? '<span class="badge out">Agotado</span>' : low ? '<span class="badge low">Últimas unidades</span>' : ""}
      </button>
      <div class="info">
        <h3>${esc(p.nombre)}</h3>
        <div class="meta">${[size(p), p.categoria].filter(Boolean).map(esc).join(" · ")}</div>
        ${p.desc ? `<div class="meta">${esc(p.desc)}</div>` : ""}
        <div class="price">${price(p)}</div>
        <div class="btns">
          <button class="add" data-add="${esc(p.id)}" ${out ? "disabled" : ""}>Agregar</button>
          <button class="ghost" data-ask="${esc(p.id)}">Preguntar</button>
        </div>
      </div></article>`;
  }).join("");
}

function viewProduct(id){
  const p = find(id); if(!p) return;
  const out = p.stock <= 0;
  $("pdBody").innerHTML = `
    <h2>${esc(p.nombre)} <button class="x" data-close aria-label="Cerrar">×</button></h2>
    <div class="pd-img" style="position:relative">${photo(p).replace("<img", '<img style="position:relative;z-index:1"')}${PLACEHOLDER}</div>
    <div class="meta">${[p.material, size(p), p.categoria].filter(Boolean).map(esc).join(" · ")}</div>
    ${p.desc ? `<p style="margin-top:8px;font-size:14px">${esc(p.desc)}</p>` : ""}
    <div class="price" style="margin:10px 0">${price(p)}</div>
    <button class="btn" data-share="${esc(p.id)}" style="margin-bottom:8px">Compartir</button>
    <div class="btns">
      <button class="add" data-add="${esc(p.id)}" data-close ${out ? "disabled" : ""}>${out ? "Agotado" : "Agregar al pedido"}</button>
      <button class="ghost" data-ask="${esc(p.id)}">Preguntar</button>
    </div>`;
  $("pd").showModal();
}

/* ---------- Carrito ---------- */
let toastT;
function toast(msg){ const t = $("toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 1800); }
const saveCart = () => store.set("jesm_cart", cart);
const cartCount = () => Object.keys(cart).filter(find).reduce((a, id) => a + cart[id], 0);

function renderCart(){
  const ids = Object.keys(cart).filter(find);
  $("cartN").textContent = cartCount();
  if(!ids.length){
    $("items").innerHTML = '<div class="cart-empty">Aún no has agregado productos.</div>';
    $("total").textContent = "$0"; $("send").disabled = true; return;
  }
  let total = 0;
  $("items").innerHTML = ids.map(id => {
    const p = find(id), q = cart[id]; total += p.precio * q;
    return `<div class="row">${p.foto ? `<img src="${esc(p.foto)}" alt="" onerror="this.outerHTML='<div class=th></div>'">` : '<div class="th"></div>'}
      <div class="t"><b>${esc(p.nombre)}</b>${fmt(p.precio)} c/u</div>
      <div class="qty"><button data-dec="${esc(id)}" aria-label="Quitar uno">−</button><span>${q}</span><button data-inc="${esc(id)}" aria-label="Agregar uno">+</button></div></div>`;
  }).join("");
  $("total").textContent = fmt(total);
  $("send").disabled = false;
}
function addToCart(id){
  const p = find(id); if(!p || p.stock <= 0) return;
  const cur = cart[id] || 0; if(cur >= p.stock) return;
  cart[id] = cur + 1; saveCart(); renderCart(); toast(p.nombre + " agregado al pedido");
}
function setQty(id, d){
  const p = find(id); cart[id] = (cart[id] || 0) + d;
  if(cart[id] <= 0) delete cart[id]; else if(p && cart[id] > p.stock) cart[id] = p.stock;
  saveCart(); renderCart();
}

/* ---------- WhatsApp ---------- */
const waLink = text => "https://wa.me/" + CONFIG.WHATSAPP + "?text=" + encodeURIComponent(text);
function sendOrder(){
  const ids = Object.keys(cart).filter(find); if(!ids.length) return;
  let total = 0;
  const lines = ids.map(id => { const p = find(id), q = cart[id]; total += p.precio * q;
    return `• ${q} x ${p.nombre}${size(p) ? " (" + size(p) + ")" : ""} - ${fmt(p.precio * q)}`; });
  const name = $("cName").value.trim(); store.set("jesm_name", name);
  const msg = `Hola ${CONFIG.NOMBRE_TIENDA}! ${name ? "Soy " + name + ". " : ""}Quiero hacer este pedido:\n\n${lines.join("\n")}\n\nTotal: ${fmt(total)}\n\n¿Está disponible?`;
  window.open(waLink(msg), "_blank", "noopener");
}
function ask(id){
  const p = find(id); if(!p) return;
  window.open(waLink(`Hola ${CONFIG.NOMBRE_TIENDA}! Me interesa: ${p.nombre}${size(p) ? " (" + size(p) + ")" : ""} - ${fmt(p.precio)}. ¿Está disponible?`), "_blank", "noopener");
}

/* ---------- Eventos ---------- */
function openCart(o){ if(o) $("toast").classList.remove("on"); $("drawer").classList.toggle("on", o); $("overlay").classList.toggle("on", o); }

document.addEventListener("click", e => {
  const t = e.target.closest("button"); if(!t) return;
  const d = t.dataset;
  if(d.add) addToCart(d.add);
  if(d.ask) ask(d.ask);
  if(d.view) viewProduct(d.view);
  if(d.inc) setQty(d.inc, 1);
  if(d.dec) setQty(d.dec, -1);
  if(t.classList.contains("chip")){ cat = d.c; shown = PAGE; document.querySelectorAll(".chip").forEach(c => c.classList.toggle("on", c === t)); render(); }
  if("close" in d && $("pd").open) $("pd").close();
});
$("pd").addEventListener("click", e => { if(e.target === $("pd")) $("pd").close(); });
const refilter = () => { shown = PAGE; render(); };
$("q").addEventListener("input", refilter); $("mat").addEventListener("change", refilter); $("sort").addEventListener("change", refilter);
$("more").onclick = () => { shown += PAGE; render(); };
$("openCart").onclick = () => openCart(true); $("closeCart").onclick = () => openCart(false); $("overlay").onclick = () => openCart(false);
$("send").onclick = sendOrder;

$("perkShip").textContent = CONFIG.ENVIOS || "Envíos";
$("fName").textContent = CONFIG.NOMBRE_TIENDA;
$("cName").value = store.get("jesm_name", "");
$("fab").href = waLink(`Hola ${CONFIG.NOMBRE_TIENDA}! Quiero información.`);
if(CONFIG.INSTAGRAM) $("fSocial").innerHTML = `<a href="${esc(CONFIG.INSTAGRAM)}" target="_blank" rel="noopener">Instagram</a>`;
load();
})();
