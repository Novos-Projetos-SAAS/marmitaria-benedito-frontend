import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { NOME_LOJA, LOGO, contatoPublico } from '../src/config/marca.js';

test('usa a arte oficial sem substituir ou recortar a imagem', () => {
  assert.equal(NOME_LOJA, 'Castro Pires');
  const arquivo = readFileSync(new URL('../public' + LOGO, import.meta.url));
  assert.equal(createHash('sha256').update(arquivo).digest('hex'),
    'c34d9b1d9932c1250324ced04e3449f17bc127afabf26dde2feb6522b5df27b5');
});

test('não publica contatos ausentes ou de outra loja', () => {
  for (const nome_fantasia of [undefined, '', 'Outra loja', 'Castro Piresco']) {
    assert.deepEqual(contatoPublico({ nome_fantasia, telefone_empresa: '00000000000', logradouro: 'Rua de teste' }),
      { whatsapp: '', endereco: '' });
  }
  assert.deepEqual(contatoPublico(null), { whatsapp: '', endereco: '' });
});

test('lê os campos públicos da API e normaliza o DDI brasileiro uma vez', () => {
  for (const telefone_empresa of ['(11) 90000-0000', '+55 11 90000-0000']) {
    assert.deepEqual(contatoPublico({
      nome_fantasia: '  CASTRO PIRES - Marmitaria e Lanchonete', telefone_empresa,
      logradouro: 'Rua de teste', numero: '1'
    }), { whatsapp: '5511900000000', endereco: 'Rua de teste, 1' });
  }
  assert.equal(contatoPublico({ nome_fantasia: NOME_LOJA, telefone_empresa: '123' }).whatsapp, '');
});
