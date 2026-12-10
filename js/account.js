// ===== Conta do cliente: login, cadastro, pedidos e dados =====
let USER = null, AFTER = null;
const stCls = (s) => ({ Pago: "ok", Entregue: "ok", Cancelado: "bad", Reembolsado: "bad", Enviado: "go" }[s] || "wait");
const accShell = (h) => `<div class="sheet acc"><button class="x" data-aclose aria-label="Fechar">${ic("x", 18)}</button><div class="ainfo">${h}</div></div>`;
async function initAccount() {
  const b = $("#accBtn");
  $("#acc").onclick = (e) => {
    if (e.target.id === "acc" || e.target.closest("[data-aclose]")) return closeAcc();
    const install = e.target.closest("[data-install-app]");
    if (install) return installApp();
    const t = e.target.closest("[data-atab]"); if (!t) return; const v = t.dataset.atab;
    if (v === "sair") logout(); else if (v === "pedidos") viewOrders(); else if (v === "perfil") viewProfile(); else viewAuth(v);
  };
  if (!API.on()) {
    b.onclick = () => { $("#acc").hidden = false; document.body.classList.add("lock"); $("#acc").innerHTML = accShell(`<h2>Área do cliente ainda não ativada</h2><p class="muted">Aviso para o dono da loja: para ativar login, cadastro e pedidos salvos, conecte a planilha. Cole o link do App da Web em <b>API_URL</b> no arquivo <b>js/config.js</b>. O passo a passo está no arquivo <b>GUIA-GOOGLE-PLANILHA.txt</b>.</p>`); };
    return;
  }
  b.onclick = () => openAccount();
  document.addEventListener("input", (e) => { const m = e.target.dataset && e.target.dataset.mask; if (m) e.target.value = mask[m](e.target.value); });
  document.addEventListener("click", (e) => { const c = e.target.closest("[data-copy]"); if (c) navigator.clipboard?.writeText(c.dataset.copy).then(() => toast("Chave Pix copiada")); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAcc(); });
  if (API.tk()) { try { USER = (await API.post("me")).user; } catch { API.setTk(""); } updAcc(); }
}
function updAcc() { const b = $("#accBtn"); b.classList.toggle("dark", !!USER); b.title = USER ? USER.nome : "Entrar"; }
function openAccount(tab, after) {
  AFTER = after || null; $("#acc").hidden = false; document.body.classList.add("lock");
  USER ? (tab === "perfil" ? viewProfile() : viewOrders()) : viewAuth(tab || "login");
}
function closeAcc() { $("#acc").hidden = true; AFTER = null; if ($("#ck").hidden && $("#modal").hidden) document.body.classList.remove("lock"); }
async function logout() { try { await API.post("logout"); } catch {} API.setTk(""); USER = null; updAcc(); closeAcc(); toast("Você saiu da conta"); }

function viewAuth(t) {
  const reg = t === "registro";
  $("#acc").innerHTML = accShell(`<h2>${reg ? "Criar conta" : "Entrar"}</h2><p class="muted">${reg ? "Salve seus dados e acompanhe seus pedidos e pagamentos." : "Acesse seus pedidos e pagamentos."}</p>
  <form id="authForm" class="fr1" novalidate>
   ${reg ? `<label class="f">Nome completo<input name="nome" required minlength="3" autocomplete="name"></label>` : ""}
   <label class="f">E-mail<input name="email" type="email" required autocomplete="email"></label>
   ${reg ? `<div class="fr"><label class="f">Celular<input name="tel" required data-mask="tel" inputmode="tel" placeholder="(11) 99999-9999"></label><label class="f">CPF<input name="cpf" required data-mask="cpf" inputmode="numeric" placeholder="000.000.000-00"></label></div>` : ""}
   <label class="f">Senha${reg ? " (mínimo 6 caracteres)" : ""}<input name="senha" type="password" required minlength="6" autocomplete="${reg ? "new-password" : "current-password"}"></label>
   <p class="err" id="authErr" role="alert"></p><button class="btn full" id="authBtn">${reg ? "Criar conta" : "Entrar"}</button></form>
  <p class="muted" style="text-align:center;margin-top:1rem">${reg ? "Já tem conta?" : "Ainda não tem conta?"} <button class="link" data-atab="${reg ? "login" : "registro"}">${reg ? "Entrar" : "Criar conta"}</button></p>`);
  $("#authForm").onsubmit = async (e) => {
    e.preventDefault(); const f = e.target;
    if (reg) f.cpf.setCustomValidity(cpfOk(f.cpf.value) ? "" : "CPF inválido");
    if (!f.checkValidity()) return f.reportValidity();
    const b = $("#authBtn"); b.disabled = true; b.textContent = "Aguarde…";
    try {
      const r = await API.post(reg ? "register" : "login", Object.fromEntries(new FormData(f)));
      if (!reg && r.role === "admin" && r.adminToken) {
        localStorage.setItem("adminTk", r.adminToken);
        API.setTk("");
        window.location.href = "admin.html";
        return;
      }
      API.setTk(r.token); USER = r.user; updAcc(); toast(`Olá, ${USER.nome.split(" ")[0]}!`);
      if (AFTER) { const fn = AFTER; closeAcc(); fn(); } else viewOrders();
    } catch (err) { $("#authErr").textContent = err.message; b.disabled = false; b.textContent = reg ? "Criar conta" : "Entrar"; }
  };
}
const head = (a) => `<h2>Olá, ${esc(USER.nome.split(" ")[0])}</h2><p class="muted">${esc(USER.email)}</p>
 <div class="tabs"><button class="${a === "pedidos" ? "on" : ""}" data-atab="pedidos">Meus pedidos</button><button class="${a === "perfil" ? "on" : ""}" data-atab="perfil">Meus dados</button><button data-atab="sair">Sair</button></div>`;
const orderHtml = (o) => `<article class="ord"><div class="oh"><div><b>${esc(o.pedido)}</b><small>${esc(o.data)}</small></div><b>${brl(o.total)}</b></div>
  <div class="sts"><span class="st ${stCls(o.statusPagamento)}">Pagamento: ${esc(o.statusPagamento)}</span><span class="st ${stCls(o.statusPedido)}">${esc(o.statusPedido)}</span></div>
  <pre>${esc(o.itens)}</pre><small class="muted">${esc(o.pagamento)}${o.pagamento === "Cartão de crédito" && o.parcelas > 1 ? ` em ${o.parcelas}x` : ""} · ${esc(o.entrega)}</small>
  ${o.rastreio ? `<div class="note">Código de rastreio: <b>${esc(o.rastreio)}</b></div>` : ""}
  ${o.statusPagamento === "Pendente" ? payInfo(o.pagamento, o.total) : ""}
  ${/carn[eê]/i.test(o.pagamento || "") ? `<div class="installments" data-installments="${esc(o.pedido)}"><small>Carregando pagamentos do carnê…</small></div>` : ""}
  ${!["Cancelado","Entregue","Enviado","Em rota de entrega","Devolvido","Cancelamento solicitado"].includes(o.statusPedido) ? `<button class="btn-o" type="button" data-cancel-order="${esc(o.pedido)}">Solicitar cancelamento</button>` : ""}
  ${o.statusPedido === "Cancelamento solicitado" ? `<p class="note">Cancelamento solicitado. Aguardando confirmação da loja.</p>` : ""}</article>`;
async function viewOrders() {
  $("#acc").innerHTML = accShell(head("pedidos") + `<div id="olist"><p class="muted">Carregando pedidos…</p></div>`);
  try {
    const r = await API.post("orders");
    $("#olist").innerHTML = r.pedidos.length ? r.pedidos.map(orderHtml).join("") : `<p class="cart-empty">Você ainda não fez pedidos.</p>`;
    r.pedidos.filter(o => /carn[eê]/i.test(o.pagamento || "")).forEach(async o => {
      try {
        const pay = await API.post("installments", { pedido: o.pedido });
        const el = document.querySelector(`[data-installments="${CSS.escape(o.pedido)}"]`);
        if (el) el.innerHTML = pay.parcelas.length ? `<b>Pagamentos lançados pela loja</b>${pay.parcelas.map(x => `<p>Parcela ${esc(x.numero)} · ${brl(x.valor)} · ${esc(x.status)} ${x.dataPagamento ? "em "+esc(x.dataPagamento) : ""}</p>`).join("")}` : `<small>A loja ainda não lançou pagamentos neste carnê.</small>`;
      } catch {}
    });
  } catch (err) { $("#olist").innerHTML = `<p class="err">${esc(err.message)}</p>`; }
}
async function requestCancel(id) {
  if (!confirm("Deseja enviar uma solicitação de cancelamento para a loja? O pedido só será cancelado após a confirmação do administrador.")) return;
  try { const r = await API.post("cancelOrder", { pedido:id }); toast(r.mensagem || "Solicitação enviada."); viewOrders(); }
  catch (e) { toast(e.message); }
}
function viewProfile() {
  const a = USER.endereco || {}, v = (k) => esc(a[k] || "");
  $("#acc").innerHTML = accShell(head("perfil") + `<form id="profForm" class="fr1" novalidate>
   <div class="fr"><label class="f full2">Nome completo<input name="nome" required minlength="3" value="${esc(USER.nome)}"></label>
   <label class="f">Celular<input name="tel" required data-mask="tel" value="${esc(USER.tel)}"></label><label class="f">CPF<input name="cpf" required data-mask="cpf" value="${esc(USER.cpf)}"></label>
   <label class="f">CEP<input name="cep" data-mask="cep" value="${v("cep")}"></label><label class="f full2">Endereço<input name="rua" value="${v("rua")}"></label>
   <label class="f">Número<input name="num" value="${v("num")}"></label><label class="f">Complemento<input name="comp" value="${v("comp")}"></label>
   <label class="f">Bairro<input name="bairro" value="${v("bairro")}"></label><label class="f">Cidade<input name="cidade" value="${v("cidade")}"></label>
   <label class="f">UF<input name="uf" maxlength="2" value="${v("uf")}" style="text-transform:uppercase"></label></div>
   <p class="err" id="authErr" role="alert"></p><button class="btn full" id="authBtn">Salvar dados</button></form>
   <section class="install-card"><div><b>Instale nosso aplicativo</b><p class="muted">Acesse a loja mais rápido pela tela inicial do seu celular ou computador.</p><small id="installStatus" class="muted"></small></div><button type="button" class="btn install-btn" data-install-app>Instalar</button></section>`);
  let compressedPhoto = USER.fotoPerfil || "";
  $("#profilePhoto").onchange = async (e) => {
    const file=e.target.files?.[0]; if(!file) return;
    if(!file.type.startsWith("image/")) { toast("Escolha uma imagem."); return; }
    try {
      const data=await new Promise((resolve,reject)=>{ const reader=new FileReader(); reader.onload=()=>resolve(reader.result); reader.onerror=reject; reader.readAsDataURL(file); });
      const img=await new Promise((resolve,reject)=>{ const im=new Image(); im.onload=()=>resolve(im); im.onerror=reject; im.src=data; });
      const canvas=document.createElement("canvas"), scale=Math.min(1,320/Math.max(img.width,img.height));
      canvas.width=Math.round(img.width*scale); canvas.height=Math.round(img.height*scale);
      canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
      compressedPhoto=canvas.toDataURL("image/jpeg",0.62);
      while(compressedPhoto.length>45000) compressedPhoto=canvas.toDataURL("image/jpeg",0.48);
      $("#profilePreview").src=compressedPhoto; $("#profilePreview").style.display="block";
    } catch { toast("Não foi possível processar essa imagem."); }
  };
  $("#profForm").onsubmit = async (e) => {
    e.preventDefault(); const f = e.target; f.cpf.setCustomValidity(cpfOk(f.cpf.value) ? "" : "CPF inválido");
    if (!f.checkValidity()) return f.reportValidity();
    const d = Object.fromEntries(new FormData(f)), b = $("#authBtn"); b.disabled = true;
    try {
      const r = await API.post("profile", { nome: d.nome, tel: d.tel, cpf: d.cpf, fotoPerfil: compressedPhoto, endereco: { cep: d.cep, rua: d.rua, num: d.num, comp: d.comp, bairro: d.bairro, cidade: d.cidade, uf: d.uf.toUpperCase() } });
      USER = r.user; toast("Dados salvos"); viewProfile();
    } catch (err) { $("#authErr").textContent = err.message; b.disabled = false; }
  };
}

async function installApp() {
  const status = $("#installStatus");
  if (window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true) {
    if (status) status.textContent = "O aplicativo já está instalado neste dispositivo.";
    return;
  }
  const promptEvent = window.__pwaInstallPrompt;
  if (promptEvent) {
    promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    window.__pwaInstallPrompt = null;
    if (status) status.textContent = choice?.outcome === "accepted" ? "Instalação iniciada." : "Instalação não concluída. Você pode tentar novamente pelo menu do navegador.";
    return;
  }
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (status) status.textContent = isIOS
    ? "No Safari: toque em Compartilhar e escolha “Adicionar à Tela de Início”."
    : "Se a opção não aparecer, abra o menu do navegador e escolha “Instalar aplicativo” ou “Adicionar à tela inicial”.";
}
