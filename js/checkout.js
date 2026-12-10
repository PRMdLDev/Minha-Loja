// ===== CHECKOUT (3 etapas) =====
let step = 0;
const STEPS = ["Seus dados", "Entrega", "Pagamento"];
const PAYS_ALL = () => [["Pix", "pix", `Aprovação imediata · ${CONFIG.descontoPix}% de desconto`], ["Cartão de crédito", "card", `Em até ${CONFIG.parcelasMax}x sem juros`], ["Boleto bancário", "barcode", "Vence em 3 dias úteis"], ["Carnê", "receipt", "Pagamentos registrados pela loja na sua conta"]].filter((p) => !CONFIG.pagamentos || CONFIG.pagamentos.includes(p[0]));
const mask = {
  cpf: (v) => v.replace(/\D/g, "").slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2"),
  tel: (v) => v.replace(/\D/g, "").slice(0, 11).replace(/^(\d{2})(\d)/, "($1) $2").replace(/(\d{4,5})(\d{4})$/, "$1-$2"),
  cep: (v) => v.replace(/\D/g, "").slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2")
};
function cpfOk(c) {
  c = c.replace(/\D/g, ""); if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (let t = 9; t < 11; t++) { let s = 0; for (let i = 0; i < t; i++) s += c[i] * (t + 1 - i); if ((s * 10) % 11 % 10 != c[t]) return false; }
  return true;
}
function initCheckout() {
  const f = $("#ckForm");
  $("#entOpts").innerHTML = CONFIG.entregas.map((e, i) => `<label class="opt"><input type="radio" name="ent" value="${e.id}" ${i ? "" : "checked"}><span class="oi">${ic(e.id === "retirada" ? "store" : e.id === "expressa" ? "bolt" : "truck", 22)}</span><div><b>${e.nome}</b><small>${e.prazo}</small></div><b class="eprice" data-e="${e.id}"></b></label>`).join("");
  $("#payOpts").innerHTML = PAYS_ALL().map(([n, i, d], k) => `<label class="opt"><input type="radio" name="pag" value="${n}" ${k ? "" : "checked"}><span class="oi">${ic(i, 22)}</span><div><b>${n}</b><small>${d}</small></div></label>`).join("");
  CK.pag = (PAYS_ALL()[0] || ["Pix"])[0];
  f.querySelectorAll("[data-mask]").forEach((i) => i.addEventListener("input", () => i.value = mask[i.dataset.mask](i.value)));
  f.querySelectorAll("input,select,textarea").forEach((i) => i.addEventListener("blur", () => i.classList.add("touched")));
  f.cep.addEventListener("input", async () => {
    const d = f.cep.value.replace(/\D/g, ""); if (d.length !== 8) return;
    try {
      const r = await (await fetch(`https://viacep.com.br/ws/${d}/json/`)).json();
      if (r.erro) return toast("CEP não encontrado");
      f.rua.value = r.logradouro || f.rua.value; f.bairro.value = r.bairro || f.bairro.value; f.cidade.value = r.localidade; f.uf.value = r.uf; f.num.focus();
    } catch { /* preenche manualmente */ }
  });
  f.addEventListener("change", (e) => {
    if (e.target.name === "ent") { CK.ent = e.target.value; const pick = CK.ent === "retirada"; $("#addr").disabled = pick; $("#pickNote").hidden = !pick; $("#pickNote b").textContent = CONFIG.endereco; }
    if (e.target.name === "pag") { CK.pag = e.target.value; $("#parcelWrap").hidden = CK.pag !== "Cartão de crédito"; }
    renderCk();
  });
  $("#ckNext").onclick = next; $("#ckPrev").onclick = () => goStep(step - 1);
  $("#ckBack").onclick = closeCheckout;
  $("#ckLogo").onclick = (e) => { e.preventDefault(); closeCheckout(); };
}
function openCheckout() {
  if (!Object.keys(cart).length) return toast("Seu carrinho está vazio");
  closeAll(); $("#ck").hidden = false; $("#ckBody").hidden = false; $("#ckDone").hidden = true;
  document.body.classList.add("lock"); ckPrefill(); goStep(0);
}
function closeCheckout() { $("#ck").hidden = true; document.body.classList.remove("lock"); }
function goStep(n) {
  step = Math.max(0, Math.min(2, n));
  document.querySelectorAll(".cs").forEach((s) => s.hidden = +s.dataset.s !== step);
  $("#steps").innerHTML = STEPS.map((t, i) => `<li class="${i === step ? "on" : i < step ? "done" : ""}"><b>${i < step ? ic("check", 14) : i + 1}</b><span>${t}</span></li>`).join("");
  $("#ckPrev").style.visibility = step ? "visible" : "hidden";
  $("#ckNext").innerHTML = step === 2 ? `${ic("lock", 16)} Confirmar pedido` : `Continuar ${ic("arrow", 16)}`;
  renderCk(); $("#ck").scrollTo({ top: 0, behavior: "smooth" });
}
function valid() {
  const f = $("#ckForm");
  if (step === 0) f.cpf.setCustomValidity(cpfOk(f.cpf.value) ? "" : "CPF inválido");
  const fields = [...document.querySelector(`.cs[data-s="${step}"]`).querySelectorAll("input,select,textarea")];
  for (const i of fields) { i.classList.add("touched"); if (!i.disabled && !i.checkValidity()) { i.reportValidity(); return false; } }
  return true;
}
function next() { if (!valid()) return; step < 2 ? goStep(step + 1) : finish(); }
function renderCk() {
  const t = totals();
  document.querySelectorAll(".eprice").forEach((e) => { const x = CONFIG.entregas.find((y) => y.id === e.dataset.e); e.textContent = x.preco === 0 || (x.gratisAcima && t.base >= x.gratisAcima) ? "Grátis" : brl(x.preco); });
  const ks = Object.keys(cart);
  $("#ckSum").innerHTML = `<h3>Resumo do pedido</h3>` + ks.map((k) => { const p = find(keyId(k)), o = keyOpt(k); return `<div class="sl"><div class="mw"><span class="q">${cart[k]}</span><div class="mini" style="background:${p.cor}">${media(p)}</div></div><div><b style="font-size:.9rem">${p.nome}</b><small>${o}</small></div><b>${brl(p.preco * cart[k])}</b></div>`; }).join("") +
    `<div class="coupon" style="margin-top:.8rem"><input id="ckCoupon" placeholder="Cupom de desconto" value="${coupon}" aria-label="Cupom"><button type="button" class="btn-o" onclick="applyCoupon($('#ckCoupon').value)">Aplicar</button></div><div class="sum">${sumHtml(t, true)}</div>`;
  const pf = $("#parcelas"), v = pf.value || 1;
  pf.innerHTML = Array.from({ length: CONFIG.parcelasMax }, (_, i) => `<option value="${i + 1}">${i + 1}x de ${brl(t.total / (i + 1))} sem juros</option>`).join(""); pf.value = v;
}
function ckPrefill() {
  const f = $("#ckForm"), n = $("#ckAcc"); n.hidden = !API.on(); if (!API.on()) return;
  if (USER) {
    n.innerHTML = `${ic("user", 16)} Comprando como <b>${esc(USER.nome)}</b> (${esc(USER.email)})`;
    const a = USER.endereco || {}, set = (k, v) => { if (v && !f[k].value) f[k].value = v; };
    set("nome", USER.nome); set("email", USER.email); set("tel", USER.tel); set("cpf", USER.cpf); ["cep", "rua", "num", "comp", "bairro", "cidade", "uf"].forEach((k) => set(k, a[k]));
  } else n.innerHTML = `Já tem conta? <button type="button" class="link" onclick="openAccount('login', ckPrefill)">Entrar</button> ou <button type="button" class="link" onclick="openAccount('registro', ckPrefill)">criar conta</button> para preencher mais rápido e acompanhar seus pedidos.`;
}
function payInfo(m, total) {
  if (m === "Pix" && CONFIG.pixChave) return `<div class="pixbox"><b>Pague com Pix</b><p>${esc(CONFIG.instrucaoPix || "")}</p><div class="pixkey"><code>${esc(CONFIG.pixChave)}</code><button type="button" class="btn-o" data-copy="${esc(CONFIG.pixChave)}">Copiar chave</button></div>${CONFIG.pixNome ? `<small>Favorecido: ${esc(CONFIG.pixNome)}</small>` : ""}<small>Valor: <b>${brl(total)}</b></small></div>`;
  const t = m === "Cartão de crédito" ? CONFIG.instrucaoCartao : m === "Boleto bancário" ? CONFIG.instrucaoBoleto : m === "Carnê" ? CONFIG.instrucaoCarne : "";
  return t ? `<div class="pixbox"><p>${esc(t)}</p></div>` : "";
}
async function finish() {
  const f = $("#ckForm"), d = Object.fromEntries(new FormData(f)), btn = $("#ckNext"), t = totals(), pick = CK.ent === "retirada";
  const endereco = pick ? null : { cep: d.cep, rua: d.rua, num: d.num, comp: d.comp, bairro: d.bairro, cidade: d.cidade, uf: d.uf.toUpperCase() };
  const linhas = Object.keys(cart).map((k) => { const p = find(keyId(k)), o = keyOpt(k); return `• ${cart[k]}x ${p.nome}${o ? ` (${o})` : ""} — ${brl(p.preco * cart[k])}`; }).join("\n");
  const itens = Object.keys(cart).map((k) => ({ id: +keyId(k), opt: keyOpt(k), qtd: cart[k] }));
  let R = { pedido: "PED-" + Date.now().toString(36).toUpperCase().slice(-6), subtotal: t.sub, desconto: t.desc, frete: t.frete, pix: t.pix, total: t.total, entrega: t.e.nome };
  if (API.on()) {
    btn.disabled = true; btn.textContent = "Enviando pedido…";
    try {
      R = await API.post("order", { itens, cupom: coupon, entrega: CK.ent, pagamento: d.pag, parcelas: +d.parcelas || 1, obs: d.obs || "", endereco, cliente: { nome: d.nome, email: d.email, tel: d.tel, cpf: d.cpf } });
      try { await API.refreshStore(); renderGrid(); renderCart(); } catch {}
      if (USER && endereco && !(USER.endereco && USER.endereco.rua)) USER.endereco = endereco;
    } catch (err) { btn.disabled = false; btn.innerHTML = `${ic("lock", 16)} Confirmar pedido`; return toast(err.message); }
    btn.disabled = false;
  }
  const end = pick ? `Retirada na loja (${CONFIG.endereco})` : `${d.rua}, ${d.num}${d.comp ? " - " + d.comp : ""}\n${d.bairro} — ${d.cidade}/${endereco.uf} · CEP ${d.cep}`;
  const msg = `*Novo pedido ${R.pedido} — ${CONFIG.nome}*\n\n${linhas}\n\nSubtotal: ${brl(R.subtotal)}${R.desconto ? `\nCupom ${coupon}: −${brl(R.desconto)}` : ""}${R.pix ? `\nDesconto Pix: −${brl(R.pix)}` : ""}\nFrete (${t.e.nome}): ${R.frete ? brl(R.frete) : "Grátis"}\n*Total: ${brl(R.total)}*\n\n*Cliente*\n${d.nome}\n${d.email}\nTel: ${d.tel}\nCPF: ${d.cpf}\n\n*Entrega* (${t.e.prazo})\n${end}\n\n*Pagamento:* ${d.pag}${d.pag === "Cartão de crédito" ? ` em ${d.parcelas}x` : ""}${d.obs ? `\n\nObs: ${d.obs}` : ""}`;
  const url = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`;
  if (!API.on()) window.open(url, "_blank");
  $("#ckBody").hidden = true; $("#ckDone").hidden = false;
  $("#ckDone").innerHTML = `<div class="ok">${ic("check", 36)}</div><h2>Pedido ${esc(R.pedido)} registrado!</h2><p>${API.on() ? "Recebemos seu pedido" + (USER ? " e ele já está na sua conta." : ".") : "Enviamos os detalhes para o WhatsApp da loja."}</p>
    <div class="box"><b>Total: ${brl(R.total)}</b><br><span class="muted">${esc(d.pag)} · ${esc(t.e.nome)} (${esc(t.e.prazo)})</span><br><span class="muted">Confirmação para ${esc(d.email)}</span></div>${payInfo(d.pag, R.total)}
    <a class="btn full" href="${url}" target="_blank" rel="noopener">${ic("chat", 18)} ${API.on() ? "Falar com a loja no WhatsApp" : "Abrir WhatsApp novamente"}</a>
    ${USER ? `<button class="btn-o" onclick="closeCheckout();openAccount('pedidos')">Ver meus pedidos</button>` : ""} <button class="link" onclick="closeCheckout()">Voltar à loja</button>`;
  cart = {}; coupon = ""; save("coupon", ""); saveCart(); f.reset(); CK.ent = "padrao"; CK.pag = (PAYS_ALL()[0] || ["Pix"])[0]; $("#addr").disabled = false; $("#pickNote").hidden = true; $("#parcelWrap").hidden = true;
  $("#ck").scrollTo({ top: 0 });
}
