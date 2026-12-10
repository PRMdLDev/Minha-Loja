// ===== Comunicação com a planilha (Google Apps Script) =====
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const API = {
  on: () => !!CONFIG.API_URL,
  tk: () => { try { return localStorage.getItem("tk") || ""; } catch { return ""; } },
  setTk: (t) => { try { t ? localStorage.setItem("tk", t) : localStorage.removeItem("tk"); } catch {} },
  async refreshStore() {
    if (!API.on()) return false;
    const response = await fetch(CONFIG.API_URL + "?action=store", { cache: "no-store" });
    const data = await response.json();
    if (!data.ok) throw new Error(data.erro || "Não foi possível atualizar o catálogo.");
    applyRemote(data);
    try { localStorage.setItem("store", JSON.stringify(data)); } catch {}
    return true;
  },
  async post(action, data = {}) {
    let txt;
    try { txt = await (await fetch(CONFIG.API_URL, { method: "POST", body: JSON.stringify({ action, token: API.tk(), ...data }) })).text(); }
    catch { throw new Error("Sem conexão com o servidor. Confira sua internet e o link API_URL em js/config.js."); }
    let j; try { j = JSON.parse(txt); } catch { throw new Error('O Google não respondeu como esperado. No Apps Script, publique o App da Web com acesso para "Qualquer pessoa" e use o link que termina em /exec.'); }
    if (!j.ok) throw new Error(j.erro || "Erro inesperado."); return j;
  }
};
// Aplica configurações e produtos vindos da planilha por cima dos arquivos locais
function applyRemote(r) {
  const c = r.config || {}, has = (k) => c[k] !== undefined && c[k] !== "";
  ["nome", "topo", "heroTag", "heroTitulo", "heroTexto", "endereco", "instagram", "email", "pixChave", "pixNome", "instrucaoPix", "instrucaoCartao", "instrucaoBoleto", "instrucaoCarne"].forEach((k) => { if (has(k)) CONFIG[k] = String(c[k]); });
  if (has("whatsapp")) CONFIG.whatsapp = String(c.whatsapp).replace(/\D/g, "");
  ["freteGratisAcima", "descontoPix", "parcelasMax"].forEach((k) => { if (has(k)) CONFIG[k] = +c[k]; });
  if (has("cupons")) CONFIG.cupons = Object.fromEntries(String(c.cupons).split(",").map((x) => x.split(":")).filter((x) => x[1]).map(([k, v]) => [k.trim().toUpperCase(), +v]));
  const [pd, ex, rt] = CONFIG.entregas;
  pd.gratisAcima = CONFIG.freteGratisAcima; if (has("fretePadrao")) pd.preco = +c.fretePadrao; if (has("prazoPadrao")) pd.prazo = c.prazoPadrao;
  if (has("freteExpresso")) ex.preco = +c.freteExpresso; if (has("prazoExpresso")) ex.prazo = c.prazoExpresso;
  const on = (v) => v === undefined || !/^(n[aã]o|false|0|)$/i.test(String(v).trim());
  CONFIG.pagamentos = [on(c.pagPix) && "Pix", on(c.pagCartao) && "Cartão de crédito", on(c.pagBoleto) && "Boleto bancário", on(c.pagCarne) && "Carnê"].filter(Boolean);
  if (r.produtos && r.produtos.length) PRODUCTS.splice(0, PRODUCTS.length, ...r.produtos);
}
async function boot() {
  if (API.on()) {
    try {
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), 8000);
      const r = await (await fetch(CONFIG.API_URL + "?action=store", { signal: ac.signal })).json(); clearTimeout(t);
      if (!r.ok) throw 0; applyRemote(r); try { localStorage.setItem("store", JSON.stringify(r)); } catch {}
    } catch { try { const s = JSON.parse(localStorage.getItem("store")); if (s) applyRemote(s); } catch {} }
  }
  init(); document.getElementById("boot")?.remove();
}
