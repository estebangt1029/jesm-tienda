/* Funciones compartidas por el panel y la página de domicilios */
const $ = id => document.getElementById(id);
const fmt = n => "$" + Math.round(n).toLocaleString("es-CO");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const say = (t, c = "") => { $("st").textContent = t; $("st").className = "status " + c; };
const today = () => new Date().toLocaleDateString("en-CA");
const b64 = u => { let s = ""; u.forEach(b => s += String.fromCharCode(b)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const wa = (t, msg) => { const d = String(t || "").replace(/\D/g, ""); return "https://wa.me/" + (d.length === 10 ? "57" + d : d) + (msg ? "?text=" + encodeURIComponent(msg) : ""); };
/* Coordenadas → ruta directa; enlace de Google Maps → ese punto; si no, la dirección escrita */
function mapUrl(o){
  const u = String(o.ubic || "").trim(), c = u.match(/(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/);
  if(!c && /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.|maps\.)?google\.com(\.co)?\/)/.test(u)) return u;
  return "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(c ? c[1] + "," + c[2] : [o.dir, o.barrio, "Colombia"].filter(Boolean).join(", "));
}
let cfg;
async function api(repo, path, opt = {}){
  const r = await fetch(`https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(repo)}${path}`,
    {cache:"no-store", ...opt, headers:{Authorization:"Bearer " + cfg.token, Accept: opt.raw ? "application/vnd.github.raw+json" : "application/vnd.github+json"}});
  if(!r.ok && !(r.status === 404 && !opt.method)) throw new Error(r.status === 409 ? "Alguien guardó al mismo tiempo, intenta otra vez." : "GitHub respondió " + r.status + " en " + repo);
  return r;
}
async function read(repo, file){
  const r = await api(repo, "/contents/" + file);
  if(r.status === 404) return {data:null};
  const sha = (await r.json()).sha;
  return {sha, data: await (await api(repo, "/git/blobs/" + sha, {raw:true})).json()};
}
const write = (repo, file, data, sha) => api(repo, "/contents/" + file, {method:"PUT", body: JSON.stringify({message:"Actualizar " + file, sha, content: b64(new TextEncoder().encode(JSON.stringify(data, null, 1)))})});
async function requirePrivate(repo){
  const r = await api(repo, "");
  if(!r.ok) throw new Error("No encuentro el repositorio " + repo);
  if(!(await r.json()).private) throw new Error(repo + " es PÚBLICO. Debe ser privado.");
}
/* Conexión guardada cifrada con tu clave */
async function key(pass, salt){
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2", salt, iterations:310000, hash:"SHA-256"}, k, {name:"AES-GCM", length:256}, false, ["encrypt","decrypt"]);
}
function lockScreen(name, check, enter){
  const stored = () => { try { return JSON.parse(localStorage.getItem(name)); } catch(e) { return null; } };
  const open = async () => { say("Cargando..."); await check(); $("setup").hidden = $("lock").hidden = true; $("app").hidden = false; sessionStorage.setItem(name, JSON.stringify(cfg)); await enter(); };
  $("setup").onsubmit = async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); const pass = f.pass; delete f.pass;
    for(const k in f) f[k] = f[k].trim(); cfg = f;
    try {
      await check();
      const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
      const data = await crypto.subtle.encrypt({name:"AES-GCM", iv}, await key(pass, salt), new TextEncoder().encode(JSON.stringify(cfg)));
      localStorage.setItem(name, JSON.stringify({salt:b64(salt), iv:b64(iv), data:b64(new Uint8Array(data))}));
      e.target.reset(); await open();
    } catch(err) { say(err.message, "err"); }
  };
  $("lock").onsubmit = async e => {
    e.preventDefault(); const s = stored();
    try { cfg = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM", iv:unb64(s.iv)}, await key(e.target.elements.pass.value, unb64(s.salt)), unb64(s.data)))); }
    catch(err) { return say("Clave incorrecta.", "err"); }
    e.target.reset(); try { await open(); } catch(err) { say(err.message, "err"); }
  };
  $("forget").onclick = () => { if(confirm("¿Borrar la conexión de este equipo?")){ localStorage.removeItem(name); sessionStorage.removeItem(name); location.reload(); } };
  const s = sessionStorage.getItem(name);
  if(s && stored()){ cfg = JSON.parse(s); open().catch(err => { say(err.message, "err"); $("lock").hidden = false; }); }
  else $(stored() ? "lock" : "setup").hidden = false;
}
