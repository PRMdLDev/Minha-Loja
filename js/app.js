const $ = (s) => document.querySelector(s);
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); window.__pwaInstallPrompt = e; });
const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: CONFIG.moeda });
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const find = (id) => PRODUCTS.find((p) => p.id == id);
const keyId = (k) => k.split("|")[0], keyOpt = (k) => k.split("|")[1] || "";
let cart = load("cart", {}), favs = load("favs", []), coupon = load("coupon", "");
const CK = { ent: "padrao", pag: "Pix" };
let maxPrice = 0;
const S = { cat: "Todos", q: "", sort: "rel", max: 0, offer: false, fav: false };
let G = { p: null, i: 0, sel: {} };

// Converte links do Google Drive / Dropbox em links diretos de imagem
function fix(u) {
  u = (u || "").trim(); if (!u) return "";
  const m = u.match(/drive\.google\.com\/file\/d\/([\w-]+)/) || u.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*?id=([\w-]+)/) || u.match(/docs\.google\.com\/[^?#]*\/d\/([\w-]+)/);
  if (m) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1200`;
  if (/dropbox\.com/.test(u)) return u.replace("www.dropbox.com", "dl.dropboxusercontent.com").replace(/[?&]dl=0/, "");
  return u;
}
const fotos = (p) => (p.fotos || []).map(fix).filter(Boolean);
const img = (u, alt, cls = "") => `<img class="${cls}" src="${u}" alt="${alt}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`;
const media = (p, hover) => { const f = fotos(p); return `<span>${p.emoji}</span>` + f.slice(0, hover ? 2 : 1).map((u, i) => img(u, i ? "" : p.nome, i ? "alt" : "")).join(""); };
const stars = (p) => `<div class="stars" aria-label="Nota ${p.nota}">${[1, 2, 3, 4, 5].map((n) => ic("star", 14).replace("<svg", `<svg class="${n <= Math.round(p.nota) ? "" : "off"}"`)).join("")}<span>${p.nota.toFixed(1)} (${p.avaliacoes})</span></div>`;
const pixPrice = (p) => brl(p.preco * (1 - CONFIG.descontoPix / 100));
const priceHtml = (p) => `<div class="price"><strong>${brl(p.preco)}</strong>${p.antigo ? `<s>${brl(p.antigo)}</s>` : ""}</div><span class="pix">${pixPrice(p)} no Pix</span>`;

function init() {
  maxPrice = Math.ceil(Math.max(...PRODUCTS.map((p) => p.preco)) / 10) * 10; S.max = maxPrice;
  document.querySelectorAll("[data-ic]").forEach((e) => e.insertAdjacentHTML("afterbegin", ic(e.dataset.ic, +e.dataset.s || 20)));
  document.title = CONFIG.nome;
  $("#topbar").textContent = CONFIG.topo;
  $("#logo").textContent = $("#ckLogo").textContent = CONFIG.nome;
  $("#heroTag").textContent = CONFIG.heroTag; $("#heroTitle").textContent = CONFIG.heroTitulo; $("#heroText").textContent = CONFIG.heroTexto;
  $("#perks").innerHTML = CONFIG.vantagens.map(([i, t, d]) => `<div class="perk"><i>${ic(i, 22)}</i><div><b>${t}</b><span>${d}</span></div></div>`).join("");
  const wa = String(CONFIG.whatsapp || "").replace(/\\D/g, "");
  $("#footer").innerHTML = `<div class="footer-inner wrap">
    <div class="footer-brand"><a class="footer-logo" href="#">${esc(CONFIG.nome)}</a><p>Uma experiência de compra simples, segura e feita para você.</p>
      <div class="footer-social">${CONFIG.instagram ? `<a href="${esc(CONFIG.instagram)}" target="_blank" rel="noopener">Instagram</a>` : ""}${wa ? `<a href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>` : ""}</div>
    </div>
    <div class="footer-col"><b>Loja</b><a href="#produtos">Todos os produtos</a><a href="#produtos" data-new>Novidades</a><a href="#produtos" data-offer>Ofertas</a></div>
    <div class="footer-col"><b>Atendimento</b><a href="mailto:${esc(CONFIG.email)}">${esc(CONFIG.email)}</a>${wa ? `<a href="https://wa.me/${wa}" target="_blank" rel="noopener">Fale pelo WhatsApp</a>` : ""}<span>${esc(CONFIG.endereco || "Atendimento online")}</span></div>
    <div class="footer-bottom"><span>© ${new Date().getFullYear()} ${esc(CONFIG.nome)}. Todos os direitos reservados.</span><span>Feito para comprar com tranquilidade.</span></div>
  </div>`;
  const top3 = [...PRODUCTS].sort((a, b) => b.vendas - a.vendas).slice(0, 3);
  $("#heroArt").innerHTML = top3.map((p) => `<button class="tile" style="background:${p.cor}" data-open="${p.id}" aria-label="Ver ${p.nome}">${media(p)}<div class="meta">${p.nome}<span>${brl(p.preco)}</span></div></button>`).join("");
  $("#heroArt").onclick = (e) => { const o = e.target.closest("[data-open]"); if (o) openModal(+o.dataset.open); };
  const cats = ["Todos", ...new Set(PRODUCTS.map((p) => p.categoria))];
  const renderCats = () => {
    const h = (c, cls) => `<button class="${cls}" aria-pressed="${c === S.cat}" data-cat="${c}">${c}${cls === "cl" ? `<span>${c === "Todos" ? PRODUCTS.length : PRODUCTS.filter((p) => p.categoria === c).length}</span>` : ""}</button>`;
    $("#nav").innerHTML = cats.map((c) => h(c, "")).join(""); $("#catList").innerHTML = cats.map((c) => h(c, "cl")).join("");
  };
  ["#nav", "#catList"].forEach((s) => $(s).onclick = (e) => { const b = e.target.closest("[data-cat]"); if (b) { S.cat = b.dataset.cat; renderCats(); renderGrid(); closeAll(); } });
  renderCats();
  const price = $("#price"); price.max = maxPrice; price.value = maxPrice; $("#priceVal").textContent = brl(maxPrice);
  price.oninput = () => { S.max = +price.value; $("#priceVal").textContent = brl(S.max); renderGrid(); };
  $("#search").oninput = (e) => { S.q = e.target.value.toLowerCase(); renderGrid(); };
  $("#sort").onchange = (e) => { S.sort = e.target.value; renderGrid(); };
  $("#onlyOffer").onchange = (e) => { S.offer = e.target.checked; renderGrid(); };
  $("#onlyFav").onchange = (e) => { S.fav = e.target.checked; renderGrid(); };
  $("#resetFilters").onclick = () => {
    Object.assign(S, { cat: "Todos", q: "", max: maxPrice, offer: false, fav: false });
    $("#search").value = ""; price.value = maxPrice; $("#priceVal").textContent = brl(maxPrice);
    $("#onlyOffer").checked = $("#onlyFav").checked = false; renderCats(); renderGrid();
  };
  document.querySelectorAll("[data-offer]").forEach((a) => a.onclick = () => { $("#onlyOffer").checked = S.offer = true; renderGrid(); });
  document.querySelectorAll("[data-new]").forEach((a) => a.onclick = () => { $("#sort").value = S.sort = "new"; renderGrid(); });
  $("#favBtn").onclick = () => { $("#onlyFav").checked = S.fav = !S.fav; renderGrid(); $("#produtos").scrollIntoView(); };
  $("#grid").onclick = (e) => {
    const a = e.target.closest("[data-add]"), o = e.target.closest("[data-open]"), f = e.target.closest("[data-fav]");
    if (a) { const p = find(a.dataset.add); p.opcoes ? openModal(p.id) : addToCart(p.id); }
    else if (f) toggleFav(+f.dataset.fav); else if (o) openModal(+o.dataset.open);
  };
  $("#openFilters").onclick = () => { $("#filters").classList.add("open"); $("#overlay").hidden = false; };
  $("#closeFilters").onclick = $("#closeCart").onclick = $("#overlay").onclick = closeAll;
  $("#openCart").onclick = () => { $("#drawer").classList.add("open"); $("#drawer").setAttribute("aria-hidden", "false"); $("#overlay").hidden = false; };
  $("#clearCart").onclick = () => { cart = {}; saveCart(); };
  $("#cartItems").onclick = (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const k = b.dataset.k, a = b.dataset.act;
    if (a === "plus" && cart[k] < find(keyId(k)).estoque) cart[k]++;
    if (a === "minus" && --cart[k] <= 0) delete cart[k];
    if (a === "rm") delete cart[k];
    saveCart();
  };
  $("#applyCoupon").onclick = () => applyCoupon($("#coupon").value);
  $("#newsForm").onsubmit = (e) => { e.preventDefault(); e.target.reset(); toast("Pronto! Você vai receber nossas novidades."); };
  $("#modal").onclick = (e) => { if (e.target.id === "modal" || e.target.closest("[data-close]")) closeModal(); };
  document.onkeydown = (e) => { if (e.key === "Escape") { if (!$("#imageViewer").hidden) $("#imageViewer").hidden = true; closeAll(); closeModal(); if ($("#acc").hidden) document.body.classList.remove("lock"); } };
  addEventListener("scroll", () => $("#totop").hidden = scrollY < 600);
  $("#totop").onclick = () => scrollTo({ top: 0 });
  $("#goCheckout").onclick = openCheckout;
  initCheckout(); initAccount();
  renderGrid(); renderCart(); renderFavs();
  const h = location.hash.match(/^#p(\d+)$/); if (h && find(h[1])) openModal(+h[1]);
}
function closeAll() {
  $("#drawer").classList.remove("open"); $("#drawer").setAttribute("aria-hidden", "true");
  $("#filters").classList.remove("open"); $("#overlay").hidden = true;
}
function applyCoupon(v) {
  const c = (v || "").trim().toUpperCase();
  if (CONFIG.cupons[c]) { coupon = c; save("coupon", c); toast(`Cupom ${c} aplicado`); }
  else { coupon = ""; save("coupon", ""); toast("Cupom inválido"); }
  renderCart(); if (typeof renderCk === "function") renderCk();
}

function renderGrid() {
  const l = PRODUCTS.filter((p) => (S.cat === "Todos" || p.categoria === S.cat) && (p.nome + p.categoria + p.marca).toLowerCase().includes(S.q) && p.preco <= S.max && (!S.offer || p.antigo) && (!S.fav || favs.includes(p.id)));
  const by = { asc: (a, b) => a.preco - b.preco, desc: (a, b) => b.preco - a.preco, rate: (a, b) => b.nota - a.nota, rel: (a, b) => b.vendas - a.vendas, new: (a, b) => (b.novo || 0) - (a.novo || 0) || b.id - a.id };
  l.sort(by[S.sort]);
  $("#count").textContent = `(${l.length})`;
  $("#empty").hidden = l.length > 0;
  $("#grid").innerHTML = l.map((p) => `
    <article class="card">
      <div class="badges">${p.antigo ? `<span class="badge off">-${Math.round((1 - p.preco / p.antigo) * 100)}%</span>` : ""}${p.novo ? `<span class="badge">Novo</span>` : ""}${p.estoque <= 0 ? `<span class="badge low">Esgotado</span>` : p.estoque <= 10 ? `<span class="badge low">Últimas ${p.estoque}</span>` : ""}</div>
      <button class="heart ${favs.includes(p.id) ? "on" : ""}" data-fav="${p.id}" aria-label="Favoritar ${p.nome}">${ic("heart", 18)}</button>
      <button class="thumb" style="background:${p.cor}" data-open="${p.id}" aria-label="Ver ${p.nome}">${media(p, true)}</button>
      <span class="cat">${p.marca} · ${p.categoria}</span><h3 data-open="${p.id}">${p.nome}</h3>${stars(p)}
      <div class="prow"><div>${priceHtml(p)}</div><button class="qadd" data-add="${p.id}" aria-label="Adicionar ${p.nome}" ${p.estoque <= 0 ? "disabled" : ""}>${ic("plus", 20)}</button></div>
    </article>`).join("");
}

function toggleFav(id) {
  favs = favs.includes(id) ? favs.filter((x) => x !== id) : [...favs, id];
  save("favs", favs); renderFavs(); renderGrid();
  if (G.p && !$("#modal").hidden) $("#favM")?.classList.toggle("on", favs.includes(G.p.id));
}
function renderFavs() { $("#favCount").textContent = favs.length; }

/* ---------- Página do produto ---------- */
function openModal(id) {
  const p = find(id); G = { p, i: 0, sel: {} };
  const f = fotos(p), n = Math.max(f.length, 1);
  const op = Object.entries(p.opcoes || {}).map(([k, v]) => `<div class="og"><h4>${k} <span id="sel-${k}"></span></h4><div class="chips">${v.map((x) => `<button type="button" class="chip" data-opt="${k}" data-val="${x}">${x}</button>`).join("")}</div></div>`).join("");
  $("#modal").innerHTML = `<div class="sheet"><button class="x" data-close aria-label="Fechar">${ic("x", 18)}</button>
    <div class="gal"><div class="gwrap"><div class="pic" id="gmain" style="background:${p.cor}"></div>
      ${n > 1 ? `<button class="gnav l" data-g="-1" aria-label="Foto anterior">${ic("left")}</button><button class="gnav r" data-g="1" aria-label="Próxima foto">${ic("right")}</button>` : ""}</div>
      ${n > 1 ? `<div class="thumbs">${f.map((u, i) => `<button class="th ${i ? "" : "on"}" data-th="${i}" style="background:${p.cor}" aria-label="Foto ${i + 1}">${img(u, "")}</button>`).join("")}</div>` : ""}</div>
    <div class="info">
      <span class="cat">${p.marca} · ${p.categoria}</span><h2>${p.nome}</h2>
      <div class="meta2">${stars(p)}<span>SKU ${p.sku}</span><span>${p.estoque <= 10 ? `Restam ${p.estoque}` : `${p.estoque} em estoque`}</span></div>
      ${priceHtml(p)}<p class="parc">ou ${CONFIG.parcelasMax}x de ${brl(p.preco / CONFIG.parcelasMax)} sem juros</p>
      ${op}
      <div class="buy"><div class="qty"><button data-q="-1" aria-label="Diminuir" ${p.estoque <= 0 ? "disabled" : ""}>${ic("minus", 16)}</button><span id="mqty">1</span><button data-q="1" aria-label="Aumentar" ${p.estoque <= 0 ? "disabled" : ""}>${ic("plus", 16)}</button></div>
        <button class="btn dark" data-m="add" ${p.estoque <= 0 ? "disabled" : ""}>${ic("bag", 18)} ${p.estoque <= 0 ? "Esgotado" : "Adicionar"}</button><button class="btn full" data-m="buy" ${p.estoque <= 0 ? "disabled" : ""}>Comprar agora</button></div>
      <div class="sec-row"><button class="btn-o ${favs.includes(p.id) ? "on" : ""}" id="favM" data-m="fav">${ic("heart", 16)} Favoritar</button><button class="btn-o" data-m="share">${ic("share", 16)} Compartilhar</button></div>
      <div class="mini-perks"><div class="mp">${ic("truck", 20)}Envio para todo o Brasil</div><div class="mp">${ic("refresh", 20)}Troca em 7 dias</div><div class="mp">${ic("shield", 20)}${p.garantia || "Garantia da loja"}</div></div>
      <div class="tabs"><button class="on" data-tab="0">Descrição</button><button data-tab="1">Especificações</button><button data-tab="2">Entrega e troca</button></div>
      <div class="tp on"><p>${p.desc}</p>${p.itens ? `<ul>${p.itens.map((i) => `<li>${ic("check", 16)}${i}</li>`).join("")}</ul>` : ""}</div>
      <div class="tp"><table class="spec">${Object.entries({ Marca: p.marca, Categoria: p.categoria, ...(p.det || {}), Garantia: p.garantia || "—" }).map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join("")}</table></div>
      <div class="tp"><ul><li>${ic("truck", 16)}Frete grátis em compras acima de ${brl(CONFIG.freteGratisAcima)}.</li><li>${ic("refresh", 16)}Troca ou devolução em até 7 dias após o recebimento.</li><li>${ic("lock", 16)}Pagamento confirmado direto com a loja, com segurança.</li></ul></div>
    </div></div>`;
  $("#modal").hidden = false; document.body.classList.add("lock"); showPhoto(0);
  history.replaceState(null, "", "#p" + id);
}
function showPhoto(i) {
  const p = G.p, f = fotos(p); G.i = (i + Math.max(f.length, 1)) % Math.max(f.length, 1);
  $("#gmain").innerHTML = `<span>${p.emoji}</span>${f[G.i] ? img(f[G.i], p.nome) : ""}`;
  document.querySelectorAll(".th").forEach((t, k) => t.classList.toggle("on", k === G.i));
}
function openImageViewer() {
  const f = fotos(G.p); if (!f.length || !f[G.i]) return;
  $("#viewerImage").src = f[G.i]; $("#imageViewer").hidden = false; document.body.classList.add("lock");
}
function moveViewer(delta) {
  const f = fotos(G.p); if (!f.length) return;
  showPhoto(G.i + delta); $("#viewerImage").src = f[G.i];
}
$("#imageViewer")?.addEventListener("click", (e) => {
  if (e.target.id === "imageViewer" || e.target.closest(".viewer-close")) { $("#imageViewer").hidden = true; if ($("#modal").hidden && $("#acc").hidden) document.body.classList.remove("lock"); }
  if (e.target.closest(".viewer-prev")) moveViewer(-1);
  if (e.target.closest(".viewer-next")) moveViewer(1);
});
document.addEventListener("click", (e) => {
  const m = $("#modal"); if (m.hidden || !m.contains(e.target)) return;
  if (e.target.closest("#gmain img")) { openImageViewer(); return; }
  const t = e.target.closest("[data-g],[data-th],[data-opt],[data-q],[data-m],[data-tab]"); if (!t) return;
  const d = t.dataset;
  if (d.g) showPhoto(G.i + +d.g);
  if (d.th) showPhoto(+d.th);
  if (d.opt) { G.sel[d.opt] = d.val; t.parentNode.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c === t)); $("#sel-" + d.opt).textContent = "· " + d.val; }
  if (d.q) { const q = $("#mqty"); q.textContent = Math.min(G.p.estoque, Math.max(1, +q.textContent + +d.q)); }
  if (d.tab) { document.querySelectorAll(".tabs button").forEach((b) => b.classList.toggle("on", b === t)); document.querySelectorAll(".tp").forEach((x, i) => x.classList.toggle("on", i === +d.tab)); }
  if (d.m === "add" || d.m === "buy") {
    if (G.p.estoque <= 0) return toast("Este produto está esgotado");
    const falta = Object.keys(G.p.opcoes || {}).find((k) => !G.sel[k]);
    if (falta) return toast(`Escolha: ${falta}`);
    addToCart(G.p.id, +$("#mqty").textContent, optStr(), d.m === "add");
    if (d.m === "buy") { closeModal(); openCheckout(); } else closeModal();
  }
  if (d.m === "fav") toggleFav(G.p.id);
  if (d.m === "share") { const u = location.href.split("#")[0] + "#p" + G.p.id; navigator.share ? navigator.share({ title: G.p.nome, url: u }).catch(() => {}) : navigator.clipboard?.writeText(u).then(() => toast("Link copiado")); }
});
const optStr = () => Object.entries(G.sel).map(([k, v]) => `${k}: ${v}`).join(", ");
function closeModal() { $("#modal").hidden = true; document.body.classList.remove("lock"); if (/^#p\d+$/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search); }

/* ---------- Carrinho ---------- */
function addToCart(id, n = 1, opt = "", msg = true) {
  if (!find(id) || find(id).estoque <= 0) return toast("Este produto está esgotado");
  const k = id + "|" + opt;
  cart[k] = Math.min((cart[k] || 0) + n, find(id).estoque);
  saveCart(); if (msg) toast("Adicionado ao carrinho");
}
function saveCart() { save("cart", cart); renderCart(); if (typeof renderCk === "function" && !$("#ck").hidden) renderCk(); }
function totals() {
  const sub = Object.entries(cart).reduce((s, [k, q]) => s + find(keyId(k)).preco * q, 0);
  const desc = coupon ? sub * CONFIG.cupons[coupon] / 100 : 0, base = sub - desc;
  const e = CONFIG.entregas.find((x) => x.id === CK.ent);
  const frete = !sub || (e.gratisAcima && base >= e.gratisAcima) ? 0 : e.preco;
  const pix = CK.pag === "Pix" ? base * CONFIG.descontoPix / 100 : 0;
  return { sub, desc, base, pix, frete, e, total: base - pix + frete };
}
const sumHtml = (t, full) => `<div><span>Subtotal</span><span>${brl(t.sub)}</span></div>` +
  (t.desc ? `<div class="d"><span>Cupom ${coupon}</span><span>−${brl(t.desc)}</span></div>` : "") +
  (full ? `<div><span>Frete (${t.e.nome})</span><span>${t.frete ? brl(t.frete) : "Grátis"}</span></div>` + (t.pix ? `<div class="d"><span>Desconto Pix</span><span>−${brl(t.pix)}</span></div>` : "") : "") +
  `<div class="t"><span>Total</span><span>${brl(full ? t.total : t.base)}</span></div>`;
function renderCart() {
  const ks = Object.keys(cart), t = totals(), falta = CONFIG.freteGratisAcima - t.base;
  $("#cartCount").textContent = ks.reduce((s, k) => s + cart[k], 0);
  $("#cartFoot").hidden = $("#ship").hidden = !ks.length;
  $("#ship").innerHTML = (falta > 0 ? `Faltam <b>${brl(falta)}</b> para ganhar frete grátis` : `${ic("check", 14)} Você ganhou frete grátis!`) + `<div class="bar"><i style="width:${Math.min(100, t.base / CONFIG.freteGratisAcima * 100)}%"></i></div>`;
  $("#sum").innerHTML = sumHtml(t, false) + `<div class="muted" style="font-size:.78rem">Frete e desconto Pix calculados no checkout.</div>`;
  $("#cartItems").innerHTML = ks.length ? ks.map((k) => {
    const p = find(keyId(k)), o = keyOpt(k);
    return `<div class="line"><div class="mini" style="background:${p.cor}">${media(p)}</div>
      <div><b>${p.nome}</b>${o ? `<small>${o}</small>` : ""}<small>${brl(p.preco)}</small>
      <div class="qty"><button data-act="minus" data-k="${k}" aria-label="Diminuir">${ic("minus", 14)}</button><span>${cart[k]}</span><button data-act="plus" data-k="${k}" aria-label="Aumentar">${ic("plus", 14)}</button></div></div>
      <button class="rm" data-act="rm" data-k="${k}" aria-label="Remover">${ic("trash", 18)}</button></div>`;
  }).join("") : `<div class="cart-empty">${ic("bag", 40)}<b>Seu carrinho está vazio</b><span>Escolha um produto para começar.</span></div>`;
}
function toast(t) {
  const el = $("#toast"); el.textContent = t; el.classList.add("show");
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 2000);
}
boot();
