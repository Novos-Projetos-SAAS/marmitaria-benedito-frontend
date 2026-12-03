import test from 'node:test';
import assert from 'node:assert/strict';
import {
  paraCentavos, recalcularPagamentoRestante
} from '../src/app/(dashboard)/admin/comandas/pagamentosRestante.mjs';

const entrada = (primeiro, segundo = '', terceiro = undefined) => {
  const parcelas = [
    { metodo_pagamento_id: '1', valor: primeiro },
    { metodo_pagamento_id: '2', valor: segundo, preencherRestante: true }
  ];
  if (terceiro !== undefined) {
    parcelas.splice(1, 0, { metodo_pagamento_id: '3', valor: terceiro });
  }
  return parcelas;
};

test('valor restante no checkbox: 359,92 - 200,00 = 159,92', () => {
  const resultado = recalcularPagamentoRestante(entrada('200'), 35992);
  assert.equal(resultado[1].valor, '159,92');
  assert.equal(resultado.reduce((soma, p) => soma + paraCentavos(p.valor), 0), 35992);
});

test('recalcula se o cliente mudar o valor de outra forma', () => {
  const antes = recalcularPagamentoRestante(entrada('200'), 35992);
  const depois = recalcularPagamentoRestante(
    [{ ...antes[0], valor: '250,50' }, antes[1]], 35992
  );
  assert.equal(depois[1].valor, '109,42');
});

test('soma as demais formas, inclusive com mais de duas parcelas', () => {
  const resultado = recalcularPagamentoRestante(entrada('100', '', '59,92'), 35992);
  assert.equal(resultado[2].valor, '200,00');
});

test('sem valor disponível, não inventa pagamento automático', () => {
  assert.equal(recalcularPagamentoRestante(entrada('359,92'), 35992)[1].valor, '');
  assert.equal(recalcularPagamentoRestante(entrada('400'), 35992)[1].valor, '');
  assert.equal(recalcularPagamentoRestante(entrada('inválido'), 35992)[1].valor, '');
  assert.equal(recalcularPagamentoRestante(entrada('200'), null)[1].valor, '');
});

test('campos não marcados permanecem editáveis sem alteração', () => {
  const parcelas = [
    { metodo_pagamento_id: '1', valor: '200' },
    { metodo_pagamento_id: '2', valor: '12,34', preencherRestante: false }
  ];
  assert.equal(recalcularPagamentoRestante(parcelas, 35992), parcelas);
});

test('mantém precisão de centavos em valores pequenos', () => {
  assert.equal(recalcularPagamentoRestante(entrada('0,01'), 2)[1].valor, '0,01');
  assert.equal(paraCentavos('159,92'), 15992);
  assert.equal(paraCentavos('159.92'), 15992);
  assert.equal(paraCentavos('1,234'), null);
});
