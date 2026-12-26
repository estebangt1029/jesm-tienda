(() => {
const $ = id => document.getElementById(id);
const fmt = n => "$" + Math.round(n).toLocaleString("es-CO");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const rd = (k, d) => { try{ const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); }catch(e){ return d; } };
const wr = (k, v) => { try{ localStorage.setItem(k, JSON.stringify(v)); return true; }catch(e){ return false; } };

const DRAFT = "jesm_admin_draft", GH = "jesm_admin_gh";
let products = [], dirty = false, editing = null, photoData = "";

/* ---------- Normalizar ---------- */
const normalize = p => ({
  id: String(p.id || ""), nombre: String(p.nombre || "").trim(), categoria: String(p.categoria || "Otros").trim() || "Otros",
  material: String(p.material || "").trim(), medida: String(p.medida || "").trim(), mm: Math.max(0, Number(p.mm) || 0), antes: Math.max(0, Number(p.antes) || 0), peso: Math.max(0, Number(p.peso) || 0),
  precio: Math.max(0, Number(p.precio ?? p.detal) || 0),
  stock: Math.max(0, Math.floor(Number(p.stock) || 0)), foto: String(p.foto || ""),
  desc: String(p.desc || "").trim(), visible: p.visible !== false
});
const parseData = d => (Array.isArray(d) ? d : (d && d.products) || []).filter(p => p && p.nombre).map(normalize);
const nextId = () => {
  const n = products.map(p => parseInt(String(p.id).replace(/\D/g, ""), 10)).filter(Number.isFinite);
  return "P" + String((n.length ? Math.max(...n) : 0) + 1).padStart(3, "0");
};
const toJSON = () => JSON.stringify({updated: new Date().toISOString(), products}, null, 1);

/* ---------- Estado ---------- */
function setStatus(msg, cls = ""){ const s = $("status"); s.textContent = msg; s.className = "status " + cls; }
function refreshStatus(extra){
  const kb = Math.round(new Blob([toJSON()]).size / 1024);
  const size = kb > 1024 ? (kb / 1024).toFixed(1) + " MB" : kb + " KB";
  const warn = kb > 5000 ? " · Catálogo pesado: usa fotos más pequeñas o menos fotos." : "";
  if(dirty) setStatus(`Tienes cambios sin publicar. Pulsa «Publicar en la tienda». (${products.length} productos · ${size})${warn}`, "dirty");
  else setStatus((extra || "Todo está publicado.") + ` (${products.length} productos · ${size})${warn}`, extra ? "ok" : "");
}
function changed(){
  dirty = true;
  if(!wr(DRAFT, {dirty: true, products})) alert("No se pudo guardar el borrador en este navegador (muchas fotos). Publica o descarga el archivo pronto para no perder cambios.");
  refreshStatus(); renderList(); fillLists();
}
window.addEventListener("beforeunload", e => { if(dirty){ e.preventDefault(); e.returnValue = ""; } });

/* ---------- GitHub ---------- */
const gh = () => rd(GH, {});
const ghReady = g => g.owner && g.repo && g.token;
const ghHeaders = (g, raw) => ({Authorization: "Bearer " + g.token, Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"});
const ghUrl = g => `https://api.github.com/repos/${encodeURIComponent(g.owner)}/${encodeURIComponent(g.repo)}/contents/${g.file.split("/").map(encodeURIComponent).join("/")}`;
async function ghErr(r){
  let m = ""; try{ m = (await r.json()).message; }catch(e){}
  if(r.status === 401) return "Token inválido o vencido.";
  if(r.status === 403 || r.status === 404) return `GitHub respondió ${r.status}: revisa usuario, repositorio y que el token tenga permiso «Contents: Read and write». ${m || ""}`;
  return `GitHub respondió ${r.status}. ${m || ""}`;
}
function b64(str){
  const bytes = new TextEncoder().encode(str); let bin = "";
  for(let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
/* Sube cada foto como archivo aparte para que products.json quede liviano */
async function uploadPhotos(g){
  const pend = products.filter(p => p.foto.startsWith("data:image/"));
  for(let i = 0; i < pend.length; i++){
    const p = pend[i];
    setStatus(`Subiendo foto ${i + 1} de ${pend.length}...`);
    const path = `fotos/${p.id}-${Date.now()}.jpg`;
    const r = await fetch(ghUrl({...g, file: path}), {method: "PUT", headers: {...ghHeaders(g), "Content-Type": "application/json"},
      body: JSON.stringify({message: "Foto " + p.id, content: p.foto.split(",")[1], branch: g.branch})});
    if(!r.ok) throw new Error(await ghErr(r));
    p.foto = path; wr(DRAFT, {dirty: true, products});
  }
}
const BASE = "jesm_admin_base";
const saveBase = () => wr(BASE, Object.fromEntries(products.map(p => [p.id, p.stock])));
async function publish(){
  const g = gh();
  if(!ghReady(g)){ setStatus("Primero configura la conexión con GitHub (botón «Conexión GitHub»). Mientras tanto puedes usar «Descargar products.json».", "err"); openGh(); return; }
  $("bPub").disabled = true; setStatus("Publicando...");
  try{
    await uploadPhotos(g);
    setStatus("Publicando...");
    const url = ghUrl(g), h = ghHeaders(g);
    let sha; const r = await fetch(url + "?ref=" + encodeURIComponent(g.branch), {headers: h, cache: "no-store"});
    if(r.ok){
      sha = (await r.json()).sha;
      const blob = await fetch(url.split("/contents/")[0] + "/git/blobs/" + sha, {headers: ghHeaders(g, true), cache: "no-store"});
      if(!blob.ok) throw new Error(await ghErr(blob));
      const remote = parseData(await blob.json()), base = rd(BASE, {});
      for(const p of products){ const x = remote.find(x => x.id === p.id); if(x && base[p.id] != null) p.stock = Math.max(0, x.stock + p.stock - base[p.id]); }
      wr(BASE, {...base, ...Object.fromEntries(remote.map(x => [x.id, x.stock]))});
    } else if(r.status !== 404) throw new Error(await ghErr(r));
    const body = {message: "Actualizar catálogo desde el admin", content: b64(toJSON()), branch: g.branch};
    if(sha) body.sha = sha;
    const p = await fetch(url, {method: "PUT", headers: {...h, "Content-Type": "application/json"}, body: JSON.stringify(body)});
    if(!p.ok) throw new Error(await ghErr(p));
    dirty = false; wr(DRAFT, {dirty: false, products}); saveBase(); renderList();
    refreshStatus("Publicado. La tienda se actualiza en 1 o 2 minutos.");
  }catch(e){ setStatus("No se pudo publicar: " + e.message, "err"); }
  $("bPub").disabled = false;
}

/* ---------- Cargar ---------- */
async function loadRemote(){
  const g = gh();
  if(ghReady(g)){
    const r = await fetch(ghUrl(g) + "?ref=" + encodeURIComponent(g.branch), {headers: ghHeaders(g, true), cache: "no-store"});
    if(r.status === 404) return [];
    if(!r.ok) throw new Error(await ghErr(r));
    return parseData(JSON.parse(await r.text()));
  }
  const r = await fetch("products.json?v=" + Date.now(), {cache: "no-store"});
  if(!r.ok) throw new Error("No se encontró products.json (" + r.status + ")");
  return parseData(await r.json());
}
async function init(force){
  const d = rd(DRAFT, null);
  if(!force && d && d.dirty && Array.isArray(d.products)){ products = d.products.map(normalize); dirty = true; renderList(); fillLists(); refreshStatus(); return; }
  setStatus("Cargando...");
  try{ products = await loadRemote(); saveBase(); dirty = false; wr(DRAFT, {dirty: false, products}); refreshStatus("Catálogo cargado."); }
  catch(e){
    if(d && Array.isArray(d.products)){ products = d.products.map(normalize); setStatus("No se pudo cargar la tienda (" + e.message + "). Mostrando la última copia local.", "err"); }
    else { products = []; setStatus("No se pudo cargar products.json: " + e.message + ". Si abriste el archivo desde tu computador, súbelo a GitHub Pages primero.", "err"); }
    dirty = !!(d && d.dirty);
  }
  renderList(); fillLists();
}

/* ---------- Lista ---------- */
function renderList(){
  const q = norm($("aq").value);
  const list = products.filter(p => !q || norm([p.nombre, p.categoria, p.material, p.id].join(" ")).includes(q));
  if(!list.length){ $("list").innerHTML = `<div class="empty" style="padding:40px 0">${products.length ? "Sin resultados." : "Aún no tienes productos. Pulsa «+ Nuevo producto»."}</div>`; return; }
  $("list").innerHTML = list.map(p => `
    <div class="item ${p.visible ? "" : "hidden"}">
      ${p.foto ? `<img class="th" src="${esc(p.foto)}" alt="" onerror="this.style.visibility='hidden'">` : '<div class="th">Sin foto</div>'}
      <div>
        <h4>${esc(p.nombre)}</h4>
        <div class="meta">${[p.id, p.categoria, p.material, p.medida, p.mm && p.mm + " mm", p.peso && p.peso + " g"].filter(Boolean).map(esc).join(" · ")}</div>
        <div class="meta"><b>${fmt(p.precio)}</b> · Stock ${p.stock}${p.visible ? "" : " · Oculto"}</div>
      </div>
      <div class="acts">
        <label class="meta" style="display:flex;align-items:center;gap:6px">Stock <input type="number" min="0" step="1" value="${p.stock}" data-stock="${esc(p.id)}"></label>
        <button class="btn sm" data-vis="${esc(p.id)}">${p.visible ? "Ocultar" : "Mostrar"}</button>
        <button class="btn sm" data-edit="${esc(p.id)}">Editar</button>
        <button class="btn sm danger" data-del="${esc(p.id)}">Borrar</button>
      </div>
    </div>`).join("");
}
function fillLists(){
  const opt = a => [...new Set(a.filter(Boolean))].sort().map(v => `<option value="${esc(v)}">`).join("");
  const baseCat = ["Cadenas", "Pulseras", "Anillos", "Aretes", "Dijes", "Relojes", "Gorras", "Perfumes", "Bolsos"];
  const baseMat = ["Oro laminado 18k", "Oro 18k"];
  $("dlCat").innerHTML = opt([...baseCat, ...products.map(p => p.categoria)]);
  $("dlMat").innerHTML = opt([...baseMat, ...products.map(p => p.material)]);
}

/* ---------- Formulario ---------- */
function setPrev(src){ photoData = src || ""; $("prev").hidden = !photoData; if(photoData) $("prev").src = photoData; }
function openForm(id){
  editing = id ? products.find(p => p.id === id) : null;
  const f = $("form"); f.reset();
  $("fTitle").firstChild.textContent = editing ? "Editar producto " : "Nuevo producto ";
  if(editing){
    for(const k of ["nombre", "categoria", "material", "medida", "mm", "peso", "antes", "stock", "precio", "desc"]) f.elements[k].value = editing[k] || (k === "stock" ? 0 : "");
    f.elements.visible.checked = editing.visible;
    setPrev(editing.foto);
    if(/^https?:/i.test(editing.foto)) f.elements.fotoUrl.value = editing.foto;
  } else setPrev("");
  $("fFoto").value = "";
  $("dForm").showModal();
}
function compress(file){
  return new Promise((res, rej) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const M = 800, s = Math.min(1, M / Math.max(img.width, img.height));
      const w = Math.round(img.width * s), h = Math.round(img.height * s);
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(u); res(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error("No se pudo leer la imagen.")); };
    img.src = u;
  });
}
$("fFoto").addEventListener("change", async e => {
  const f = e.target.files[0]; if(!f) return;
  try{ setPrev(await compress(f)); $("form").elements.fotoUrl.value = ""; }catch(err){ alert(err.message); }
});
$("form").elements.fotoUrl.addEventListener("input", e => { const v = e.target.value.trim(); if(/^https?:\/\//i.test(v)) setPrev(v); });
$("bNoFoto").onclick = () => { setPrev(""); $("fFoto").value = ""; $("form").elements.fotoUrl.value = ""; };
$("form").addEventListener("submit", e => {
  e.preventDefault();
  const f = e.target.elements;
  const data = normalize({
    id: editing ? editing.id : nextId(), nombre: f.nombre.value, categoria: f.categoria.value, material: f.material.value,
    medida: f.medida.value, mm: f.mm.value, antes: f.antes.value, peso: f.peso.value, precio: f.precio.value, stock: f.stock.value, desc: f.desc.value,
    foto: photoData, visible: f.visible.checked
  });
  if(data.precio <= 0){ alert("El precio debe ser mayor a 0."); return; }
  if(editing) products[products.indexOf(editing)] = data; else products.unshift(data);
  $("dForm").close(); changed();
});

/* ---------- GitHub dialog ---------- */
function openGh(){
  const g = {branch: "main", file: "products.json", ...gh()}, f = $("ghForm").elements;
  for(const k of ["owner", "repo", "branch", "file", "token"]) f[k].value = g[k] || "";
  $("ghMsg").style.display = "none"; $("dGh").showModal();
}
const ghFromForm = () => { const f = $("ghForm").elements; const o = {}; for(const k of ["owner", "repo", "branch", "file", "token"]) o[k] = f[k].value.trim(); return o; };
function ghMsg(t, cls){ const m = $("ghMsg"); m.textContent = t; m.className = "status " + cls; m.style.display = "block"; }
$("ghForm").addEventListener("submit", e => { e.preventDefault(); wr(GH, ghFromForm()); $("dGh").close(); init(!dirty); });
$("ghTest").onclick = async () => {
  const g = ghFromForm(); if(!ghReady(g)){ ghMsg("Llena usuario, repositorio y token.", "err"); return; }
  ghMsg("Probando...", "");
  try{
    const r = await fetch(`https://api.github.com/repos/${encodeURIComponent(g.owner)}/${encodeURIComponent(g.repo)}`, {headers: ghHeaders(g)});
    if(!r.ok) throw new Error(await ghErr(r));
    const d = await r.json();
    ghMsg(d.permissions && d.permissions.push ? "Conexión correcta: puedes publicar." : "El repositorio se ve, pero el token no tiene permiso de escritura (Contents: Read and write).", d.permissions && d.permissions.push ? "ok" : "err");
  }catch(err){ ghMsg(err.message, "err"); }
};
$("ghClear").onclick = () => { try{ localStorage.removeItem(GH); }catch(e){} $("ghForm").reset(); ghMsg("Conexión borrada de este navegador.", "ok"); };

/* ---------- Acciones ---------- */
document.addEventListener("click", e => {
  const t = e.target.closest("button"); if(!t) return;
  const d = t.dataset;
  if("x" in d) t.closest("dialog").close();
  if(d.edit) openForm(d.edit);
  if(d.vis){ const p = products.find(p => p.id === d.vis); p.visible = !p.visible; changed(); }
  if(d.del){ const p = products.find(p => p.id === d.del); if(confirm(`¿Borrar «${p.nombre}»? No se puede deshacer (a menos que no publiques).`)){ products = products.filter(x => x !== p); changed(); } }
});
$("list").addEventListener("change", e => {
  const id = e.target.dataset.stock; if(!id) return;
  const p = products.find(p => p.id === id); p.stock = Math.max(0, Math.floor(Number(e.target.value) || 0)); changed();
});
$("aq").addEventListener("input", renderList);
$("bNew").onclick = () => openForm();
$("bPub").onclick = publish;
$("bGh").onclick = openGh;
$("bReload").onclick = () => { if(!dirty || confirm("Tienes cambios sin publicar. ¿Descartarlos y recargar desde la tienda?")) init(true); };
$("bDown").onclick = () => {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([toJSON()], {type: "application/json"}));
  a.download = "products.json"; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
$("bImp").onclick = () => $("fImp").click();
$("fImp").addEventListener("change", async e => {
  const f = e.target.files[0]; e.target.value = ""; if(!f) return;
  try{
    const list = parseData(JSON.parse(await f.text()));
    if(!list.length) throw new Error("El archivo no tiene productos.");
    if(!confirm(`Esto reemplaza tu catálogo actual por ${list.length} productos del archivo. ¿Continuar?`)) return;
    products = list; changed();
  }catch(err){ alert("No se pudo importar: " + err.message); }
});

init();
})();
