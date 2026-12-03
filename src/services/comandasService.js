import api from './api.js';

function cabecalhoIdempotencia(chaveExistente) {
  if (chaveExistente) return { 'Idempotency-Key': chaveExistente };
  if (typeof crypto === 'undefined') {
    throw new Error('Seu navegador não permite gerar identificadores seguros.');
  }

  if (typeof crypto.randomUUID === 'function') {
    return { 'Idempotency-Key': crypto.randomUUID() };
  }

  // randomUUID exige contexto seguro (HTTPS/localhost). getRandomValues
  // permite testes em HTTP via IP de rede local, sem recorrer a Math.random.
  if (typeof crypto.getRandomValues !== 'function') {
    throw new Error('Seu navegador não permite gerar identificadores seguros.');
  }

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  const uuid = [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
  return { 'Idempotency-Key': uuid };
}

export function gerarChaveIdempotencia() {
  return cabecalhoIdempotencia()['Idempotency-Key'];
}

export async function listarMesas() {
  const response = await api.get('/comandas/mesas');
  return response.data.data;
}

export async function criarMesa(dados, chave = null) {
  const response = await api.post('/comandas/mesas', dados, { headers: cabecalhoIdempotencia(chave) });
  return response.data.data;
}

export async function listarComandas(status = '', pagina = 1, porPagina = 20) {
  const response = await api.get('/comandas', {
    params: { ...(status ? { status } : {}), page: pagina, per_page: porPagina }
  });
  const paginacao = response.data.pagination;
  if (!paginacao || !Number.isInteger(paginacao.total_pages)) {
    throw new Error('API de comandas desatualizada. Atualize o backend para consultar todas as páginas.');
  }
  return { comandas: response.data.data, paginacao };
}

export async function detalharComanda(id) {
  const response = await api.get('/comandas/' + id);
  return response.data.data;
}

export async function abrirComanda(dados, chave = null) {
  const response = await api.post('/comandas', dados, { headers: cabecalhoIdempotencia(chave) });
  return response.data.data;
}

export async function lancarProduto(id, produto_id, quantidade, chave = null) {
  const response = await api.post(
    '/comandas/' + id + '/itens/produto',
    { produto_id, quantidade },
    { headers: cabecalhoIdempotencia(chave) }
  );
  return response.data.data;
}

export async function lancarAvulso(id, descricao, quantidade, preco_unitario, chave = null) {
  const response = await api.post(
    '/comandas/' + id + '/itens/avulso',
    { descricao, quantidade, preco_unitario },
    { headers: cabecalhoIdempotencia(chave) }
  );
  return response.data.data;
}

export async function removerItem(id, itemId, chave = null) {
  const response = await api.delete(
    '/comandas/' + id + '/itens/' + itemId,
    { headers: cabecalhoIdempotencia(chave) }
  );
  return response.data.data;
}

export async function fecharComanda(id, pagamentos, chave = null) {
  const response = await api.post(
    '/comandas/' + id + '/fechar',
    { pagamentos },
    { headers: cabecalhoIdempotencia(chave) }
  );
  return response.data.data;
}

export async function consultarPrecoKg() {
  const response = await api.get('/comandas/configuracoes/preco-kg');
  return response.data.data;
}

export async function configurarPrecoKg(preco_kg, chave) {
  const response = await api.put('/comandas/configuracoes/preco-kg',
    { preco_kg }, { headers: cabecalhoIdempotencia(chave) });
  return response.data.data;
}

export async function lancarPeso(id, descricao, peso_kg, chave) {
  const response = await api.post('/comandas/' + id + '/itens/peso',
    { descricao, peso_kg }, { headers: cabecalhoIdempotencia(chave) });
  return response.data.data;
}

export async function editarMesa(id, dados, chave) {
  const response = await api.put('/comandas/mesas/' + id, dados,
    { headers: cabecalhoIdempotencia(chave) });
  return response.data.data;
}

export async function desativarMesa(id, chave) {
  const response = await api.post('/comandas/mesas/' + id + '/desativar', {},
    { headers: cabecalhoIdempotencia(chave) });
  return response.data.data;
}

export async function cancelarComanda(id, dados, chave) {
  const response = await api.post('/comandas/' + id + '/cancelar', dados,
    { headers: cabecalhoIdempotencia(chave) });
  return response.data.data;
}
