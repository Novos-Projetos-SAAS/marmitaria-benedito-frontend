'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  ArrowRight, ChefHat, ClipboardList, Clock3, MapPin, MessageCircle,
  Pizza, Sandwich, Send, ShoppingBag, ShoppingCart, Store, Truck
} from 'lucide-react';
import toast from 'react-hot-toast';

import { useLoja } from '@/hooks/useLoja.js';
import { useDadosEmpresaPublicos } from '@/hooks/useDadosEmpresaPublicos.js';
import { useVitrineHome } from '@/hooks/useVitrineHome.js';
import { usePedido } from '@/context/PedidoContext.js';

import styles from './page.module.css';

// Foto enviada pelo estabelecimento, usada apenas como imagem ilustrativa.
const fotoMarmita = '/marmita-home.avif';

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
      etiqueta: 'Monte do seu jeito'
    })),
    ...especiais.map((item) => ({
      id: 'especial-' + item.id,
      nome: item.nome,
      preco: item.preco,
      etiqueta: 'Especial da casa'
    }))
  ].slice(0, 4);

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
        <section className={styles.hero} aria-labelledby="tituloHome">
          <div className={styles.circuloHero} aria-hidden="true" />
          <header className={styles.cabecalho}>
            <div className={styles.marca}>
              <span className={styles.logo}>
                <Image src="/logo.png" alt="" width={50} height={50} priority />
              </span>
              <span className={styles.nomeMarca}>
                {loadingDados ? 'Marmitaria' : nomeLoja}
              </span>
            </div>
            <nav className={styles.navegacao} aria-label="Navegação da loja">
              <a href="#marmitas">Marmitas</a>
              <button type="button" onClick={() => router.push('/acompanhar')}>
                Acompanhar pedido
              </button>
            </nav>
          </header>

          <div className={styles.heroGrid}>
            <div className={styles.heroTexto}>
              <span className={styles.selo}>Comida caseira com sabor de verdade</span>
              <h1 id="tituloHome">
                Marmitas caseiras <em>deliciosas.</em>
              </h1>
              <p>
                Uma refeição bem servida, com aquele sabor de comida de casa.
                Escolha sua marmita e faça seu pedido.
              </p>

              <div className={styles.acoesHero}>
                <button type="button" className={styles.botaoPedido}
                  onClick={abrirCardapio} disabled={verificandoLoja}>
                  <ShoppingCart size={22} aria-hidden="true" />
                  Peça agora
                  <ArrowRight size={20} aria-hidden="true" />
                </button>
                {whatsapp.length >= 10 ? (
                  <button type="button" className={styles.botaoSecundario} onClick={abrirWhatsApp}>
                    <MessageCircle size={19} aria-hidden="true" />
                    Falar no WhatsApp
                  </button>
                ) : (
                  <a className={styles.botaoSecundario} href="#marmitas">
                    Ver marmitas <ArrowRight size={18} aria-hidden="true" />
                  </a>
                )}
              </div>

              <div className={`${styles.status} ${verificandoLoja
                ? styles.statusIndefinido
                : statusLoja === true ? styles.statusAberta : styles.statusFechada}`}
                role="status" aria-live="polite">
                <span className={styles.pontoStatus} aria-hidden="true" />
                <strong>{verificandoLoja
                  ? 'Verificando loja'
                  : statusLoja === true ? 'Loja aberta'
                    : statusLoja === false ? 'Loja fechada'
                      : 'Status indisponível'}</strong>
                <span className={styles.statusDescricao}>
                  {verificandoLoja ? 'Consultando disponibilidade'
                    : statusLoja === true ? 'Você já pode fazer seu pedido'
                      : statusLoja === false ? 'Pedidos temporariamente indisponíveis'
                        : 'Consulte novamente em instantes'}
                </span>
              </div>
            </div>

            <div className={styles.heroVisual}>
              <div className={styles.fotoPrincipal}>
                <Image
                  src={fotoMarmita}
                  alt="Marmita ilustrativa com arroz, feijão, carne grelhada, batatas fritas e salada"
                  fill priority sizes="(max-width: 780px) 86vw, 520px"
                  className={styles.imagemComida}
                />
              </div>
              <div className={styles.seloHero}>
                <ChefHat size={21} aria-hidden="true" />
                <span>Feito com carinho</span>
              </div>
            </div>
          </div>
        </section>

        <section id="marmitas" className={styles.secaoMarmitas} aria-labelledby="tituloMarmitas">
          <div className={styles.tituloSecao}>
            <span className={styles.traco} aria-hidden="true" />
            <h2 id="tituloMarmitas">Nossas Marmitas</h2>
            <span className={styles.traco} aria-hidden="true" />
          </div>
          <p className={styles.subtitulo}>Escolha uma opção do cardápio e monte seu pedido.</p>

          {carregandoCardapio ? (
            <div className={styles.gradeMarmitas} aria-label="Carregando opções do cardápio" role="status">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className={styles.esqueletoCard} aria-hidden="true" />
              ))}
            </div>
          ) : destaques.length > 0 ? (
            <div className={styles.gradeMarmitas}>
              {destaques.map((item) => (
                <button type="button" key={item.id} className={styles.cartaoMarmita}
                  onClick={abrirCardapio} disabled={verificandoLoja}
                  aria-label={`${item.nome}. ${item.etiqueta}. ${moeda(item.preco) || 'Preço sob consulta'}. Ver no cardápio`}>
                  <span className={styles.fotoCartao}>
                    <Image src={fotoMarmita}
                      alt="" fill sizes="(max-width: 480px) 45vw, (max-width: 900px) 30vw, 230px"
                      className={styles.imagemComida} />
                  </span>
                  <span className={styles.infoCartao}>
                    <span className={styles.tipoCartao}>{item.etiqueta}</span>
                    <strong>{item.nome}</strong>
                    <span className={styles.precoCartao}>
                      {item.etiqueta === 'Monte do seu jeito' ? 'A partir de ' : ''}
                      {moeda(item.preco) || 'Consulte o preço'}
                    </span>
                    <span className={styles.linkCartao}>Ver opção <ArrowRight size={16} aria-hidden="true" /></span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className={styles.cardapioVazio} role="status">
              {erroCardapio
                ? 'Não foi possível atualizar as opções agora. Consulte o cardápio completo.'
                : 'Estamos preparando as opções do cardápio. Volte em breve.'}
            </p>
          )}
          {destaques.length > 0 && (
            <p className={styles.fotoIlustrativa}>Fotos ilustrativas. Opções e preços conforme o cardápio cadastrado.</p>
          )}
          <button type="button" className={styles.verCardapio}
            onClick={abrirCardapio} disabled={verificandoLoja}>
            Ver cardápio completo <ArrowRight size={18} aria-hidden="true" />
          </button>
        </section>

        <section className={styles.bannerLanches} aria-labelledby="tituloLanches">
          <div className={styles.bannerTexto}>
            <span className={styles.seloBanner}>Tem mais sabor por aqui</span>
            <h2 id="tituloLanches">Também temos <strong>lanches e pizzas!</strong></h2>
            <p>Conheça nossas opções para matar a fome em qualquer hora.</p>
            {whatsapp.length >= 10 && (
              <button type="button" className={styles.botaoLanches} onClick={abrirWhatsApp}>
                <MessageCircle size={19} aria-hidden="true" />
                Consulte pelo WhatsApp
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            )}
          </div>
          <div className={styles.imagemBanner} aria-hidden="true">
            <span><Sandwich size={104} strokeWidth={1.15} /></span>
            <span><Pizza size={108} strokeWidth={1.15} /></span>
          </div>
        </section>

        <section className={styles.vantagens} aria-label="Formas de atendimento">
          <div><Truck size={29} aria-hidden="true" /><strong>Delivery</strong><span>Receba em casa</span></div>
          <div><ShoppingBag size={29} aria-hidden="true" /><strong>Retirada</strong><span>Peça e retire</span></div>
          <div><Store size={29} aria-hidden="true" /><strong>Balcão</strong><span>Atendimento no local</span></div>
          <div><Clock3 size={29} aria-hidden="true" /><strong>Praticidade</strong><span>Um pedido sem complicações</span></div>
        </section>

        <footer className={styles.rodape}>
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
