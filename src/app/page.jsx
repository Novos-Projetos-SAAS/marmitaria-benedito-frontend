'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  ArrowRight, ChevronRight, ClipboardList, Clock3, MapPin,
  Send, ShoppingBag, Store, Truck, UtensilsCrossed
} from 'lucide-react';
import toast from 'react-hot-toast';

import { useLoja } from '@/hooks/useLoja.js';
import { useDadosEmpresaPublicos } from '@/hooks/useDadosEmpresaPublicos.js';
import { useVitrineHome } from '@/hooks/useVitrineHome.js';
import { usePedido } from '@/context/PedidoContext.js';

import styles from './page.module.css';

// Foto enviada pelo estabelecimento, usada apenas como imagem ilustrativa.
const fotoMarmita = '/marmita-home.avif';
// Substitua por fotos próprias quando disponíveis, uma por posição do destaque.
const fotosDestaques = [null, null, null];

const moeda = (valor) => {
  if (valor == null || valor === '') return null;
  const numero = Number(valor);
  return Number.isFinite(numero) && numero >= 0
    ? numero.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
    : null;
};

export default function Home() {
  const router = useRouter();
  const { statusLoja, loading: verificandoLoja } = useLoja();
  const { dados, loadingDados } = useDadosEmpresaPublicos();
  const { tamanhos, especiais, carregando: carregandoCardapio, erro: erroCardapio } = useVitrineHome();
  const { carrinho, totalGeral, quantidadeTotalItens, validarLojaParaAcao } = usePedido();

  const nomeLoja = dados?.nome_fantasia || 'Marmitaria';
  const whatsapp = String(dados?.whatsapp || '').replace(/\D/g, '');
  const endereco = dados?.endereco ||
    [dados?.logradouro, dados?.numero].filter(Boolean).join(', ');

  const destaques = [
    ...tamanhos.map((item) => ({
      id: 'tamanho-' + item.id,
      nome: 'Marmita ' + item.nome,
      preco: item.preco_base,
      etiqueta: 'Monte do seu jeito',
      descricao: 'Escolha os ingredientes e monte a sua refeição.'
    })),
    ...especiais.map((item) => ({
      id: 'especial-' + item.id,
      nome: item.nome,
      preco: item.preco,
      etiqueta: 'Especial da casa',
      descricao: 'Uma opção especial disponível no cardápio.'
    }))
  ].slice(0, 3);

  const abrirCardapio = async () => {
    if (verificandoLoja) return;

    const podePedir = await validarLojaParaAcao();
    if (podePedir) router.push('/pedido');
  };

  const abrirCarrinho = async () => {
    const podePedir = await validarLojaParaAcao();
    if (podePedir) router.push('/carrinho');
  };

  const abrirWhatsApp = () => {
    if (whatsapp.length < 10) {
      toast.error('WhatsApp da empresa não configurado.');
      return;
    }

    window.open('https://wa.me/' + whatsapp, '_blank', 'noopener,noreferrer');
  };

  const compartilhar = async () => {
    const dadosCompartilhamento = {
      title: nomeLoja,
      text: 'Confira o cardápio da ' + nomeLoja + '!',
      url: window.location.href
    };

    if (navigator.share) {
      try {
        await navigator.share(dadosCompartilhamento);
      } catch {
        // Cancelar o compartilhamento não deve disparar alerta.
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Link copiado!');
    } catch {
      toast.error('Não foi possível compartilhar o link.');
    }
  };

  return (
    <main className={styles.pagina}>
      <div className={styles.conteudo}>

        <section id="inicio" className={styles.hero} aria-labelledby="tituloHome">
          <header className={styles.cabecalho}>
            <a className={styles.marca} href="#inicio" aria-label="Início da loja">
              <span className={styles.logo}>
                <Image src="/logo.png" alt="" width={46} height={46} priority />
              </span>
              <span className={styles.nomeMarca}>
                {loadingDados ? 'Marmitaria' : nomeLoja}
              </span>
            </a>
            <nav className={styles.navegacao} aria-label="Navegação principal">
              <a className={styles.linkAtivo} href="#inicio" aria-current="page">Início</a>
              <a href="#marmitas">Marmitas</a>
              <a href="#lanches">Lanches e pizzas</a>
              <a href="#contato">Contato</a>
            </nav>
            <button type="button" className={styles.pedidoCabecalho}
              onClick={abrirCardapio} disabled={verificandoLoja}>
              Fazer pedido <ArrowRight size={17} aria-hidden="true" />
            </button>
          </header>

          <div className={styles.heroGrid}>
            <div className={styles.heroTexto}>
              <span className={styles.selo}>
                <span className={styles.seloPonto} aria-hidden="true" />
                MARMITAS FEITAS PARA VOCÊ
              </span>
              <h1 id="tituloHome">
                SABOR DE
                <span>CASA.</span>
              </h1>
              <p>
                Refeições caseiras, do jeito que você gosta.
                Escolha sua marmita e peça com praticidade.
              </p>

              <div className={styles.acoesHero}>
                <button type="button" className={styles.botaoPedido}
                  onClick={abrirCardapio} disabled={verificandoLoja}>
                  Explorar cardápio <ArrowRight size={18} aria-hidden="true" />
                </button>
                <a className={styles.botaoSecundario} href="#marmitas">
                  Ver destaques
                </a>
              </div>

              <div className={styles.miniVantagens} aria-label="Informações da loja">
                <span><UtensilsCrossed size={21} aria-hidden="true" /> Monte sua marmita</span>
                <span><Truck size={22} aria-hidden="true" /> Entrega ou retirada</span>
              </div>

              <div className={[styles.status,
                verificandoLoja ? styles.statusIndefinido :
                  statusLoja === true ? styles.statusAberta : styles.statusFechada
              ].join(' ')} role="status" aria-live="polite">
                <span className={styles.pontoStatus} aria-hidden="true" />
                <div>
                  <strong>{verificandoLoja ? 'Consultando loja' :
                    statusLoja === true ? 'Loja aberta' :
                      statusLoja === false ? 'Loja fechada' : 'Status indisponível'}</strong>
                  <span className={styles.statusDescricao}>
                    {verificandoLoja ? 'Verificando disponibilidade' :
                      statusLoja === true ? 'Recebendo pedidos agora' :
                        statusLoja === false ? 'Pedidos indisponíveis no momento' :
                          'Não foi possível consultar o funcionamento'}
                  </span>
                </div>
              </div>
            </div>

            <div className={styles.heroVisual}>
              <div className={styles.molduraHero} aria-hidden="true" />
              <div className={styles.fotoPrincipal}>
                <Image src={fotoMarmita}
                  alt="Marmita ilustrativa com arroz, feijão, carne grelhada, batata frita e salada"
                  fill priority sizes="(max-width: 760px) 90vw, 570px"
                  className={styles.imagemComida} />
              </div>
              <span className={styles.decoracaoHero} aria-hidden="true">★</span>
            </div>
          </div>
        </section>

        <section id="marmitas" className={styles.secaoMarmitas} aria-labelledby="tituloMarmitas">
          <div className={styles.tituloSecao}>
            <span className={styles.traco} aria-hidden="true" />
            <h2 id="tituloMarmitas">MARMITAS EM DESTAQUE</h2>
            <span className={styles.traco} aria-hidden="true" />
          </div>
          <p className={styles.subtitulo}>
            Opções do cardápio para você escolher o seu próximo almoço.
          </p>

          {carregandoCardapio ? (
            <div className={styles.gradeMarmitas} aria-label="Carregando destaques" role="status">
              {[0, 1, 2].map((item) => (
                <div key={item} className={styles.esqueletoCard} aria-hidden="true" />
              ))}
            </div>
          ) : destaques.length > 0 ? (
            <div className={styles.gradeMarmitas}>
              {destaques.map((item, indice) => (
                <button key={item.id} type="button"
                  className={[styles.cartaoMarmita, indice === 2 ? styles.cartaoCoral : ''].filter(Boolean).join(' ')}
                  onClick={abrirCardapio} disabled={verificandoLoja}
                  aria-label={[item.nome, item.etiqueta, moeda(item.preco) || 'Preço sob consulta', 'Abrir cardápio'].join('. ')}>
                  <span className={styles.fotoCartao}>
                    <Image src={fotosDestaques[indice] || fotoMarmita}
                      alt="" fill sizes="(max-width: 640px) 240px, (max-width: 960px) 30vw, 230px"
                      className={styles.imagemComida} />
                  </span>
                  <span className={styles.infoCartao}>
                    <span className={styles.cabecalhoCartao}>
                      <span className={styles.tipoCartao}>{item.etiqueta}</span>
                      <span className={styles.precoCartao}>
                        {item.etiqueta === 'Monte do seu jeito' && moeda(item.preco) ? 'A partir de ' : ''}
                        {moeda(item.preco) || 'Preço sob consulta'}
                      </span>
                    </span>
                    <strong className={styles.nomeProduto}>{item.nome}</strong>
                    <span className={styles.descricaoProduto}>{item.descricao}</span>
                    <span className={styles.linkCartao}>
                      Ver no cardápio <span className={styles.iconeCard} aria-hidden="true">
                        <ShoppingBag size={17} />
                      </span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className={styles.cardapioVazio} role="status">
              <p>{erroCardapio
                ? 'Não foi possível carregar as marmitas agora.'
                : 'Nenhuma opção disponível no momento.'}</p>
              <button type="button" onClick={abrirCardapio} disabled={verificandoLoja}>
                Consultar cardápio <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
          )}
          {destaques.length > 0 && (
            <p className={styles.fotoIlustrativa}>
              Imagens ilustrativas. Nomes e preços conforme o cardápio cadastrado.
            </p>
          )}
          <button type="button" className={styles.verCardapio}
            onClick={abrirCardapio} disabled={verificandoLoja}>
            Ver cardápio completo <ChevronRight size={19} aria-hidden="true" />
          </button>
        </section>

        <section id="lanches" className={styles.bannerLanches} aria-labelledby="tituloLanches">
          <div className={styles.bannerTexto}>
            <span className={styles.seloBanner}>E TEM MAIS POR AQUI</span>
            <h2 id="tituloLanches">
              LANCHES <span>&amp; PIZZAS</span>
            </h2>
            <p>Além das marmitas, confira nossas opções de lanches e pizzas.</p>
            {whatsapp.length >= 10 && (
              <button type="button" className={styles.botaoLanches} onClick={abrirWhatsApp}>
                Consultar opções <ArrowRight size={17} aria-hidden="true" />
              </button>
            )}
          </div>
          <div className={styles.imagemBanner}>
            <Image
              src="/home-combo-lanche.avif"
              alt="Combo ilustrativo com hambúrguer, batatas fritas e refrigerante em lata"
              fill
              sizes="(max-width: 420px) 220px, 260px"
              unoptimized
              className={styles.fotoCombo}
            />
          </div>
        </section>

        <section className={styles.vantagens} aria-label="Formas de atendimento">
          <div><Truck size={27} aria-hidden="true" /><span><strong>ENTREGA</strong><small>Receba seu pedido</small></span></div>
          <div><ShoppingBag size={27} aria-hidden="true" /><span><strong>RETIRADA</strong><small>Peça e retire</small></span></div>
          <div><Store size={27} aria-hidden="true" /><span><strong>BALCÃO</strong><small>Atendimento no local</small></span></div>
          <div><Clock3 size={27} aria-hidden="true" /><span><strong>PRATICIDADE</strong><small>Peça sem complicação</small></span></div>
        </section>

        <footer id="contato" className={styles.rodape}>
          <div className={styles.infoRodape}>
            <strong>{nomeLoja}</strong>
            {endereco && (
              <span><MapPin size={16} aria-hidden="true" /> {endereco}</span>
            )}
          </div>
          <div className={styles.linksRodape}>
            <button type="button" onClick={() => router.push('/acompanhar')}>
              <ClipboardList size={17} aria-hidden="true" /> Acompanhar pedido
            </button>
            <button type="button" onClick={compartilhar}>
              <Send size={17} aria-hidden="true" /> Compartilhar
            </button>
          </div>
        </footer>
      </div>

      {carrinho.length > 0 && (
        <div className={styles.carrinhoFlutuante}>
          <button type="button" onClick={abrirCarrinho}>
            <span className={styles.carrinhoInfo}>
              <ShoppingBag size={20} aria-hidden="true" />
              {quantidadeTotalItens} {quantidadeTotalItens === 1 ? 'item' : 'itens'} no carrinho
            </span>
            <strong>{moeda(totalGeral) || 'R$ 0,00'}</strong>
          </button>
        </div>
      )}
    </main>
  );
}
