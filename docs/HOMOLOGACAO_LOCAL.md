# Homologação local — frontend Castro Pires

Status: ambiente preparado no repositório; execução e navegador ainda não validados.

1. Use Node.js 22 e instale com npm ci.
2. Copie .env.example para .env.local; mantenha a origem http://localhost:3333 sem /api/v1.
3. Inicie primeiro o backend Castro Pires com o banco próprio (veja docs/HOMOLOGACAO_LOCAL.md do backend).
4. Execute npm run dev -- --port 3000. Abra http://localhost:3000.
5. Execute npm run lint e npm run build; registre falhas reais. Não há script de teste no package.json original.
6. Teste em navegador: login, cookie HttpOnly, sessão, permissões, cardápio sem login, montagem de marmita, produtos, balcão, retirada/delivery, pedido, painel, Socket.IO e relatórios. Use dados fictícios, sem cobrança ou notificações reais.
7. QZ depende de novo certificado e chave correspondente. Não use os segredos da marmitaria original.
8. public/capa.png ficou pendente na clonagem por limitação de transferência; copie o arquivo binário original antes de validar a interface.
9. Não iniciar buffet, prato do dia ou comandas antes de validar a base.

Não declarar homologação com mocks ou inspeção estática. Não vincular deploys existentes.
