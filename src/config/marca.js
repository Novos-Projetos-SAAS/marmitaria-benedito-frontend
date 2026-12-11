export const NOME_LOJA = 'Castro Pires';
export const TITULO_LOJA = NOME_LOJA + ' | Marmitaria e Lanchonete';
export const LOGO = '/castro-pires.png';
export const TELEFONE_COMERCIAL = '(18) 99774-2444';
export const WHATSAPP_COMERCIAL = 'https://wa.me/55' + TELEFONE_COMERCIAL.replace(/\D/g, '');

export function contatoPublico(empresa) {
  // Evita divulgar contatos de uma instalação anterior durante a transição.
  if (!/\bcastro\s+pires\b/i.test(empresa?.nome_fantasia || '')) {
    return { whatsapp: '', endereco: '' };
  }

  const telefone = String(empresa.telefone_empresa || '').replace(/\D/g, '');
  const whatsapp = /^\d{10,11}$/.test(telefone) ? '55' + telefone : telefone;
  return {
    whatsapp: /^55[1-9]\d{9,10}$/.test(whatsapp) ? whatsapp : '',
    endereco: [empresa.logradouro, empresa.numero].filter(Boolean).join(', ')
  };
}
