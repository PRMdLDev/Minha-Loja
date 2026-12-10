/**
 * BACKEND DA LOJA (Google Apps Script) — guarda clientes, pedidos, produtos e configurações na planilha.
 * Como instalar: veja GUIA-GOOGLE-PLANILHA.txt. Resumo: cole este código em Extensões > Apps Script,
 * rode a função setup() uma vez e publique como "App da Web" (acesso: Qualquer pessoa).
 */
const TZ = Session.getScriptTimeZone();
const H = {
  Config: ["chave", "valor", "explicacao"],
  Produtos: ["id", "nome", "marca", "sku", "categoria", "preco", "antigo", "estoque", "ativo", "novo", "emoji", "cor", "fotos", "opcoes", "descricao", "itens", "ficha", "garantia", "nota", "avaliacoes", "vendas"],
  Usuarios: ["id", "nome", "email", "senhaHash", "salt", "tel", "cpf", "criado", "endereco"],
  Pedidos: ["pedido", "data", "userId", "email", "cliente", "tel", "cpf", "itens", "itensJson", "subtotal", "desconto", "frete", "total", "entrega", "endereco", "pagamento", "parcelas", "statusPagamento", "statusPedido", "rastreio", "obs"],
  Sessoes: ["token", "userId", "expira"]
};
const CFG0 = [
  ["nome", "Minha Loja", "Nome da loja"],
  ["whatsapp", "5511999999999", "WhatsApp da loja (DDI+DDD+número, só dígitos)"],
  ["topo", "Frete grátis acima de R$ 199 · 5% off no Pix · Até 6x sem juros", "Faixa preta no topo do site"],
  ["heroTag", "Coleção nova", "Etiqueta do banner principal"],
  ["heroTitulo", "Tudo o que você precisa, em um só lugar.", "Título do banner principal"],
  ["heroTexto", "Produtos selecionados, entrega para todo o Brasil e pedido finalizado em poucos cliques.", "Texto do banner principal"],
  ["freteGratisAcima", 199, "Frete grátis a partir de (R$) na entrega padrão"],
  ["fretePadrao", 19.9, "Valor do frete padrão (R$)"],
  ["prazoPadrao", "5 a 8 dias úteis", "Prazo da entrega padrão"],
  ["freteExpresso", 34.9, "Valor do frete expresso (R$)"],
  ["prazoExpresso", "2 a 3 dias úteis", "Prazo da entrega expressa"],
  ["descontoPix", 5, "% de desconto para pagamento no Pix"],
  ["parcelasMax", 6, "Máximo de parcelas sem juros no cartão"],
  ["cupons", "BEMVINDO10:10,LOJA20:20", "Cupons no formato CODIGO:PORCENTAGEM separados por vírgula"],
  ["pagPix", "SIM", "Aceitar Pix? SIM ou NÃO"],
  ["pagCartao", "SIM", "Aceitar cartão? SIM ou NÃO"],
  ["pagBoleto", "SIM", "Aceitar boleto? SIM ou NÃO"],
  ["pixChave", "", "Sua chave Pix (CPF, CNPJ, e-mail, telefone ou aleatória)"],
  ["pixNome", "", "Nome do favorecido do Pix"],
  ["instrucaoPix", "Copie a chave, pague no app do seu banco e envie o comprovante pelo WhatsApp.", "Texto mostrado ao cliente que escolhe Pix"],
  ["instrucaoCartao", "Enviaremos um link de pagamento seguro pelo WhatsApp para você pagar com cartão.", "Texto mostrado ao cliente que escolhe cartão"],
  ["instrucaoBoleto", "Enviaremos o boleto por e-mail e WhatsApp após a confirmação do pedido.", "Texto mostrado ao cliente que escolhe boleto"],
  ["endereco", "Rua Exemplo, 123 · São Paulo, SP", "Endereço para retirada na loja"],
  ["instagram", "https://instagram.com/", "Link do Instagram"],
  ["email", "contato@minhaloja.com", "E-mail de contato exibido no rodapé"],
  ["emailPedidos", "", "E-mail que recebe aviso a cada novo pedido (opcional)"]
];
// Converte um objeto de produto em uma linha na ordem das colunas.
// O valor padrão evita o erro ao acessar propriedades de um objeto indefinido.
const P = (o = {}) => H.Produtos.map((k) =>
  o && o[k] !== undefined && o[k] !== null ? o[k] : ""
);
const PROD0 = [
  P({ id: 1, nome: "Camiseta Básica", marca: "Urban", sku: "CAM-001", categoria: "Roupas", preco: 59.9, antigo: 79.9, estoque: 40, ativo: "SIM", novo: "NÃO", emoji: "👕", cor: "#E3EAFF", fotos: "", opcoes: "Tamanho=P,M,G,GG;Cor=Branco,Preto,Azul", descricao: "A camiseta que combina com tudo. Algodão macio e caimento reto.", itens: "100% algodão|Gola reforçada|Não desbota", ficha: "Material=Algodão;Modelo=Unissex", garantia: "30 dias contra defeitos", nota: 4.7, avaliacoes: 312, vendas: 900 }),
  P({ id: 2, nome: "Fone Bluetooth", marca: "Sonic", sku: "FON-003", categoria: "Eletrônicos", preco: 189, antigo: 249, estoque: 25, ativo: "SIM", novo: "SIM", emoji: "🎧", cor: "#FFE1D9", fotos: "", opcoes: "", descricao: "Som potente com até 24 horas de bateria e microfone embutido.", itens: "Bluetooth 5.3|24 h de bateria", ficha: "Conexão=Bluetooth 5.3;Carregamento=USB-C", garantia: "12 meses", nota: 4.6, avaliacoes: 540, vendas: 1200 }),
  P({ id: 3, nome: "Caneca Cerâmica", marca: "Casa&Co", sku: "CAN-005", categoria: "Casa", preco: 34.9, antigo: 0, estoque: 80, ativo: "SIM", novo: "NÃO", emoji: "☕", cor: "#FFF2C7", fotos: "", opcoes: "", descricao: "Cerâmica de alta qualidade, 350 ml.", itens: "Vai ao micro-ondas|Lava-louças", ficha: "Capacidade=350 ml", garantia: "Troca em 7 dias", nota: 4.9, avaliacoes: 421, vendas: 1500 })
];

/* ---------- Instalação ---------- */
function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(H).forEach((n) => {
    const s = ss.getSheetByName(n) || ss.insertSheet(n);
    if (s.getLastRow() === 0) { s.getRange(1, 1, 1, H[n].length).setValues([H[n]]).setFontWeight("bold").setBackground("#0A8F5C").setFontColor("#ffffff"); s.setFrozenRows(1); }
  });
  const c = ss.getSheetByName("Config"); if (c.getLastRow() < 2) c.getRange(2, 1, CFG0.length, 3).setValues(CFG0);
  c.setColumnWidth(1, 160); c.setColumnWidth(2, 360); c.setColumnWidth(3, 380);
  const p = ss.getSheetByName("Produtos"); if (p.getLastRow() < 2) p.getRange(2, 1, PROD0.length, H.Produtos.length).setValues(PROD0);
  const ped = ss.getSheetByName("Pedidos");
  const dv = (list) => SpreadsheetApp.newDataValidation().requireValueInList(list, true).build();
  ped.getRange(2, 18, 2000, 1).setDataValidation(dv(["Pendente", "Pago", "Cancelado", "Reembolsado"]));
  ped.getRange(2, 19, 2000, 1).setDataValidation(dv(["Recebido", "Em separação", "Enviado", "Entregue", "Cancelado"]));
  ["Usuarios", "Pedidos"].forEach((n) => { const s = ss.getSheetByName(n); [["tel", "cpf"]].flat().forEach((k) => { const i = H[n].indexOf(k); if (i >= 0) s.getRange(2, i + 1, 2000, 1).setNumberFormat("@"); }); });
  const d = ss.getSheetByName("Planilha1") || ss.getSheetByName("Sheet1"); if (d && d.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(d);
}

/* ---------- Utilidades ---------- */
const sheet_ = (n) => SpreadsheetApp.getActive().getSheetByName(n);
function rows_(n) { const v = sheet_(n).getDataRange().getValues(); const h = v.shift(); return v.map((r, i) => { const o = { _row: i + 2 }; h.forEach((k, j) => (o[k] = r[j])); return o; }); }
const out_ = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const num_ = (v) => { const n = Number(String(v).replace(",", ".")); return isNaN(n) ? 0 : n; };
const yes_ = (v) => v === true || /^(sim|true|1|x)$/i.test(String(v).trim());
const brl_ = (n) => "R$ " + n.toFixed(2).replace(".", ",");
const fmt_ = (v) => (v instanceof Date ? Utilities.formatDate(v, TZ, "dd/MM/yyyy HH:mm") : String(v));
const cfg_ = () => { const o = {}; rows_("Config").forEach((r) => { if (r.chave) o[r.chave] = r.valor; }); return o; };
function kv_(s, sep) { const o = {}; String(s || "").split(/[;\n]+/).forEach((x) => { const i = x.indexOf("="); if (i > 0) o[x.slice(0, i).trim()] = x.slice(i + 1).trim(); }); return sep ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.split(",").map((z) => z.trim()).filter(Boolean)])) : o; }
function cupons_(s) { const o = {}; String(s || "").split(",").forEach((x) => { const p = x.split(":"); if (p[1]) o[p[0].trim().toUpperCase()] = num_(p[1]); }); return o; }
function hash_(pw, salt) { let h = pw + salt; for (let i = 0; i < 100; i++) h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + salt)); return "h$" + h; }
const mailOk_ = (e) => /^\S+@\S+\.\S+$/.test(e || "");

function prod_(r) {
  return { id: num_(r.id), nome: r.nome, marca: r.marca, sku: r.sku, categoria: r.categoria || "Geral", preco: num_(r.preco), antigo: num_(r.antigo), estoque: num_(r.estoque), novo: yes_(r.novo), emoji: r.emoji || "📦", cor: r.cor || "#EEF1EF",
    fotos: String(r.fotos || "").split(/[\n;|]+/).map((s) => s.trim()).filter(Boolean), opcoes: kv_(r.opcoes, true), desc: r.descricao, itens: String(r.itens || "").split("|").map((s) => s.trim()).filter(Boolean),
    det: kv_(r.ficha), garantia: r.garantia, nota: num_(r.nota) || 5, avaliacoes: num_(r.avaliacoes), vendas: num_(r.vendas) };
}
const store_ = () => ({ config: cfg_(), produtos: rows_("Produtos").filter((r) => r.id !== "" && yes_(r.ativo) && num_(r.estoque) > 0).map(prod_) });

/* ---------- Entrada HTTP ---------- */
function doGet(e) {
  try {
    // O site consulta este endereço para carregar produtos e configurações.
    return out_({ ok: true, ...store_() });
  } catch (err) {
    return out_({ ok: false, erro: err && err.message ? err.message : String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  let locked = false;
  try {
    if (!e || !e.postData || !e.postData.contents) {
      throw new Error("Requisição vazia. Verifique a conexão do site com o Apps Script.");
    }
    lock.waitLock(20000);
    locked = true;
    const d = JSON.parse(e.postData.contents);
    if (!d || typeof d !== "object") throw new Error("Dados enviados pelo site são inválidos.");
    const actions = {
      register: register_, login: login_, me: me_, orders: orders_,
      order: order_, profile: profile_, logout: logout_
    };
    const f = actions[d.action];
    if (!f) throw new Error("Ação inválida: " + String(d.action || "não informada") + ".");
    return out_(f(d));
  } catch (err) {
    return out_({ ok: false, erro: err && err.message ? err.message : String(err) });
  } finally {
    if (locked) { try { lock.releaseLock(); } catch (x) {} }
  }
}

/* ---------- Contas ---------- */
function session_(uid) { const t = Utilities.getUuid() + Utilities.getUuid(); sheet_("Sessoes").appendRow([t, uid, Date.now() + 30 * 864e5]); return t; }
function auth_(t) {
  if (!t) throw new Error("Faça login para continuar.");
  const s = rows_("Sessoes").find((r) => r.token === t && Number(r.expira) > Date.now()); if (!s) throw new Error("Sessão expirada. Entre novamente.");
  const u = rows_("Usuarios").find((r) => r.id === s.userId); if (!u) throw new Error("Conta não encontrada."); return u;
}
function pub_(u) { let e = {}; try { e = JSON.parse(u.endereco || "{}"); } catch (x) {} return { id: u.id, nome: u.nome, email: u.email, tel: String(u.tel), cpf: String(u.cpf), endereco: e }; }
function register_(d) {
  const email = String(d.email || "").trim().toLowerCase(), nome = String(d.nome || "").trim();
  if (nome.length < 3) throw new Error("Informe seu nome completo."); if (!mailOk_(email)) throw new Error("E-mail inválido.");
  if (String(d.senha || "").length < 6) throw new Error("A senha precisa ter ao menos 6 caracteres.");
  if (rows_("Usuarios").some((r) => String(r.email).toLowerCase() === email)) throw new Error("Este e-mail já tem cadastro. Faça login.");
  const salt = Utilities.getUuid(), id = "U" + Date.now().toString(36);
  sheet_("Usuarios").appendRow([id, nome, email, hash_(d.senha, salt), salt, d.tel || "", d.cpf || "", new Date(), "{}"]);
  return { ok: true, token: session_(id), user: { id, nome, email, tel: d.tel || "", cpf: d.cpf || "", endereco: {} } };
}
function login_(d) {
  const email = String(d.email || "").trim().toLowerCase(), u = rows_("Usuarios").find((r) => String(r.email).toLowerCase() === email);
  if (!u || hash_(String(d.senha || ""), u.salt) !== u.senhaHash) throw new Error("E-mail ou senha incorretos.");
  return { ok: true, token: session_(u.id), user: pub_(u) };
}
const me_ = (d) => ({ ok: true, user: pub_(auth_(d.token)) });
function logout_(d) { const s = rows_("Sessoes").find((r) => r.token === d.token); if (s) sheet_("Sessoes").deleteRow(s._row); return { ok: true }; }
function profile_(d) {
  const u = auth_(d.token), s = sheet_("Usuarios"), e = d.endereco || {};
  const nome = String(d.nome || "").trim(); if (nome.length < 3) throw new Error("Informe seu nome completo.");
  s.getRange(u._row, 2).setValue(nome); s.getRange(u._row, 6).setValue(d.tel || ""); s.getRange(u._row, 7).setValue(d.cpf || ""); s.getRange(u._row, 9).setValue(JSON.stringify(e));
  return { ok: true, user: { ...pub_(u), nome, tel: d.tel || "", cpf: d.cpf || "", endereco: e } };
}

/* ---------- Pedidos ---------- */
function orders_(d) {
  const u = auth_(d.token);
  return { ok: true, pedidos: rows_("Pedidos").filter((r) => r.userId === u.id).reverse().map((r) => ({ pedido: r.pedido, data: fmt_(r.data), itens: r.itens, total: num_(r.total), pagamento: r.pagamento, parcelas: r.parcelas, entrega: r.entrega, endereco: r.endereco, statusPagamento: r.statusPagamento, statusPedido: r.statusPedido, rastreio: r.rastreio })) };
}
function order_(d) {
  const cfg = cfg_(); let u = null; if (d.token) { try { u = auth_(d.token); } catch (x) {} }
  const c = d.cliente || {}; if (String(c.nome || "").length < 3 || !mailOk_(c.email) || !c.tel || !c.cpf) throw new Error("Preencha seus dados corretamente.");
  const items = d.itens || []; if (!items.length) throw new Error("Carrinho vazio.");
  const map = {}; rows_("Produtos").forEach((r) => (map[r.id] = r));
  let sub = 0; const lines = [], touched = {};
  items.forEach((i) => {
    const r = map[i.id]; if (!r || !yes_(r.ativo)) throw new Error("Um dos produtos não está mais disponível.");
    const q = Math.floor(num_(i.qtd)); if (q < 1 || q > num_(r.estoque)) throw new Error("Estoque insuficiente para " + r.nome + ".");
    sub += num_(r.preco) * q; r.estoque = num_(r.estoque) - q; touched[r._row] = r.estoque;
    lines.push(q + "x " + r.nome + (i.opt ? " (" + i.opt + ")" : "") + " — " + brl_(num_(r.preco) * q));
  });
  const pct = cupons_(cfg.cupons)[String(d.cupom || "").toUpperCase()] || 0, desc = sub * pct / 100, base = sub - desc;
  const ent = d.entrega || "padrao"; let frete = 0, entNome = "Entrega padrão";
  if (ent === "padrao") frete = num_(cfg.freteGratisAcima) > 0 && base >= num_(cfg.freteGratisAcima) ? 0 : num_(cfg.fretePadrao);
  else if (ent === "expressa") { frete = num_(cfg.freteExpresso); entNome = "Entrega expressa"; } else entNome = "Retirar na loja";
  const pix = d.pagamento === "Pix" ? base * num_(cfg.descontoPix) / 100 : 0, total = Math.round((base - pix + frete) * 100) / 100;
  const e = d.endereco, end = ent === "retirada" || !e ? "Retirada na loja" : e.rua + ", " + e.num + (e.comp ? " - " + e.comp : "") + " — " + e.bairro + ", " + e.cidade + "/" + e.uf + " · CEP " + e.cep;
  const pedido = "PED-" + Date.now().toString(36).toUpperCase().slice(-6);
  sheet_("Pedidos").appendRow([pedido, new Date(), u ? u.id : "", c.email, c.nome, c.tel, c.cpf, lines.join("\n"), JSON.stringify(items), sub, desc, frete, total, entNome, end, d.pagamento, d.parcelas || 1, "Pendente", "Recebido", "", d.obs || ""]);
  const ec = H.Produtos.indexOf("estoque") + 1; Object.keys(touched).forEach((row) => sheet_("Produtos").getRange(Number(row), ec).setValue(touched[row]));
  if (u && e && ent !== "retirada" && (!u.endereco || u.endereco === "{}")) sheet_("Usuarios").getRange(u._row, 9).setValue(JSON.stringify(e));
  if (cfg.emailPedidos) { try { MailApp.sendEmail(cfg.emailPedidos, "Novo pedido " + pedido, lines.join("\n") + "\n\nTotal: " + brl_(total) + "\nCliente: " + c.nome + " · " + c.tel + "\nPagamento: " + d.pagamento + "\nEntrega: " + end); } catch (x) {} }
  return { ok: true, pedido, subtotal: sub, desconto: desc, frete, pix, total, entrega: entNome };
}
