import api from './api.js';

function cabecalhoIdempotencia() {
  if (typeof crypto === 'undefined' || typeof crypto.randomUUID !== 'function') {
    throw new Error('Seu navegador não suporta criação segura de requisições.');
  }
  return { 'Idempotency-Key': crypto.randomUUID() };
}

export async function listarComandas(status = '') {
  const response = await api.get('/comandas', { params: status ? { status } : {} });
  return response.data.data;
}

export async function detalharComanda(id) {
  const response = await api.get('/comandas/' + id);
  return response.data.data;
}

export async function abrirComanda(dados) {
  const response = await api.post('/comandas', dados, { headers: cabecalhoIdempotencia() });
  return response.data.data;
}

export async function lancarProduto(id, produto_id, quantidade) {
  const response = await api.post(
    '/comandas/' + id + '/itens/produto',
    { produto_id, quantidade },
    { headers: cabecalhoIdempotencia() }
  );
  return response.data.data;
}

export async function lancarAvulso(id, descricao, quantidade, preco_unitario) {
  const response = await api.post(
    '/comandas/' + id + '/itens/avulso',
    { descricao, quantidade, preco_unitario },
    { headers: cabecalhoIdempotencia() }
  );
  return response.data.data;
}

export async function removerItem(id, itemId) {
  const response = await api.delete(
    '/comandas/' + id + '/itens/' + itemId,
    { headers: cabecalhoIdempotencia() }
  );
  return response.data.data;
}

export async function fecharComanda(id, metodo_pagamento_id) {
  const response = await api.post(
    '/comandas/' + id + '/fechar',
    { metodo_pagamento_id },
    { headers: cabecalhoIdempotencia() }
  );
  return response.data.data;
}
