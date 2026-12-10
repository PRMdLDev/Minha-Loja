// ===== CONFIGURAÇÃO DA LOJA =====
const CONFIG = {
  // Cole aqui o link do seu App da Web (Google Apps Script). Veja GUIA-GOOGLE-PLANILHA.txt.
  // Vazio = loja funciona sem contas (pedidos só pelo WhatsApp). Com o link, as configurações
  // e produtos passam a vir da planilha e os valores abaixo servem de reserva.
  API_URL: "https://script.google.com/macros/s/AKfycbx2no_8iGV-4a95XAJnidtio1hJj9sPIeXLSIXe3pvdA3TRcE4fNPj-GEPMrciawEO2yw/exec",
  nome: "Minha Loja",
  whatsapp: "5511999999999",          // DDI + DDD + número, só dígitos
  moeda: "BRL",
  // URL do seu Google Apps Script (termina com /exec). Com ela preenchida, a loja passa a usar a
  // Planilha Google (produtos, preços, pagamento, login e pedidos). Deixe "" para o modo local.
  // Dados de Pix usados só no modo local (com a planilha, edite na aba Config)
  pixChave: "", pixTipo: "", pixTitular: "", pixCidade: "",
  instrucoesPix: "", instrucoesCartao: "", instrucoesBoleto: "", instrucaoCarne: "Os pagamentos do carnê serão registrados pela loja e aparecerão na sua conta.",
  topo: "Frete grátis acima de R$ 199 · 5% off no Pix · Até 6x sem juros",
  heroTag: "Coleção nova",
  heroTitulo: "Tudo o que você precisa, em um só lugar.",
  heroTexto: "Produtos selecionados, entrega para todo o Brasil e pedido finalizado em poucos cliques.",
  freteGratisAcima: 199,
  descontoPix: 5,                     // % de desconto no Pix
  parcelasMax: 6,
  cupons: { BEMVINDO10: 10, LOJA20: 20 },   // código: % de desconto
  // Opções de entrega (gratisAcima: valor do pedido a partir do qual o frete é grátis)
  entregas: [
    { id: "padrao",   nome: "Entrega padrão",   prazo: "5 a 8 dias úteis", preco: 19.9, gratisAcima: 199 },
    { id: "expressa", nome: "Entrega expressa", prazo: "2 a 3 dias úteis", preco: 34.9 },
    { id: "retirada", nome: "Retirar na loja",  prazo: "Pronto em 1 dia útil", preco: 0 }
  ],
  endereco: "Rua Exemplo, 123 · São Paulo, SP",
  instagram: "https://instagram.com/",
  email: "contato@minhaloja.com",
  vantagens: [
    ["truck", "Entrega para todo o Brasil", "Rastreio em cada pedido"],
    ["shield", "Compra segura", "Seus dados protegidos"],
    ["refresh", "Troca em 7 dias", "Sem burocracia"],
    ["card", "Até 6x sem juros", "Pix, cartão ou boleto"]
  ]
};
