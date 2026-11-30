'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuthContext } from '@/context/AuthContext.js';
import { buscarProdutosCardapio } from '@/services/produtosService.js';
import { buscarMetodosDePagamento } from '@/services/metodosPagamentoService.js';
import {
  listarComandas, detalharComanda, abrirComanda,
  lancarProduto, lancarAvulso, removerItem, fecharComanda
} from '@/services/comandasService.js';
import styles from './ComandasClient.module.css';

const moeda = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const erroDaApi = (error) => {
  if (error?.code === 'ERR_NETWORK') {
    return 'Não foi possível acessar a API. Verifique o endereço do backend, a rede do dispositivo e o CORS.';
  }
  return error?.response?.data?.message || error?.message || 'Não foi possível concluir a operação.';
};

export default function ComandasClient() {
  const { hasPermission } = useAuthContext();
  const [filtro, setFiltro] = useState('aberta');
  const [comandas, setComandas] = useState([]);
  const [selecionada, setSelecionada] = useState(null);
  const [produtos, setProdutos] = useState([]);
  const [metodos, setMetodos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [erroLista, setErroLista] = useState('');
  const [nova, setNova] = useState({ nome_cliente: '', referencia: '' });
  const [produtoId, setProdutoId] = useState('');
  const [quantidade, setQuantidade] = useState('1');
  const [avulso, setAvulso] = useState({ descricao: '', quantidade: '1', preco_unitario: '' });
  const [metodoId, setMetodoId] = useState('');

  const atualizarLista = useCallback(async () => {
    setCarregando(true);
    try {
      setComandas(await listarComandas(filtro));
      setErroLista('');
    } catch (error) {
      setErroLista(erroDaApi(error));
    } finally {
      setCarregando(false);
    }
  }, [filtro]);

  useEffect(() => {
    const timer = window.setTimeout(() => { atualizarLista(); }, 0);
    return () => window.clearTimeout(timer);
  }, [atualizarLista]);

  useEffect(() => {
    let ativo = true;
    Promise.all([buscarProdutosCardapio(), buscarMetodosDePagamento()])
      .then(([categorias, opcoes]) => {
        if (!ativo) return;
        setProdutos(
          (Array.isArray(categorias) ? categorias : [])
            .flatMap((categoria) => categoria.produtos || [])
        );
        setMetodos(Array.isArray(opcoes) ? opcoes : []);
      })
      .catch((error) => { if (ativo) toast.error(erroDaApi(error)); });
    return () => { ativo = false; };
  }, []);

  const selecionarComanda = async (id) => {
    try {
      const dados = await detalharComanda(id);
      setSelecionada(dados);
    } catch (error) {
      toast.error(erroDaApi(error));
    }
  };

  const executar = async (acao, mensagem) => {
    if (ocupado) return;
    setOcupado(true);
    try {
      await acao();
      await atualizarLista();
      toast.success(mensagem);
    } catch (error) {
      toast.error(erroDaApi(error));
    } finally {
      setOcupado(false);
    }
  };

  const handleAbrir = (event) => {
    event.preventDefault();
    executar(async () => {
      const criada = await abrirComanda(nova);
      setNova({ nome_cliente: '', referencia: '' });
      await selecionarComanda(criada.id);
    }, 'Comanda aberta.');
  };

  const handleProduto = (event) => {
    event.preventDefault();
    if (!selecionada) return;
    executar(async () => {
      await lancarProduto(selecionada.id, Number(produtoId), Number(quantidade));
      await selecionarComanda(selecionada.id);
      setQuantidade('1');
    }, 'Produto lançado.');
  };

  const handleAvulso = (event) => {
    event.preventDefault();
    if (!selecionada) return;
    executar(async () => {
      await lancarAvulso(
        selecionada.id, avulso.descricao, Number(avulso.quantidade),
        avulso.preco_unitario.replace(',', '.')
      );
      await selecionarComanda(selecionada.id);
      setAvulso({ descricao: '', quantidade: '1', preco_unitario: '' });
    }, 'Consumo avulso lançado.');
  };

  const handleRemover = (item) => {
    if (!selecionada || !window.confirm('Remover este lançamento da comanda?')) return;
    executar(async () => {
      await removerItem(selecionada.id, item.id);
      await selecionarComanda(selecionada.id);
    }, 'Lançamento estornado.');
  };

  const handleFechar = (event) => {
    event.preventDefault();
    if (!selecionada || !window.confirm('Confirmar recebimento e fechar a comanda?')) return;
    executar(async () => {
      await fecharComanda(selecionada.id, Number(metodoId));
      await selecionarComanda(selecionada.id);
      setMetodoId('');
    }, 'Pagamento registrado e comanda fechada.');
  };

  return (
    <div className={styles.pagina}>
      <header className={styles.cabecalho}>
        <div>
          <h1>Comandas</h1>
          <p>Consumos de balcão com fechamento e pagamento registrados.</p>
        </div>
        <button type="button" className={styles.secundario} disabled={carregando || ocupado} onClick={atualizarLista}>
          Atualizar
        </button>
      </header>

      {hasPermission('comandas.criar') && (
        <form className={styles.abertura} onSubmit={handleAbrir}>
          <h2>Abrir comanda</h2>
          <label>Nome do cliente (opcional)
            <input maxLength={100} value={nova.nome_cliente} onChange={(e) => setNova({ ...nova, nome_cliente: e.target.value })} placeholder="Cliente" />
          </label>
          <label>Referência (opcional)
            <input maxLength={80} value={nova.referencia} onChange={(e) => setNova({ ...nova, referencia: e.target.value })} placeholder="Mesa, balcão ou identificação" />
          </label>
          <button type="submit" disabled={ocupado}>Abrir comanda</button>
        </form>
      )}

      <div className={styles.grade}>
        <section className={styles.painel}>
          <div className={styles.tituloLinha}>
            <h2>Comandas</h2>
            <label>
              <span className={styles.srOnly}>Filtrar comandas</span>
              <select value={filtro} onChange={(e) => setFiltro(e.target.value)}>
                <option value="aberta">Abertas</option>
                <option value="fechada">Fechadas</option>
                <option value="">Todas</option>
              </select>
            </label>
          </div>
          {erroLista && <p role="alert" className={styles.erro}>{erroLista}</p>}
          {carregando ? <p>Carregando...</p> : comandas.length === 0 ? (
            <p>Nenhuma comanda encontrada.</p>
          ) : (
            <ul className={styles.lista}>
              {comandas.map((comanda) => (
                <li key={comanda.id}>
                  <button
                    className={selecionada?.id === comanda.id ? styles.ativa : styles.itemComanda}
                    type="button"
                    onClick={() => selecionarComanda(comanda.id)}
                  >
                    <span><strong>#{comanda.id}</strong> {comanda.referencia || comanda.nome_cliente || 'Sem identificação'}</span>
                    <small>{moeda(comanda.total)} · {comanda.status}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className={styles.ajuda}>Exibindo até 100 comandas recentes.</p>
        </section>

        <section className={styles.painel}>
          {!selecionada ? (
            <div className={styles.vazio}>
              <h2>Selecione uma comanda</h2>
              <p>Abra uma comanda ou selecione uma existente para visualizar consumos.</p>
            </div>
          ) : (
            <>
              <div className={styles.tituloLinha}>
                <div>
                  <h2>Comanda #{selecionada.id}</h2>
                  <p>{selecionada.referencia || selecionada.nome_cliente || 'Sem identificação'} · {selecionada.status}</p>
                </div>
                <strong className={styles.total}>{moeda(selecionada.total)}</strong>
              </div>

              <h3>Consumos</h3>
              {selecionada.itens.length === 0 ? <p>Nenhum lançamento.</p> : (
                <ul className={styles.itens}>
                  {selecionada.itens.map((item) => (
                    <li key={item.id}>
                      <div>
                        <strong>{item.quantidade}× {item.descricao}</strong>
                        <small>{moeda(item.preco_unitario)} por unidade</small>
                      </div>
                      <div className={styles.itemValor}>
                        <strong>{moeda(item.subtotal)}</strong>
                        {selecionada.status === 'aberta' && hasPermission('comandas.remover_item') && (
                          <button className={styles.linkPerigo} type="button" disabled={ocupado} onClick={() => handleRemover(item)}>
                            Estornar
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {selecionada.status === 'aberta' ? (
                <>
                  {hasPermission('comandas.lancar') && (
                    <form className={styles.formulario} onSubmit={handleProduto}>
                      <h3>Lançar produto do cardápio</h3>
                      <label>Produto
                        <select required value={produtoId} onChange={(e) => setProdutoId(e.target.value)}>
                          <option value="">Selecione</option>
                          {produtos.map((produto) => (
                            <option key={produto.id} value={produto.id}>{produto.nome} · {moeda(produto.preco)}</option>
                          ))}
                        </select>
                      </label>
                      <label>Quantidade
                        <input type="number" min="1" max="1000" required value={quantidade} onChange={(e) => setQuantidade(e.target.value)} />
                      </label>
                      <button disabled={ocupado || !produtoId}>Lançar produto</button>
                    </form>
                  )}

                  {hasPermission('comandas.lancar_manual') && (
                    <form className={styles.formulario} onSubmit={handleAvulso}>
                      <h3>Lançamento avulso</h3>
                      <p className={styles.ajuda}>Valor manual registrado pelo operador; não calcula peso automaticamente.</p>
                      <label>Descrição
                        <input required maxLength={120} value={avulso.descricao} onChange={(e) => setAvulso({ ...avulso, descricao: e.target.value })} />
                      </label>
                      <div className={styles.camposDuplos}>
                        <label>Quantidade
                          <input type="number" min="1" max="1000" required value={avulso.quantidade} onChange={(e) => setAvulso({ ...avulso, quantidade: e.target.value })} />
                        </label>
                        <label>Preço unitário (R$)
                          <input required inputMode="decimal" placeholder="0,00" value={avulso.preco_unitario} onChange={(e) => setAvulso({ ...avulso, preco_unitario: e.target.value })} />
                        </label>
                      </div>
                      <button disabled={ocupado}>Lançar avulso</button>
                    </form>
                  )}

                  {hasPermission('comandas.fechar') && (
                    <form className={styles.formulario} onSubmit={handleFechar}>
                      <h3>Receber e fechar</h3>
                      <p>Total a receber: <strong>{moeda(selecionada.total)}</strong></p>
                      <label>Forma de pagamento
                        <select required value={metodoId} onChange={(e) => setMetodoId(e.target.value)}>
                          <option value="">Selecione</option>
                          {metodos.map((metodo) => (
                            <option key={metodo.id} value={metodo.id}>{metodo.nome}</option>
                          ))}
                        </select>
                      </label>
                      <button type="submit" disabled={ocupado || !metodoId || Number(selecionada.total) <= 0}>
                        Confirmar pagamento e fechar
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <div className={styles.pagamento}>
                  <strong>Pagamento registrado</strong>
                  <p>{selecionada.pagamento?.metodo_nome || 'Forma de pagamento'} · {moeda(selecionada.pagamento?.valor)}</p>
                  <small>Comanda fechada, sem edição de lançamentos.</small>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
