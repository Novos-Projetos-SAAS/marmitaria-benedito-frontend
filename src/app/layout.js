
import { Geist, Geist_Mono } from "next/font/google";

import { Toaster } from "react-hot-toast";

import { PedidoProvider } from "../context/PedidoContext.js";

import { LOGO, NOME_LOJA, TITULO_LOJA } from '@/config/marca.js';
import "./globals.css";

const geistSans = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin"],
});

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

/** @type {import("next").Metadata} */
export const metadata = {
    metadataBase: new URL(SITE_URL),

    title: {
        default: TITULO_LOJA,
        template: '%s | ' + NOME_LOJA
    },

    description: 'Monte sua marmita do seu jeito com comida caseira, ingredientes frescos e muito sabor. Faça seu pedido online para entrega ou retirada.',

    applicationName: NOME_LOJA,
    icons: { icon: '/icon.svg', apple: LOGO },

    keywords: [
        NOME_LOJA,
        'lanchonete',
        'marmitaria',
        'marmita',
        'marmitas',
        'marmita delivery',
        'delivery de marmita',
        'comida caseira',
        'comida brasileira',
        'almoço',
        'marmita personalizada',
        'montar marmita',
        'pedido online',
        'entrega de comida',
        'retirada de marmita'
    ],

    authors: [
        {
            name: NOME_LOJA
        }
    ],

    creator: NOME_LOJA,
    publisher: NOME_LOJA,
    category: 'food',

    alternates: {
        canonical: '/'
    },

    robots: {
        index: true,
        follow: true,
        googleBot: {
            index: true,
            follow: true,
            'max-image-preview': 'large',
            'max-snippet': -1,
            'max-video-preview': -1
        }
    },

    openGraph: {
        type: 'website',
        locale: 'pt_BR',
        url: '/',
        siteName: NOME_LOJA,
        title: TITULO_LOJA,
        description: 'Monte sua marmita do seu jeito com comida caseira, ingredientes frescos e muito sabor. Peça online para entrega ou retirada.',
        images: [
            {
                url: LOGO,
                width: 1254,
                height: 1254,
                alt: TITULO_LOJA,
                type: 'image/png'
            }
        ]
    },

    twitter: {
        card: 'summary',
        title: TITULO_LOJA,
        description: 'Monte sua marmita do seu jeito e faça seu pedido online para entrega ou retirada.',
        images: [LOGO]
    },

    formatDetection: {
        email: false,
        address: false,
        telephone: false
    }
};

export default function RootLayout({ children }) {
    return (
        <html lang="pt-BR" className={`${geistSans.variable} ${geistMono.variable}`}>
            <body suppressHydrationWarning>
                <PedidoProvider>
                    {children}
                    {/* TOASTER PREMIUM CUSTOMIZADO */}
                    <Toaster
                        position="top-center"
                        toastOptions={{
                            // Estilo geral da caixinha do Toast
                            style: {
                                background: '#FFFFFF',
                                color: '#18181B', // Zinco 900
                                border: '1px solid #E4E4E7',
                                borderRadius: '6px', // Canto mais reto
                                padding: '16px',
                                fontSize: '0.95rem',
                                fontWeight: '600',
                                boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                            },
                            // Estilo específico para mensagens de Sucesso
                            success: {
                                iconTheme: {
                                    primary: '#065F46', // Verde escuro premium
                                    secondary: '#FFFFFF',
                                },
                            },
                            // Estilo específico para mensagens de Erro (Limites de categoria)
                            error: {
                                iconTheme: {
                                    primary: '#B91C1C',
                                    secondary: '#FFFFFF',
                                },
                                style: {
                                    // Dá um leve tom de alerta no fundo quando for erro
                                    backgroundColor: '#FEF2F2',
                                    borderColor: '#FECACA',
                                    color: '#991B1B',
                                }
                            },
                        }}
                    />
                </PedidoProvider>
            </body>
        </html>
    );
}
