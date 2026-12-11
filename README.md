# Castro Pires — Marmitaria e Lanchonete

Frontend em Next.js para cardápio, pedidos, acompanhamento e painel administrativo.

Use uma API exclusiva da Castro Pires. Copie `.env.example` para `.env.local`, defina as URLs públicas e siga a [homologação local](docs/HOMOLOGACAO_LOCAL.md). Não coloque segredos em variáveis públicas.

Execute `npm ci` e `npm run dev`. Para validar, execute `node --test tests/*.test.mjs`, `npm run lint` e `npm run build`.

A [identidade visual](IDENTIDADE.md) usa a arte oficial em `public/castro-pires.png`. Cadastre o nome fantasia com “Castro Pires” para exibir os contatos da loja. Informe um telefone comercial com DDD e WhatsApp. Sem cadastro correspondente, a página omite endereço e WhatsApp.
