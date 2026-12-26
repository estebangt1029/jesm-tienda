/* Tarjetas de garantía. Para otro material o categoría, agrega una línea */
const GARANTIAS = {
  "Oro laminado 18k": ["1 año", "Cubre el material. No cubre rayones, golpes, aplastamientos ni hundiduras."],
  "Oro 18k": ["De por vida", "Cubre el material. No cubre rayones, golpes, aplastamientos ni hundiduras."]
};
function tarjeta(material, o){
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1350;
  const x = c.getContext("2d"), [tiempo, texto] = GARANTIAS[material];
  x.fillStyle = "#111"; x.fillRect(0, 0, 1080, 1350);
  x.strokeStyle = "#d4af37"; x.lineWidth = 6; x.strokeRect(40, 40, 1000, 1270);
  x.textAlign = "center";
  let y = 160;
  const line = (t, size, color = "#fff", gap = 30) => {
    x.font = size + "px Georgia, serif"; x.fillStyle = color;
    let row = "";
    for(const w of String(t).split(" ")){
      if(row && x.measureText(row + " " + w).width > 880){ x.fillText(row, 540, y); y += size * 1.3; row = w; }
      else row = row ? row + " " + w : w;
    }
    x.fillText(row, 540, y); y += size + gap;
  };
  line("JESM", 110, "#d4af37", 0); line("ACCESORIOS", 34, "#d4af37", 60);
  line("Certificado de garantía", 54);
  line(material, 42, "#d4af37"); line(tiempo, 90, "#d4af37", 40);
  line("Cliente: " + o.cliente, 36);
  line("Fecha de compra: " + (o.entregado || o.fecha), 36);
  o.items.slice(0, 4).forEach(i => line(i.cant + " × " + i.producto.replace(/ \[P\d+\]$/, ""), 32, "#ddd", 12));
  y += 30; line(texto, 32, "#ddd", 50);
  line("Gracias por tu compra", 40, "#d4af37");
  line("WhatsApp +" + CONFIG.WHATSAPP, 32);
  if(CONFIG.INSTAGRAM) line("Instagram: " + CONFIG.INSTAGRAM.replace(/\/$/, "jesmaccesorios").split("/").pop(), 32);
  line(location.host + location.pathname.replace(/[^/]*$/, ""), 28, "#aaa");
  return c;
}
/* En celular abre "Compartir" (elige WhatsApp); en PC descarga la imagen */
function enviarTarjeta(material, o){
  tarjeta(material, o).toBlob(async blob => {
    const file = new File([blob], "garantia-jesm.png", {type:"image/png"});
    if(navigator.canShare?.({files:[file]})){
      try { await navigator.share({files:[file]}); return; } catch(e) { if(e.name === "AbortError") return; }
    }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
    say("Imagen descargada: adjúntala en el chat del cliente.", "ok");
  });
}
