'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Armchair, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ClipboardList, Pencil, Plus, RefreshCw, ShoppingBag, Settings2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Swal from 'sweetalert2';
import { useAuthContext } from '@/context/AuthContext.js';
import { buscarProdutosCardapio } from '@/services/produtosService.js';
import { buscarMetodosDePagamento } from '@/services/metodosPagamentoService.js';
import {
  listarComandas, detalharComanda, abrirComanda,
  listarMesas, criarMesa, editarMesa, desativarMesa, gerarChaveIdempotencia,
  lancarProduto, lancarPeso, consultarPrecoKg, configurarPrecoKg,
  cancelarComanda, removerItem, fecharComanda
} from '@/services/comandasService.js';
import ComandasModal from './ComandasModal.jsx';
import styles from './ComandasClient.module.css';
import { paraCentavos, recalcularPagamentoRestante } from './pagamentosRestante.mjs';

const moeda = (valor) => Number(valor || 0).toLocaleString('pt-BR', {
  style: 'currency', currency: 'BRL'
});

const solicitarConfirmacao = async ({ titulo, texto, conteudo, perigo = false }) => {
  const resultado = await Swal.fire({
    title: titulo,
    ...(conteudo ? { html: conteudo } : { text: texto }),
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: perigo ? '#dc2626' : '#ea580c',
    cancelButtonColor: '#71717a',
    confirmButtonText: perigo ? 'Sim, confirmar' : 'Confirmar',
    cancelButtonText: 'Voltar',
    reverseButtons: true,
    focusCancel: perigo
  });
  return resultado.isConfirmed;
};

// Monta o resumo com textContent, sem interpretar nomes de métodos como HTML.
const montarResumoRecebimento = (parcelas, total) => {
  const resumo = document.createElement('div');
  resumo.className = styles.confirmacaoRecebimento;

  const introducao = document.createElement('p');
  introducao.className = styles.confirmacaoIntroducao;
  introducao.textContent = 'Confira as formas de pagamento:';
  resumo.appendChild(introducao);

  const lista = document.createElement('ul');
  lista.className = styles.confirmacaoLista;
  parcelas.forEach(({ nome, valor }) => {
    const linha = document.createElement('li');
    const metodo = document.createElement('span');
    metodo.textContent = nome;
    const quantia = document.createElement('strong');
    quantia.textContent = moeda(valor);
    linha.append(metodo, quantia);
    lista.appendChild(linha);
  });
  resumo.appendChild(lista);

  const totalLinha = document.createElement('div');
  totalLinha.className = styles.confirmacaoTotal;
  const rotuloTotal = document.createElement('span');
  rotuloTotal.textContent = 'Total recebido';
  const valorTotal = document.createElement('strong');
  valorTotal.textContent = moeda(total);
  totalLinha.append(rotuloTotal, valorTotal);
  resumo.appendChild(totalLinha);

  const aviso = document.createElement('p');
  aviso.className = styles.confirmacaoAviso;
  aviso.textContent = 'Ao confirmar, a comanda será fechada e a mesa liberada.';
  resumo.appendChild(aviso);
  return resumo;
};

const mensagemErro = (error) => {
  if (error?.code === 'ERR_NETWORK') {
    return 'Não foi possível acessar a API. Confira o endereço do backend, a rede e o CORS.';
  }
  return error?.response?.data?.message || error?.message || 'Não foi possível concluir a operação.';
};

export default function ComandasClient() {
  const { hasPermission } = useAuthContext();
  const [filtro, setFiltro] = useState('aberta');
  const [filtroMesas, setFiltroMesas] = useState('todas');
  const [buscaProduto, setBuscaProduto] = useState('');
  const [precoKg, setPrecoKg] = useState(null);
  const [precoKgEdicao, setPrecoKgEdicao] = useState('');
  const [mesaEditada, setMesaEditada] = useState(null);
  const [mostrarCancelar, setMostrarCancelar] = useState(false);
  const [motivoCancelar, setMotivoCancelar] = useState('');
  const [devolucaoRealizada, setDevolucaoRealizada] = useState(false);
  const [comandas, setComandas] = useState([]);
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(20);
  const [paginacao, setPaginacao] = useState({
    page: 1, per_page: 20, total: 0, total_pages: 1
  });
  const [mesas, setMesas] = useState([]);
  const [selecionada, setSelecionada] = useState(null);
  const [modal, setModal] = useState(null);
  const [produtos, setProdutos] = useState([]);
  const [metodos, setMetodos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [carregandoDetalhe, setCarregandoDetalhe] = useState(false);
  const [erroLista, setErroLista] = useState('');
  const [nova, setNova] = useState({ nome_cliente: '', referencia: '', mesa_id: '', numero_papel: '' });
  const [novaMesa, setNovaMesa] = useState({ nome: '', capacidade: '', descricao: '' });
  const [produtoId, setProdutoId] = useState('');
  const [quantidade, setQuantidade] = useState('1');
  const [pesagem, setPesagem] = useState({ descricao: 'Buffet por peso', peso_kg: '' });
  const [pagamentos, setPagamentos] = useState([{ metodo_pagamento_id: '', valor: '' }]);
  const requisicaoAtual = useRef(0);
  const mesasCarregadas = useRef(false);
  const chavesReenvio = useRef(new Map());

  const atualizarListas = useCallback(async (recarregarMesas = true) => {
    const atual = ++requisicaoAtual.current;
    const carregarMesas = recarregarMesas || !mesasCarregadas.current;
    setCarregando(true);
    try {
      const [resultadoComandas, dadosMesas] = await Promise.all([
        listarComandas(filtro, pagina, porPagina),
        carregarMesas ? listarMesas() : Promise.resolve(null)
      ]);
      if (atual !== requisicaoAtual.current) return;
      setComandas(resultadoComandas.comandas);
      setPaginacao(resultadoComandas.paginacao);
      // Se itens foram removidos/fechados na última página, a API
      // reposiciona a listagem na última página disponível.
      setPagina((atualPagina) => (
        atualPagina === resultadoComandas.paginacao.page
          ? atualPagina : resultadoComandas.paginacao.page
      ));
      if (dadosMesas !== null) {
        setMesas(dadosMesas || []);
        mesasCarregadas.current = true;
      }
      setErroLista('');
    } catch (error) {
      if (atual === requisicaoAtual.current) setErroLista(mensagemErro(error));
    } finally {
      if (atual === requisicaoAtual.current) setCarregando(false);
    }
  }, [filtro, pagina, porPagina]);

  useEffect(() => {
    const timer = window.setTimeout(() => { atualizarListas(false); }, 0);
    return () => {
      window.clearTimeout(timer);
      requisicaoAtual.current += 1;
    };
  }, [atualizarListas]);

  useEffect(() => {
    let ativo = true;
    Promise.all([buscarProdutosCardapio(), buscarMetodosDePagamento(), consultarPrecoKg()])
      .then(([categorias, opcoes, configuracao]) => {
        if (!ativo) return;
        setProdutos((Array.isArray(categorias) ? categorias : [])
          .flatMap((categoria) => categoria.produtos || []));
        setMetodos(Array.isArray(opcoes) ? opcoes : []);
        setPrecoKg(configuracao?.preco_kg ?? null);
      })
      .catch((error) => { if (ativo) toast.error(mensagemErro(error)); });
    return () => { ativo = false; };
  }, []);

  // Reenvia a MESMA chave após falha de rede: evita abrir duas comandas
  // quando o servidor persistiu a operação, mas a resposta se perdeu.
  const requisitar = async (tipo, payload, enviar) => {
    const assinatura = JSON.stringify(payload);
    const anterior = chavesReenvio.current.get(tipo);
    const chave = anterior?.assinatura === assinatura
      ? anterior.chave
      : gerarChaveIdempotencia();
    chavesReenvio.current.set(tipo, { assinatura, chave });

    try {
      const resultado = await enviar(chave);
      chavesReenvio.current.delete(tipo);
      return resultado;
    } catch (error) {
      if (error?.response) chavesReenvio.current.delete(tipo);
      throw error;
    }
  };

  const abrirModalComanda = (mesaId = '') => {
    if (!hasPermission('comandas.criar')) return;
    chavesReenvio.current.delete('abrir');
    setNova({ nome_cliente: '', referencia: '', mesa_id: mesaId === null ? '' : String(mesaId), numero_papel: '' });
    setModal('abrir');
  };

  const abrirModalMesa = () => {
    if (!hasPermission('mesas.criar')) return;
    chavesReenvio.current.delete('mesa');
    setNovaMesa({ nome: '', capacidade: '', descricao: '' });
    setModal('mesa');
  };

  const selecionarComanda = async (id) => {
    setMostrarCancelar(false);
    setMotivoCancelar('');
    setDevolucaoRealizada(false);
    setSelecionada(null);
    setCarregandoDetalhe(true);
    setModal('detalhe');
    try {
      const dados = await detalharComanda(id);
      setSelecionada(dados);
      setPagamentos([{
        metodo_pagamento_id: '',
        valor: Number(dados.total) > 0 ? String(dados.total) : ''
      }]);
    } catch (error) {
      toast.error(mensagemErro(error));
      setModal(null);
    } finally {
      setCarregandoDetalhe(false);
    }
  };

  const executar = async (acao, sucesso) => {
    if (ocupado) return;
    setOcupado(true);
    try {
      await acao();
      await atualizarListas();
      toast.success(sucesso);
    } catch (error) {
      toast.error(mensagemErro(error));
    } finally {
      setOcupado(false);
    }
  };

  const textoProduto = buscaProduto.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const produtosEncontrados = textoProduto && !produtoId
    ? produtos.filter((p) => (p.nome || '').normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(textoProduto)).slice(0, 8)
    : [];
  const escolhido = produtos.find((p) => String(p.id) === String(produtoId));
  const gramasDigitadas = /^\d{1,3}([,.]\d{1,3})?$/.test(pesagem.peso_kg)
    ? Math.round(Number(pesagem.peso_kg.replace(',', '.')) * 1000) : 0;
  const totalPeso = precoKg && gramasDigitadas
    ? Math.round(gramasDigitadas * Math.round(Number(precoKg) * 100) / 1000) / 100
    : null;

  const totalAReceber = paraCentavos(selecionada?.total);
  const valoresPagamentos = pagamentos.map((pagamento) => paraCentavos(pagamento.valor));
  const todasParcelasValidas = valoresPagamentos.every((valor) => valor !== null && valor > 0);
  const somaPagamentos = valoresPagamentos.reduce((soma, valor) => soma + (valor || 0), 0);
  const saldoPagamento = (totalAReceber ?? 0) - somaPagamentos;
  const metodosIds = pagamentos.map((item) => String(item.metodo_pagamento_id));
  const pagamentosValidos = totalAReceber > 0 && todasParcelasValidas &&
    metodosIds.every((id) => id !== '') &&
    new Set(metodosIds).size === pagamentos.length &&
    saldoPagamento === 0;
  const atualizarParcela = (indice, campo, valor) => {
    setPagamentos((anterior) => recalcularPagamentoRestante(
      anterior.map((item, i) => i === indice
        ? { ...item, [campo]: valor,
            // Editar manualmente o valor desliga o preenchimento automático.
            ...(campo === 'valor' ? { preencherRestante: false } : {}) }
        : item
      ),
      totalAReceber
    ));
  };

  const alternarRestante = (indice, marcado) => {
    setPagamentos((anterior) => recalcularPagamentoRestante(
      anterior.map((item, i) => ({
        ...item,
        // Uma única forma pode usar automaticamente o saldo disponível.
        preencherRestante: marcado && i === indice
      })),
      totalAReceber
    ));
  };

  const removerParcela = (indice) => {
    setPagamentos((anterior) => recalcularPagamentoRestante(
      anterior.filter((_, i) => i !== indice).map((item, i) => (
        i === 0 ? { ...item, preencherRestante: false } : item
      )),
      totalAReceber
    ));
  };

  const mesasVisiveis = mesas.filter((mesa) =>
    filtroMesas === 'todas' ||
    (filtroMesas === 'livres' && !mesa.comanda_aberta_id) ||
    (filtroMesas === 'ocupadas' && Boolean(mesa.comanda_aberta_id))
  );

  const handleAbrir = (event) => {
    event.preventDefault();
    executar(async () => {
      const dados = {
        nome_cliente: nova.nome_cliente,
        referencia: nova.referencia,
        mesa_id: nova.mesa_id ? Number(nova.mesa_id) : null,
        numero_papel: nova.numero_papel
      };
      const criada = await requisitar('abrir', dados, (chave) => abrirComanda(dados, chave));
      await selecionarComanda(criada.id);
    }, 'Comanda aberta.');
  };

  const handleMesa = (event) => {
    event.preventDefault();
    executar(async () => {
      const dados = {
        nome: novaMesa.nome,
        descricao: novaMesa.descricao,
        capacidade: novaMesa.capacidade === '' ? null : Number(novaMesa.capacidade)
      };
      await requisitar('mesa', dados, (chave) => criarMesa(dados, chave));
      setModal(null);
    }, 'Mesa cadastrada.');
  };

  const handleProduto = (event) => {
    event.preventDefault();
    if (!selecionada) return;
    executar(async () => {
      const id = selecionada.id;
      const dados = { produto_id: Number(produtoId), quantidade: Number(quantidade) };
      await requisitar('produto:' + id, dados, (chave) =>
        lancarProduto(id, dados.produto_id, dados.quantidade, chave));
      setSelecionada(await detalharComanda(selecionada.id));
      setQuantidade('1');
      setBuscaProduto('');
      setProdutoId('');
    }, 'Produto lançado.');
  };

  const handlePeso = (event) => {
    event.preventDefault();
    if (!selecionada) return;
    executar(async () => {
      const id = selecionada.id;
      const dados = { descricao: pesagem.descricao, peso_kg: pesagem.peso_kg };
      await requisitar('peso:' + id, dados, (chave) =>
        lancarPeso(id, dados.descricao, dados.peso_kg, chave));
      setSelecionada(await detalharComanda(id));
      setPesagem({ descricao: 'Buffet por peso', peso_kg: '' });
    }, 'Consumo por peso lançado.');
  };

  const abrirEditarMesa = (mesa) => {
    setMesaEditada(mesa);
    setNovaMesa({ nome: mesa.nome, descricao: mesa.descricao || '',
      capacidade: mesa.capacidade == null ? '' : String(mesa.capacidade) });
    setModal('editar-mesa');
  };

  const handleEditarMesa = (event) => {
    event.preventDefault();
    if (!mesaEditada) return;
    executar(async () => {
      const id = mesaEditada.id;
      const dados = { nome: novaMesa.nome, descricao: novaMesa.descricao,
        capacidade: novaMesa.capacidade === '' ? null : Number(novaMesa.capacidade) };
      await requisitar('editar-mesa:' + id, dados, (chave) => editarMesa(id, dados, chave));
      setMesaEditada(null);
      setModal(null);
    }, 'Mesa atualizada.');
  };

  const handleDesativarMesa = async () => {
    if (!mesaEditada) return;
    const confirmado = await solicitarConfirmacao({
      titulo: 'Desativar mesa?',
      texto: 'A mesa deixará de aparecer no atendimento. O histórico será mantido.',
      perigo: true
    });
    if (!confirmado) return;
    executar(async () => {
      await requisitar('desativar-mesa:' + mesaEditada.id, {}, (chave) =>
        desativarMesa(mesaEditada.id, chave));
      setMesaEditada(null);
      setModal(null);
    }, 'Mesa desativada.');
  };

  const handleConfigurarPreco = (event) => {
    event.preventDefault();
    executar(async () => {
      const preco_kg = precoKgEdicao.trim();
      const resposta = await requisitar('configurar-preco', { preco_kg }, (chave) =>
        configurarPrecoKg(preco_kg, chave));
      setPrecoKg(resposta.preco_kg);
      setModal(null);
    }, 'Preço por kg atualizado.');
  };

  const handleCancelar = async (event) => {
    event.preventDefault();
    if (!selecionada) return;
    const confirmado = await solicitarConfirmacao({
      titulo: 'Cancelar comanda #' + selecionada.id + '?',
      texto: 'A operação ficará registrada e será retirada do faturamento. Não é possível desfazer.',
      perigo: true
    });
    if (!confirmado) return;
    executar(async () => {
      const id = selecionada.id;
      const dados = { motivo: motivoCancelar,
        devolucao_realizada: selecionada.status === 'fechada' ? devolucaoRealizada : false };
      await requisitar('cancelar:' + id, dados, (chave) => cancelarComanda(id, dados, chave));
      setSelecionada(await detalharComanda(id));
      setMostrarCancelar(false);
    }, 'Comanda cancelada e registrada no relatório de canceladas.');
  };

  const handleRemover = async (item) => {
    if (!selecionada) return;
    const confirmado = await solicitarConfirmacao({
      titulo: 'Estornar item?',
      texto: 'O item "' + item.descricao + '" será retirado do total da comanda.',
      perigo: true
    });
    if (!confirmado) return;
    executar(async () => {
      const id = selecionada.id;
      await requisitar('remover:' + id + ':' + item.id, {}, (chave) =>
        removerItem(id, item.id, chave));
      setSelecionada(await detalharComanda(selecionada.id));
    }, 'Item estornado.');
  };

  const handleFechar = async (event) => {
    event.preventDefault();
    if (!selecionada || !pagamentosValidos) return;
    const parcelas = pagamentos.map((item, indice) => {
      const metodo = metodos.find((m) => String(m.id) === String(item.metodo_pagamento_id));
      return {
        nome: metodo?.nome || 'Forma de pagamento',
        valor: valoresPagamentos[indice] / 100
      };
    });
    const confirmado = await solicitarConfirmacao({
      titulo: 'Confirmar recebimento?',
      conteudo: montarResumoRecebimento(parcelas, totalAReceber / 100)
    });
    if (!confirmado) return;
    executar(async () => {
      const id = selecionada.id;
      const dados = {
        pagamentos: pagamentos.map((item, indice) => ({
          metodo_pagamento_id: Number(item.metodo_pagamento_id),
          valor: (valoresPagamentos[indice] / 100).toFixed(2)
        }))
      };
      await requisitar('fechar:' + id, dados, (chave) =>
        fecharComanda(id, dados.pagamentos, chave));
      setSelecionada(await detalharComanda(id));
      setPagamentos([{ metodo_pagamento_id: '', valor: '' }]);
    }, 'Comanda fechada. Mesa liberada.');
  };

  return (
    <div className={styles.pagina}>
      <header className={styles.cabecalho}>
        <div>
          <h1>Gestão de comandas</h1>
          <p>Atendimento de balcão e ocupação das mesas.</p>
        </div>
        <div className={styles.acoesCabecalho}>
          {hasPermission('comandas.configurar_preco_kg') && (
            <button type="button" className={styles.botaoSecundario}
              onClick={() => { setPrecoKgEdicao(precoKg == null ? '' : String(precoKg)); setModal('preco-kg'); }}
              disabled={ocupado}>
              <Settings2 size={16} aria-hidden="true" /> Preço do kg
            </button>
          )}
          <button type="button" className={styles.botaoSecundario} onClick={() => atualizarListas()} disabled={ocupado || carregando}>
            <RefreshCw size={16} aria-hidden="true" /> Atualizar
          </button>
        </div>
      </header>

      {erroLista && <div className={styles.erro} role="alert">{erroLista}</div>}

      <div className={styles.grade}>
        <section className={styles.painel} aria-labelledby="titulo-comandas">
          <div className={styles.painelTopo}>
            <div className={styles.painelIdentidade}>
              <ClipboardList size={20} aria-hidden="true" />
              <h2 id="titulo-comandas">Comandas</h2>
            </div>
            <div className={styles.acoesPainel}>
              <label className={styles.filtro}>
                <span className={styles.srOnly}>Filtrar comandas</span>
                <select aria-label="Filtrar comandas" value={filtro}
                  onChange={(e) => { setPagina(1); setFiltro(e.target.value); }}>
                  <option value="aberta">Abertas</option>
                  <option value="fechada">Fechadas</option>
                  <option value="cancelada">Canceladas</option>
                  <option value="">Todas</option>
                </select>
                <ChevronDown size={16} className={styles.iconeFiltro} aria-hidden="true" />
              </label>
              {hasPermission('comandas.criar') && (
                <button className={styles.botaoPrimario} type="button" onClick={() => abrirModalComanda()} disabled={ocupado}>
                  <Plus size={16} aria-hidden="true" /> Abrir comanda
                </button>
              )}
            </div>
          </div>
          <div className={styles.subBarra}>
            <span aria-live="polite">
              {paginacao.total === 0
                ? 'Nenhuma comanda neste filtro'
                : `Exibindo ${(paginacao.page - 1) * paginacao.per_page + 1}–${(paginacao.page - 1) * paginacao.per_page + comandas.length} de ${paginacao.total} comandas`}
            </span>
          </div>
          {carregando ? <p className={styles.estado}>Carregando comandas...</p>
            : comandas.length === 0 ? <p className={styles.estado}>Nenhuma comanda neste filtro.</p>
              : (
                <ul className={styles.listaComandas}>
                  {comandas.map((comanda) => (
                    <li key={comanda.id}>
                      <button type="button" className={styles.cartaoComanda}
                        onClick={() => selecionarComanda(comanda.id)}
                      >
                        <span className={styles.itemTexto}>
                          <strong>Comanda #{comanda.id}</strong>
                          <small>
                            {comanda.mesa_nome || 'Balcão'}
                            {comanda.referencia && comanda.referencia !== (comanda.mesa_nome || 'Balcão') ? ' · ' + comanda.referencia : ''}
                            {comanda.nome_cliente ? ' · ' + comanda.nome_cliente : ''}
                            {comanda.numero_papel ? ' · Papel ' + comanda.numero_papel : ''}
                          </small>
                        </span>
                        <span className={styles.itemDireita}>
                          <strong>{moeda(comanda.total)}</strong>
                          <small className={comanda.status === 'aberta' ? styles.statusAberta : comanda.status === 'cancelada' ? styles.statusCancelada : styles.statusFechada}>
                            {comanda.status === 'aberta' ? 'Aberta' : comanda.status === 'cancelada' ? 'Cancelada' : 'Fechada'}
                          </small>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
          <nav className={styles.paginacao} aria-label="Paginação das comandas">
            <label className={styles.filtro}>
              <span className={styles.srOnly}>Comandas por página</span>
              <select aria-label="Comandas por página" value={porPagina}
                onChange={(e) => { setPagina(1); setPorPagina(Number(e.target.value)); }}
                disabled={carregando}>
                <option value={20}>20 por página</option>
                <option value={50}>50 por página</option>
                <option value={100}>100 por página</option>
              </select>
              <ChevronDown size={16} className={styles.iconeFiltro} aria-hidden="true" />
            </label>
            <div className={styles.navegacaoPaginas}>
              <button type="button" className={styles.controlePagina}
                onClick={() => setPagina(1)}
                aria-label="Primeira página" title="Primeira página"
                disabled={ocupado || carregando || paginacao.page <= 1}>
                <ChevronsLeft size={18} aria-hidden="true" />
              </button>
              <button type="button" className={styles.controlePagina}
                onClick={() => setPagina((atual) => Math.max(1, atual - 1))}
                aria-label="Página anterior" title="Página anterior"
                disabled={ocupado || carregando || paginacao.page <= 1}>
                <ChevronLeft size={18} aria-hidden="true" />
              </button>
              <span className={styles.indicadorPagina} aria-live="polite">
                {paginacao.page} de {paginacao.total_pages}
              </span>
              <button type="button" className={styles.controlePagina}
                onClick={() => setPagina((atual) => Math.min(paginacao.total_pages, atual + 1))}
                aria-label="Próxima página" title="Próxima página"
                disabled={ocupado || carregando || paginacao.page >= paginacao.total_pages}>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
              <button type="button" className={styles.controlePagina}
                onClick={() => setPagina(paginacao.total_pages)}
                aria-label="Última página" title="Última página"
                disabled={ocupado || carregando || paginacao.page >= paginacao.total_pages}>
                <ChevronsRight size={18} aria-hidden="true" />
              </button>
            </div>
          </nav>
        </section>

        <section className={styles.painel} aria-labelledby="titulo-mesas">
          <div className={styles.painelTopo}>
            <div className={styles.painelIdentidade}>
              <Armchair size={20} aria-hidden="true" />
              <h2 id="titulo-mesas">Mesas</h2>
            </div>
            <div className={styles.acoesPainel}>
              <label className={styles.filtro}>
                <span className={styles.srOnly}>Filtrar mesas</span>
                <select aria-label="Filtrar mesas" value={filtroMesas} onChange={(e) => setFiltroMesas(e.target.value)}>
                  <option value="todas">Todas</option>
                  <option value="livres">Livres</option>
                  <option value="ocupadas">Ocupadas</option>
                </select>
                <ChevronDown size={16} className={styles.iconeFiltro} aria-hidden="true" />
              </label>
              {hasPermission('mesas.criar') && (
                <button className={styles.botaoPrimario} type="button" onClick={abrirModalMesa} disabled={ocupado}>
                  <Plus size={16} aria-hidden="true" /> Adicionar mesa
                </button>
              )}
            </div>
          </div>
          <div className={styles.subBarra}>
            <span>{mesasVisiveis.length} de {mesas.length} mesas cadastradas</span>
            <span className={styles.legenda}>Livre / Ocupada</span>
          </div>
          <div className={styles.gradeMesas}>
            {filtroMesas === 'todas' && hasPermission('comandas.criar') && (
              <button
                type="button"
                className={`${styles.cartaoMesa} ${styles.cartaoBalcao}`}
                onClick={() => abrirModalComanda()}
                disabled={ocupado}
                aria-label="Balcão: abrir comanda para atendimento direto"
              >
                <span className={styles.mesaRotulo}>ATENDIMENTO</span>
                <ShoppingBag size={22} className={styles.iconeBalcao} aria-hidden="true" />
                <strong className={styles.nomeBalcao}>Balcão</strong>
                <small className={styles.mesaEstado}>Venda direta</small>
              </button>
            )}
            {carregando ? <p className={styles.estado}>Carregando mesas...</p>
              : mesasVisiveis.length === 0 ? (
                <p className={styles.estado}>{mesas.length === 0 ? 'Cadastre uma mesa para começar.' : 'Nenhuma mesa neste filtro.'}</p>
              ) : mesasVisiveis.map((mesa) => {
                const ocupada = Boolean(mesa.comanda_aberta_id);
                const identificacao = mesa.nome.replace(/^mesa\s+/i, '').trim() || mesa.nome;
                const valor = mesa.total == null ? null : moeda(mesa.total);
                const detalhes = [
                  mesa.capacidade ? mesa.capacidade + ' lugares' : '',
                  mesa.descricao
                ].filter(Boolean).join(' · ');

                return (
                  <div key={mesa.id} className={styles.mesaItem}>
                    <button
                    type="button"
                    className={ocupada ? styles.cartaoMesaOcupada : styles.cartaoMesa}
                    onClick={() => ocupada
                      ? selecionarComanda(mesa.comanda_aberta_id)
                      : abrirModalComanda(mesa.id)}
                    disabled={ocupado || (!ocupada && !hasPermission('comandas.criar'))}
                    aria-label={ocupada
                      ? `${mesa.nome}, ocupada, CMD #${mesa.comanda_aberta_id}, ${valor || 'valor indisponível'}`
                      : `${mesa.nome}, livre`}
                    title={detalhes || (ocupada ? 'Abrir comanda da mesa' : 'Abrir comanda nesta mesa')}
                  >
                    <span className={styles.mesaRotulo}>MESA</span>
                    <strong className={styles.mesaNumero}>{identificacao}</strong>
                    {ocupada ? (
                      <span className={styles.dadosMesaOcupada}>
                        <span className={styles.mesaCmd}>
                          <ClipboardList size={12} aria-hidden="true" />
                          CMD #{mesa.comanda_aberta_id}
                        </span>
                        <span className={styles.mesaValor} title={valor || 'Valor indisponível'}>
                          {valor || '—'}
                        </span>
                      </span>
                    ) : (
                      <span className={styles.mesaEstado}>LIVRE</span>
                    )}
                    {detalhes && <small className={styles.mesaDetalhes} title={detalhes}>{detalhes}</small>}
                    </button>
                    {(hasPermission('mesas.editar') || hasPermission('mesas.desativar')) && (
                      <button type="button" className={styles.editarMesa}
                        onClick={() => abrirEditarMesa(mesa)} disabled={ocupado}
                        aria-label={'Editar ' + mesa.nome} title={'Editar ' + mesa.nome}>
                        <Pencil size={14} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        </section>
      </div>

      {modal === 'abrir' && (
        <ComandasModal titulo="Abrir comanda" onClose={() => setModal(null)} ocupado={ocupado}>
          <form className={styles.formulario} onSubmit={handleAbrir}>
            <p className={styles.ajuda}>Selecione uma mesa cadastrada ou utilize Balcão para venda direta.</p>
            <label>Local de atendimento
              <select value={nova.mesa_id} onChange={(e) => setNova({ ...nova, mesa_id: e.target.value })}>
                <option value="">Balcão</option>
                {mesas.map((mesa) => (
                  <option key={mesa.id} value={mesa.id} disabled={Boolean(mesa.comanda_aberta_id)}>
                    {mesa.nome}{mesa.comanda_aberta_id ? ' (ocupada)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label>Nome do cliente (opcional)
              <input value={nova.nome_cliente} maxLength={100} placeholder="Nome para identificar a comanda"
                onChange={(e) => setNova({ ...nova, nome_cliente: e.target.value })} />
            </label>
            <label>Número da comanda de papel (opcional)
              <input value={nova.numero_papel} maxLength={30} placeholder="Ex.: 105"
                onChange={(e) => setNova({ ...nova, numero_papel: e.target.value })} />
              <small className={styles.ajuda}>Para identificar o papel usado no salão. Não substitui o número interno.</small>
            </label>
            <label>Referência (opcional)
              <input value={nova.referencia} maxLength={80} placeholder="Ex.: pedido para viagem"
                onChange={(e) => setNova({ ...nova, referencia: e.target.value })} />
            </label>
            <div className={styles.acoesModal}>
              <button type="button" className={styles.botaoSecundario} disabled={ocupado} onClick={() => setModal(null)}>Cancelar</button>
              <button type="submit" className={styles.botaoPrimario} disabled={ocupado}>Abrir comanda</button>
            </div>
          </form>
        </ComandasModal>
      )}

      {modal === 'mesa' && (
        <ComandasModal titulo="Adicionar mesa" onClose={() => setModal(null)} ocupado={ocupado}>
          <form className={styles.formulario} onSubmit={handleMesa}>
            <label>Identificação da mesa
              <input required maxLength={60} value={novaMesa.nome} placeholder="Ex.: Mesa 01"
                onChange={(e) => setNovaMesa({ ...novaMesa, nome: e.target.value })} />
            </label>
            <label>Capacidade (opcional)
              <input type="number" min="1" max="100" value={novaMesa.capacidade} placeholder="Ex.: 4"
                onChange={(e) => setNovaMesa({ ...novaMesa, capacidade: e.target.value })} />
            </label>
            <label>Descrição (opcional)
              <input maxLength={160} value={novaMesa.descricao} placeholder="Ex.: próximo à janela"
                onChange={(e) => setNovaMesa({ ...novaMesa, descricao: e.target.value })} />
            </label>
            <div className={styles.acoesModal}>
              <button type="button" className={styles.botaoSecundario} disabled={ocupado} onClick={() => setModal(null)}>Cancelar</button>
              <button type="submit" className={styles.botaoPrimario} disabled={ocupado}>Salvar mesa</button>
            </div>
          </form>
        </ComandasModal>
      )}

      {modal === 'editar-mesa' && mesaEditada && (
        <ComandasModal titulo={'Editar ' + mesaEditada.nome} onClose={() => setModal(null)} ocupado={ocupado}>
          <form className={styles.formulario} onSubmit={handleEditarMesa}>
            <label>Identificação da mesa
              <input required maxLength={60} value={novaMesa.nome}
                disabled={!hasPermission('mesas.editar')}
                onChange={(e) => setNovaMesa({ ...novaMesa, nome: e.target.value })} />
            </label>
            <label>Capacidade (opcional)
              <input type="number" min="1" max="100" value={novaMesa.capacidade}
                disabled={!hasPermission('mesas.editar')}
                onChange={(e) => setNovaMesa({ ...novaMesa, capacidade: e.target.value })} />
            </label>
            <label>Descrição (opcional)
              <input maxLength={160} value={novaMesa.descricao}
                disabled={!hasPermission('mesas.editar')}
                onChange={(e) => setNovaMesa({ ...novaMesa, descricao: e.target.value })} />
            </label>
            <div className={styles.acoesModal}>
              {hasPermission('mesas.desativar') && (
                <button type="button" className={styles.botaoPerigo}
                  onClick={handleDesativarMesa} disabled={ocupado || Boolean(mesaEditada.comanda_aberta_id)}>
                  Desativar mesa
                </button>
              )}
              <button type="button" className={styles.botaoSecundario} onClick={() => setModal(null)}>Voltar</button>
              {hasPermission('mesas.editar') && (
                <button type="submit" className={styles.botaoPrimario} disabled={ocupado}>Salvar alterações</button>
              )}
            </div>
            {mesaEditada.comanda_aberta_id && <small className={styles.ajuda}>Uma mesa ocupada não pode ser desativada.</small>}
          </form>
        </ComandasModal>
      )}

      {modal === 'preco-kg' && (
        <ComandasModal titulo="Configurar preço por kg" onClose={() => setModal(null)} ocupado={ocupado}>
          <form className={styles.formulario} onSubmit={handleConfigurarPreco}>
            <p className={styles.ajuda}>Este valor será usado automaticamente nos próximos lançamentos por peso.
              Os itens já registrados mantêm seu preço original.</p>
            <label>Preço por quilograma (R$)
              <input required inputMode="decimal" placeholder="79,90" value={precoKgEdicao}
                onChange={(e) => setPrecoKgEdicao(e.target.value)} />
            </label>
            <div className={styles.acoesModal}>
              <button type="button" className={styles.botaoSecundario} onClick={() => setModal(null)}>Voltar</button>
              <button type="submit" className={styles.botaoPrimario} disabled={ocupado || !precoKgEdicao.trim()}>Salvar preço</button>
            </div>
          </form>
        </ComandasModal>
      )}

      {modal === 'detalhe' && (
        <ComandasModal titulo={selecionada ? 'Comanda #' + selecionada.id : 'Comanda'}
          onClose={() => setModal(null)} ocupado={ocupado} amplo
        >
          {carregandoDetalhe || !selecionada ? <p className={styles.estado}>Carregando detalhes...</p> : (
            <div className={styles.detalhe}>
              <div className={styles.resumo}>
                <div>
                  <span className={styles.ajuda}>
                    {selecionada.mesa_nome || 'Balcão'}
                    {selecionada.referencia && selecionada.referencia !== (selecionada.mesa_nome || 'Balcão') ? ' · ' + selecionada.referencia : ''}
                    {selecionada.numero_papel ? ' · Papel ' + selecionada.numero_papel : ''}
                    {' · ' + selecionada.status}
                  </span>
                  {selecionada.nome_cliente && <p>{selecionada.nome_cliente}</p>}
                </div>
                <strong className={styles.total}>{moeda(selecionada.total)}</strong>
              </div>

              <h3>Itens da comanda</h3>
              {selecionada.itens.length === 0 ? <p className={styles.estado}>Nenhum item lançado.</p> : (
                <ul className={styles.itens}>
                  {selecionada.itens.map((item) => (
                    <li key={item.id}>
                      <span className={styles.itemTexto}>
                        <strong>{item.peso_kg ? item.descricao : item.quantidade + '× ' + item.descricao}</strong>
                        <small>{item.peso_kg
                          ? Number(item.peso_kg).toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + ' kg × ' + moeda(item.preco_kg) + '/kg'
                          : moeda(item.preco_unitario) + ' por unidade'}</small>
                      </span>
                      <span className={styles.itemDireita}>
                        <strong>{moeda(item.subtotal)}</strong>
                        {selecionada.status === 'aberta' && hasPermission('comandas.remover_item') && (
                          <button className={styles.botaoTextoPerigo} type="button" disabled={ocupado}
                            onClick={() => handleRemover(item)}>Estornar</button>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {selecionada.status === 'aberta' ? (
                <>
                  <div className={styles.gradeFormularios}>
                    {hasPermission('comandas.lancar') && (
                      <form className={styles.formularioSecundario} onSubmit={handleProduto}>
                        <h3>Lançar produto</h3>
                        <label>Buscar produto pelo nome
                          <input type="search" autoComplete="off" value={buscaProduto}
                            placeholder="Digite o nome do produto"
                            onChange={(e) => { setBuscaProduto(e.target.value); setProdutoId(''); }} />
                        </label>
                        {escolhido && (
                          <div className={styles.produtoSelecionado}>
                            <span><strong>{escolhido.nome}</strong> · {moeda(escolhido.preco)}</span>
                            <button type="button" onClick={() => { setProdutoId(''); setBuscaProduto(''); }}>Trocar</button>
                          </div>
                        )}
                        {textoProduto && !produtoId && (
                          <ul className={styles.resultadosBusca} aria-label="Resultados da busca de produtos">
                            {produtosEncontrados.length === 0 ? (
                              <li className={styles.ajuda}>Nenhum produto encontrado.</li>
                            ) : produtosEncontrados.map((produto) => (
                              <li key={produto.id}>
                                <button type="button"
                                  onClick={() => { setProdutoId(String(produto.id)); setBuscaProduto(produto.nome); }}>
                                  <span>{produto.nome}</span><strong>{moeda(produto.preco)}</strong>
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                        <label>Quantidade
                          <input type="number" min="1" max="1000" required value={quantidade}
                            onChange={(e) => setQuantidade(e.target.value)} />
                        </label>
                        <button type="submit" className={styles.botaoPrimario} disabled={ocupado || !produtoId}>Adicionar produto</button>
                      </form>
                    )}
                    {hasPermission('comandas.lancar_manual') && (
                      <form className={styles.formularioSecundario} onSubmit={handlePeso}>
                        <h3>Lançamento por peso</h3>
                        <label>Descrição
                          <input required maxLength={120} value={pesagem.descricao}
                            onChange={(e) => setPesagem({ ...pesagem, descricao: e.target.value })} />
                        </label>
                        <div className={styles.camposDuplos}>
                          <label>Peso (kg)
                            <input required inputMode="decimal" placeholder="1,589"
                              value={pesagem.peso_kg}
                              onChange={(e) => setPesagem({ ...pesagem, peso_kg: e.target.value })} />
                          </label>
                          <div className={styles.precoPorKg}>
                            <span>Preço cadastrado/kg</span>
                            <strong>{precoKg == null ? 'Não configurado' : moeda(precoKg)}</strong>
                          </div>
                        </div>
                        {totalPeso !== null && <p className={styles.ajuda}>Total estimado: <strong>{moeda(totalPeso)}</strong></p>}
                        {precoKg == null && <p className={styles.erroPreco}>Peça ao responsável para configurar o preço por kg.</p>}
                        <button type="submit" className={styles.botaoPrimario}
                          disabled={ocupado || precoKg == null || !pesagem.peso_kg.trim()}>
                          Adicionar consumo
                        </button>
                      </form>
                    )}
                  </div>

                  {hasPermission('comandas.fechar') && (
                    <form className={styles.fechamento} onSubmit={handleFechar}>
                      <div className={styles.cabecalhoPagamento}>
                        <h3>Receber e fechar</h3>
                        <strong>Total a receber: {moeda(selecionada.total)}</strong>
                      </div>
                      <div className={styles.listaFormas}>
                        {pagamentos.map((pagamento, indice) => (
                          <div className={styles.linhaPagamento} key={indice}>
                            <label>Forma de pagamento {indice + 1}
                              <select required value={pagamento.metodo_pagamento_id}
                                onChange={(e) => atualizarParcela(indice, 'metodo_pagamento_id', e.target.value)}>
                                <option value="">Selecione</option>
                                {metodos.map((metodo) => (
                                  <option key={metodo.id} value={metodo.id}
                                    disabled={pagamentos.some((outro, i) =>
                                      i !== indice && String(outro.metodo_pagamento_id) === String(metodo.id))}>
                                    {metodo.nome}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <div className={styles.campoValorPagamento}>
                              <label>Valor (R$)
                                <input required inputMode="decimal" placeholder="Ex.: 30,00"
                                  value={pagamento.valor}
                                  readOnly={Boolean(pagamento.preencherRestante)}
                                  onChange={(e) => atualizarParcela(indice, 'valor', e.target.value)} />
                              </label>
                              {indice > 0 && (
                                <label className={styles.preencherRestante}>
                                  <input type="checkbox" checked={Boolean(pagamento.preencherRestante)}
                                    onChange={(e) => alternarRestante(indice, e.target.checked)} />
                                  <span>Preencher valor restante</span>
                                </label>
                              )}
                            </div>
                            {pagamentos.length > 1 && (
                              <button type="button" className={styles.removerForma}
                                onClick={() => removerParcela(indice)}>
                                Remover
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                      <div className={styles.resumoPagamento}>
                        <button type="button" className={styles.botaoSecundario}
                          disabled={ocupado || pagamentos.length >= Math.min(metodos.length, 10)}
                          onClick={() => setPagamentos((atual) =>
                            [...atual, { metodo_pagamento_id: '', valor: '' }])}>
                          <Plus size={16} aria-hidden="true" /> Outra forma de pagamento
                        </button>
                        <div className={styles.saldoPagamento} aria-live="polite">
                          <span>Informado: {moeda(somaPagamentos / 100)}</span>
                          <strong className={pagamentosValidos ? styles.saldoConferido : styles.saldoPendente}>
                            {saldoPagamento >= 0
                              ? 'Falta: ' + moeda(saldoPagamento / 100)
                              : 'Excesso: ' + moeda(Math.abs(saldoPagamento) / 100)}
                          </strong>
                        </div>
                      </div>
                      <button type="submit" className={styles.botaoPrimario}
                        disabled={ocupado || !pagamentosValidos}>
                        Confirmar recebimento e fechar
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <div className={styles.pagamento}>
                  <strong>{selecionada.status === 'cancelada' ? 'Comanda cancelada' : 'Pagamento registrado'}</strong>
                  {selecionada.pagamento && (
                    <div className={styles.formasRegistradas}>
                      {(selecionada.pagamento.formas?.length
                        ? selecionada.pagamento.formas
                        : [{ metodo_nome: selecionada.pagamento.metodo_nome,
                             valor: selecionada.pagamento.valor }]).map((forma, indice) => (
                        <p key={indice}>
                          <span>{forma.metodo_nome || 'Forma de pagamento'}</span>
                          <strong>{moeda(forma.valor)}</strong>
                        </p>
                      ))}
                      <p className={styles.totalRegistrado}>
                        <span>Total recebido</span>
                        <strong>{moeda(selecionada.pagamento.valor)}</strong>
                      </p>
                    </div>
                  )}
                  {selecionada.estorno && (
                    <p><strong>Devolução registrada:</strong> {moeda(selecionada.estorno.valor)}</p>
                  )}
                  {selecionada.motivo_cancelamento && <p>Motivo: {selecionada.motivo_cancelamento}</p>}
                  <small>{selecionada.status === 'cancelada'
                    ? (selecionada.estorno
                      ? 'Comanda excluída do faturamento. Devolução registrada fora do sistema.'
                      : 'Comanda cancelada sem pagamento registrado.')
                    : 'Comanda fechada. Não é possível alterar os itens.'}</small>
                </div>
              )}

              {selecionada.status !== 'cancelada' && hasPermission('comandas.cancelar') && (
                <div className={styles.areaCancelar}>
                  {!mostrarCancelar ? (
                    <button type="button" className={styles.botaoTextoPerigo}
                      onClick={() => setMostrarCancelar(true)}>Cancelar comanda</button>
                  ) : (
                    <form className={styles.formulario} onSubmit={handleCancelar}>
                      <h3>Cancelar comanda #{selecionada.id}</h3>
                      <label>Motivo do cancelamento
                        <textarea required minLength={5} maxLength={240} value={motivoCancelar}
                          onChange={(e) => setMotivoCancelar(e.target.value)} />
                      </label>
                      {selecionada.status === 'fechada' && (
                        <label className={styles.checkDevolucao}>
                          <input type="checkbox" checked={devolucaoRealizada}
                            onChange={(e) => setDevolucaoRealizada(e.target.checked)} />
                          Confirmo que devolvi integralmente {moeda(selecionada.pagamento?.valor)} ao cliente
                          fora do sistema (dinheiro, Pix ou cartão).
                        </label>
                      )}
                      <p className={styles.ajuda}>Esta ação é irreversível, fica auditada e retira a venda do faturamento.
                        O sistema não transfere nem estorna pagamentos automaticamente.</p>
                      <div className={styles.acoesModal}>
                        <button type="button" className={styles.botaoSecundario}
                          onClick={() => setMostrarCancelar(false)}>Voltar</button>
                        <button type="submit" className={styles.botaoPerigo}
                          disabled={ocupado || motivoCancelar.trim().length < 5 ||
                            (selecionada.status === 'fechada' && !devolucaoRealizada)}>
                          Confirmar cancelamento
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </ComandasModal>
      )}
    </div>
  );
}
