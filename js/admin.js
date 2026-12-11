(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const state = { token: localStorage.getItem('adminTk') || '', orders: [], products: [], customers: [], selectedOrder: null, installPrompt: null };
  const money = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const api = async (action, data = {}) => {
    if (!CONFIG.API_URL) throw new Error('O endereço da API não está configurado em js/config.js.');
    let response;
    try { response = await fetch(CONFIG.API_URL, { method: 'POST', body: JSON.stringify({ action, adminToken: state.token, ...data }) }); }
    catch { throw new Error('Não foi possível conectar ao servidor. Confira sua internet e a URL da API.'); }
    let json; try { json = await response.json(); } catch { throw new Error('Resposta inválida do servidor. Confira a publicação do Apps Script.'); }
    if (!json.ok) throw new Error(json.erro || 'Não foi possível concluir a operação.');
    return json;
  };
  const notify = (message, error = false) => { const n = $('notice'); n.textContent = message; n.className = `notice${error ? ' error' : ''}`; n.classList.remove('hidden'); window.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => n.classList.add('hidden'), 5000); };
  const statusClass = (s) => ({'Pago':'pago','Entregue':'entregue','Pendente':'pendente','Recebido':'recebido','Em separação':'separacao','Enviado':'enviado','Em rota de entrega':'enviado','Cancelamento solicitado':'pendente','Devolução solicitada':'cancelado','Em devolução':'cancelado','Devolvido':'cancelado','Cancelado':'cancelado','Reembolsado':'cancelado'}[s] || 'pendente');
  const pill = (s) => `<span class="status s-${statusClass(s)}">${esc(s || '—')}</span>`;
  const showApp = () => { $('loginView').classList.add('hidden'); $('appView').classList.remove('hidden'); };
  const showLogin = () => { $('appView').classList.add('hidden'); $('loginView').classList.remove('hidden'); };
  async function loadAll() {
    $('refreshBtn').disabled = true; $('refreshBtn').textContent = 'Carregando...';
    try {
      const [d, p, customers] = await Promise.all([api('adminDashboard'), api('adminProducts'), api('adminCustomers')]);
      state.orders = d.pedidos || []; state.products = p.produtos || []; state.customers = customers.clientes || [];
      renderDashboard(d); renderOrders(); renderProducts(); renderCustomers();
    } catch (e) { if (/sessão|administrador|login/i.test(e.message)) { logout(false); } throw e; }
    finally { $('refreshBtn').disabled = false; $('refreshBtn').innerHTML = '↻ <span>Atualizar</span>'; }
  }
  function renderDashboard(d) {
    $('statOrders').textContent = d.resumo.totalPedidos || 0; $('statSales').textContent = money(d.resumo.totalVendas || 0);
    $('statPending').textContent = d.resumo.pagamentosPendentes || 0; $('statProducts').textContent = d.resumo.totalProdutos || 0;
    $('statOut').textContent = d.resumo.semEstoque || 0; $('pendingNav').textContent = d.resumo.pagamentosPendentes || 0;
    const recent = state.orders.slice(0, 5); $('recentOrders').innerHTML = recent.length ? orderTable(recent, true) : '<div class="empty">Ainda não há pedidos registrados.</div>';
  }
  function orderTable(items, compact = false) {
    return `<table><thead><tr><th>Pedido</th><th>Cliente</th><th>Data</th><th>Total</th><th>Pagamento</th><th>Entrega</th><th></th></tr></thead><tbody>${items.map(o => `<tr><td><b>${esc(o.pedido)}</b></td><td>${esc(o.cliente || 'Cliente')}</td><td>${esc(o.data || '—')}</td><td><b>${money(o.total)}</b></td><td>${pill(o.statusPagamento)}</td><td>${pill(o.statusPedido)}</td><td><button class="table-action" data-order="${esc(o.pedido)}">Detalhes</button></td></tr>`).join('')}</tbody></table>`;
  }
  function renderOrders() {
    const q = ($('orderSearch')?.value || '').toLowerCase(), f = $('orderFilter')?.value || 'todos';
    const list = state.orders.filter(o => (!q || `${o.pedido} ${o.cliente} ${o.email}`.toLowerCase().includes(q)) && (f === 'todos' || (f === 'novos' ? ['Recebido','Novo'].includes(o.statusPedido) : f === 'rota' ? ['Enviado','Em rota de entrega'].includes(o.statusPedido) : f === 'devolucoes' ? ['Devolução solicitada','Em devolução','Devolvido','Reembolsado'].includes(o.statusPedido) || o.statusPagamento === 'Reembolsado' : o.statusPagamento === f || o.statusPedido === f)));
    $('ordersTable').innerHTML = list.length ? orderTable(list) : '<div class="empty">Nenhum pedido encontrado.</div>';
  }
  function renderProducts() {
    const q = ($('productSearch')?.value || '').toLowerCase(); const list = state.products.filter(p => `${p.nome} ${p.marca} ${p.sku} ${p.categoria}`.toLowerCase().includes(q));
    $('productsGrid').innerHTML = list.length ? list.map(p => {
      const image = (p.fotos || [])[0]; const thumb = image ? `<img class="product-thumb" src="${esc(image)}" alt="" loading="lazy" onerror="this.outerHTML='<div class=\'product-thumb product-placeholder\'>📦</div>'">` : '<div class="product-thumb product-placeholder">📦</div>';
      const stock = Number(p.estoque) > 0 ? `${p.estoque} em estoque` : 'Esgotado';
      return `<article class="product-card">${thumb}<div class="product-info"><h4>${esc(p.nome)}</h4><p>${esc(p.categoria || 'Sem categoria')} · ${esc(stock)}</p><div class="product-meta"><b>${money(p.preco)}</b>${Number(p.estoque) > 0 && p.ativo ? pill('Disponível') : pill('Esgotado')}</div><div class="product-actions"><button data-edit-product="${p.id}">Editar</button><button data-toggle-product="${p.id}">${p.ativo ? 'Desativar' : 'Ativar'}</button></div></div></article>`;
    }).join('') : '<div class="empty">Nenhum produto encontrado.</div>';
  }
  function openOrder(id) {
    const o = state.orders.find(x => x.pedido === id); if (!o) return; state.selectedOrder = o;
    $('orderDialogTitle').textContent = o.pedido;
    $('orderDetails').innerHTML = `<div class="detail-grid">
      <div class="detail-box"><small>Cliente</small><b>${esc(o.cliente)}</b></div><div class="detail-box"><small>Data do pedido</small><b>${esc(o.data)}</b></div>
      <div class="detail-box"><small>E-mail</small><b>${esc(o.email)}</b></div><div class="detail-box"><small>Telefone</small><b>${esc(o.tel)}</b></div>
      <div class="detail-box"><small>CPF</small><b>${esc(o.cpf || '—')}</b></div><div class="detail-box"><small>Forma de pagamento</small><b>${esc(o.pagamento)} · ${esc(o.parcelas || 1)}x</b></div>
      <div class="detail-box wide"><small>Endereço de entrega</small><b>${esc(o.endereco || '—')}</b></div>
      <div class="detail-box wide"><small>Produtos</small><b>${esc(o.itens || '—').replace(/\n/g, '<br>')}</b></div>
      <div class="detail-box"><small>Subtotal</small><b>${money(o.subtotal)}</b></div><div class="detail-box"><small>Frete</small><b>${money(o.frete)}</b></div>
      <div class="detail-box"><small>Desconto</small><b>${money(o.desconto)}</b></div><div class="detail-box"><small>Total</small><b>${money(o.total)}</b></div>
    </div><div class="edit-grid"><label>Status do pagamento<select id="editPayment"><option>Pendente</option><option>Pago</option><option>Cancelado</option><option>Reembolsado</option></select></label><label>Status do pedido<select id="editDelivery"><option>Recebido</option><option>Em separação</option><option>Enviado</option><option>Em rota de entrega</option><option>Entregue</option><option>Cancelamento solicitado</option><option>Cancelado</option><option>Devolução solicitada</option><option>Em devolução</option><option>Devolvido</option></select></label><label class="span-2">Código de rastreio<input id="editTracking" placeholder="Cole o código de rastreio" value="${esc(o.rastreio || '')}"></label><label class="span-2">Observações internas<input id="editObs" placeholder="Anotações sobre o pedido" value="${esc(o.obs || '')}"></label></div>${/carn[eê]/i.test(o.pagamento || "") ? `<div class="installment-admin"><h4>Lançar pagamento do carnê</h4><div class="edit-grid"><label>Número da parcela<input id="installmentNumber" placeholder="Ex.: 1/6"></label><label>Valor pago (R$)<input id="installmentValue" type="number" min="0.01" step="0.01"></label><label>Data do pagamento<input id="installmentDate" type="date"></label><label>Vencimento<input id="installmentDue" type="date"></label></div><button type="button" class="btn light" id="addInstallmentBtn">Registrar pagamento</button></div>` : ""}`;
    $('editPayment').value = o.statusPagamento || 'Pendente'; $('editDelivery').value = o.statusPedido || 'Recebido'; $('orderDialog').showModal();
  }
  async function saveOrder() {
    const o = state.selectedOrder; if (!o) return;
    const btn = $('saveOrderBtn'); btn.disabled = true; btn.textContent = 'Salvando...';
    try { await api('adminUpdateOrder', { pedido: o.pedido, statusPagamento: $('editPayment').value, statusPedido: $('editDelivery').value, rastreio: $('editTracking').value.trim(), obs: $('editObs').value.trim() }); $('orderDialog').close(); await loadAll(); notify('Pedido atualizado com sucesso.'); }
    catch (e) { notify(e.message, true); } finally { btn.disabled = false; btn.textContent = 'Salvar alterações'; }
  }
  function editProduct(id) {
    const p = id == null ? null : state.products.find(x => String(x.id) === String(id));
    $('productDialogTitle').textContent = p ? 'Editar produto' : 'Novo produto';
    $('pId').value = p?.id ?? ''; $('pNome').value = p?.nome ?? ''; $('pMarca').value = p?.marca ?? ''; $('pSku').value = p?.sku ?? ''; $('pCategoria').value = p?.categoria ?? '';
    $('pPreco').value = p?.preco ?? ''; $('pAntigo').value = p?.antigo ?? ''; $('pEstoque').value = p?.estoque ?? 0; $('pAtivo').value = p?.ativo ? 'SIM' : 'NÃO'; $('pFotos').value = (p?.fotos || []).join('\n'); $('pDescricao').value = p?.desc ?? ''; $('pNovo').checked = !!p?.novo; $('productDialog').showModal();
  }
  async function saveProduct(e) {
    e.preventDefault(); const id = $('pId').value; const btn = $('productForm').querySelector('[type="submit"]'); btn.disabled = true; btn.textContent = 'Salvando...';
    try {
      await api('adminSaveProduct', { produto: { id: id || null, nome: $('pNome').value.trim(), marca: $('pMarca').value.trim(), sku: $('pSku').value.trim(), categoria: $('pCategoria').value.trim(), preco: Number($('pPreco').value), antigo: Number($('pAntigo').value || 0), estoque: Math.max(0, Number($('pEstoque').value)), ativo: $('pAtivo').value, fotos: $('pFotos').value.trim(), descricao: $('pDescricao').value.trim(), novo: $('pNovo').checked ? 'SIM' : 'NÃO' } });
      $('productDialog').close(); await loadAll(); notify(id ? 'Produto atualizado.' : 'Produto cadastrado.');
    } catch (e2) { notify(e2.message, true); } finally { btn.disabled = false; btn.textContent = 'Salvar produto'; }
  }
  async function toggleProduct(id) {
    const p = state.products.find(x => String(x.id) === String(id)); if (!p) return;
    try { await api('adminSaveProduct', { produto: { id: p.id, nome: p.nome, marca: p.marca, sku: p.sku, categoria: p.categoria, preco: p.preco, antigo: p.antigo, estoque: p.estoque, ativo: p.ativo ? 'NÃO' : 'SIM', fotos: (p.fotos || []).join('\n'), descricao: p.desc, novo: p.novo ? 'SIM' : 'NÃO' } }); await loadAll(); notify('Disponibilidade do produto atualizada.'); }
    catch (e) { notify(e.message, true); }
  }
  function renderCustomers() {
    const q = ($('customerSearch')?.value || '').toLowerCase();
    const list = state.customers.filter(c => `${c.nome} ${c.email} ${c.tel} ${c.cpf}`.toLowerCase().includes(q));
    $('customersGrid').innerHTML = list.length ? `<div class="customer-table-wrap"><table class="customer-table"><thead><tr><th>Cliente</th><th>Contato</th><th>CPF</th><th>Cadastro</th><th>Pedidos</th><th></th></tr></thead><tbody>${list.map(c => `<tr><td><div class="customer-ident"><img src="${esc(c.fotoPerfil || '')}" alt="" onerror="this.style.display='none'"><div><b>${esc(c.nome)}</b><small>${esc(c.email)}</small></div></div></td><td>${esc(c.tel || '—')}</td><td>${esc(c.cpf || '—')}</td><td>${esc(c.criado || '—')}</td><td>${Number(c.totalPedidos || 0)}</td><td><button class="table-action" data-customer="${esc(c.id)}">Ver dados</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Nenhum cliente cadastrado.</div>';
  }
  function openCustomer(id) {
    const c = state.customers.find(x => String(x.id) === String(id)); if (!c) return;
    const e = c.endereco || {};
    const address = [e.rua, e.num, e.comp, e.bairro, e.cidade, e.uf, e.cep].filter(Boolean).join(', ') || e.texto || 'Não informado';
    $('customerDialogTitle').textContent = c.nome || 'Cliente';
    $('customerDetails').innerHTML = `<div class="customer-profile-head"><img src="${esc(c.fotoPerfil || '')}" alt="" onerror="this.style.display='none'"><div><h3>${esc(c.nome)}</h3><p>${esc(c.email)}</p><span>${Number(c.totalPedidos || 0)} pedidos cadastrados</span></div></div><div class="customer-detail-grid"><div class="detail-box"><small>E-mail</small><b>${esc(c.email || '—')}</b></div><div class="detail-box"><small>Telefone</small><b>${esc(c.tel || '—')}</b></div><div class="detail-box"><small>CPF</small><b>${esc(c.cpf || '—')}</b></div><div class="detail-box"><small>Data de cadastro</small><b>${esc(c.criado || '—')}</b></div><div class="detail-box wide"><small>Endereço cadastrado</small><b>${esc(address)}</b></div><div class="detail-box"><small>Total de pedidos</small><b>${Number(c.totalPedidos || 0)}</b></div><div class="detail-box"><small>Compras pagas</small><b>${money(c.totalCompras || 0)}</b></div></div>`;
    $('customerDialog').showModal();
  }
  async function addInstallmentPayment() {
    const o=state.selectedOrder; if(!o) return;
    try { await api('adminAddInstallmentPayment',{pedido:o.pedido,numero:$('installmentNumber').value.trim(),valor:Number($('installmentValue').value),dataPagamento:$('installmentDate').value,vencimento:$('installmentDue').value}); ['installmentNumber','installmentValue','installmentDate','installmentDue'].forEach(id=>$(id).value=''); notify('Pagamento do carnê lançado e disponível na conta do cliente.'); }
    catch(e) { notify(e.message,true); }
  }
  function navigate(page) {
    document.querySelectorAll('.page').forEach(el => el.classList.toggle('hidden', el.id !== `page-${page}`));
    document.querySelectorAll('.nav-link').forEach(el => el.classList.toggle('active', el.dataset.page === page));
    $('pageTitle').textContent = ({inicio:'Visão geral',pedidos:'Pedidos',produtos:'Produtos',clientes:'Clientes'})[page] || 'Painel'; document.body.classList.remove('menu-open');
    if (page === 'pedidos') renderOrders(); if (page === 'produtos') renderProducts(); if (page === 'clientes') renderCustomers();
  }
  function logout(callApi = true) { if (callApi && state.token) api('adminLogout').catch(() => {}); state.token = ''; localStorage.removeItem('adminTk'); showLogin(); }
  $('loginForm').addEventListener('submit', async e => {
    e.preventDefault(); $('loginError').textContent = '';
    const btn = $('loginForm').querySelector('button'); btn.disabled = true; btn.textContent = 'Verificando...';
    try { const r = await api('adminLogin', { email: $('adminEmail').value.trim(), senha: $('adminPassword').value }); state.token = r.token; localStorage.setItem('adminTk', state.token); showApp(); await loadAll(); }
    catch (err) { $('loginError').textContent = err.message; }
    finally { btn.disabled = false; btn.textContent = 'Entrar no painel'; }
  });
  document.querySelectorAll('.nav-link').forEach(b => b.addEventListener('click', () => navigate(b.dataset.page)));
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => navigate(b.dataset.go)));
  $('refreshBtn').addEventListener('click', () => loadAll().then(() => notify('Informações atualizadas.')).catch(e => notify(e.message, true)));
  $('logoutBtn').addEventListener('click', () => logout()); $('menuBtn').addEventListener('click', () => document.body.classList.toggle('menu-open'));
  $('orderSearch').addEventListener('input', renderOrders); $('customerSearch')?.addEventListener('input',renderCustomers); $('orderFilter').addEventListener('change', renderOrders); $('productSearch').addEventListener('input', renderProducts);
  $('ordersTable').addEventListener('click', e => { const b = e.target.closest('[data-order]'); if (b) openOrder(b.dataset.order); }); $('recentOrders').addEventListener('click', e => { const b = e.target.closest('[data-order]'); if (b) openOrder(b.dataset.order); });
  $('saveOrderBtn').addEventListener('click', saveOrder); $('orderDetails').addEventListener('click',e=>{if(e.target.id==='addInstallmentBtn') addInstallmentPayment();}); $('newProductBtn').addEventListener('click', () => editProduct(null)); $('productForm').addEventListener('submit', saveProduct);
  $('productsGrid').addEventListener('click', e => { const edit = e.target.closest('[data-edit-product]'), toggle = e.target.closest('[data-toggle-product]'); if (edit) editProduct(edit.dataset.editProduct); if (toggle) toggleProduct(toggle.dataset.toggleProduct); });
  $('customersGrid').addEventListener('click', e => { const b = e.target.closest('[data-customer]'); if (b) openCustomer(b.dataset.customer); });
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => $(b.dataset.close).close()));
  $('dateLabel').textContent = new Intl.DateTimeFormat('pt-BR', { weekday:'long', day:'numeric', month:'long' }).format(new Date()).toUpperCase();
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); state.installPrompt = e; $('installAdminBtn').hidden = false; });
  $('installAdminBtn').addEventListener('click', async () => { if (!state.installPrompt) { notify('Para instalar, abra o painel em um navegador compatível e use a opção “Instalar aplicativo” do menu do navegador.'); return; } state.installPrompt.prompt(); await state.installPrompt.userChoice; state.installPrompt = null; $('installAdminBtn').hidden = true; });
  window.addEventListener('appinstalled', () => { $('installAdminBtn').hidden = true; notify('Painel instalado com sucesso.'); });
  if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  if (state.token) { showApp(); loadAll().catch(e => notify(e.message, true)); }
})();
