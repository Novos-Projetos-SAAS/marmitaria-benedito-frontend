'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  ArrowRight, ChevronRight, ClipboardList, MapPin, MessageCircle,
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
const fotoPrato = '/home-prato-completo.avif';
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

  const estadoLoja = verificandoLoja
    ? 'consultando'
    : statusLoja === true ? 'aberta' : statusLoja === false ? 'fechada' : 'indisponivel';
  const mensagemLoja = {
    consultando: ['Consultando funcionamento', 'Verificando disponibilidade.'],
    aberta: ['Loja aberta', 'Recebendo pedidos agora.'],
    fechada: ['Loja fechada', 'Pedidos indisponíveis no momento.'],
    indisponivel: ['Status indisponível', 'Não foi possível consultar o funcionamento.']
  }[estadoLoja];

  return (
    <main className={styles.pagina} data-carrinho={carrinho.length > 0 ? 'sim' : 'nao'}>
      <a className={styles.pular} href="#conteudo-home">Ir para o conteúdo</a>
      <div className={styles.conteudo}>
        <header className={styles.cabecalho}>
          <a className={styles.marca} href="#inicio" aria-label="Início da loja">
            <span className={styles.logo}>
              <Image src="/logo.png" alt="" width={48} height={48} />
            </span>
            <span className={styles.nomeMarca}>{loadingDados ? 'Marmitaria' : nomeLoja}</span>
          </a>
          <nav className={styles.navegacao} aria-label="Navegação principal">
            <a href="#marmitas">Marmitas</a>
            <a href="#lanches">Lanches e pizzas</a>
            <a href="#contato">Contato</a>
          </nav>
          <button type="button" className={styles.acompanharTopo}
            onClick={() => router.push('/acompanhar')}>
            <ClipboardList size={19} aria-hidden="true" /> Acompanhar pedido
          </button>
        </header>

        <section id="inicio" className={styles.hero} aria-labelledby="tituloHome">
          <div className={styles.heroGrid} id="conteudo-home" tabIndex={-1}>
            <div className={styles.heroTexto}>
              <span className={styles.selo}>MARMITAS E COMIDA CASEIRA</span>
              <h1 id="tituloHome">O sabor de casa, <em>no seu dia.</em></h1>
              <p>Escolha sua marmita, monte sua refeição do seu jeito e peça para entrega ou retirada.</p>
              <div className={styles.status} data-estado={estadoLoja} role="status" aria-live="polite" aria-atomic="true">
                <span className={styles.pontoStatus} aria-hidden="true" />
                <div>
                  <strong>{mensagemLoja[0]}</strong>
                  <span className={styles.statusDescricao}>{mensagemLoja[1]}</span>
                </div>
              </div>
              <div className={styles.acoesHero}>
                <button type="button" className={styles.botaoPedido}
                  onClick={abrirCardapio} disabled={verificandoLoja}>
                  Montar minha marmita <ArrowRight size={20} aria-hidden="true" />
                </button>
                <a className={styles.botaoSecundario} href="#marmitas">Ver marmitas</a>
              </div>
            </div>
            <figure className={styles.heroVisual}>
              <div className={styles.molduraHero} aria-hidden="true" />
              <div className={styles.fotoPrincipal}>
                <Image src={fotoPrato}
                  alt="Prato de comida caseira com arroz, feijão, bife grelhado, fritas e salada, visto de cima"
                  fill preload unoptimized sizes="(max-width: 760px) 85vw, 460px"
                  className={styles.imagemComida} />
              </div>
              <figcaption className={styles.legendaPrato}>Imagem ilustrativa de uma refeição</figcaption>
            </figure>
          </div>
        </section>

        <section className={styles.vantagens} aria-label="Formas de atendimento">
          <div><UtensilsCrossed size={25} aria-hidden="true" /><span><strong>Do seu jeito</strong><small>Monte sua marmita</small></span></div>
          <div><Truck size={25} aria-hidden="true" /><span><strong>Delivery</strong><small>Receba seu pedido</small></span></div>
          <div><ShoppingBag size={25} aria-hidden="true" /><span><strong>Retirada</strong><small>Peça e retire</small></span></div>
          <div><Store size={25} aria-hidden="true" /><span><strong>Atendimento local</strong><small>Visite o estabelecimento</small></span></div>
        </section>

        <section id="marmitas" className={styles.secaoMarmitas} aria-labelledby="tituloMarmitas">
          <div className={styles.tituloSecao}>
            <div>
              <span className={styles.selo}>NOSSO CARDÁPIO</span>
              <h2 id="tituloMarmitas">Escolha sua marmita</h2>
              <p className={styles.subtitulo}>Opções disponíveis no cardápio.</p>
            </div>
            <button type="button" className={styles.verCardapio}
              onClick={abrirCardapio} disabled={verificandoLoja}>
              Cardápio completo <ChevronRight size={19} aria-hidden="true" />
            </button>
          </div>

          {carregandoCardapio ? (
            <div className={styles.gradeMarmitas} aria-label="Carregando marmitas" role="status">
              {[0, 1, 2].map((item) => (
                <div key={item} className={styles.esqueletoCard} aria-hidden="true" />
              ))}
            </div>
          ) : destaques.length > 0 ? (
            <>
              <div className={styles.gradeMarmitas}>
                {destaques.map((item, indice) => (
                  <article key={item.id} className={styles.cartaoMarmita}>
                    <div className={styles.fotoCartao}>
                      <Image src={fotosDestaques[indice] || fotoMarmita}
                        alt="" fill sizes="(max-width: 640px) 160px, 220px"
                        className={styles.imagemComida} />
                    </div>
                    <div className={styles.infoCartao}>
                      <span className={styles.tipoCartao}>{item.etiqueta}</span>
                      <h3 className={styles.nomeProduto}>{item.nome}</h3>
                      <p className={styles.descricaoProduto}>{item.descricao}</p>
                      <div className={styles.cabecalhoCartao}>
                        <div className={styles.precoCartao}>
                          {item.etiqueta === 'Monte do seu jeito' && moeda(item.preco) && <small>A partir de</small>}
                          <strong>{moeda(item.preco) || 'Sob consulta'}</strong>
                        </div>
                        <button type="button" className={styles.iconeCard}
                          onClick={abrirCardapio} disabled={verificandoLoja}
                          aria-label={'Ver ' + item.nome + ' no cardápio'}>
                          <ShoppingBag size={20} aria-hidden="true" />
                          <span>Ver</span>
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              <p className={styles.fotoIlustrativa}>Fotos ilustrativas. Nomes e preços conforme o cadastro.</p>
              {erroCardapio && <p className={styles.avisoCardapio} role="status">Parte do cardápio não pôde ser carregada. Consulte novamente no cardápio completo.</p>}
            </>
          ) : (
            <div className={styles.cardapioVazio} role="status">
              <p>{erroCardapio ? 'Não foi possível carregar o cardápio agora.' : 'Nenhuma marmita disponível no momento.'}</p>
              <button type="button" className={styles.botaoSecundario} onClick={abrirCardapio} disabled={verificandoLoja}>
                Consultar cardápio <ArrowRight size={18} aria-hidden="true" />
              </button>
            </div>
          )}
        </section>

        <section id="lanches" className={styles.bannerLanches} aria-labelledby="tituloLanches">
          <div className={styles.bannerTexto}>
            <span className={styles.seloBanner}>ALÉM DO ALMOÇO</span>
            <h2 id="tituloLanches">Lanches <em>&amp; pizzas.</em></h2>
            <p>O estabelecimento também oferece lanches e pizzas. Consulte as opções de atendimento.</p>
            {whatsapp.length >= 10 && (
              <button type="button" className={styles.botaoLanches} onClick={abrirWhatsApp}>
                <MessageCircle size={20} aria-hidden="true" /> Consultar opções
              </button>
            )}
          </div>
          <figure className={styles.imagemBanner}>
            <Image src="/home-combo-lanche.avif"
              alt="Combo ilustrativo de hambúrguer, batata frita e refrigerante"
              fill unoptimized sizes="(max-width: 420px) 220px, 260px"
              className={styles.fotoCombo} />
          </figure>
        </section>

        <footer id="contato" className={styles.rodape}>
          <div className={styles.infoRodape}>
            <strong>{nomeLoja}</strong>
            {endereco && <span><MapPin size={19} aria-hidden="true" /> {endereco}</span>}
          </div>
          <div className={styles.linksRodape}>
            {whatsapp.length >= 10 && (
              <button type="button" onClick={abrirWhatsApp}>
                <MessageCircle size={18} aria-hidden="true" /> WhatsApp
              </button>
            )}
            <button type="button" onClick={() => router.push('/acompanhar')}>
              <ClipboardList size={18} aria-hidden="true" /> Acompanhar pedido
            </button>
            <button type="button" onClick={compartilhar}>
              <Send size={18} aria-hidden="true" /> Compartilhar
            </button>
          </div>
        </footer>
      </div>

      {carrinho.length > 0 && (
        <div className={styles.carrinhoFlutuante}>
          <button type="button" onClick={abrirCarrinho} disabled={verificandoLoja}>
            <span className={styles.carrinhoInfo}>
              <ShoppingBag size={21} aria-hidden="true" />
              {quantidadeTotalItens} {quantidadeTotalItens === 1 ? 'item' : 'itens'} no carrinho
            </span>
            <strong>{moeda(totalGeral) || 'R$ 0,00'}</strong>
          </button>
        </div>
      )}
    </main>
  );
}
