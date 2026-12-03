'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Armchair, ChevronDown, ClipboardList, Plus, RefreshCw, ShoppingBag } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthContext } from '@/context/AuthContext.js';
import { buscarProdutosCardapio } from '@/services/produtosService.js';
import { buscarMetodosDePagamento } from '@/services/metodosPagamentoService.js';
import {
  listarComandas, detalharComanda, abrirComanda,
  listarMesas, criarMesa, gerarChaveIdempotencia, lancarProduto, lancarAvulso,
  removerItem, fecharComanda
} from '@/services/comandasService.js';
import ComandasModal from './ComandasModal.jsx';
import styles from './ComandasClient.module.css';

const moeda = (valor) => Number(valor || 0).toLocaleString('pt-BR', {
  style: 'currency', currency: 'BRL'
});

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
  const [comandas, setComandas] = useState([]);
  const [mesas, setMesas] = useState([]);
  const [selecionada, setSelecionada] = useState(null);
  const [modal, setModal] = useState(null);
  const [produtos, setProdutos] = useState([]);
  const [metodos, setMetodos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [carregandoDetalhe, setCarregandoDetalhe] = useState(false);
  const [erroLista, setErroLista] = useState('');
  const [nova, setNova] = useState({ nome_cliente: '', referencia: '', mesa_id: '' });
  const [novaMesa, setNovaMesa] = useState({ nome: '', capacidade: '', descricao: '' });
  const [produtoId, setProdutoId] = useState('');
  const [quantidade, setQuantidade] = useState('1');
  const [avulso, setAvulso] = useState({ descricao: '', quantidade: '1', preco_unitario: '' });
  const [metodoId, setMetodoId] = useState('');
  const requisicaoAtual = useRef(0);
  const chavesReenvio = useRef(new Map());

  const atualizarListas = useCallback(async () => {
    const atual = ++requisicaoAtual.current;
    setCarregando(true);
    try {
      const [dadosComandas, dadosMesas] = await Promise.all([
        listarComandas(filtro), listarMesas()
      ]);
      if (atual !== requisicaoAtual.current) return;
      setComandas(dadosComandas || []);
      setMesas(dadosMesas || []);
      setErroLista('');
    } catch (error) {
      if (atual === requisicaoAtual.current) setErroLista(mensagemErro(error));
    } finally {
      if (atual === requisicaoAtual.current) setCarregando(false);
    }
  }, [filtro]);

  useEffect(() => {
    const timer = window.setTimeout(() => { atualizarListas(); }, 0);
    return () => {
      window.clearTimeout(timer);
      requisicaoAtual.current += 1;
    };
  }, [atualizarListas]);

  useEffect(() => {
    let ativo = true;
    Promise.all([buscarProdutosCardapio(), buscarMetodosDePagamento()])
      .then(([categorias, opcoes]) => {
        if (!ativo) return;
        setProdutos((Array.isArray(categorias) ? categorias : [])
          .flatMap((categoria) => categoria.produtos || []));
        setMetodos(Array.isArray(opcoes) ? opcoes : []);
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
    setNova({ nome_cliente: '', referencia: '', mesa_id: mesaId === null ? '' : String(mesaId) });
    setModal('abrir');
  };

  const abrirModalMesa = () => {
    if (!hasPermission('mesas.criar')) return;
    chavesReenvio.current.delete('mesa');
    setNovaMesa({ nome: '', capacidade: '', descricao: '' });
    setModal('mesa');
  };

  const selecionarComanda = async (id) => {
    setSelecionada(null);
    setCarregandoDetalhe(true);
    setModal('detalhe');
    try {
      const dados = await detalharComanda(id);
      setSelecionada(dados);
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
        mesa_id: nova.mesa_id ? Number(nova.mesa_id) : null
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
    }, 'Produto lançado.');
  };

  const handleAvulso = (event) => {
    event.preventDefault();
    if (!selecionada) return;
    executar(async () => {
      const id = selecionada.id;
      const dados = {
        descricao: avulso.descricao,
        quantidade: Number(avulso.quantidade),
        preco_unitario: avulso.preco_unitario.replace(',', '.')
      };
      await requisitar('avulso:' + id, dados, (chave) =>
        lancarAvulso(id, dados.descricao, dados.quantidade, dados.preco_unitario, chave));
      setSelecionada(await detalharComanda(selecionada.id));
      setAvulso({ descricao: '', quantidade: '1', preco_unitario: '' });
    }, 'Lançamento registrado.');
  };

  const handleRemover = (item) => {
    if (!selecionada || !window.confirm('Estornar este item da comanda?')) return;
    executar(async () => {
      const id = selecionada.id;
      await requisitar('remover:' + id + ':' + item.id, {}, (chave) =>
        removerItem(id, item.id, chave));
      setSelecionada(await detalharComanda(selecionada.id));
    }, 'Item estornado.');
  };

  const handleFechar = (event) => {
    event.preventDefault();
    if (!selecionada || !window.confirm('Confirmar o pagamento e fechar esta comanda?')) return;
    executar(async () => {
      const id = selecionada.id;
      const dados = { metodo_pagamento_id: Number(metodoId) };
      await requisitar('fechar:' + id, dados, (chave) =>
        fecharComanda(id, dados.metodo_pagamento_id, chave));
      setSelecionada(await detalharComanda(selecionada.id));
      setMetodoId('');
    }, 'Comanda fechada. Mesa liberada.');
  };

  return (
    <div className={styles.pagina}>
      <header className={styles.cabecalho}>
        <div>
          <h1>Gestão de comandas</h1>
          <p>Atendimento de balcão e ocupação das mesas.</p>
        </div>
        <button type="button" className={styles.botaoSecundario} onClick={atualizarListas} disabled={ocupado || carregando}>
          <RefreshCw size={16} aria-hidden="true" /> Atualizar
        </button>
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
                <select aria-label="Filtrar comandas" value={filtro} onChange={(e) => setFiltro(e.target.value)}>
                  <option value="aberta">Abertas</option>
                  <option value="fechada">Fechadas</option>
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
            <span>{comandas.length} exibidas</span>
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
                          </small>
                        </span>
                        <span className={styles.itemDireita}>
                          <strong>{moeda(comanda.total)}</strong>
                          <small className={comanda.status === 'aberta' ? styles.statusAberta : styles.statusFechada}>
                            {comanda.status === 'aberta' ? 'Aberta' : 'Fechada'}
                          </small>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
          <p className={styles.rodapeLista}>Até 100 comandas recentes por filtro.</p>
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
                  <button
                    type="button"
                    key={mesa.id}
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
                        <strong>{item.quantidade}× {item.descricao}</strong>
                        <small>{moeda(item.preco_unitario)} por unidade</small>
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
                        <label>Produto do cardápio
                          <select required value={produtoId} onChange={(e) => setProdutoId(e.target.value)}>
                            <option value="">Selecione</option>
                            {produtos.map((produto) => (
                              <option key={produto.id} value={produto.id}>{produto.nome} · {moeda(produto.preco)}</option>
                            ))}
                          </select>
                        </label>
                        <label>Quantidade
                          <input type="number" min="1" max="1000" required value={quantidade}
                            onChange={(e) => setQuantidade(e.target.value)} />
                        </label>
                        <button type="submit" className={styles.botaoPrimario} disabled={ocupado || !produtoId}>Adicionar produto</button>
                      </form>
                    )}
                    {hasPermission('comandas.lancar_manual') && (
                      <form className={styles.formularioSecundario} onSubmit={handleAvulso}>
                        <h3>Lançamento avulso</h3>
                        <label>Descrição
                          <input required maxLength={120} value={avulso.descricao}
                            onChange={(e) => setAvulso({ ...avulso, descricao: e.target.value })} />
                        </label>
                        <div className={styles.camposDuplos}>
                          <label>Quantidade
                            <input type="number" min="1" max="1000" required value={avulso.quantidade}
                              onChange={(e) => setAvulso({ ...avulso, quantidade: e.target.value })} />
                          </label>
                          <label>Valor unitário (R$)
                            <input required inputMode="decimal" placeholder="0,00" value={avulso.preco_unitario}
                              onChange={(e) => setAvulso({ ...avulso, preco_unitario: e.target.value })} />
                          </label>
                        </div>
                        <button type="submit" className={styles.botaoPrimario} disabled={ocupado}>Adicionar consumo</button>
                      </form>
                    )}
                  </div>

                  {hasPermission('comandas.fechar') && (
                    <form className={styles.fechamento} onSubmit={handleFechar}>
                      <div>
                        <h3>Receber e fechar</h3>
                        <p className={styles.ajuda}>Total a receber: {moeda(selecionada.total)}</p>
                      </div>
                      <label>Forma de pagamento
                        <select required value={metodoId} onChange={(e) => setMetodoId(e.target.value)}>
                          <option value="">Selecione</option>
                          {metodos.map((metodo) => <option key={metodo.id} value={metodo.id}>{metodo.nome}</option>)}
                        </select>
                      </label>
                      <button type="submit" className={styles.botaoPrimario} disabled={ocupado || !metodoId || Number(selecionada.total) <= 0}>Confirmar pagamento</button>
                    </form>
                  )}
                </>
              ) : (
                <div className={styles.pagamento}>
                  <strong>Pagamento registrado</strong>
                  <p>{selecionada.pagamento?.metodo_nome || 'Forma de pagamento'} · {moeda(selecionada.pagamento?.valor)}</p>
                  <small>Comanda fechada. Não é possível alterar os itens.</small>
                </div>
              )}
            </div>
          )}
        </ComandasModal>
      )}
    </div>
  );
}
